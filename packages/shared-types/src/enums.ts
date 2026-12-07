/**
 * Domain enums shared by every PICKUPLY application.
 * The API test suite asserts that these values match the Prisma enums exactly.
 */
const values = <T extends readonly string[]>(...v: T) => v;

export const OrderStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
export const ORDER_STATUSES = values(
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
);

/** Platform-level role. Restaurant roles are separate (MemberRole). */
export const PlatformRole = {
  USER: 'USER',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;
export type PlatformRole = (typeof PlatformRole)[keyof typeof PlatformRole];
export const PLATFORM_ROLES = values('USER', 'SUPER_ADMIN');

/**
 * Role of a user inside one restaurant. STAFF does both till and kitchen; CASHIER only the till,
 * COOK only the kitchen (D-070).
 */
export const MemberRole = {
  OWNER: 'OWNER',
  MANAGER: 'MANAGER',
  STAFF: 'STAFF',
  CASHIER: 'CASHIER',
  COOK: 'COOK',
} as const;
export type MemberRole = (typeof MemberRole)[keyof typeof MemberRole];
export const MEMBER_ROLES = values('OWNER', 'MANAGER', 'STAFF', 'CASHIER', 'COOK');

export const UserStatus = { ACTIVE: 'ACTIVE', SUSPENDED: 'SUSPENDED' } as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];
export const USER_STATUSES = values('ACTIVE', 'SUSPENDED');

export const RestaurantStatus = {
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type RestaurantStatus = (typeof RestaurantStatus)[keyof typeof RestaurantStatus];
export const RESTAURANT_STATUSES = values('PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED');

/** Where an order was placed: the customer app (remote) or the till (counter, D-068). */
export const OrderChannel = { APP: 'APP', COUNTER: 'COUNTER' } as const;
export type OrderChannel = (typeof OrderChannel)[keyof typeof OrderChannel];
export const ORDER_CHANNELS = values('APP', 'COUNTER');

export const PaymentMethod = { CASH_ON_PICKUP: 'CASH_ON_PICKUP', ONLINE: 'ONLINE' } as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];
export const PAYMENT_METHODS = values('CASH_ON_PICKUP', 'ONLINE');

export const PaymentStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];
export const PAYMENT_STATUSES = values('PENDING', 'PAID', 'FAILED', 'REFUNDED');

export const PromotionType = { PERCENT: 'PERCENT', FIXED: 'FIXED' } as const;
export type PromotionType = (typeof PromotionType)[keyof typeof PromotionType];
export const PROMOTION_TYPES = values('PERCENT', 'FIXED');

export const ActorType = { CUSTOMER: 'CUSTOMER', STAFF: 'STAFF', SYSTEM: 'SYSTEM' } as const;
export type ActorType = (typeof ActorType)[keyof typeof ActorType];
export const ACTOR_TYPES = values('CUSTOMER', 'STAFF', 'SYSTEM');

export const SubscriptionStatus = {
  TRIALING: 'TRIALING',
  ACTIVE: 'ACTIVE',
  PAST_DUE: 'PAST_DUE',
  CANCELLED: 'CANCELLED',
} as const;
export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];
export const SUBSCRIPTION_STATUSES = values('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED');

export const LoyaltyTransactionType = { EARN: 'EARN', REDEEM: 'REDEEM', ADJUST: 'ADJUST' } as const;
export type LoyaltyTransactionType =
  (typeof LoyaltyTransactionType)[keyof typeof LoyaltyTransactionType];
export const LOYALTY_TRANSACTION_TYPES = values('EARN', 'REDEEM', 'ADJUST');

/** Kitchen progress of one order line (D-069). The order status follows the lines. */
export const OrderItemStatus = {
  PENDING: 'PENDING',
  PREPARING: 'PREPARING',
  READY: 'READY',
} as const;
export type OrderItemStatus = (typeof OrderItemStatus)[keyof typeof OrderItemStatus];
export const ORDER_ITEM_STATUSES = values('PENDING', 'PREPARING', 'READY');
