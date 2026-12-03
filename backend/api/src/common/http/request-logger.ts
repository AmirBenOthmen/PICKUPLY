import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const logger = new Logger('HTTP');

/**
 * One access log line per request: method, path (no query string), status, duration, request id.
 * No headers, bodies, tokens or personal data. Health checks are skipped.
 */
export function requestLogger(
  req: Request & { id?: string },
  res: Response,
  next: NextFunction,
): void {
  if (req.path === '/health') {
    next();
    return;
  }
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const line = `${req.method} ${req.path} ${res.statusCode} ${ms.toFixed(1)}ms id=${req.id ?? '-'}`;
    if (res.statusCode >= 500) logger.error(line);
    else if (res.statusCode >= 400) logger.warn(line);
    else logger.log(line);
  });
  next();
}
