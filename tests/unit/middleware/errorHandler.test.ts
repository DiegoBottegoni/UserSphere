import { Request, Response, NextFunction } from 'express';
import { errorHandler, notFound } from '@/infrastructure/middleware/errorHandler';
import { AppError } from '@/infrastructure/errors/AppError';
import { BadRequestError } from '@/infrastructure/errors/BadRequestError';
import { ConflictError } from '@/infrastructure/errors/ConflictError';
import { ForbiddenError } from '@/infrastructure/errors/ForbiddenError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';
import { ServiceUnavailableError } from '@/infrastructure/errors/ServiceUnavailableError';
import { UnauthorizedError } from '@/infrastructure/errors/UnauthorizedError';

type MockRes = { status: jest.Mock; json: jest.Mock };

const createMockRes = (): MockRes => {
  const res = {} as MockRes;
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('errorHandler Middleware', () => {
  const req = { method: 'GET', originalUrl: '/api/v1/test', path: '/api/v1/test' } as Request;
  let res: MockRes;
  let next: NextFunction;

  beforeEach(() => {
    res = createMockRes();
    next = jest.fn();
    (console.error as jest.Mock).mockClear();
  });

  const handle = (error: unknown) => errorHandler(error, req, res as unknown as Response, next);

  it.each([
    [new BadRequestError('Invalid type'), 400, 'BAD_REQUEST', 'Invalid type'],
    [new UnauthorizedError('Invalid token'), 401, 'UNAUTHORIZED', 'Invalid token'],
    [new ForbiddenError('Only the owner'), 403, 'FORBIDDEN', 'Only the owner'],
    [new NotFoundError('Post not found'), 404, 'NOT_FOUND', 'Post not found'],
    [new ConflictError('Already exists'), 409, 'CONFLICT', 'Already exists'],
    [
      new ServiceUnavailableError(),
      503,
      'SERVICE_UNAVAILABLE',
      'Service unavailable. Please try again later.',
    ],
  ])('answers %p with its status, code and message', (error, status, code, message) => {
    expect(error).toBeInstanceOf(AppError);

    handle(error);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ error: { code, message } });
  });

  it('includes details when the error carries them', () => {
    handle(new BadRequestError('Invalid input', { fields: { name: 'Required' } }));

    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid input',
        details: { fields: { name: 'Required' } },
      },
    });
  });

  it('answers a unique constraint from Prisma as a conflict with the fields', () => {
    handle({ code: 'P2002', meta: { target: ['email'] } });

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'CONFLICT',
        message: 'A record with this value already exists.',
        details: { fields: ['email'] },
      },
    });
  });

  it('answers a missing record from Prisma as not found', () => {
    handle({ code: 'P2025' });

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'NOT_FOUND', message: 'Record not found.' },
    });
  });

  it('answers malformed JSON as a bad request', () => {
    handle(Object.assign(new SyntaxError('Unexpected token'), { type: 'entity.parse.failed' }));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' },
    });
  });

  it('hides the message of an unexpected error and logs it', () => {
    const error = new Error('connection string leaked here');

    handle(error);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    expect(console.error).toHaveBeenCalledWith('GET /api/v1/test failed:', error);
  });

  it('does not log errors caused by the client', () => {
    handle(new NotFoundError('Post not found'));

    expect(console.error).not.toHaveBeenCalled();
  });

  it('turns an unknown route into a not found error', () => {
    notFound(req, res as unknown as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 404, message: 'Route not found: GET /api/v1/test' })
    );
  });
});
