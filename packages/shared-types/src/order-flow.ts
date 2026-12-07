import { type OrderItemStatus, OrderStatus } from './enums.js';

/**
 * Allowed order status transitions. The API enforces this table; clients use it to decide
 * which actions to show. CANCELLED and COMPLETED are terminal.
 */
export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.READY,
];

export function isTerminal(status: OrderStatus): boolean {
  return ORDER_TRANSITIONS[status].length === 0;
}

/**
 * Allowed line status changes in the kitchen (D-069). Going back one step is allowed so a cook can
 * undo a wrong tap while the order is still being prepared.
 */
export const ORDER_ITEM_TRANSITIONS: Readonly<Record<OrderItemStatus, readonly OrderItemStatus[]>> =
  {
    PENDING: ['PREPARING', 'READY'],
    PREPARING: ['READY', 'PENDING'],
    READY: ['PREPARING'],
  };

export function canItemTransition(from: OrderItemStatus, to: OrderItemStatus): boolean {
  return ORDER_ITEM_TRANSITIONS[from].includes(to);
}

/** Line statuses can only change while the kitchen works on the order. */
export const ITEM_EDITABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
];

/** Next line status for the cook's one-tap button (READY taps back to PREPARING: undo). */
export const NEXT_ITEM_STATUS: Readonly<Record<OrderItemStatus, OrderItemStatus>> = {
  PENDING: 'PREPARING',
  PREPARING: 'READY',
  READY: 'PREPARING',
};

/**
 * Order status implied by its lines: it starts when the first line starts and is ready when every
 * line is ready. Only moves forward; returns null when the order should keep its status.
 */
export function orderStatusFromItems(
  order: OrderStatus,
  items: readonly OrderItemStatus[],
): OrderStatus | null {
  if (!ITEM_EDITABLE_ORDER_STATUSES.includes(order) || items.length === 0) return null;
  if (items.every((s) => s === 'READY')) return 'READY';
  if (order === 'CONFIRMED' && items.some((s) => s !== 'PENDING')) return 'PREPARING';
  return null;
}
