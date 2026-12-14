import { NextFunction, Request, Response } from 'express';
import * as messageService from '@/features/messages/messageService';
import { io } from '@/server';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { isGuest } from '@/domain/users/audience';
import { scheduleDemoReply } from '@/features/demo/demoReplies';

const actorId = (req: Request) => {
  if (!req.user) throw new UnauthorizedError('Unauthorized');
  return req.user.id;
};

// ============================
// POST /messages
// ============================
export const sendMessage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const senderId = actorId(req);
    const { receiverId, content } = req.body ?? {};

    if (!receiverId || !content) {
      throw new BadRequestError('Missing required fields');
    }

    let message = await messageService.sendMessage(senderId, receiverId, content);

    const receiverSocketId = connectedUsers.get(receiverId);
    if (receiverSocketId) {
      message = await messageService.markAsDelivered(message.id);
      io.to(receiverSocketId).emit('message:new', message);
    }

    const senderSocketId = connectedUsers.get(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('message:sent', message);
    }

    if (isGuest(req.user!)) scheduleDemoReply(io, senderId, receiverId);

    return res.status(201).json(message);
  } catch (error) {
    return next(error);
  }
};

// ============================
// GET /messages/conversation/:otherUserId
// ============================
export const getConversation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const { otherUserId } = req.params;

    if (!otherUserId) {
      throw new BadRequestError('Missing required fields');
    }

    const messages = await messageService.getConversation(userId, otherUserId);
    return res.json(messages);
  } catch (error) {
    return next(error);
  }
};

// ============================
// GET /messages/last
// ============================
export const getLastMessages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lastMessages = await messageService.getLastMessages(actorId(req));
    return res.json(lastMessages);
  } catch (error) {
    return next(error);
  }
};

// ============================
// PATCH /messages/:messageId/read
// ============================
export const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { messageId } = req.params;
    const userId = actorId(req);

    if (!messageId) {
      throw new BadRequestError('Message ID is required');
    }

    const message = await messageService.markAsRead(messageId, userId);

    // 🔔 Emitir evento al emisor si está online
    const senderSocketId = connectedUsers.get(message.senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('message:read', {
        messageId,
        readerId: userId,
      });
    }

    return res.json(message);
  } catch (error) {
    return next(error);
  }
};

// ============================
// DELETE /messages/with/:otherUserId
// ============================
export const deleteConversation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const { otherUserId } = req.params;
    if (!otherUserId) throw new BadRequestError('Missing user id');

    await messageService.deleteConversation(userId, otherUserId);
    const socketId = connectedUsers.get(userId);
    if (socketId) {
      io.to(socketId).emit('conversation:deleted', { participantIds: [userId, otherUserId] });
    }
    return res.json({ message: 'Conversation deleted' });
  } catch (error) {
    return next(error);
  }
};

export const deleteMessage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { messageId } = req.params;
    const userId = actorId(req);

    if (!messageId) {
      throw new BadRequestError('Message ID is required');
    }

    const message = await messageService.deleteMessage(messageId, userId);
    const payload = { messageId };

    for (const participantId of [message.senderId, message.receiverId]) {
      const socketId = connectedUsers.get(participantId);
      if (socketId) io.to(socketId).emit('message:deleted', payload);
    }

    return res.json({ message: 'Message deleted' });
  } catch (error) {
    return next(error);
  }
};
