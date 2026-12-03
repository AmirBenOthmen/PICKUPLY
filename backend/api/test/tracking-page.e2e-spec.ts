import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

describe('public web tracking page (e2e)', () => {
  let ctx: TestContext;
  let token: string;
  let customerEmail: string;
  let orderId: string;
  let owner: Awaited<ReturnType<typeof userWithToken>>;

  beforeAll(async () => {
    ctx = await createTestApp();
    owner = await userWithToken(ctx);
    const r = await restaurantFixture(ctx, owner.token);
    await ctx.prisma.restaurant.update({
      where: { id: r.restaurantId },
      data: { name: 'Chez <script>alert(1)</script> Ali' },
    });
    const customer = await userWithToken(ctx);
    customerEmail = customer.user.email;
    const order = await ctx
      .api()
      .post('/v1/orders')
      .set(auth(customer.token))
      .send({ branchId: r.branchId, items: [{ productId: r.tea.id, quantity: 1 }] })
      .expect(201);
    token = order.body.tracking.token;
    orderId = order.body.id;
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('renders a server-side page with status, number and no personal data', async () => {
    await ctx
      .api()
      .post(`/v1/staff/orders/${orderId}/transitions`)
      .set(auth(owner.token))
      .send({ to: 'CONFIRMED' })
      .expect(200);
    const res = await ctx
      .api()
      .get(`/t/${token}`)
      .set('Accept-Language', 'fr-FR,fr;q=0.9')
      .expect(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.text).toContain('lang="fr"');
    expect(res.text).toContain('Acceptée');
    expect(res.text).toMatch(/#\d{3}/);
    expect(res.text).toContain(`pickuply://t/${token}`);
    expect(res.text).not.toContain(customerEmail);
    expect(res.text).not.toContain('<script>alert(1)</script>');
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.text).toContain('src="/t-assets/track.js"');
  });

  it('serves Arabic right-to-left and English', async () => {
    const ar = await ctx.api().get(`/t/${token}`).set('Accept-Language', 'ar-TN').expect(200);
    expect(ar.text).toContain('dir="rtl"');
    const en = await ctx.api().get(`/t/${token}`).set('Accept-Language', 'en-US').expect(200);
    expect(en.text).toContain('Accepted');
  });

  it('shows a friendly page for invalid tokens', async () => {
    const res = await ctx
      .api()
      .get(`/t/${token.slice(0, -2)}xx`)
      .expect(404);
    expect(res.text).toContain('n’est pas valide');
    await ctx.api().get('/t/not-a-token').expect(404);
  });

  it('serves the refresh script and hides app links until configured', async () => {
    const js = await ctx.api().get('/t-assets/track.js').expect(200);
    expect(js.headers['content-type']).toContain('application/javascript');
    expect(js.text).toContain('/v1/public/tracking/');
    await ctx.api().get('/.well-known/apple-app-site-association').expect(404);
    await ctx.api().get('/.well-known/assetlinks.json').expect(404);
  });
});
