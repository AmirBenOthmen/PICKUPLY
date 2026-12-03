import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const env = app.get<Env>(ENV);
  const levels = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'] as const;
  app.useLogger(levels.slice(0, levels.indexOf(env.LOG_LEVEL) + 1));
  configureApp(app);
  await app.listen(env.PORT);
  Logger.log(`PICKUPLY API listening on http://localhost:${env.PORT} (docs: /docs)`, 'Bootstrap');
}

await bootstrap();
