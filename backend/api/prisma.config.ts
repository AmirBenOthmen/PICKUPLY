import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, env } from 'prisma/config';

// Load backend/api/.env when present (local development).
// In CI and production, variables come from the real environment instead.
const envFile = resolve(import.meta.dirname, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts --demo',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
