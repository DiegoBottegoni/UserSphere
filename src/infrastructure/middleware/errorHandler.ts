import { NextFunction, Request, Response } from 'express';
import { AppError } from '@/infrastructure/errors/AppError';
import { NotFoundError } from '@/infrastructure/errors/NotFoundError';

type ErrorBody = { code: string; message: string; details?: unknown };
type Resolved = { status: number } & ErrorBody;

const prismaErrors: Record<string, Omit<Resolved, 'details'>> = {
  P1000: { status: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' },
  P1001: {
    status: 503,
    code: 'SERVICE_UNAVAILABLE',
    message: 'Database unavailable. Please try again later.',
  },
  P1002: { status: 503, code: 'SERVICE_UNAVAILABLE', message: 'Database operation timed out.' },
  P2000: { status: 400, code: 'BAD_REQUEST', message: 'A value is too long for its field.' },
  P2002: { status: 409, code: 'CONFLICT', message: 'A record with this value already exists.' },
  P2003: { status: 400, code: 'BAD_REQUEST', message: 'A referenced record does not exist.' },
  P2025: { status: 404, code: 'NOT_FOUND', message: 'Record not found.' },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const resolve = (err: any): Resolved => {
  if (err instanceof AppError) {
    return { status: err.statusCode, code: err.code, message: err.message, details: err.details };
  }

  if (typeof err?.code === 'string' && /^P\d{4}$/.test(err.code)) {
    const known = prismaErrors[err.code];
    if (!known) return { status: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' };
    const fields = err.meta?.target;
    return err.code === 'P2002' && fields ? { ...known, details: { fields } } : known;
  }

  if (err?.type === 'entity.parse.failed') {
    return { status: 400, code: 'INVALID_JSON', message: 'The request body is not valid JSON.' };
  }

  if (err?.type === 'entity.too.large') {
    return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' };
  }

  if (err?.name === 'TokenExpiredError') {
    return { status: 401, code: 'UNAUTHORIZED', message: 'Token expired' };
  }

  if (err?.name === 'JsonWebTokenError') {
    return { status: 401, code: 'UNAUTHORIZED', message: 'Invalid token' };
  }

  return { status: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' };
};

export const notFound = (req: Request, _res: Response, next: NextFunction) => {
  next(new NotFoundError(`Route not found: ${req.method} ${req.path}`));
};

/**
 * Every error leaves the API as { error: { code, message, details? } }.
 */
export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const { status, code, message, details } = resolve(err);

  if (status >= 500) {
    console.error(`${req.method} ${req.originalUrl} failed:`, err);
  }

  const error: ErrorBody = details === undefined ? { code, message } : { code, message, details };
  return res.status(status).json({ error });
};
