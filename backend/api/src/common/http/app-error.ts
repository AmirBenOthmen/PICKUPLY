import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorCode } from '@pickuply/shared-types';

/**
 * Domain error with a stable machine-readable `code` that clients can translate.
 * Message is in English for logs/developers; clients show their own localized text.
 */
export class AppError extends HttpException {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, ...(details ? { details } : {}) }, status);
  }
}

/** Entities with a dedicated `<ENTITY>_NOT_FOUND` code (checked against ApiErrorCode). */
export type NotFoundEntity =
  | 'Restaurant'
  | 'Branch'
  | 'Category'
  | 'Product'
  | 'Order'
  | 'Employee'
  | 'User'
  | 'Plan'
  | 'Promotion';

export const notFound = (entity: NotFoundEntity) =>
  new AppError(
    `${entity.toUpperCase() as Uppercase<NotFoundEntity>}_NOT_FOUND`,
    `${entity} not found`,
    HttpStatus.NOT_FOUND,
  );

export const forbidden = (message = 'You do not have access to this resource') =>
  new AppError('FORBIDDEN', message, HttpStatus.FORBIDDEN);

export const conflict = (code: ApiErrorCode, message: string, details?: Record<string, unknown>) =>
  new AppError(code, message, HttpStatus.CONFLICT, details);
