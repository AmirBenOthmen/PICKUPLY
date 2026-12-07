import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

/** Separate till and kitchen jobs (D-070): what a cashier and a cook may each do. */
describe('cashier and cook roles (e2e)', () => {
  let ctx: TestContext;
  let owner: Awaited<ReturnType<typeof userWithToken>>;
  let cashier: Awaited<ReturnType<typeof userWithToken>>;
  let cook: Awaited<ReturnType<typeof userWithToken>>;
  let r: Awaited<ReturnType<typeof restaurantFixture>>;

  const hire = async (who: typeof cashier, role: 'CASHIER' | 'COOK') =>
    ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(owner.token))
      .send({
        email: who.user.email,
        firstName: 'T',
        lastName: role,
        role,
        branchIds: [r.branchId],
      })
      .expect(201);

  beforeAll(async () => {
    ctx = await createTestApp();
    owner = await userWithToken(ctx);
    r = await restaurantFixture(ctx, owner.token);
    cashier = await userWithToken(ctx);
    cook = await userWithToken(ctx);
    await hire(cashier, 'CASHIER');
    await hire(cook, 'COOK');
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const sell = (token: string, status = 201) =>
    ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(token))
      .send({
        items: [
          { productId: r.tea.id, quantity: 1 },
          { productId: r.burger.id, quantity: 1 },
        ],
      })
      .expect(status);
  const move = (token: string, id: string, to: string, status = 200) =>
    ctx
      .api()
      .post(`/v1/staff/orders/${id}/transitions`)
      .set(auth(token))
      .send({ to })
      .expect(status);

  it('lists the branch with the right role for each job', async () => {
    for (const [who, role] of [
      [cashier, 'CASHIER'],
      [cook, 'COOK'],
    ] as const) {
      const res = await ctx.api().get('/v1/me/branches').set(auth(who.token)).expect(200);
      expect(res.body).toEqual([expect.objectContaining({ id: r.branchId, role })]);
    }
  });

  it('lets the cashier sell, print and hand over, but not cook', async () => {
    const order = (await sell(cashier.token)).body as { id: string; items: { id: string }[] };
    await ctx
      .api()
      .get(`/v1/staff/orders/${order.id}/receipt`)
      .set(auth(cashier.token))
      .expect(200);
    const refused = await move(cashier.token, order.id, 'PREPARING', 403);
    expect(refused.body.code).toBe('FORBIDDEN');
    await ctx
      .api()
      .post(`/v1/staff/orders/${order.id}/items/${order.items[0]?.id ?? ''}/status`)
      .set(auth(cashier.token))
      .send({ to: 'READY' })
      .expect(403);
    await move(cashier.token, order.id, 'CANCELLED', 403);

    // The kitchen prepares it, the till hands it over.
    await move(cook.token, order.id, 'PREPARING');
    await move(cook.token, order.id, 'READY');
    const done = await move(cashier.token, order.id, 'COMPLETED');
    expect(done.body.status).toBe('COMPLETED');
  });

  it('lets the cook run the kitchen and the menu availability, but not the till', async () => {
    await sell(cook.token, 403);
    const order = (await sell(owner.token)).body as { id: string; items: { id: string }[] };
    for (const item of order.items)
      await ctx
        .api()
        .post(`/v1/staff/orders/${order.id}/items/${item.id}/status`)
        .set(auth(cook.token))
        .send({ to: 'READY' })
        .expect(200);
    await move(cook.token, order.id, 'COMPLETED');
    await ctx
      .api()
      .put(`/v1/manage/branches/${r.branchId}/products/${r.tea.id}`)
      .set(auth(cook.token))
      .send({ isAvailable: false })
      .expect(200);
    await ctx.api().get(`/v1/staff/branches/${r.branchId}/stats`).set(auth(cook.token)).expect(403);
    await ctx
      .api()
      .get(`/v1/staff/branches/${r.branchId}/stats`)
      .set(auth(cashier.token))
      .expect(200);
  });

  it('lets managers hire cashiers and cooks, never the other way round', async () => {
    const someone = await userWithToken(ctx);
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(cashier.token))
      .send({ email: someone.user.email, firstName: 'X', lastName: 'Y', role: 'COOK' })
      .expect(403);
  });
});
