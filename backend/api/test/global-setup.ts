import { execSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { testEnv } from './test-env.js';

/** Creates (if needed) and resets the test database, then applies all migrations. */
export default async function setup(): Promise<void> {
  const env = testEnv();
  const target = new URL(env.DATABASE_URL);
  const dbName = target.pathname.slice(1);

  const admin = new URL(target);
  admin.pathname = '/postgres';
  const maintenance = new PrismaClient({
    adapter: new PrismaPg({ connectionString: admin.toString() }),
  });
  const exists = await maintenance.$queryRaw<
    unknown[]
  >`SELECT 1 FROM pg_database WHERE datname = ${dbName}`;
  if (exists.length === 0)
    await maintenance.$executeRawUnsafe(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
  await maintenance.$disconnect();

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await db.$executeRawUnsafe('CREATE SCHEMA public');
  await db.$disconnect();

  execSync('pnpm exec prisma migrate deploy', { env: { ...process.env, ...env }, stdio: 'pipe' });
}
