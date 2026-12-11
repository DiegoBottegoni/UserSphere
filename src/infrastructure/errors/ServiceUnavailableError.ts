import { AppError } from './AppError';

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service unavailable. Please try again later.') {
    super(503, 'SERVICE_UNAVAILABLE', message);
  }
}
