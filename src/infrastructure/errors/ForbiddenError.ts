import { AppError } from './AppError';

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', isOperational = true) {
    super(403, message, isOperational);
  }
}
