import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';

export const verifyRole = (allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError('Unauthorized: User not found in request'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Forbidden: Insufficient permissions'));
      return;
    }

    next();
  };
};
