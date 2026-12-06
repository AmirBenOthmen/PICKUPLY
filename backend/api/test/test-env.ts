import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * Environment for e2e tests: a dedicated `pickuply_test` database (or TEST_DATABASE_URL),
 * fixed non-secret keys, NODE_ENV=test. Never points at the development database.
 */
export function testEnv(): Record<string, string> & { DATABASE_URL: string } {
  const envFile = resolve(import.meta.dirname, '../.env');
  if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
  const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!base) throw new Error('Set DATABASE_URL or TEST_DATABASE_URL for e2e tests');
  const url = new URL(base);
  if (!process.env.TEST_DATABASE_URL) url.pathname = '/pickuply_test';
  if (!url.pathname.includes('test'))
    throw new Error('Refusing to run e2e tests on a non-test database');
  return {
    NODE_ENV: 'test',
    DATABASE_URL: url.toString(),
    JWT_ACCESS_SECRET: 'e2e-access-secret-not-for-production-000000',
    JWT_ACCESS_TTL: '15m',
    REFRESH_TOKEN_TTL: '30d',
    TRACKING_TOKEN_SECRET: 'e2e-tracking-secret-not-for-production-0000',
    CORS_ORIGINS: 'http://localhost:5173',
    PUBLIC_TRACKING_BASE_URL: 'http://localhost:3000/t',
    SERVICE_FEE: '0',
    // Existing suites cover remote ordering; counter.e2e-spec.ts turns it off (D-050).
    REMOTE_ORDERING_ENABLED: 'true',
    LOG_LEVEL: 'error',
    PUSH_ENABLED: 'false',
    PUBLIC_API_URL: 'http://localhost:3000',
    UPLOAD_DIR: join(tmpdir(), 'pickuply-e2e-uploads'),
  };
}
