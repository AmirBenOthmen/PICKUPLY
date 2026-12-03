import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { paginationSchema, type PaginationQuery } from '@pickuply/validation';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { notFound } from '../../common/http/app-error.js';
import { ApiZodBody, ApiZodQuery } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const pushDeviceSchema = z.object({
  token: z
    .string()
    .regex(/^(ExponentPushToken|ExpoPushToken)\[[\w-]+\]$/, 'Expected an Expo push token'),
  platform: z.enum(['ios', 'android']),
});

/** Customer engagement: favorites, notification center and push devices. */
@ApiTags('me: favorites & notifications')
@ApiBearerAuth()
@Controller('me')
export class EngagementController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('favorites')
  async favorites(@CurrentUser() user: AuthUser) {
    const [restaurants, products] = await Promise.all([
      this.prisma.favoriteRestaurant.findMany({
        where: { userId: user.id, restaurant: { status: 'ACTIVE', deletedAt: null } },
        orderBy: { createdAt: 'desc' },
        include: {
          restaurant: {
            select: {
              id: true,
              slug: true,
              name: true,
              logoUrl: true,
              coverUrl: true,
              ratingAvg: true,
              ratingCount: true,
            },
          },
        },
      }),
      this.prisma.favoriteProduct.findMany({
        where: {
          userId: user.id,
          product: { deletedAt: null, restaurant: { status: 'ACTIVE', deletedAt: null } },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              imageUrl: true,
              price: true,
              restaurant: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);
    return {
      restaurants: restaurants.map((f) => f.restaurant),
      products: products.map((f) => f.product),
    };
  }

  @Put('favorites/restaurants/:id')
  @HttpCode(204)
  async addRestaurant(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    const exists = await this.prisma.restaurant.findFirst({
      where: { id, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    if (!exists) throw notFound('Restaurant');
    await this.prisma.favoriteRestaurant.upsert({
      where: { userId_restaurantId: { userId: user.id, restaurantId: id } },
      create: { userId: user.id, restaurantId: id },
      update: {},
    });
  }

  @Delete('favorites/restaurants/:id')
  @HttpCode(204)
  async removeRestaurant(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    await this.prisma.favoriteRestaurant.deleteMany({
      where: { userId: user.id, restaurantId: id },
    });
  }

  @Put('favorites/products/:id')
  @HttpCode(204)
  async addProduct(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    const exists = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!exists) throw notFound('Product');
    await this.prisma.favoriteProduct.upsert({
      where: { userId_productId: { userId: user.id, productId: id } },
      create: { userId: user.id, productId: id },
      update: {},
    });
  }

  @Delete('favorites/products/:id')
  @HttpCode(204)
  async removeProduct(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    await this.prisma.favoriteProduct.deleteMany({ where: { userId: user.id, productId: id } });
  }

  @Get('notifications')
  @ApiZodQuery(paginationSchema)
  async notifications(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(paginationSchema)) q: PaginationQuery,
  ) {
    const [items, total, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.notification.count({ where: { userId: user.id } }),
      this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return { items, page: q.page, pageSize: q.pageSize, total, unread };
  }

  @Post('notifications/read')
  @HttpCode(204)
  async readAll(@CurrentUser() user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  /** Registers an Expo push token. A token moves to the latest user who signs in on the device. */
  @Post('push-devices')
  @HttpCode(204)
  @ApiZodBody(pushDeviceSchema)
  async registerDevice(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(pushDeviceSchema)) body: z.infer<typeof pushDeviceSchema>,
  ) {
    await this.prisma.pushDevice.upsert({
      where: { token: body.token },
      create: { userId: user.id, token: body.token, platform: body.platform },
      update: { userId: user.id, platform: body.platform, lastSeenAt: new Date() },
    });
  }

  @Delete('push-devices/:token')
  @HttpCode(204)
  async removeDevice(@CurrentUser() user: AuthUser, @Param('token') token: string) {
    await this.prisma.pushDevice.deleteMany({ where: { userId: user.id, token } });
  }
}
