/**
 * Demo data safety. The demo seed and its shared password must never reach a real deployment:
 * the seed needs an explicit flag, a non-production environment and a local database, and the API
 * refuses demo-account sign-ins in production.
 */
export const DEMO_EMAIL_DOMAIN = '@pickuply.dev';
export const DEMO_SEED_FLAG = '--demo';

export const isDemoAccount = (email: string) => email.toLowerCase().endsWith(DEMO_EMAIL_DOMAIN);

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** Throws with an explanation unless seeding demo data is clearly safe. */
export function assertDemoSeedAllowed(env: NodeJS.ProcessEnv, argv: readonly string[]): void {
  if (env.NODE_ENV === 'production')
    throw new Error('Refusing to seed demo data: NODE_ENV is "production".');
  if (!argv.includes(DEMO_SEED_FLAG) && env.SEED_DEMO !== 'true')
    throw new Error(
      `Refusing to seed demo data without the explicit ${DEMO_SEED_FLAG} flag ` +
        '(use `pnpm --filter @pickuply/api db:seed`).',
    );
  const url = env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error('DATABASE_URL is not a valid URL.');
  }
  if (!LOCAL_HOSTS.has(host) && env.ALLOW_REMOTE_DEMO_SEED !== 'true')
    throw new Error(
      `Refusing to seed demo data on a non-local database host (${host}). ` +
        'Set ALLOW_REMOTE_DEMO_SEED=true only for a disposable staging database.',
    );
}
