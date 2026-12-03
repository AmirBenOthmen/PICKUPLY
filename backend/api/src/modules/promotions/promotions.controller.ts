import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { promotionSchema, type PromotionInput } from '@pickuply/validation';
import { AuditService } from '../../common/audit/audit.service.js';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { Permission } from '../../common/auth/permissions.js';
import { notFound } from '../../common/http/app-error.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const data = (p: PromotionInput) => ({
  code: p.code,
  title: p.title,
  description: p.description ?? null,
  type: p.type,
  value: p.value,
  minSubtotal: p.minSubtotal,
  maxDiscount: p.maxDiscount ?? null,
  startsAt: p.startsAt ? new Date(p.startsAt) : null,
  endsAt: p.endsAt ? new Date(p.endsAt) : null,
  usageLimit: p.usageLimit ?? null,
  perCustomerLimit: p.perCustomerLimit ?? null,
  isActive: p.isActive,
});

@ApiTags('manage: promotions')
@ApiBearerAuth()
@Controller('manage')
export class PromotionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  @Get('restaurants/:rid/promotions')
  async list(@CurrentUser() user: AuthUser, @Param('rid', uuid()) rid: string) {
    await this.access.forRestaurant(user, rid, Permission.PROMOTION_MANAGE);
    return this.prisma.promotion.findMany({
      where: { restaurantId: rid },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('restaurants/:rid/promotions')
  @ApiZodBody(promotionSchema)
  async create(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(promotionSchema)) body: PromotionInput,
  ) {
    await this.access.forRestaurant(user, rid, Permission.PROMOTION_MANAGE);
    const promo = await this.prisma.promotion.create({
      data: { ...data(body), restaurantId: rid },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'promotion.create',
      entityType: 'Promotion',
      entityId: promo.id,
      restaurantId: rid,
      metadata: { code: promo.code },
    });
    return promo;
  }

  @Patch('promotions/:id')
  @ApiZodBody(promotionSchema)
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(promotionSchema)) body: PromotionInput,
  ) {
    const promo = await this.prisma.promotion.findUnique({ where: { id } });
    if (!promo) throw notFound('Promotion');
    await this.access.forRestaurant(user, promo.restaurantId, Permission.PROMOTION_MANAGE);
    return this.prisma.promotion.update({ where: { id }, data: data(body) });
  }

  @Delete('promotions/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    const promo = await this.prisma.promotion.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!promo) throw notFound('Promotion');
    await this.access.forRestaurant(user, promo.restaurantId, Permission.PROMOTION_MANAGE);
    // Codes already used on orders are deactivated, not deleted, to keep order history intact.
    if (promo._count.orders > 0)
      await this.prisma.promotion.update({ where: { id }, data: { isActive: false } });
    else await this.prisma.promotion.delete({ where: { id } });
    await this.audit.record({
      actorId: user.id,
      action: 'promotion.delete',
      entityType: 'Promotion',
      entityId: id,
      restaurantId: promo.restaurantId,
    });
  }
}
