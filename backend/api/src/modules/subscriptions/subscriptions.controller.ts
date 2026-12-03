import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { planChangeSchema, type PlanChangeInput } from '@pickuply/validation';
import { AuditService } from '../../common/audit/audit.service.js';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, RequirePlatformRole } from '../../common/auth/decorators.js';
import { Permission } from '../../common/auth/permissions.js';
import { notFound } from '../../common/http/app-error.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * SaaS plans. Online billing is intentionally not wired (no payment provider configured):
 * owners request an upgrade, platform admins apply plan changes.
 */
@ApiTags('manage: subscription')
@ApiBearerAuth()
@Controller()
export class SubscriptionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get('manage/restaurants/:rid/subscription')
  async get(@CurrentUser() user: AuthUser, @Param('rid', uuid()) rid: string) {
    await this.access.forRestaurant(user, rid, Permission.SUBSCRIPTION_MANAGE);
    const [subscription, plans, branches, employees] = await Promise.all([
      this.prisma.subscription.findUnique({
        where: { restaurantId: rid },
        include: { plan: true },
      }),
      this.prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { position: 'asc' },
      }),
      this.prisma.restaurantBranch.count({ where: { restaurantId: rid, deletedAt: null } }),
      this.prisma.restaurantMember.count({ where: { restaurantId: rid, active: true } }),
    ]);
    return { subscription, plans, usage: { branches, employees } };
  }

  @Post('manage/restaurants/:rid/subscription/upgrade-requests')
  @HttpCode(202)
  @ApiZodBody(planChangeSchema)
  async request(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(planChangeSchema)) body: PlanChangeInput,
  ) {
    await this.access.forRestaurant(user, rid, Permission.SUBSCRIPTION_MANAGE);
    const [plan, restaurant, admins] = await Promise.all([
      this.prisma.subscriptionPlan.findUnique({ where: { code: body.planCode } }),
      this.prisma.restaurant.findUniqueOrThrow({ where: { id: rid }, select: { name: true } }),
      this.prisma.user.findMany({
        where: { platformRole: 'SUPER_ADMIN', status: 'ACTIVE', deletedAt: null },
        select: { id: true },
      }),
    ]);
    if (!plan?.isActive) throw notFound('Plan');
    await this.audit.record({
      actorId: user.id,
      action: 'subscription.upgrade_requested',
      entityType: 'Restaurant',
      entityId: rid,
      restaurantId: rid,
      metadata: { planCode: plan.code },
    });
    await Promise.all(
      admins.map((a) =>
        this.notifications.notify({
          userId: a.id,
          type: 'subscription.upgrade_requested',
          title: 'Plan upgrade request',
          body: `${restaurant.name} requested the ${plan.name} plan.`,
          data: { restaurantId: rid, planCode: plan.code },
        }),
      ),
    );
    return { status: 'requested', plan: plan.code };
  }

  @Patch('admin/restaurants/:id/plan')
  @RequirePlatformRole('SUPER_ADMIN')
  @ApiZodBody(planChangeSchema)
  async change(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(planChangeSchema)) body: PlanChangeInput,
  ) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: body.planCode } });
    if (!plan) throw notFound('Plan');
    const sub = await this.prisma.subscription.upsert({
      where: { restaurantId: id },
      create: { restaurantId: id, planId: plan.id, status: 'ACTIVE' },
      update: { planId: plan.id, status: 'ACTIVE', currentPeriodStart: new Date() },
      include: { plan: true },
    });
    await this.audit.record({
      actorId: admin.id,
      action: 'admin.subscription.change',
      entityType: 'Restaurant',
      entityId: id,
      restaurantId: id,
      metadata: { planCode: plan.code },
    });
    return sub;
  }
}
