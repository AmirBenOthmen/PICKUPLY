import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from './cors.js';

const dev = { NODE_ENV: 'development' as const, CORS_ORIGINS: ['http://localhost:5173'] };
const prod = { NODE_ENV: 'production' as const, CORS_ORIGINS: ['https://admin.pickuply.tn'] };

describe('CORS allow-list', () => {
  it('always accepts native apps (no Origin header)', () => {
    expect(isAllowedOrigin(undefined, prod)).toBe(true);
  });

  it('accepts Expo dev origins on this computer and the local network in development', () => {
    for (const o of [
      'http://localhost:8081',
      'http://127.0.0.1:19006',
      'http://192.168.1.23:8081',
      'http://10.0.0.5:8081',
      'http://172.20.1.2:19006',
      'http://localhost:5173',
    ])
      expect(isAllowedOrigin(o, dev)).toBe(true);
  });

  it('rejects public or unexpected origins in development', () => {
    for (const o of ['http://evil.example:8081', 'http://8.8.8.8:8081', 'http://192.168.1.2:9999'])
      expect(isAllowedOrigin(o, dev)).toBe(false);
  });

  it('accepts only the configured https origins in production', () => {
    expect(isAllowedOrigin('https://admin.pickuply.tn', prod)).toBe(true);
    expect(isAllowedOrigin('http://localhost:8081', prod)).toBe(false);
    expect(isAllowedOrigin('http://192.168.1.23:8081', prod)).toBe(false);
  });
});
