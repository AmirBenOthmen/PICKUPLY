import type { Env } from './env.js';

/**
 * Expo dev servers (Metro web on 8081, legacy web on 19006) on this computer or the local
 * network — so `expo start --web` and Expo Go debugging work against the API during development.
 */
const DEV_ORIGIN =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):(8081|19006|5173)$/;

/**
 * Allow-list for browser origins. Native apps (Expo Go, store builds) send no Origin header and
 * are not subject to CORS. Production accepts only `CORS_ORIGINS` (https, validated at startup).
 */
export function isAllowedOrigin(
  origin: string | undefined,
  env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>,
): boolean {
  if (!origin) return true;
  if (env.CORS_ORIGINS.includes(origin)) return true;
  return env.NODE_ENV !== 'production' && DEV_ORIGIN.test(origin);
}

/** `origin` option for the `cors` middleware and Socket.IO. */
export const corsOrigin =
  (env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>) =>
  (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    callback(null, isAllowedOrigin(origin, env));
  };
