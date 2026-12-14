import { AppError } from './AppError';

export class BadRequestError extends AppError {
  constructor(message = 'Bad request. Please check your input and try again.', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}
