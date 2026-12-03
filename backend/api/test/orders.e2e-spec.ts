import {
  RealtimeEvent,
  REALTIME_NAMESPACE,
  type OrderRealtimePayload,
} from '@pickuply/shared-types';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

const connect = (url: string, token?: string) =>
  new Promise<Socket>((resolve, reject) => {
    const s = io(`${url}${REALTIME_NAMESPACE}`, {
      transports: ['websocket'],
      auth: token ? { token } : {},
      forceNew: true,
    });
    s.on('connect', () => {
      resolve(s);
    });
    s.on('connect_error', reject);
  });
const next = <T>(s: Socket, event: string) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => {
      reject(new Error(`timeout waiting for ${event}`));
    }, 5000);
    s.once(event, (p: T) => {
      clearTimeout(t);
      resolve(p);
    });
  });

describe('ordering, kitchen workflow, qr pickup and realtime (e2e)', () => {
  let ctx: TestContext;
  let owner: Awaited<ReturnType<typeof userWithToken>>;
  let customer: Awaited<ReturnType<typeof userWithToken>>;
  let r: Awaited<ReturnType<typeof restaurantFixture>>;

  beforeAll(async () => {
    ctx = await createTestApp();
    owner = await userWithToken(ctx);
    customer = await userWithToken(ctx);
    r = await restaurantFixture(ctx, owner.token);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const cart = () => ({
    branchId: r.branchId,
    items: [
      {
        productId: r.burger.id,
        variantId: r.burger.variants[1].id,
        extraIds: [r.burger.extraGroups[0].extras[0].id],
        quantity: 2,
      },
      { productId: r.tea.id, quantity: 1 },
    ],
  });

  it('shows the restaurant publicly with its branch-aware menu', async () => {
    const search = await ctx
      .api()
      .get('/v1/restaurants')
      .query({ lat: 36.8, lng: 10.18, radiusKm: 5 })
      .expect(200);
    expect(search.body.items.some((x: { id: string }) => x.id === r.restaurantId)).toBe(true);
    const menu = await ctx
      .api()
      .get(`/v1/restaurants/${r.restaurantId}/menu`)
      .query({ branchId: r.branchId })
      .expect(200);
    expect(menu.body.categories[0].products).toHaveLength(2);
  });

  it('prices on the server and ignores anything the client claims', async () => {
    const quote = await ctx
      .api()
      .post('/v1/orders/quote')
      .send({ ...cart(), total: 1, price: 1 })
      .expect(200);
    expect(quote.body.subtotal).toBe(2 * (18000 + 6000 + 1500) + 2500);
    expect(quote.body.total).toBe(quote.body.subtotal);
    expect(quote.body.estimate.minutes).toBeGreaterThanOrEqual(12);
    const bad = await ctx
      .api()
      .post('/v1/orders/quote')
      .send({
        branchId: r.branchId,
        items: [
          {
            productId: r.burger.id,
            extraIds: ['00000000-0000-7000-8000-000000000000'],
            quantity: 1,
          },
        ],
      })
      .expect(422);
    expect(bad.body.code).toBe('INVALID_EXTRA');
  });

  it('runs the full lifecycle with realtime updates and secure qr pickup', async () => {
    const kitchen = await connect(ctx.url, owner.token);
    const joined = (await kitchen.emitWithAck(RealtimeEvent.JOIN_BRANCH, {
      branchId: r.branchId,
    })) as { ok: boolean };
    expect(joined.ok).toBe(true);
    const customerSocket = await connect(ctx.url, customer.token);
    const intruder = await connect(ctx.url, customer.token);
    expect(
      (
        (await intruder.emitWithAck(RealtimeEvent.JOIN_BRANCH, { branchId: r.branchId })) as {
          ok: boolean;
        }
      ).ok,
    ).toBe(false);

    // Create (idempotent)
    const created = next<OrderRealtimePayload>(kitchen, RealtimeEvent.ORDER_CREATED);
    const key = `checkout-${Date.now()}`;
    const order = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .set('Idempotency-Key', key)
      .send(cart())
      .expect(201);
    const retry = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .set('Idempotency-Key', key)
      .send(cart())
      .expect(201);
    expect(retry.body.id).toBe(order.body.id);
    expect((await created).orderId).toBe(order.body.id);
    expect(order.body.status).toBe('PENDING');
    expect(order.body.number).toMatch(/^\d{3}$/);
    const { token, url } = order.body.tracking as { token: string; url: string };
    expect(url.endsWith(token)).toBe(true);

    // Public tracking: no personal data, live updates via token.
    const tracked = await ctx.api().get(`/v1/public/tracking/${token}`).expect(200);
    expect(JSON.stringify(tracked.body)).not.toContain(customer.user.email);
    expect(tracked.body).not.toHaveProperty('customer');
    const anon = await connect(ctx.url);
    expect(
      ((await anon.emitWithAck(RealtimeEvent.TRACK_ORDER, { token })) as { ok: boolean }).ok,
    ).toBe(true);
    expect(
      (
        (await anon.emitWithAck(RealtimeEvent.TRACK_ORDER, {
          token: `${token.slice(0, -2)}xx`,
        })) as { ok: boolean }
      ).ok,
    ).toBe(false);
    await ctx
      .api()
      .get(`/v1/public/tracking/${token.slice(0, -2)}xx`)
      .expect(404);

    // Other customers cannot see it; pickup is refused before READY.
    const other = await userWithToken(ctx);
    await ctx
      .api()
      .get(`/v1/orders/${order.body.id as string}`)
      .set(auth(other.token))
      .expect(404);
    const early = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/pickups`)
      .set(auth(owner.token))
      .send({ token })
      .expect(409);
    expect(early.body.code).toBe('ORDER_NOT_READY');

    // Kitchen workflow
    const move = (to: string, extra: object = {}) =>
      ctx
        .api()
        .post(`/v1/staff/orders/${order.body.id as string}/transitions`)
        .set(auth(owner.token))
        .send({ to, ...extra });
    expect((await move('READY')).body.code).toBe('INVALID_TRANSITION');
    const updates = next<OrderRealtimePayload>(customerSocket, RealtimeEvent.ORDER_UPDATED);
    const anonUpdate = next<OrderRealtimePayload>(anon, RealtimeEvent.ORDER_UPDATED);
    const confirmed = await move('CONFIRMED', { expectedVersion: 0 }).expect(200);
    expect((await updates).status).toBe('CONFIRMED');
    expect((await anonUpdate).status).toBe('CONFIRMED');
    // Double tap on "accept" is harmless; a stale version from another device is refused.
    await move('CONFIRMED').expect(200);
    await move('PREPARING', { expectedVersion: 0 }).expect(409);
    await move('PREPARING', { expectedVersion: confirmed.body.version }).expect(200);
    await move('READY').expect(200);

    // Customer can no longer cancel once accepted.
    const cancel = await ctx
      .api()
      .post(`/v1/orders/${order.body.id as string}/cancel`)
      .set(auth(customer.token))
      .send({})
      .expect(409);
    expect(cancel.body.code).toBe('CANNOT_CANCEL');

    // QR pickup: tampered token rejected, valid token completes once.
    await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/pickups`)
      .set(auth(owner.token))
      .send({ token: `${token.slice(0, -2)}xx` })
      .expect(404);
    const picked = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/pickups`)
      .set(auth(owner.token))
      .send({ token: url })
      .expect(200);
    expect(picked.body.status).toBe('COMPLETED');
    expect(picked.body.customer.firstName).toBe('Test');
    expect(picked.body.paymentStatus).toBe('PAID');
    const again = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/pickups`)
      .set(auth(owner.token))
      .send({ token })
      .expect(409);
    expect(again.body.code).toBe('ALREADY_PICKED_UP');

    // Side effects: loyalty, notifications, history, review & rating.
    const me = await ctx.api().get('/v1/me').set(auth(customer.token)).expect(200);
    expect(me.body.loyalty.points).toBe(Math.floor(order.body.total / 1000));
    const notes = await ctx.prisma.notification.findMany({ where: { userId: customer.user.id } });
    expect(notes.map((n) => n.type)).toEqual(
      expect.arrayContaining(['order.confirmed', 'order.ready', 'order.completed']),
    );
    const detail = await ctx
      .api()
      .get(`/v1/orders/${order.body.id as string}`)
      .set(auth(customer.token))
      .expect(200);
    expect(detail.body.statusHistory.map((h: { to: string }) => h.to)).toEqual([
      'PENDING',
      'CONFIRMED',
      'PREPARING',
      'READY',
      'COMPLETED',
    ]);
    await ctx
      .api()
      .post(`/v1/orders/${order.body.id as string}/review`)
      .set(auth(customer.token))
      .send({ rating: 5, comment: 'Top' })
      .expect(201);
    await ctx
      .api()
      .post(`/v1/orders/${order.body.id as string}/review`)
      .set(auth(customer.token))
      .send({ rating: 1 })
      .expect(409);
    const pub = await ctx.api().get(`/v1/restaurants/${r.restaurantId}`).expect(200);
    expect(pub.body.ratingCount).toBe(1);

    const stats = await ctx
      .api()
      .get(`/v1/staff/branches/${r.branchId}/stats`)
      .set(auth(owner.token))
      .expect(200);
    expect(stats.body.completed).toBeGreaterThanOrEqual(1);

    for (const s of [kitchen, customerSocket, intruder, anon]) s.disconnect();
  });

  it('lets customers cancel pending orders and applies promotions', async () => {
    await ctx.prisma.promotion.create({
      data: {
        restaurantId: r.restaurantId,
        code: 'E2E20',
        title: '-20%',
        type: 'PERCENT',
        value: 20,
        maxDiscount: 5000,
        perCustomerLimit: 1,
      },
    });
    const order = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({ ...cart(), promoCode: 'e2e20' })
      .expect(201);
    expect(order.body.discountTotal).toBe(5000);
    const second = await ctx
      .api()
      .post('/v1/orders/quote')
      .set(auth(customer.token))
      .send({ ...cart(), promoCode: 'E2E20' })
      .expect(422);
    expect(second.body.code).toBe('PROMO_ALREADY_USED');
    const cancelled = await ctx
      .api()
      .post(`/v1/orders/${order.body.id as string}/cancel`)
      .set(auth(customer.token))
      .send({ reason: 'Changé d’avis' })
      .expect(200);
    expect(cancelled.body.status).toBe('CANCELLED');
    // Cancelling frees the code again.
    await ctx
      .api()
      .post('/v1/orders/quote')
      .set(auth(customer.token))
      .send({ ...cart(), promoCode: 'E2E20' })
      .expect(200);
  });

  it('refuses orders when the branch is closed or a product is unavailable', async () => {
    await ctx
      .api()
      .put(`/v1/manage/branches/${r.branchId}/products/${r.tea.id as string}`)
      .set(auth(owner.token))
      .send({ isAvailable: false })
      .expect(200);
    const unavailable = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send(cart())
      .expect(422);
    expect(unavailable.body.code).toBe('PRODUCT_UNAVAILABLE');
    await ctx
      .api()
      .patch(`/v1/manage/branches/${r.branchId}`)
      .set(auth(owner.token))
      .send({ acceptingOrders: false })
      .expect(200);
    const closed = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({ branchId: r.branchId, items: [{ productId: r.burger.id, quantity: 1 }] })
      .expect(409);
    expect(closed.body.code).toBe('BRANCH_CLOSED');
  });
});

