import type { Request, Response, NextFunction } from 'express';
import {
  getUserById,
  getAllUsers,
  updateUser,
  deleteUser,
  searchUsers as searchUsersService,
} from '@/features/users/userService';
import { UpdateUserDTO } from '@/domain/users/dto';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { io } from '@/server';
import { connectedUsers } from '@/infrastructure/socket/connectedUsers';
import { clearCookieOptions } from '@/infrastructure/auth/cookies';
import { audienceOf } from '@/features/users/audienceService';

export const getUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!id) throw new BadRequestError('Missing user id');

    const user = await getUserById(id, req.user?.id);
    return res.json(user);
  } catch (err) {
    next(err);
    return;
  }
};

export const getUsers = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await getAllUsers();
    res.json(users);
  } catch (err) {
    next(err);
    return;
  }
};

export const updateExistingUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userIdFromToken = req.user?.id;

    if (!id) throw new BadRequestError('Missing user id');
    if (userIdFromToken !== id)
      throw new ForbiddenError('You are not authorized to update this user');

    const data: UpdateUserDTO = req.body;
    const updatedUser = await updateUser(id, data);

    const { isOnline: _presence, ...visibleUser } = updatedUser;
    const audience = await audienceOf(req.user!, [...connectedUsers.keys()]);
    for (const userId of audience) {
      const socketId = connectedUsers.get(userId);
      if (socketId) io.to(socketId).emit('user:updated', visibleUser);
    }

    return res.json(updatedUser);
  } catch (err) {
    next(err);
    return;
  }
};

export const removeUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userIdFromToken = req.user?.id;

    if (!id) throw new BadRequestError('Missing user id');

    if (userIdFromToken !== id) {
      throw new ForbiddenError('You are not authorized to delete this user');
    }

    await deleteUser(id);
    res.clearCookie('accessToken', clearCookieOptions());
    res.clearCookie('refreshToken', clearCookieOptions());
    return res.status(204).send();
  } catch (err) {
    next(err);
    return;
  }
};

export const searchUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await searchUsersService(String(req.query.q).trim(), req.user!.id);
    return res.json(users);
  } catch (err) {
    next(err);
    return;
  }
};
