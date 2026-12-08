import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@db:5432/pickuply',
  JWT_ACCESS_SECRET: 'a'.repeat(48),
  TRACKING_TOKEN_SECRET: 'b'.repeat(48),
};

describe('environment validation', () => {
  it('accepts a minimal development configuration with defaults', () => {
    const env = loadEnv(base);
    expect(env.PORT).toBe(3000);
    expect(env.JWT_ACCESS_TTL).toBe(900);
  });

  it('rejects placeholder and short secrets', () => {
    expect(() => loadEnv({ ...base, JWT_ACCESS_SECRET: 'CHANGE_ME' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('enforces https, CORS and distinct secrets in production', () => {
    const prod = { ...base, NODE_ENV: 'production' };
    expect(() => loadEnv(prod)).toThrow(/PUBLIC_API_URL[\s\S]*CORS_ORIGINS/);
    expect(() =>
      loadEnv({
        ...prod,
        PUBLIC_API_URL: 'https://api.pickuply.tn',
        PUBLIC_TRACKING_BASE_URL: 'https://pickuply.tn/t',
        CORS_ORIGINS: 'https://admin.pickuply.tn',
        TRACKING_TOKEN_SECRET: base.JWT_ACCESS_SECRET,
      }),
    ).toThrow(/TRACKING_TOKEN_SECRET/);
    const ok = loadEnv({
      ...prod,
      PUBLIC_API_URL: 'https://api.pickuply.tn',
      PUBLIC_TRACKING_BASE_URL: 'https://pickuply.tn/t',
      CORS_ORIGINS: 'https://admin.pickuply.tn',
    });
    expect(ok.CORS_ORIGINS).toEqual(['https://admin.pickuply.tn']);
    expect(ok.ALLOW_DEMO_ACCOUNTS).toBe(false);
  });

  it('keeps demo accounts off unless a demo instance opts in (D-071)', () => {
    expect(loadEnv(base).ALLOW_DEMO_ACCOUNTS).toBe(false);
    expect(loadEnv({ ...base, ALLOW_DEMO_ACCOUNTS: 'true' }).ALLOW_DEMO_ACCOUNTS).toBe(true);
    expect(() => loadEnv({ ...base, ALLOW_DEMO_ACCOUNTS: 'yes' })).toThrow(/ALLOW_DEMO_ACCOUNTS/);
  });
});