describe('favorites, notifications and push devices (e2e)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('manages favorites and the notification center', async () => {
    const owner = await userWithToken(ctx);
    const customer = await userWithToken(ctx);
    const r = await restaurantFixture(ctx, owner.token);
    await ctx
      .api()
      .put(`/v1/me/favorites/restaurants/${r.restaurantId}`)
      .set(auth(customer.token))
      .expect(204);
    await ctx
      .api()
      .put(`/v1/me/favorites/restaurants/${r.restaurantId}`)
      .set(auth(customer.token))
      .expect(204);
    await ctx
      .api()
      .put(`/v1/me/favorites/products/${r.tea.id as string}`)
      .set(auth(customer.token))
      .expect(204);
    const fav = await ctx.api().get('/v1/me/favorites').set(auth(customer.token)).expect(200);
    expect(fav.body.restaurants).toHaveLength(1);
    expect(fav.body.products).toHaveLength(1);
    await ctx
      .api()
      .delete(`/v1/me/favorites/restaurants/${r.restaurantId}`)
      .set(auth(customer.token))
      .expect(204);

    await ctx.prisma.notification.create({
      data: { userId: customer.user.id, type: 'test', title: 'Hi', body: 'There' },
    });
    const n = await ctx.api().get('/v1/me/notifications').set(auth(customer.token)).expect(200);
    expect(n.body.unread).toBe(1);
    await ctx.api().post('/v1/me/notifications/read').set(auth(customer.token)).expect(204);
    expect(
      (await ctx.api().get('/v1/me/notifications').set(auth(customer.token))).body.unread,
    ).toBe(0);

    await ctx
      .api()
      .post('/v1/me/push-devices')
      .set(auth(customer.token))
      .send({ token: 'not-a-token', platform: 'ios' })
      .expect(400);
    await ctx
      .api()
      .post('/v1/me/push-devices')
      .set(auth(customer.token))
      .send({ token: 'ExponentPushToken[abc-123]', platform: 'ios' })
      .expect(204);
  });
});
