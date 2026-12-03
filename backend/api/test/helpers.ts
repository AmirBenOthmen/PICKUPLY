import 'reflect-metadata';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { MailService } from '../src/modules/mail/mail.service.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export const PASSWORD = 'test-pass-1234';

export interface TestContext {
  app: INestApplication<App>;
  prisma: PrismaService;
  mail: MailService;
  api: () => ReturnType<typeof request>;
  url: string;
}

export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.useLogger(['error']);
  configureApp(app);
  await app.listen(0);
  // Reference data that exists in every real environment (see Phase 7 reference seed).
  await app.get(PrismaService).subscriptionPlan.upsert({
    where: { code: 'FREE' },
    create: { code: 'FREE', name: 'Free', priceMonthly: 0, maxBranches: 1, maxEmployees: 5 },
    update: {},
  });
  const address = (app.getHttpServer() as unknown as Server).address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    app,
    prisma: app.get(PrismaService),
    mail: app.get(MailService),
    api: () => request(app.getHttpServer()),
    url: `http://127.0.0.1:${port}`,
  };
}

let counter = 0;
export const unique = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

/** Creates a user directly and returns an access token obtained through the real login endpoint. */
export async function userWithToken(
  ctx: TestContext,
  opts: { platformRole?: 'USER' | 'SUPER_ADMIN' } = {},
) {
  const email = `${unique('u')}@test.tn`;
  const user = await ctx.prisma.user.create({
    data: {
      email,
      firstName: 'Test',
      lastName: 'User',
      passwordHash: await hashPassword(PASSWORD),
      platformRole: opts.platformRole ?? 'USER',
      loyaltyAccount: { create: {} },
    },
  });
  const res = await ctx
    .api()
    .post('/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return {
    user,
    token: res.body.tokens.accessToken as string,
    refreshToken: res.body.tokens.refreshToken as string,
  };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** An ACTIVE restaurant with one always-open branch, one category and two products. */
export async function restaurantFixture(ctx: TestContext, ownerToken: string) {
  const r = await ctx
    .api()
    .post('/v1/restaurants')
    .set(auth(ownerToken))
    .send({ name: unique('Resto') })
    .expect(201);
  const restaurantId = r.body.id as string;
  await ctx.prisma.restaurant.update({ where: { id: restaurantId }, data: { status: 'ACTIVE' } });
  const b = await ctx
    .api()
    .post(`/v1/manage/restaurants/${restaurantId}/branches`)
    .set(auth(ownerToken))
    .send({
      name: 'Centre',
      street: '1 Rue de Marseille',
      city: 'Tunis',
      governorate: 'Tunis',
      latitude: 36.8,
      longitude: 10.18,
    })
    .expect(201);
  const c = await ctx
    .api()
    .post(`/v1/manage/restaurants/${restaurantId}/categories`)
    .set(auth(ownerToken))
    .send({ name: 'Plats' })
    .expect(201);
  const burger = await ctx
    .api()
    .post(`/v1/manage/restaurants/${restaurantId}/products`)
    .set(auth(ownerToken))
    .send({
      categoryId: c.body.id,
      name: 'Burger',
      price: 18000,
      prepMinutes: 12,
      variants: [
        { name: 'Simple', isDefault: true },
        { name: 'Double', priceDelta: 6000 },
      ],
      extraGroups: [
        {
          name: 'Suppléments',
          minSelect: 0,
          maxSelect: 2,
          extras: [
            { name: 'Cheddar', priceDelta: 1500 },
            { name: 'Oeuf', priceDelta: 1000 },
          ],
        },
      ],
    })
    .expect(201);
  const tea = await ctx
    .api()
    .post(`/v1/manage/restaurants/${restaurantId}/products`)
    .set(auth(ownerToken))
    .send({ categoryId: c.body.id, name: 'Thé', price: 2500 })
    .expect(201);
  return {
    restaurantId,
    branchId: b.body.id as string,
    categoryId: c.body.id as string,
    burger: burger.body,
    tea: tea.body,
  };
}
