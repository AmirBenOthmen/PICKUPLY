import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  PASSWORD,
  type TestContext,
  unique,
  userWithToken,
} from './helpers.js';

describe('auth (e2e)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('registers, reads profile and rejects duplicates', async () => {
    const email = `${unique('reg')}@test.tn`;
    const res = await ctx
      .api()
      .post('/v1/auth/register')
      .send({ email, password: PASSWORD, firstName: 'Amel', lastName: 'B' })
      .expect(201);
    expect(res.body.user).not.toHaveProperty('passwordHash');
    const me = await ctx.api().get('/v1/me').set(auth(res.body.tokens.accessToken)).expect(200);
    expect(me.body.email).toBe(email);
    expect(me.body.loyalty.points).toBe(0);
    const dup = await ctx
      .api()
      .post('/v1/auth/register')
      .send({ email, password: PASSWORD, firstName: 'A', lastName: 'B' })
      .expect(409);
    expect(dup.body.code).toBe('EMAIL_TAKEN');
  });

  it('rejects bad credentials with the same error for unknown emails', async () => {
    const { user } = await userWithToken(ctx);
    const wrong = await ctx
      .api()
      .post('/v1/auth/login')
      .send({ email: user.email, password: 'wrong-pass-1' })
      .expect(401);
    const unknown = await ctx
      .api()
      .post('/v1/auth/login')
      .send({ email: 'nobody@test.tn', password: 'wrong-pass-1' })
      .expect(401);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('rotates refresh tokens and revokes the family on reuse', async () => {
    const { refreshToken } = await userWithToken(ctx);
    const first = await ctx.api().post('/v1/auth/refresh').send({ refreshToken }).expect(200);
    const second = await ctx
      .api()
      .post('/v1/auth/refresh')
      .send({ refreshToken: first.body.refreshToken })
      .expect(200);
    // Reusing an already-rotated token: rejected AND the newest token is revoked too.
    const reuse = await ctx.api().post('/v1/auth/refresh').send({ refreshToken }).expect(401);
    expect(reuse.body.code).toBe('INVALID_REFRESH_TOKEN');
    await ctx
      .api()
      .post('/v1/auth/refresh')
      .send({ refreshToken: second.body.refreshToken })
      .expect(401);
  });

  it('logs out by revoking the session', async () => {
    const { refreshToken } = await userWithToken(ctx);
    await ctx.api().post('/v1/auth/logout').send({ refreshToken }).expect(204);
    await ctx.api().post('/v1/auth/refresh').send({ refreshToken }).expect(401);
  });

  it('resets a password with an emailed code, once', async () => {
    const { user } = await userWithToken(ctx);
    ctx.mail.outbox.length = 0;
    await ctx.api().post('/v1/auth/password/forgot').send({ email: user.email }).expect(202);
    await ctx.api().post('/v1/auth/password/forgot').send({ email: 'ghost@test.tn' }).expect(202);
    expect(ctx.mail.outbox).toHaveLength(1);
    const code = /\n\n(\S+)\n\n/.exec(ctx.mail.outbox[0]?.text ?? '')?.[1] ?? '';
    await ctx
      .api()
      .post('/v1/auth/password/reset')
      .send({ token: code, password: 'brand-new-pass-9' })
      .expect(204);
    await ctx
      .api()
      .post('/v1/auth/password/reset')
      .send({ token: code, password: 'another-pass-9' })
      .expect(400);
    await ctx
      .api()
      .post('/v1/auth/login')
      .send({ email: user.email, password: 'brand-new-pass-9' })
      .expect(200);
  });

  it('blocks suspended users immediately, even with a valid access token', async () => {
    const { user, token } = await userWithToken(ctx);
    await ctx.prisma.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
    await ctx.api().get('/v1/me').set(auth(token)).expect(401);
  });

  it('returns safe validation errors and never leaks internals', async () => {
    const res = await ctx
      .api()
      .post('/v1/auth/register')
      .send({ email: 'x', password: '1' })
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(res.body.requestId).toBeTruthy();
    const notFound = await ctx.api().get('/v1/restaurants/does-not-exist').expect(404);
    expect(JSON.stringify(notFound.body)).not.toMatch(/prisma|stack|select/i);
  });
});
