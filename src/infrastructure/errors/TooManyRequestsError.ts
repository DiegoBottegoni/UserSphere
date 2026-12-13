import { AppError } from './AppError';

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests. Please try again later.') {
    super(429, 'TOO_MANY_REQUESTS', message);
  }
}
