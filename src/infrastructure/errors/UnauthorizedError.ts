import { AppError } from './AppError';

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized. Please authenticate to access this resource.') {
    super(401, 'UNAUTHORIZED', message);
  }
}
