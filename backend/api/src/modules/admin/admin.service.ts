import { Injectable } from '@nestjs/common';
import type { RestaurantStatusInput } from '@pickuply/validation';
import { AuditService } from '../../common/audit/audit.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { forbidden, notFound } from '../../common/http/app-error.js';
import type { Prisma, RestaurantStatus, UserStatus } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

interface Page {
  page: number;
  pageSize: number;
}

/** Platform administration (SUPER_ADMIN only — enforced by the controller guard). */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async stats() {
    const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const [users, restaurants, pending, orders30, revenue30, byStatus] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.restaurant.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.restaurant.count({ where: { deletedAt: null, status: 'PENDING_APPROVAL' } }),
      this.prisma.order.count({ where: { createdAt: { gte: since } } }),
      this.prisma.order.aggregate({
        where: { createdAt: { gte: since }, status: 'COMPLETED' },
        _sum: { total: true },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { createdAt: { gte: since } },
        _count: true,
      }),
    ]);
    return {
      users,
      activeRestaurants: restaurants,
      pendingRestaurants: pending,
      ordersLast30Days: orders30,
      completedRevenueLast30Days: revenue30._sum.total ?? 0,
      ordersByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
    };
  }

  async restaurants(
    query: Page & { status?: RestaurantStatus | undefined; q?: string | undefined },
  ) {
    const where: Prisma.RestaurantWhereInput = {
      deletedAt: null,
      ...(query.status && { status: query.status }),
      ...(query.q && { name: { contains: query.q, mode: 'insensitive' } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.restaurant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          _count: { select: { branches: { where: { deletedAt: null } }, orders: true } },
          subscription: { include: { plan: { select: { code: true, name: true } } } },
          members: {
            where: { role: 'OWNER' },
            take: 1,
            include: { user: { select: { email: true, firstName: true, lastName: true } } },
          },
        },
      }),
      this.prisma.restaurant.count({ where }),
    ]);
    return {
      items: items.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        status: r.status,
        createdAt: r.createdAt,
        branches: r._count.branches,
        orders: r._count.orders,
        plan: r.subscription?.plan ?? null,
        owner: r.members[0]?.user ?? null,
      })),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async setRestaurantStatus(admin: AuthUser, id: string, input: RestaurantStatusInput) {
    const restaurant = await this.prisma.restaurant.findFirst({ where: { id, deletedAt: null } });
    if (!restaurant) throw notFound('Restaurant');
    const updated = await this.prisma.restaurant.update({
      where: { id },
      data: { status: input.status },
    });
    if (input.status === 'SUSPENDED') {
      await this.prisma.restaurantBranch.updateMany({
        where: { restaurantId: id },
        data: { acceptingOrders: false },
      });
    }
    await this.audit.record({
      actorId: admin.id,
      action: `admin.restaurant.${input.status.toLowerCase()}`,
      entityType: 'Restaurant',
      entityId: id,
      restaurantId: id,
      metadata: { from: restaurant.status, reason: input.reason ?? null },
    });
    return { id: updated.id, status: updated.status };
  }

  async users(query: Page & { q?: string | undefined }) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(query.q && {
        OR: [
          { email: { contains: query.q, mode: 'insensitive' } },
          { lastName: { contains: query.q, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          platformRole: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
          _count: { select: { orders: true, memberships: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }

  async setUserStatus(admin: AuthUser, id: string, status: UserStatus) {
    if (id === admin.id) throw forbidden('You cannot change your own status');
    const user = await this.prisma.user.findFirst({ where: { id, deletedAt: null } });
    if (!user) throw notFound('User');
    if (user.platformRole === 'SUPER_ADMIN')
      throw forbidden('Platform administrators cannot be suspended here');
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { status } }),
      // Suspension signs the user out everywhere immediately.
      ...(status === 'SUSPENDED'
        ? [
            this.prisma.refreshToken.updateMany({
              where: { userId: id, revokedAt: null },
              data: { revokedAt: new Date() },
            }),
          ]
        : []),
    ]);
    await this.audit.record({
      actorId: admin.id,
      action: `admin.user.${status.toLowerCase()}`,
      entityType: 'User',
      entityId: id,
    });
    return { id, status };
  }

  plans() {
    return this.prisma.subscriptionPlan.findMany({
      orderBy: { position: 'asc' },
      include: { _count: { select: { subscriptions: true } } },
    });
  }

  async auditLogs(
    query: Page & { restaurantId?: string | undefined; action?: string | undefined },
  ) {
    const where: Prisma.AuditLogWhereInput = {
      ...(query.restaurantId && { restaurantId: query.restaurantId }),
      ...(query.action && { action: { startsWith: query.action } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { actor: { select: { email: true, firstName: true, lastName: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }
}
