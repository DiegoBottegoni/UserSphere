import { Request, Response, NextFunction } from 'express';
import { verifyRole } from '@/infrastructure/middleware/roleMiddleware';
import { Role } from '@prisma/client';

describe('verifyRole Middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = {
      user: { role: Role.USER } as any,
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as any;
    next = jest.fn();
  });

  it('should call next if user has allowed role', () => {
    req.user = { role: Role.ADMIN } as any;
    const middleware = verifyRole([Role.ADMIN]);

    middleware(req as Request, res as Response, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('should pass a 403 to the error handler if the role is not allowed', () => {
    req.user = { role: Role.USER } as any;
    const middleware = verifyRole([Role.ADMIN]);

    middleware(req as Request, res as Response, next);

    expect(res.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403, message: 'Forbidden: Insufficient permissions' })
    );
  });

  it('should pass a 401 to the error handler if user is missing', () => {
    req.user = undefined as any;
    const middleware = verifyRole([Role.ADMIN]);

    middleware(req as Request, res as Response, next);

    expect(res.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: 'Unauthorized: User not found in request',
      })
    );
  });

  it('should allow multiple roles', () => {
    req.user = { role: Role.USER } as any;
    const middleware = verifyRole([Role.ADMIN, Role.USER]);

    middleware(req as Request, res as Response, next);

    expect(next).toHaveBeenCalled();
  });
});
