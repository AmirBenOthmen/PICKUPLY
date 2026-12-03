import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  BranchInput,
  CreateRestaurantInput,
  OpeningHoursInput,
  UpdateBranchInput,
  UpdateRestaurantInput,
} from '@pickuply/validation';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service.js';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { Permission } from '../../common/auth/permissions.js';
import { AppError, type NotFoundEntity, notFound } from '../../common/http/app-error.js';
import { slugify } from '../../common/util/slug.js';
import { toHHmm, toMinutes } from '../../domain/opening-hours.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PlanLimitsService } from './plan-limits.service.js';

const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'] as const;

@Injectable()
export class RestaurantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly limits: PlanLimitsService,
  ) {}

  /** Any user can register a restaurant; it stays PENDING_APPROVAL until a platform admin approves it. */
  async create(user: AuthUser, input: CreateRestaurantInput) {
    const slug = await this.uniqueSlug(input.slug ?? slugify(input.name));
    const cuisines = await this.prisma.cuisine.findMany({
      where: { slug: { in: input.cuisineSlugs } },
    });
    const freePlan = await this.prisma.subscriptionPlan.findUnique({ where: { code: 'FREE' } });

    const restaurant = await this.prisma.$transaction(async (tx) => {
      const r = await tx.restaurant.create({
        data: {
          slug,
          name: input.name,
          description: input.description ?? null,
          phone: input.phone ?? null,
          email: input.email ?? null,
          logoUrl: input.logoUrl ?? null,
          coverUrl: input.coverUrl ?? null,
          cuisines: { create: cuisines.map((c) => ({ cuisineId: c.id })) },
          members: { create: { userId: user.id, role: 'OWNER' } },
          menus: { create: { name: 'Menu' } },
          ...(freePlan && { subscription: { create: { planId: freePlan.id, status: 'ACTIVE' } } }),
        },
      });
      await this.audit.record(
        {
          actorId: user.id,
          action: 'restaurant.create',
          entityType: 'Restaurant',
          entityId: r.id,
          restaurantId: r.id,
        },
        tx,
      );
      return r;
    });
    return this.get(user, restaurant.id);
  }

  async get(user: AuthUser, restaurantId: string) {
    const access = await this.access.forRestaurant(user, restaurantId, Permission.ORDER_VIEW);
    const r = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      include: {
        cuisines: { include: { cuisine: true } },
        subscription: { include: { plan: true } },
        branches: {
          where: { deletedAt: null },
          include: { openingHours: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      logoUrl: r.logoUrl,
      coverUrl: r.coverUrl,
      phone: r.phone,
      email: r.email,
      currency: r.currency,
      status: r.status,
      ratingAvg: r.ratingAvg,
      ratingCount: r.ratingCount,
      myRole: access.role,
      cuisines: r.cuisines.map((c) => c.cuisine),
      subscription: r.subscription && {
        status: r.subscription.status,
        currentPeriodEnd: r.subscription.currentPeriodEnd,
        plan: {
          code: r.subscription.plan.code,
          name: r.subscription.plan.name,
          maxBranches: r.subscription.plan.maxBranches,
          maxEmployees: r.subscription.plan.maxEmployees,
          features: r.subscription.plan.features,
        },
      },
      branches: r.branches
        .filter((b) => access.branchIds === null || access.branchIds.includes(b.id))
        .map((b) => this.branchView(b)),
    };
  }

  async update(user: AuthUser, restaurantId: string, input: UpdateRestaurantInput) {
    await this.access.forRestaurant(user, restaurantId, Permission.RESTAURANT_UPDATE);
    const { cuisineSlugs, ...fields } = input;
    await this.prisma.$transaction(async (tx) => {
      await tx.restaurant.update({ where: { id: restaurantId }, data: fields });
      if (cuisineSlugs) {
        const cuisines = await tx.cuisine.findMany({ where: { slug: { in: cuisineSlugs } } });
        await tx.restaurantCuisine.deleteMany({ where: { restaurantId } });
        await tx.restaurantCuisine.createMany({
          data: cuisines.map((c) => ({ restaurantId, cuisineId: c.id })),
        });
      }
      await this.audit.record(
        {
          actorId: user.id,
          action: 'restaurant.update',
          entityType: 'Restaurant',
          entityId: restaurantId,
          restaurantId,
          metadata: { fields: Object.keys(input) },
        },
        tx,
      );
    });
    return this.get(user, restaurantId);
  }

  async listBranches(user: AuthUser, restaurantId: string) {
    return (await this.get(user, restaurantId)).branches;
  }

  async createBranch(user: AuthUser, restaurantId: string, input: BranchInput) {
    await this.access.forRestaurant(user, restaurantId, Permission.BRANCH_MANAGE);
    await this.limits.assertCanAddBranch(restaurantId);
    const branch = await this.prisma.restaurantBranch.create({
      data: {
        ...input,
        postalCode: input.postalCode ?? null,
        phone: input.phone ?? null,
        restaurantId,
      },
      include: { openingHours: true },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'branch.create',
      entityType: 'RestaurantBranch',
      entityId: branch.id,
      restaurantId,
    });
    return this.branchView(branch);
  }

  async updateBranch(user: AuthUser, branchId: string, input: UpdateBranchInput) {
    const access = await this.access.forBranch(user, branchId, Permission.BRANCH_MANAGE);
    const branch = await this.prisma.restaurantBranch.update({
      where: { id: branchId },
      data: input,
      include: { openingHours: true },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'branch.update',
      entityType: 'RestaurantBranch',
      entityId: branchId,
      restaurantId: access.restaurantId,
      metadata: { fields: Object.keys(input) },
    });
    return this.branchView(branch);
  }

  async deleteBranch(user: AuthUser, branchId: string) {
    const access = await this.access.forBranch(user, branchId, Permission.BRANCH_MANAGE);
    const active = await this.prisma.order.count({
      where: { branchId, status: { in: [...ACTIVE_STATUSES] } },
    });
    if (active > 0) {
      throw new AppError(
        'BRANCH_HAS_ACTIVE_ORDERS',
        'Finish or cancel active orders before deleting this branch',
        HttpStatus.CONFLICT,
        { active },
      );
    }
    await this.prisma.restaurantBranch.update({
      where: { id: branchId },
      data: { deletedAt: new Date(), acceptingOrders: false },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'branch.delete',
      entityType: 'RestaurantBranch',
      entityId: branchId,
      restaurantId: access.restaurantId,
    });
  }

  async setOpeningHours(user: AuthUser, branchId: string, input: OpeningHoursInput) {
    await this.access.forBranch(user, branchId, Permission.BRANCH_MANAGE);
    const slots = input.map((s) => ({
      branchId,
      dayOfWeek: s.dayOfWeek,
      opensAt: toMinutes(s.opensAt),
      closesAt: toMinutes(s.closesAt),
    }));
    const keys = new Set(slots.map((s) => `${s.dayOfWeek}:${s.opensAt}`));
    if (keys.size !== slots.length)
      throw new AppError('DUPLICATE_SLOT', 'Two slots start at the same time on the same day');
    await this.prisma.$transaction([
      this.prisma.openingHours.deleteMany({ where: { branchId } }),
      this.prisma.openingHours.createMany({ data: slots }),
    ]);
    const branch = await this.prisma.restaurantBranch.findUniqueOrThrow({
      where: { id: branchId },
      include: { openingHours: true },
    });
    return this.branchView(branch);
  }

  private async uniqueSlug(base: string): Promise<string> {
    const root = base || 'restaurant';
    for (let i = 0; i < 5; i++) {
      const candidate = i === 0 ? root : `${root}-${randomBytes(2).toString('hex')}`;
      const taken = await this.prisma.restaurant.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!taken) return candidate;
    }
    throw new AppError('SLUG_UNAVAILABLE', 'Could not generate a unique slug, please provide one');
  }

  private branchView(b: {
    id: string;
    name: string;
    street: string;
    city: string;
    governorate: string;
    postalCode: string | null;
    country: string;
    latitude: number;
    longitude: number;
    phone: string | null;
    timezone: string;
    basePrepMinutes: number;
    acceptingOrders: boolean;
    openingHours: { dayOfWeek: number; opensAt: number; closesAt: number }[];
  }) {
    return {
      id: b.id,
      name: b.name,
      street: b.street,
      city: b.city,
      governorate: b.governorate,
      postalCode: b.postalCode,
      country: b.country,
      latitude: b.latitude,
      longitude: b.longitude,
      phone: b.phone,
      timezone: b.timezone,
      basePrepMinutes: b.basePrepMinutes,
      acceptingOrders: b.acceptingOrders,
      openingHours: [...b.openingHours]
        .sort((x, y) => x.dayOfWeek - y.dayOfWeek || x.opensAt - y.opensAt)
        .map((h) => ({
          dayOfWeek: h.dayOfWeek,
          opensAt: toHHmm(h.opensAt),
          closesAt: toHHmm(h.closesAt),
        })),
    };
  }
}

export const assertFound = <T>(value: T | null | undefined, entity: NotFoundEntity): T => {
  if (value === null || value === undefined) throw notFound(entity);
  return value;
};
