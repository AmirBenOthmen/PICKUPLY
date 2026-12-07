import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

/** Counter mode (D-068): order and pay at the till, follow the order from the table QR code. */
describe('counter ordering and table QR tracking (e2e)', () => {
  let ctx: TestContext;
  let owner: Awaited<ReturnType<typeof userWithToken>>;
  let r: Awaited<ReturnType<typeof restaurantFixture>>;
  const previous = process.env.REMOTE_ORDERING_ENABLED;

  beforeAll(async () => {
    process.env.REMOTE_ORDERING_ENABLED = 'false';
    ctx = await createTestApp();
    owner = await userWithToken(ctx);
    r = await restaurantFixture(ctx, owner.token);
  });
  afterAll(async () => {
    await ctx.app.close();
    process.env.REMOTE_ORDERING_ENABLED = previous;
  });

  const sale = () => ({ items: [{ productId: r.tea.id, quantity: 2 }] });

  it('publishes that remote ordering is off and refuses app orders', async () => {
    const config = await ctx.api().get('/v1/public/config').expect(200);
    expect(config.body).toEqual({ remoteOrdering: false });
    const customer = await userWithToken(ctx);
    const res = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({ branchId: r.branchId, ...sale() })
      .expect(403);
    expect(res.body.code).toBe('REMOTE_ORDERING_DISABLED');
  });

  it('creates a paid order at the till that goes straight to the kitchen, once per sale', async () => {
    const res = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(owner.token))
      .set('Idempotency-Key', 'sale-0001-abcdef')
      .send({ ...sale(), total: 1 })
      .expect(201);
    expect(res.body).toMatchObject({
      channel: 'COUNTER',
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      total: 5000,
      customer: null,
    });
    expect(res.body.number).toMatch(/^\d{3}$/);
    const retry = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(owner.token))
      .set('Idempotency-Key', 'sale-0001-abcdef')
      .send(sale())
      .expect(201);
    expect(retry.body.id).toBe(res.body.id);

    // Kitchen workflow works without a customer account (no notification, no loyalty).
    for (const to of ['PREPARING', 'READY', 'COMPLETED']) {
      await ctx
        .api()
        .post(`/v1/staff/orders/${res.body.id}/transitions`)
        .set(auth(owner.token))
        .send({ to })
        .expect(200);
    }
  });

  it('refuses the till to people without access to the branch', async () => {
    const stranger = await userWithToken(ctx);
    await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(stranger.token))
      .send(sale())
      // Tenant isolation: other restaurants' branches look like they do not exist.
      .expect(404);
    await ctx.api().post(`/v1/staff/branches/${r.branchId}/orders`).send(sale()).expect(401);
  });

  it('finds today’s order from the ticket number on the table page', async () => {
    const order = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(owner.token))
      .send(sale())
      .expect(201);
    const typed = String(Number(order.body.number)); // "2" for "002"

    const form = await ctx.api().get(`/b/${r.branchId}`).expect(200);
    expect(form.text).toContain('name="n"');

    const lookup = await ctx
      .api()
      .get(`/v1/public/branches/${r.branchId}/orders/${typed}`)
      .expect(200);
    expect(lookup.body.token).toEqual(expect.any(String));

    const redirect = await ctx
      .api()
      .get(`/b/${r.branchId}`)
      .query({ n: `#${typed}` })
      .expect(303);
    const location = String(redirect.headers.location);
    expect(location).toMatch(new RegExp(`^/t/.+[?]b=${r.branchId}$`));
    const page = await ctx.api().get(location).expect(200);
    expect(page.text).toContain(`#${order.body.number}`);
    expect(page.text).toContain('Gardez votre ticket');
    expect(page.text).toContain(`href="/b/${r.branchId}"`);
    expect(page.text).not.toContain('pickuply://');
    // Live alert: opt-in button and the state the page was rendered with.
    expect(page.text).toContain('data-alert');
    expect(page.text).toMatch(/data-state="CONFIRMED:\d+"/);
    expect(page.text).toContain('src="/t-assets/track.js"');
    // Phones open this page over plain http on the LAN in development: no https upgrade.
    expect(String(page.headers['content-security-policy'])).not.toContain(
      'upgrade-insecure-requests',
    );

    for (const to of ['PREPARING', 'READY'])
      await ctx
        .api()
        .post(`/v1/staff/orders/${order.body.id}/transitions`)
        .set(auth(owner.token))
        .send({ to })
        .expect(200);
    const ready = await ctx.api().get(location).expect(200);
    expect(ready.text).toContain('class="card ready" role="alert"');
    expect(ready.text).toContain('Présentez votre ticket au comptoir');
    expect(ready.text).not.toContain('data-alert');
  });

  it('explains unknown and invalid numbers without leaking anything', async () => {
    const unknown = await ctx.api().get(`/b/${r.branchId}`).query({ n: '987' }).expect(404);
    expect(unknown.text).toContain('Aucune commande n° 987');
    const invalid = await ctx.api().get(`/b/${r.branchId}`).query({ n: '<script>' }).expect(400);
    expect(invalid.text).not.toContain('<script>');
    await ctx.api().get(`/v1/public/branches/${r.branchId}/orders/abc`).expect(400);
    await ctx.api().get('/b/not-a-branch').expect(404);
  });

  it('ignores orders of other branches and previous days', async () => {
    const old = await ctx
      .api()
      .post(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(owner.token))
      .send(sale())
      .expect(201);
    await ctx.prisma.order.update({
      where: { id: old.body.id },
      data: { createdAt: new Date(Date.now() - 2 * 86_400_000) },
    });
    await ctx.api().get(`/v1/public/branches/${r.branchId}/orders/${old.body.number}`).expect(404);
    const other = await restaurantFixture(ctx, owner.token);
    await ctx.api().get(`/v1/public/branches/${other.branchId}/orders/001`).expect(404);
  });

  it('serves a printable poster whose QR code points to the table page', async () => {
    const res = await ctx.api().get(`/b/${r.branchId}/poster`).expect(200);
    expect(res.text).toContain('<svg');
    expect(res.text).toContain(`http://localhost:3000/b/${r.branchId}`);
    expect(res.text).toContain('/t-assets/print.js');
    await ctx.api().get('/t-assets/print.js').expect(200);
  });
});
