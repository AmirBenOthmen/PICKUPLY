import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Domain error with a stable machine-readable `code` that clients can translate.
 * Message is in English for logs/developers; clients show their own localized text.
 */
export class AppError extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, ...(details ? { details } : {}) }, status);
  }
}

export const notFound = (entity: string) =>
  new AppError(`${entity.toUpperCase()}_NOT_FOUND`, `${entity} not found`, HttpStatus.NOT_FOUND);

export const forbidden = (message = 'You do not have access to this resource') =>
  new AppError('FORBIDDEN', message, HttpStatus.FORBIDDEN);

export const conflict = (code: string, message: string, details?: Record<string, unknown>) =>
  new AppError(code, message, HttpStatus.CONFLICT, details);
