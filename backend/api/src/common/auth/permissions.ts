import type { MemberRole } from '@pickuply/shared-types';

/**
 * Restaurant-level permissions. Roles map to permission sets here (single source of truth);
 * the backend checks permissions, never role names, so roles can evolve without touching
 * controllers.
 */
export const Permission = {
  RESTAURANT_UPDATE: 'restaurant.update',
  BRANCH_MANAGE: 'branch.manage',
  MENU_MANAGE: 'menu.manage',
  MENU_AVAILABILITY: 'menu.availability',
  EMPLOYEE_MANAGE: 'employee.manage',
  ORDER_VIEW: 'order.view',
  ORDER_MANAGE: 'order.manage',
  ANALYTICS_VIEW: 'analytics.view',
  PROMOTION_MANAGE: 'promotion.manage',
  SUBSCRIPTION_MANAGE: 'subscription.manage',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

const ALL = Object.values(Permission);

export const ROLE_PERMISSIONS: Readonly<Record<MemberRole, readonly Permission[]>> = {
  OWNER: ALL,
  MANAGER: ALL.filter((p) => p !== Permission.SUBSCRIPTION_MANAGE),
  STAFF: [
    Permission.ORDER_VIEW,
    Permission.ORDER_MANAGE,
    Permission.MENU_AVAILABILITY,
    Permission.ANALYTICS_VIEW,
  ],
};

export function roleHas(role: MemberRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Roles that see every branch of the restaurant when they have no explicit assignment. */
export const ALL_BRANCH_ROLES: readonly MemberRole[] = ['OWNER', 'MANAGER'];
