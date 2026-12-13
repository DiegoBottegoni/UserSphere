import { NextFunction, Request, Response } from 'express';
import * as friendshipService from '@/features/friendships/friendshipService';
import { io } from '@/server';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { isGuest } from '@/domain/users/audience';
import { scheduleDemoAccept } from '@/features/demo/demoReplies';

const actorId = (req: Request) => {
  if (!req.user) throw new UnauthorizedError('Unauthorized');
  return req.user.id;
};

const friendshipIdParam = (req: Request) => {
  const { friendshipId } = req.params;
  if (!friendshipId) throw new BadRequestError('Missing friendshipId parameter');
  return friendshipId;
};

export const sendRequest = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const { receiverId } = req.params;

    if (!receiverId) throw new BadRequestError('Missing receiverId parameter');

    const friendship = await friendshipService.sendRequest(userId, receiverId);

    const receiverSocket = connectedUsers.get(receiverId);
    if (receiverSocket) io.to(receiverSocket).emit('friend:request:received', friendship);

    const senderSocket = connectedUsers.get(userId);
    if (senderSocket) io.to(senderSocket).emit('friend:request:sent', friendship);

    if (isGuest(req.user!)) scheduleDemoAccept(io, friendship);

    return res.status(201).json(friendship);
  } catch (error) {
    return next(error);
  }
};

export const acceptRequest = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const friendshipId = friendshipIdParam(req);

    const friendship = await friendshipService.acceptRequest(friendshipId, userId);

    const { requesterId, receiverId } = friendship;

    const s1 = connectedUsers.get(requesterId);
    const s2 = connectedUsers.get(receiverId);

    if (s1) io.to(s1).emit('friend:accepted', friendship);
    if (s2) io.to(s2).emit('friend:accepted', friendship);

    return res.status(200).json(friendship);
  } catch (error) {
    return next(error);
  }
};

export const rejectFriendRequest = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const friendshipId = friendshipIdParam(req);

    const result = await friendshipService.rejectFriendRequest(friendshipId, userId);

    const { requesterId, receiverId } = result;

    const s1 = connectedUsers.get(requesterId);
    const s2 = connectedUsers.get(receiverId);

    if (s1) io.to(s1).emit('friend:rejected', { friendshipId });
    if (s2) io.to(s2).emit('friend:rejected', { friendshipId });

    return res.status(200).json({ message: 'Friendship and messages deleted successfully' });
  } catch (error) {
    return next(error);
  }
};

export const removeContact = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const friendshipId = friendshipIdParam(req);

    const result = await friendshipService.removeContact(friendshipId, userId);
    const notice = { friendshipId };

    const s1 = connectedUsers.get(result.requesterId);
    const s2 = connectedUsers.get(result.receiverId);
    if (s1) io.to(s1).emit('friend:removed', notice);
    if (s2) io.to(s2).emit('friend:removed', notice);

    return res.status(200).json({ message: 'Contact removed' });
  } catch (error) {
    return next(error);
  }
};

export const blockUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = actorId(req);
    const friendshipId = friendshipIdParam(req);

    const friendship = await friendshipService.blockUser(friendshipId, userId);

    const { requesterId, receiverId } = friendship;

    const s1 = connectedUsers.get(requesterId);
    const s2 = connectedUsers.get(receiverId);

    if (s1) io.to(s1).emit('friend:blocked', friendship);
    if (s2) io.to(s2).emit('friend:blocked', friendship);

    return res.status(200).json(friendship);
  } catch (error) {
    return next(error);
  }
};

export const getPendingRequests = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pending = await friendshipService.getPendingRequests(actorId(req));
    return res.status(200).json(pending);
  } catch (error) {
    return next(error);
  }
};

export const getSentRequests = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sent = await friendshipService.getSentRequests(actorId(req));
    return res.status(200).json(sent);
  } catch (error) {
    return next(error);
  }
};

export const getAllFriends = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const friends = await friendshipService.getAllFriends(actorId(req));
    return res.status(200).json(friends);
  } catch (error) {
    return next(error);
  }
};
