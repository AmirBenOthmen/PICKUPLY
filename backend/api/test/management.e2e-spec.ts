import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

describe('dashboard management APIs (e2e)', () => {
  let ctx: TestContext;
  let owner: Awaited<ReturnType<typeof userWithToken>>;
  let r: Awaited<ReturnType<typeof restaurantFixture>>;

  beforeAll(async () => {
    ctx = await createTestApp();
    owner = await userWithToken(ctx);
    r = await restaurantFixture(ctx, owner.token);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const today = () => new Date().toISOString().slice(0, 10);

  it('computes analytics from completed orders only', async () => {
    const customer = await userWithToken(ctx);
    const items = [{ productId: r.tea.id, quantity: 2 }];
    const a = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({ branchId: r.branchId, items })
      .expect(201);
    const b = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({ branchId: r.branchId, items })
      .expect(201);
    for (const to of ['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED']) {
      await ctx
        .api()
        .post(`/v1/staff/orders/${a.body.id as string}/transitions`)
        .set(auth(owner.token))
        .send({ to })
        .expect(200);
    }
    await ctx
      .api()
      .post(`/v1/staff/orders/${b.body.id as string}/transitions`)
      .set(auth(owner.token))
      .send({ to: 'CANCELLED', reason: 'test' })
      .expect(200);

    const res = await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/analytics`)
      .query({ from: today(), to: today() })
      .set(auth(owner.token))
      .expect(200);
    expect(res.body.kpis).toMatchObject({
      orders: 2,
      completed: 1,
      cancelled: 1,
      revenue: 5000,
      avgOrderValue: 5000,
      cancellationRate: 50,
    });
    expect(res.body.topProducts[0]).toMatchObject({ name: 'Thé', quantity: 2 });
    expect(res.body.daily).toHaveLength(1);
    expect(res.body.branches[0].orders).toBe(2);
    expect(res.body.hourly).toHaveLength(24);

    const staff = await userWithToken(ctx);
    await ctx.prisma.restaurantMember.create({
      data: {
        userId: staff.user.id,
        restaurantId: r.restaurantId,
        role: 'STAFF',
        branches: { create: { branchId: r.branchId } },
      },
    });
    // Staff may see analytics of their branch, but not other restaurants'.
    await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/analytics`)
      .query({ from: today(), to: today() })
      .set(auth(staff.token))
      .expect(200);
    const stranger = await userWithToken(ctx);
    await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/analytics`)
      .query({ from: today(), to: today() })
      .set(auth(stranger.token))
      .expect(404);
    await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/analytics`)
      .query({ from: '2026-12-10', to: '2026-01-01' })
      .set(auth(owner.token))
      .expect(400);

    const orders = await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/orders`)
      .query({ status: 'COMPLETED' })
      .set(auth(owner.token))
      .expect(200);
    expect(orders.body.total).toBe(1);
    await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/orders`)
      .set(auth(stranger.token))
      .expect(404);
  });

  it('manages promotions and keeps used codes for history', async () => {
    const created = await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/promotions`)
      .set(auth(owner.token))
      .send({ code: 'ete-26', title: 'Été', type: 'PERCENT', value: 15 })
      .expect(201);
    expect(created.body.code).toBe('ETE-26');
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/promotions`)
      .set(auth(owner.token))
      .send({ code: 'ETE-26', title: 'Dup', type: 'FIXED', value: 1000 })
      .expect(409);
    const customer = await userWithToken(ctx);
    await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({
        branchId: r.branchId,
        items: [{ productId: r.burger.id, quantity: 1 }],
        promoCode: 'ETE-26',
      })
      .expect(201);
    await ctx
      .api()
      .delete(`/v1/manage/promotions/${created.body.id as string}`)
      .set(auth(owner.token))
      .expect(204);
    const after = await ctx.prisma.promotion.findUnique({ where: { id: created.body.id } });
    expect(after?.isActive).toBe(false);
  });

  it('handles plan upgrade requests and admin plan changes', async () => {
    await ctx.prisma.subscriptionPlan.upsert({
      where: { code: 'PREMIUM' },
      create: { code: 'PREMIUM', name: 'Premium', priceMonthly: 79000, maxBranches: 5 },
      update: {},
    });
    const admin = await userWithToken(ctx, { platformRole: 'SUPER_ADMIN' });
    const sub = await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/subscription`)
      .set(auth(owner.token))
      .expect(200);
    expect(sub.body.subscription.plan.code).toBe('FREE');
    expect(sub.body.usage.branches).toBe(1);
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/subscription/upgrade-requests`)
      .set(auth(owner.token))
      .send({ planCode: 'premium' })
      .expect(202);
    expect(
      await ctx.prisma.notification.count({
        where: { userId: admin.user.id, type: 'subscription.upgrade_requested' },
      }),
    ).toBe(1);
    await ctx
      .api()
      .patch(`/v1/admin/restaurants/${r.restaurantId}/plan`)
      .set(auth(owner.token))
      .send({ planCode: 'PREMIUM' })
      .expect(403);
    const changed = await ctx
      .api()
      .patch(`/v1/admin/restaurants/${r.restaurantId}/plan`)
      .set(auth(admin.token))
      .send({ planCode: 'PREMIUM' })
      .expect(200);
    expect(changed.body.plan.code).toBe('PREMIUM');
  });

  it('accepts real images only and serves them cross-origin', async () => {
    const png = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a8f50000000049454e44ae426082',
      'hex',
    );
    const res = await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/uploads`)
      .set(auth(owner.token))
      .attach('file', png, 'dish.png')
      .expect(201);
    expect(res.body.url).toMatch(/^http:\/\/localhost:3000\/uploads\/[0-9a-f-]{36}\.png$/);
    const path = new URL(res.body.url as string).pathname;
    const served = await ctx.api().get(path).expect(200);
    expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(served.headers['content-type']).toBe('image/png');

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    const bad = await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/uploads`)
      .set(auth(owner.token))
      .attach('file', svg, 'evil.png')
      .expect(415);
    expect(bad.body.code).toBe('UNSUPPORTED_IMAGE');
    const stranger = await userWithToken(ctx);
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/uploads`)
      .set(auth(stranger.token))
      .attach('file', png, 'x.png')
      .expect(404);
  });
});
