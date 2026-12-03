/**
 * Production-safe seed: reference data only (plans, cuisines). No users, no demo content.
 * Run: pnpm --filter @pickuply/api db:seed:reference
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedReferenceData } from './reference-data.js';

const envFile = resolve(import.meta.dirname, '../.env');
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
await seedReferenceData(prisma)
  .then(() => {
    console.warn('Reference data is up to date (plans, cuisines).');
  })
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
