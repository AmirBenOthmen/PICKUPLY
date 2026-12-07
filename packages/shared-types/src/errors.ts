/**
 * Every error `code` the PICKUPLY API can return. Codes are part of the public contract: they are
 * stable, never renamed, and clients translate them (see `errorMessage` in @pickuply/api-client).
 * The `message` field of an API error is English for developers and logs only — never shown.
 */
export const API_ERROR_CODES = [
  // Generic (HTTP status fallbacks, validation, infrastructure)
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'ALREADY_EXISTS',
  'TOO_MANY_REQUESTS',
  'INTERNAL_ERROR',
  'DATABASE_UNAVAILABLE',
  'ERROR',
  // Authentication and accounts
  'INVALID_CREDENTIALS',
  'INVALID_REFRESH_TOKEN',
  'INVALID_RESET_TOKEN',
  'ACCOUNT_SUSPENDED',
  'EMAIL_TAKEN',
  'USER_NOT_FOUND',
  // Restaurants, branches, team, plans
  'RESTAURANT_NOT_FOUND',
  'BRANCH_NOT_FOUND',
  'BRANCH_CLOSED',
  'BRANCH_HAS_ACTIVE_ORDERS',
  'DUPLICATE_SLOT',
  'SLUG_UNAVAILABLE',
  'EMPLOYEE_NOT_FOUND',
  'ALREADY_MEMBER',
  'PLAN_NOT_FOUND',
  'PLAN_LIMIT_BRANCHES',
  'PLAN_LIMIT_EMPLOYEES',
  // Menu and uploads
  'CATEGORY_NOT_FOUND',
  'CATEGORY_NOT_EMPTY',
  'PRODUCT_NOT_FOUND',
  'PRODUCT_UNAVAILABLE',
  'VARIANT_UNAVAILABLE',
  'INVALID_VARIANT',
  'VARIANT_REQUIRED',
  'EXTRA_UNAVAILABLE',
  'INVALID_EXTRA',
  'DUPLICATE_EXTRA',
  'EXTRAS_INVALID',
  'INVALID_UPLOAD',
  'UNSUPPORTED_IMAGE',
  // Promotions
  'PROMOTION_NOT_FOUND',
  'PROMO_INVALID',
  'PROMO_EXPIRED',
  'PROMO_EXHAUSTED',
  'PROMO_ALREADY_USED',
  'PROMO_MIN_SUBTOTAL',
  // Orders, pickup and tracking
  'ORDER_NOT_FOUND',
  'INVALID_TRANSITION',
  'STALE_ORDER',
  'CANNOT_CANCEL',
  'ORDER_NOT_READY',
  'ORDER_NOT_COMPLETED',
  'ORDER_OTHER_BRANCH',
  'ALREADY_PICKED_UP',
  'ALREADY_REVIEWED',
  'INVALID_TRACKING_TOKEN',
  'REMOTE_ORDERING_DISABLED',
  'ORDER_NUMBER_NOT_FOUND',
  'ORDER_ITEM_LOCKED',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Errors produced by the client itself (no response from the API). */
export const CLIENT_ERROR_CODES = ['NETWORK_ERROR'] as const;
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];

export const isApiErrorCode = (code: string): code is ApiErrorCode =>
  (API_ERROR_CODES as readonly string[]).includes(code);
