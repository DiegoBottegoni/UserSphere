import { Request, Response } from 'express';
import * as friendshipService from '@/features/friendships/friendshipService';
import { io } from '@/server';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { AppError } from '@/infrastructure/errors/AppError';

const sendError = (res: Response, error: unknown) => {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  return res.status(400).json({ message: (error as Error).message });
};

const actorId = (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized' });
    return null;
  }
  return req.user.id;
};

export const sendRequest = async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    const { receiverId } = req.params;

    if (!receiverId) return res.status(400).json({ message: 'Missing receiverId parameter' });

    const friendship = await friendshipService.sendRequest(req.user.id, receiverId);

    const receiverSocket = connectedUsers.get(receiverId);
    if (receiverSocket) io.to(receiverSocket).emit('friend:request:received', friendship);

    const senderSocket = connectedUsers.get(req.user.id);
    if (senderSocket) io.to(senderSocket).emit('friend:request:sent', friendship);

    return res.status(201).json(friendship);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
};

export const acceptRequest = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { friendshipId } = req.params;
    if (!friendshipId) return res.status(400).json({ message: 'Missing friendshipId parameter' });

    const friendship = await friendshipService.acceptRequest(friendshipId, userId);

    const { requesterId, receiverId } = friendship;

    const s1 = connectedUsers.get(requesterId);
    const s2 = connectedUsers.get(receiverId);

    if (s1) io.to(s1).emit('friend:accepted', friendship);
    if (s2) io.to(s2).emit('friend:accepted', friendship);

    return res.status(200).json(friendship);
  } catch (error) {
    return sendError(res, error);
  }
};

export const rejectFriendRequest = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { friendshipId } = req.params;
    if (!friendshipId) return res.status(400).json({ message: 'Missing friendshipId parameter' });

    const result = await friendshipService.rejectFriendRequest(friendshipId, userId);

    const { requesterId, receiverId } = result;

    const s1 = connectedUsers.get(requesterId);
    const s2 = connectedUsers.get(receiverId);

    if (s1) io.to(s1).emit('friend:rejected', { friendshipId });
    if (s2) io.to(s2).emit('friend:rejected', { friendshipId });

    return res.status(200).json({ message: 'Friendship and messages deleted successfully' });
  } catch (error) {
    return sendError(res, error);
  }
};

export const removeContact = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { friendshipId } = req.params;
    if (!friendshipId) return res.status(400).json({ message: 'Missing friendshipId parameter' });

    const result = await friendshipService.removeContact(friendshipId, userId);
    const notice = { friendshipId };

    const s1 = connectedUsers.get(result.requesterId);
    const s2 = connectedUsers.get(result.receiverId);
    if (s1) io.to(s1).emit('friend:removed', notice);
    if (s2) io.to(s2).emit('friend:removed', notice);

    return res.status(200).json({ message: 'Contact removed' });
  } catch (error) {
    return sendError(res, error);
  }
};

export const blockUser = async (req: Request, res: Response) => {
  try {
    const userId = actorId(req, res);
    if (!userId) return;
    const { friendshipId } = req.params;
    if (!friendshipId) return res.status(400).json({ message: 'Missing friendshipId parameter' });

    const friendship = await friendshipService.blockUser(friendshipId, userId);

    const { requesterId, receiverId } = friendship;

    const s1 = connectedUsers.get(requesterId);
    const s2 = connectedUsers.get(receiverId);

    if (s1) io.to(s1).emit('friend:blocked', friendship);
    if (s2) io.to(s2).emit('friend:blocked', friendship);

    return res.status(200).json(friendship);
  } catch (error) {
    return sendError(res, error);
  }
};

export const getPendingRequests = async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const pending = await friendshipService.getPendingRequests(req.user.id);

    return res.status(200).json(pending);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
};

export const getSentRequests = async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const sent = await friendshipService.getSentRequests(req.user.id);

    return res.status(200).json(sent);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
};

export const getAllFriends = async (req: Request, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const friends = await friendshipService.getAllFriends(req.user.id);

    return res.status(200).json(friends);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
};
