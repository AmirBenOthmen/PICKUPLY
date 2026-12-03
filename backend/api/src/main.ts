import 'reflect-metadata';
import { ConsoleLogger, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

async function bootstrap(): Promise<void> {
  // JSON logs in production (one object per line, ready for any log collector).
  const json = process.env.NODE_ENV === 'production';
  Logger.overrideLogger(new ConsoleLogger({ json, colors: !json }));
  const app = await NestFactory.create(AppModule);
  const env = app.get<Env>(ENV);
  const levels = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'] as const;
  app.useLogger(
    new ConsoleLogger({
      json,
      colors: !json,
      logLevels: levels.slice(0, levels.indexOf(env.LOG_LEVEL) + 1),
    }),
  );
  configureApp(app);
  await app.listen(env.PORT, env.HOST);
  Logger.log(
    `PICKUPLY API listening on http://${env.HOST}:${env.PORT} (docs: http://localhost:${env.PORT}/docs)`,
    'Bootstrap',
  );
}

await bootstrap();
