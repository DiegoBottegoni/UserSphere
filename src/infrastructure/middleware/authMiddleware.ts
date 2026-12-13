import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRepositoryPrisma } from '@/infrastructure/users/UserRepositoryPrisma';
import { touchSession } from '@/infrastructure/auth/refreshSession';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { hasExpired } from '@/domain/users/audience';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const repo = new UserRepositoryPrisma();

const readToken = (token: string) => {
  try {
    return jwt.verify(token, JWT_ACCESS_SECRET) as { id: string; sid?: string };
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }
};

export const verifyUserSession = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = req.cookies.accessToken;
    if (!token) throw new UnauthorizedError('Missing access token');

    const decoded = readToken(token);
    const active = await touchSession(decoded.sid);
    if (!active) throw new UnauthorizedError('Invalid or expired access token');

    const user = await repo.findById(decoded.id);
    if (!user) throw new UnauthorizedError('User no longer exists');
    if (hasExpired(user)) throw new UnauthorizedError('Guest session expired');

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};
