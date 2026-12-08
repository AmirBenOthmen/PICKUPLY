import { z } from 'zod';

const duration = z
  .string()
  .regex(/^\d+[smhd]$/, 'Expected a duration like 15m, 12h or 30d')
  .transform((v) => {
    const n = Number(v.slice(0, -1));
    const unit = v.at(-1) as 's' | 'm' | 'h' | 'd';
    return n * { s: 1, m: 60, h: 3600, d: 86400 }[unit];
  });

const secret = z
  .string()
  .min(32, 'Must be at least 32 characters — generate one, see .env.example')
  .refine((v) => v !== 'CHANGE_ME', 'Placeholder value — generate a real secret');

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

/** Every environment variable the API reads. The app refuses to start if one is invalid. */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** Interface to listen on. 0.0.0.0 = reachable from phones on the same Wi-Fi in development. */
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  JWT_ACCESS_SECRET: secret,
  /** Seconds. */
  JWT_ACCESS_TTL: duration.default(900),
  /** Seconds. */
  REFRESH_TOKEN_TTL: duration.default(2_592_000),
  TRACKING_TOKEN_SECRET: secret,
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  PUBLIC_TRACKING_BASE_URL: z.url().default('http://localhost:3000/t'),
  /** Public origin of this API, used to build URLs of uploaded images. */
  PUBLIC_API_URL: z.url().default('http://localhost:3000'),
  /** Directory for uploaded images (local storage driver). */
  UPLOAD_DIR: z.string().default('uploads'),
  SERVICE_FEE: z.coerce.number().int().min(0).default(0),
  /**
   * Remote ordering from the customer app. Off by default: customers order and pay at the till
   * and follow their order from the table QR code (D-068).
   */
  REMOTE_ORDERING_ENABLED: bool.default(false),
  /**
   * Public demo instance only (D-071): lets the shared-password `@pickuply.dev` demo accounts
   * sign in although NODE_ENV is production. Never enable on a real restaurant deployment.
   */
  ALLOW_DEMO_ACCOUNTS: bool.default(false),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'log', 'debug', 'verbose']).default('log'),
  DEFAULT_LOCALE: z.enum(['fr', 'en', 'ar']).default('fr'),
  DEFAULT_CURRENCY: z.string().length(3).default('TND'),
  PUSH_ENABLED: bool.default(false),
  EXPO_ACCESS_TOKEN: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  SMTP_URL: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  MAIL_FROM: z.string().default('PICKUPLY <no-reply@pickuply.local>'),
  /** Optional — enables iOS Universal Links / Android App Links for tracking URLs. */
  APPLE_TEAM_ID: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  ANDROID_CERT_SHA256: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  REDIS_URL: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
});

/** Extra rules that only apply to production deployments. */
export const productionEnvSchema = envSchema.superRefine((env, ctx) => {
  if (env.NODE_ENV !== 'production') return;
  const issue = (path: string, message: string) => {
    ctx.addIssue({ code: 'custom', path: [path], message });
  };
  if (!env.PUBLIC_API_URL.startsWith('https://'))
    issue('PUBLIC_API_URL', 'Must use https:// in production');
  if (!env.PUBLIC_TRACKING_BASE_URL.startsWith('https://'))
    issue('PUBLIC_TRACKING_BASE_URL', 'Must use https:// in production');
  if (env.CORS_ORIGINS.length === 0)
    issue('CORS_ORIGINS', 'Set the dashboard origin(s) in production');
  if (env.CORS_ORIGINS.some((o) => !o.startsWith('https://')))
    issue('CORS_ORIGINS', 'Origins must use https:// in production');
  if (env.JWT_ACCESS_SECRET === env.TRACKING_TOKEN_SECRET)
    issue('TRACKING_TOKEN_SECRET', 'Must differ from JWT_ACCESS_SECRET');
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = productionEnvSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return result.data;
}
