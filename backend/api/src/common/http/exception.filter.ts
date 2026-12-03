import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorCode } from '@pickuply/shared-types';
import { Prisma } from '../../generated/prisma/client.js';

interface ErrorBody {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
}

const STATUS_CODES: Partial<Record<number, ApiErrorCode>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'TOO_MANY_REQUESTS',
};

/**
 * Converts every error into `{ code, message, details?, requestId }`.
 * Unknown errors are logged server-side and returned as a generic 500 — no stack traces,
 * SQL or internal messages ever reach the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    const [status, body] = this.toResponse(exception, req);
    res.status(status).json({ ...body, requestId: req.id });
  }

  private toResponse(exception: unknown, req: Request): [number, ErrorBody] {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      if (typeof raw === 'object' && 'code' in raw) return [status, raw as ErrorBody];
      const message =
        typeof raw === 'string'
          ? raw
          : typeof (raw as { message?: unknown }).message === 'string'
            ? (raw as { message: string }).message
            : exception.message;
      return [status, { code: STATUS_CODES[status] ?? 'ERROR', message }];
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return [
          HttpStatus.CONFLICT,
          { code: 'ALREADY_EXISTS', message: 'Resource already exists' },
        ];
      }
      if (exception.code === 'P2025') {
        return [HttpStatus.NOT_FOUND, { code: 'NOT_FOUND', message: 'Resource not found' }];
      }
    }
    this.logger.error(
      `${req.method} ${req.path} failed`,
      exception instanceof Error ? exception.stack : String(exception),
    );
    return [
      HttpStatus.INTERNAL_SERVER_ERROR,
      { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    ];
  }
}
