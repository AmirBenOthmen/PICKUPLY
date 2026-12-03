import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auth,
  createTestApp,
  restaurantFixture,
  type TestContext,
  userWithToken,
} from './helpers.js';

describe('multi-tenant isolation and platform admin (e2e)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('keeps each restaurant private to its own team', async () => {
    const ownerA = await userWithToken(ctx);
    const ownerB = await userWithToken(ctx);
    const a = await restaurantFixture(ctx, ownerA.token);

    await ctx
      .api()
      .get(`/v1/manage/restaurants/${a.restaurantId}`)
      .set(auth(ownerB.token))
      .expect(404);
    await ctx
      .api()
      .patch(`/v1/manage/restaurants/${a.restaurantId}`)
      .set(auth(ownerB.token))
      .send({ name: 'Hijack' })
      .expect(404);
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${a.restaurantId}/products`)
      .set(auth(ownerB.token))
      .send({ categoryId: a.categoryId, name: 'Intrus', price: 1000 })
      .expect(404);
    await ctx
      .api()
      .put(`/v1/manage/products/${a.burger.id as string}`)
      .set(auth(ownerB.token))
      .send({ categoryId: a.categoryId, name: 'X', price: 1 })
      .expect(404);
    await ctx
      .api()
      .get(`/v1/staff/branches/${a.branchId}/orders`)
      .set(auth(ownerB.token))
      .expect(404);
    await ctx
      .api()
      .get(`/v1/manage/restaurants/${a.restaurantId}/employees`)
      .set(auth(ownerB.token))
      .expect(404);
  });

  it('limits staff to their permissions and assigned branches', async () => {
    const owner = await userWithToken(ctx);
    const staff = await userWithToken(ctx);
    const r = await restaurantFixture(ctx, owner.token);
    const second = await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/branches`)
      .set(auth(owner.token))
      .send({
        name: 'Annexe',
        street: '2 Rue',
        city: 'Ariana',
        governorate: 'Ariana',
        latitude: 36.86,
        longitude: 10.19,
      });
    // FREE plan allows one branch; upgrade to test multi-branch access.
    expect(second.status).toBe(402);
    const enterprise = await ctx.prisma.subscriptionPlan.upsert({
      where: { code: 'E2E_UNLIMITED' },
      create: { code: 'E2E_UNLIMITED', name: 'Unlimited', priceMonthly: 0 },
      update: {},
    });
    await ctx.prisma.subscription.upsert({
      where: { restaurantId: r.restaurantId },
      create: { restaurantId: r.restaurantId, planId: enterprise.id },
      update: { planId: enterprise.id },
    });
    const branch2 = await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/branches`)
      .set(auth(owner.token))
      .send({
        name: 'Annexe',
        street: '2 Rue',
        city: 'Ariana',
        governorate: 'Ariana',
        latitude: 36.86,
        longitude: 10.19,
      })
      .expect(201);

    await ctx.prisma.restaurantMember.create({
      data: {
        userId: staff.user.id,
        restaurantId: r.restaurantId,
        role: 'STAFF',
        branches: { create: { branchId: r.branchId } },
      },
    });
    await ctx
      .api()
      .get(`/v1/staff/branches/${r.branchId}/orders`)
      .set(auth(staff.token))
      .expect(200);
    await ctx
      .api()
      .get(`/v1/staff/branches/${branch2.body.id as string}/orders`)
      .set(auth(staff.token))
      .expect(403);
    // Staff can toggle availability but not edit the menu or the team.
    await ctx
      .api()
      .patch(`/v1/manage/products/${r.tea.id as string}/availability`)
      .set(auth(staff.token))
      .send({ isAvailable: false })
      .expect(200);
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/categories`)
      .set(auth(staff.token))
      .send({ name: 'Nope' })
      .expect(403);
    await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(staff.token))
      .expect(403);
    const branches = await ctx.api().get('/v1/me/branches').set(auth(staff.token)).expect(200);
    expect(branches.body.map((b: { id: string }) => b.id)).toEqual([r.branchId]);
  });

  it('hides unapproved restaurants and reserves admin routes to super admins', async () => {
    const owner = await userWithToken(ctx);
    const admin = await userWithToken(ctx, { platformRole: 'SUPER_ADMIN' });
    const created = await ctx
      .api()
      .post('/v1/restaurants')
      .set(auth(owner.token))
      .send({ name: 'Nouveau Spot' })
      .expect(201);
    expect(created.body.status).toBe('PENDING_APPROVAL');
    await ctx
      .api()
      .get(`/v1/restaurants/${created.body.id as string}`)
      .expect(404);

    await ctx.api().get('/v1/admin/stats').set(auth(owner.token)).expect(403);
    await ctx
      .api()
      .patch(`/v1/admin/restaurants/${created.body.id as string}/status`)
      .set(auth(owner.token))
      .send({ status: 'ACTIVE' })
      .expect(403);

    await ctx
      .api()
      .patch(`/v1/admin/restaurants/${created.body.id as string}/status`)
      .set(auth(admin.token))
      .send({ status: 'ACTIVE' })
      .expect(200);
    await ctx
      .api()
      .get(`/v1/restaurants/${created.body.id as string}`)
      .expect(200);
    const logs = await ctx
      .api()
      .get('/v1/admin/audit-logs')
      .query({ restaurantId: created.body.id })
      .set(auth(admin.token))
      .expect(200);
    expect(logs.body.items.map((l: { action: string }) => l.action)).toContain(
      'admin.restaurant.active',
    );
  });

  it('lets managers add staff but not other managers, with invitation codes', async () => {
    const owner = await userWithToken(ctx);
    const r = await restaurantFixture(ctx, owner.token);
    const manager = await userWithToken(ctx);
    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(owner.token))
      .send({ email: manager.user.email, firstName: 'M', lastName: 'G', role: 'MANAGER' })
      .expect(201);

    await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(manager.token))
      .send({ email: 'other.manager@test.tn', firstName: 'O', lastName: 'M', role: 'MANAGER' })
      .expect(403);

    ctx.mail.outbox.length = 0;
    const invited = await ctx
      .api()
      .post(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(manager.token))
      .send({
        email: `new.staff.${Date.now()}@test.tn`,
        firstName: 'Nadia',
        lastName: 'K',
        role: 'STAFF',
        branchIds: [r.branchId],
      })
      .expect(201);
    expect(invited.body.invited).toBe(true);
    const code = /\n\n(\S+)$/.exec(ctx.mail.outbox[0]?.text ?? '')?.[1] ?? '';
    await ctx
      .api()
      .post('/v1/auth/password/reset')
      .send({ token: code, password: 'staff-pass-123' })
      .expect(204);

    const list = await ctx
      .api()
      .get(`/v1/manage/restaurants/${r.restaurantId}/employees`)
      .set(auth(owner.token))
      .expect(200);
    expect(list.body).toHaveLength(3);
    const mgr = list.body.find((m: { role: string }) => m.role === 'MANAGER');
    // Nobody can change their own access; managers cannot edit managers.
    await ctx
      .api()
      .patch(`/v1/manage/employees/${mgr.id as string}`)
      .set(auth(manager.token))
      .send({ active: false })
      .expect(403);
  });
});
