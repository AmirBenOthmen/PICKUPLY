import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import express, { type NextFunction, type Request, type Response } from 'express';
import { resolve } from 'node:path';
import helmet from 'helmet';
import { ENV } from './config/config.module.js';
import { corsOrigin } from './config/cors.js';
import type { Env } from './config/env.js';
import { requestLogger } from './common/http/request-logger.js';
import { PickuplyIoAdapter } from './modules/realtime/socket-io.adapter.js';

/** HTTP pipeline shared by main.ts and the e2e tests, so tests exercise the real setup. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  const http = app.getHttpAdapter().getInstance() as { set(key: string, value: unknown): void };
  // Behind one reverse proxy in production: trust X-Forwarded-For for client IPs / rate limits.
  http.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Production is HTTPS only. In development, phones open the table page over plain http on
          // the LAN IP: the browser would upgrade the number form to https:// and hang.
          upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null,
        },
      },
    }),
  );
  app.use((req: Request & { id?: string }, res: Response, next: NextFunction) => {
    const incoming = req.headers['x-request-id'];
    req.id =
      typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    res.setHeader('x-request-id', req.id);
    next();
  });
  if (env.NODE_ENV !== 'test') app.use(requestLogger);
  app.enableCors({
    origin: corsOrigin(env),
    credentials: false,
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'Idempotency-Key',
      'X-Request-Id',
      'Accept-Language',
    ],
    exposedHeaders: ['X-Request-Id'],
  });
  // Uploaded images: public, immutable (random names), never sniffed as HTML/script.
  app.use(
    '/uploads',
    (_req: Request, res: Response, next: NextFunction) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(resolve(env.UPLOAD_DIR), {
      immutable: true,
      maxAge: '365d',
      index: false,
      dotfiles: 'deny',
    }),
  );
  app.useWebSocketAdapter(new PickuplyIoAdapter(app, env));
  app.setGlobalPrefix('v1', {
    exclude: ['health', 't/{*path}', 'b/{*path}', 't-assets/{*path}', '.well-known/{*path}'],
  });
  app.enableShutdownHooks();

  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('PICKUPLY API')
      .setDescription(
        'Food ordering and pickup platform. Money values are integer minor units (TND millimes).',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config), {
      jsonDocumentUrl: 'docs/openapi.json',
    });
  }
}
