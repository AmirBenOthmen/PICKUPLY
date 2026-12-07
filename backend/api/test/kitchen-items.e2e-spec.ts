import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

interface Line {
  id: string;
  productName: string;
  status: string;
}

/** Kitchen progress per order line (D-069) and the printable till ticket. */
describe('kitchen line statuses and till ticket (e2e)', () => {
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

  const sale = async () => {
    const res = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(owner.token))
      .send({
        items: [
          { productId: r.burger.id, quantity: 1, notes: 'sans oignon' },
          { productId: r.tea.id, quantity: 2 },
        ],
      })
      .expect(201);
    return res.body as { id: string; number: string; version: number; items: Line[] };
  };
  const setLine = (orderId: string, itemId: string, to: string, status = 200) =>
    ctx
      .api()
      .post(`/v1/staff/orders/${orderId}/items/${itemId}/status`)
      .set(auth(owner.token))
      .send({ to })
      .expect(status);
  const tracking = async (orderId: string) => {
    const order = await ctx
      .api()
      .get(`/v1/staff/orders/${orderId}`)
      .set(auth(owner.token))
      .expect(200);
    const lookup = await ctx
      .api()
      .get(`/v1/public/branches/${r.branchId}/orders/${String(Number(order.body.number))}`)
      .expect(200);
    return ctx
      .api()
      .get(`/v1/public/tracking/${lookup.body.token as string}`)
      .expect(200);
  };

  it('moves the order with its lines: first line starts it, last line makes it ready', async () => {
    const order = await sale();
    expect(order.items.map((i) => i.status)).toEqual(['PENDING', 'PENDING']);
    const [burger, tea] = order.items as [Line, Line];

    const started = await setLine(order.id, burger.id, 'PREPARING');
    expect(started.body.status).toBe('PREPARING');
    expect(started.body.version).toBeGreaterThan(order.version);

    // The customer sees each line on the tracking page (names only).
    const live = await tracking(order.id);
    expect(live.body.items).toEqual([
      { name: 'Burger', variantName: 'Simple', quantity: 1, status: 'PREPARING' },
      { name: 'Thé', variantName: null, quantity: 2, status: 'PENDING' },
    ]);

    const oneReady = await setLine(order.id, tea.id, 'READY');
    expect(oneReady.body.status).toBe('PREPARING');
    // Double tap: same answer, no error, no extra version.
    const again = await setLine(order.id, tea.id, 'READY');
    expect(again.body.version).toBe(oneReady.body.version);

    const done = await setLine(order.id, burger.id, 'READY');
    expect(done.body.status).toBe('READY');
    expect(done.body.items.map((i: Line) => i.status)).toEqual(['READY', 'READY']);
    expect(done.body.statusHistory.map((h: { to: string }) => h.to)).toEqual([
      'CONFIRMED',
      'PREPARING',
      'READY',
    ]);

    // A ready order is locked: lines cannot go back any more.
    const locked = await setLine(order.id, tea.id, 'PREPARING', 409);
    expect(locked.body.code).toBe('ORDER_ITEM_LOCKED');
  });

  it('lets the cook undo a line and marks every line ready when the whole order is', async () => {
    const order = await sale();
    const [burger, tea] = order.items as [Line, Line];
    await setLine(order.id, burger.id, 'READY');
    const undone = await setLine(order.id, burger.id, 'PREPARING');
    expect(undone.body.items[0].status).toBe('PREPARING');
    expect(undone.body.status).toBe('PREPARING');
    const skip = await setLine(order.id, tea.id, 'PENDING');
    expect(skip.body.items[1].status).toBe('PENDING');

    const ready = await ctx
      .api()
      .post(`/v1/staff/orders/${order.id}/transitions`)
      .set(auth(owner.token))
      .send({ to: 'READY' })
      .expect(200);
    expect(ready.body.items.map((i: Line) => i.status)).toEqual(['READY', 'READY']);
  });

  it('refuses unknown lines, bad statuses and strangers', async () => {
    const order = await sale();
    const other = await sale();
    const res = await setLine(order.id, other.items[0]?.id ?? '', 'READY', 404);
    expect(res.body.code).toBe('ORDER_NOT_FOUND');
    await setLine(order.id, order.items[0]?.id ?? '', 'COMPLETED', 400);
    const stranger = await userWithToken(ctx);
    await ctx
      .api()
      .post(`/v1/staff/orders/${order.id}/items/${order.items[0]?.id ?? ''}/status`)
      .set(auth(stranger.token))
      .send({ to: 'READY' })
      .expect(404);
  });

  it('prints a ticket with the number, the lines, the total and the table QR code', async () => {
    const order = await sale();
    const res = await ctx
      .api()
      .get(`/v1/staff/orders/${order.id}/receipt`)
      .set(auth(owner.token))
      .set('Accept-Language', 'fr-FR')
      .expect(200);
    const html = res.body.html as string;
    expect(html).toContain(`<p class="num">${order.number}</p>`);
    expect(html).toContain('Burger');
    expect(html).toContain('« sans oignon »');
    expect(html).toContain('<svg');
    expect(html).toContain('Payé à la caisse');
    const stranger = await userWithToken(ctx);
    await ctx
      .api()
      .get(`/v1/staff/orders/${order.id}/receipt`)
      .set(auth(stranger.token))
      .expect(404);
  });
});
