import { Request, Response } from 'express';
import * as messageService from '@/features/messages/messageService';
import { io } from '@/server';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { AppError } from '@/infrastructure/errors/AppError';

// ============================
// POST /messages
// ============================
export const sendMessage = async (req: Request, res: Response) => {
  try {
    const senderId = req.user?.id;
    const { receiverId, content } = req.body;

    if (!senderId || !receiverId || !content) {
      return res.status(400).json({ message: 'Missing required fields' });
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

    return res.status(201).json(message);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Error sending message' });
  }
};

// ============================
// GET /messages/conversation/:otherUserId
// ============================
export const getConversation = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const { otherUserId } = req.params;

    if (!userId || !otherUserId) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const messages = await messageService.getConversation(userId, otherUserId);
    return res.json(messages);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Error fetching conversation' });
  }
};

// ============================
// GET /messages/last
// ============================
export const getLastMessages = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const lastMessages = await messageService.getLastMessages(userId);
    return res.json(lastMessages);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Error fetching last messages' });
  }
};

// ============================
// PATCH /messages/:messageId/read
// ============================
export const markAsRead = async (req: Request, res: Response) => {
  try {
    const { messageId } = req.params;
    const userId = req.user?.id;

    if (!messageId) {
      return res.status(400).json({ message: 'Message ID is required' });
    }

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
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
    console.error(error);
    return res.status(400).json({ message: (error as Error).message });
  }
};

// ============================
// DELETE /messages/:messageId
// ============================
export const deleteConversation = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const { otherUserId } = req.params;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });
    if (!otherUserId) return res.status(400).json({ message: 'Missing user id' });

    await messageService.deleteConversation(userId, otherUserId);
    const payload = { participantIds: [userId, otherUserId] };
    for (const participantId of payload.participantIds) {
      const socketId = connectedUsers.get(participantId);
      if (socketId) io.to(socketId).emit('conversation:deleted', payload);
    }
    return res.json({ message: 'Conversation deleted' });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    return res.status(400).json({ message: (error as Error).message });
  }
};

export const deleteMessage = async (req: Request, res: Response) => {
  try {
    const { messageId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    if (!messageId) {
      return res.status(400).json({ message: 'Message ID is required' });
    }

    const message = await messageService.deleteMessage(messageId, userId);
    const payload = { messageId };

    for (const participantId of [message.senderId, message.receiverId]) {
      const socketId = connectedUsers.get(participantId);
      if (socketId) io.to(socketId).emit('message:deleted', payload);
    }

    return res.json({ message: 'Message deleted' });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error(error);
    return res.status(500).json({ message: 'Error deleting message' });
  }
};
