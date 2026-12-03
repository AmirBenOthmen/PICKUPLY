import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { forbidden, notFound } from '../http/app-error.js';
import type { AuthUser } from './auth-user.js';
import { ALL_BRANCH_ROLES, type Permission, roleHas } from './permissions.js';
import type { MemberRole } from '@pickuply/shared-types';

export interface RestaurantAccess {
  restaurantId: string;
  memberId: string;
  role: MemberRole;
  /** null = every branch of the restaurant. */
  branchIds: string[] | null;
}

/**
 * Tenant isolation. Every restaurant- or branch-scoped operation goes through this service,
 * which checks membership, active status, role permission and branch assignment against the
 * database. Frontends are never trusted for any of this.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async forRestaurant(
    user: AuthUser,
    restaurantId: string,
    permission: Permission,
  ): Promise<RestaurantAccess> {
    const member = await this.prisma.restaurantMember.findUnique({
      where: { userId_restaurantId: { userId: user.id, restaurantId } },
      include: {
        branches: { select: { branchId: true } },
        restaurant: { select: { deletedAt: true } },
      },
    });
    if (!member || member.restaurant.deletedAt) throw notFound('Restaurant');
    if (!member.active || !roleHas(member.role, permission)) throw forbidden();
    const assigned = member.branches.map((b) => b.branchId);
    return {
      restaurantId,
      memberId: member.id,
      role: member.role,
      branchIds: assigned.length === 0 && ALL_BRANCH_ROLES.includes(member.role) ? null : assigned,
    };
  }

  async forBranch(
    user: AuthUser,
    branchId: string,
    permission: Permission,
  ): Promise<RestaurantAccess & { branchId: string }> {
    const branch = await this.prisma.restaurantBranch.findFirst({
      where: { id: branchId, deletedAt: null },
      select: { restaurantId: true },
    });
    if (!branch) throw notFound('Branch');
    const access = await this.forRestaurant(user, branch.restaurantId, permission);
    if (access.branchIds !== null && !access.branchIds.includes(branchId)) throw forbidden();
    return { ...access, branchId };
  }

  /** Branch ids the user may act on for a permission, across all their restaurants. */
  async accessibleBranches(user: AuthUser, permission: Permission) {
    const members = await this.prisma.restaurantMember.findMany({
      where: { userId: user.id, active: true, restaurant: { deletedAt: null } },
      include: {
        branches: { select: { branchId: true } },
        restaurant: {
          select: {
            id: true,
            name: true,
            logoUrl: true,
            branches: { where: { deletedAt: null }, select: { id: true, name: true, city: true } },
          },
        },
      },
    });
    return members
      .filter((m) => roleHas(m.role, permission))
      .flatMap((m) => {
        const assigned = new Set(m.branches.map((b) => b.branchId));
        const all = assigned.size === 0 && ALL_BRANCH_ROLES.includes(m.role);
        return m.restaurant.branches
          .filter((b) => all || assigned.has(b.id))
          .map((b) => ({
            ...b,
            role: m.role,
            restaurant: {
              id: m.restaurant.id,
              name: m.restaurant.name,
              logoUrl: m.restaurant.logoUrl,
            },
          }));
      });
  }
}
