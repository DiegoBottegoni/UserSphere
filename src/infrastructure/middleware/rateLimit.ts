import { NextFunction, Request, Response } from 'express';
import { TooManyRequestsError } from '@/infrastructure/errors/TooManyRequestsError';

type Options = { windowMs: number; max: number; message?: string };

// In memory: fine while the API runs as a single process.
const limiters = new Set<Map<string, number[]>>();

export const rateLimit = ({ windowMs, max, message }: Options) => {
  const hits = new Map<string, number[]>();
  limiters.add(hits);

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter(time => now - time < windowMs);

    if (recent.length >= max) {
      const retryAfter = Math.ceil((recent[0]! + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      hits.set(key, recent);
      next(new TooManyRequestsError(message));
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
};

export const clearRateLimits = () => {
  limiters.forEach(hits => hits.clear());
};
