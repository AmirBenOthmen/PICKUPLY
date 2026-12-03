import { describe, expect, it } from 'vitest';
import type { Env } from '../../config/env.js';
import { AuthService } from './auth.service.js';
import { hashPassword } from './password.js';

const SIGNED_IN = new Error('reached session creation');

async function serviceFor(nodeEnv: Env['NODE_ENV'], email: string) {
  const user = {
    id: 'u1',
    email,
    passwordHash: await hashPassword('Pickuply2026'),
    status: 'ACTIVE',
    deletedAt: null,
  };
  const prisma = {
    user: {
      findUnique: () => Promise.resolve(user),
      // First step after the credential checks: stop here, the guard has been passed.
      update: () => Promise.reject(SIGNED_IN),
    },
  };
  const env = { NODE_ENV: nodeEnv } as Env;
  return new AuthService(prisma as never, {} as never, {} as never, {} as never, env);
}

describe('demo accounts', () => {
  const login = { email: 'owner@pickuply.dev', password: 'Pickuply2026' };
  const client = { ip: '127.0.0.1', userAgent: 'test' };

  it('cannot sign in to a production API', async () => {
    const auth = await serviceFor('production', login.email);
    await expect(auth.login(login, client as never)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('sign in normally in development', async () => {
    const auth = await serviceFor('development', login.email);
    await expect(auth.login(login, client as never)).rejects.toBe(SIGNED_IN);
  });

  it('real accounts are not affected in production', async () => {
    const auth = await serviceFor('production', 'owner@restaurant.tn');
    await expect(
      auth.login({ ...login, email: 'owner@restaurant.tn' }, client as never),
    ).rejects.toBe(SIGNED_IN);
  });
});
