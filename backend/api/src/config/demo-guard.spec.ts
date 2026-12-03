import { describe, expect, it } from 'vitest';
import { assertDemoSeedAllowed, isDemoAccount } from './demo-guard.js';

const local = 'postgresql://pickuply:x@localhost:5432/pickuply_dev';

describe('demo data guard', () => {
  it('allows the explicit flag on a local development database', () => {
    expect(() => {
      assertDemoSeedAllowed({ NODE_ENV: 'development', DATABASE_URL: local }, ['--demo']);
    }).not.toThrow();
    expect(() => {
      assertDemoSeedAllowed({ SEED_DEMO: 'true', DATABASE_URL: local }, []);
    }).not.toThrow();
  });

  it('never runs in production, even with the flag', () => {
    expect(() => {
      assertDemoSeedAllowed({ NODE_ENV: 'production', DATABASE_URL: local }, ['--demo']);
    }).toThrow(/production/);
  });

  it('requires the explicit flag', () => {
    expect(() => {
      assertDemoSeedAllowed({ NODE_ENV: 'development', DATABASE_URL: local }, []);
    }).toThrow(/--demo/);
  });

  it('refuses remote database hosts unless explicitly allowed', () => {
    const remote = 'postgresql://u:p@db.example.tn:5432/pickuply';
    expect(() => {
      assertDemoSeedAllowed({ DATABASE_URL: remote }, ['--demo']);
    }).toThrow(/non-local/);
    expect(() => {
      assertDemoSeedAllowed({ DATABASE_URL: remote, ALLOW_REMOTE_DEMO_SEED: 'true' }, ['--demo']);
    }).not.toThrow();
  });

  it('recognizes demo accounts', () => {
    expect(isDemoAccount('Owner@PICKUPLY.dev')).toBe(true);
    expect(isDemoAccount('owner@pickuply.tn')).toBe(false);
  });
});
