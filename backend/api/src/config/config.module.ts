import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Global, Module } from '@nestjs/common';
import { loadEnv, type Env } from './env.js';

export const ENV = Symbol('ENV');

/** Loads backend/api/.env when present (development). In production, real env vars are used. */
function readEnv(): Env {
  const file = resolve(import.meta.dirname, '../../.env');
  if (process.env.NODE_ENV !== 'test' && existsSync(file)) {
    process.loadEnvFile(file);
  }
  return loadEnv();
}

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: readEnv }],
  exports: [ENV],
})
export class ConfigModule {}
