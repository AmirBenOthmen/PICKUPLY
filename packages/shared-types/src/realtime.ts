import type { OrderStatus } from './enums.js';

/** Socket.IO namespace and event names shared by the API and clients. */
export const REALTIME_NAMESPACE = '/realtime';

export const RealtimeEvent = {
  /** Server → staff of a branch: a new order arrived. */
  ORDER_CREATED: 'order.created',
  /** Server → customer, staff and tracking page: an order changed. */
  ORDER_UPDATED: 'order.updated',
  /** Client → server: join a branch room (staff) — acknowledged with { ok }. */
  JOIN_BRANCH: 'branch.join',
  /** Client → server: follow an order by tracking token (public page / customer). */
  TRACK_ORDER: 'order.track',
} as const;

export interface OrderRealtimePayload {
  orderId: string;
  branchId: string;
  number: string;
  status: OrderStatus;
  estimatedReadyAt: string | null;
  updatedAt: string;
  /** Monotonic version, lets clients ignore out-of-order events. */
  version: number;
}
