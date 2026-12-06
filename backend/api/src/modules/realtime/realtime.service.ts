import { Injectable } from '@nestjs/common';
import { type OrderRealtimePayload, RealtimeEvent } from '@pickuply/shared-types';
import type { Namespace } from 'socket.io';

export interface RealtimeOrder {
  id: string;
  branchId: string;
  customerId: string | null;
  number: string;
  status: OrderRealtimePayload['status'];
  estimatedReadyAt: Date | null;
  updatedAt: Date;
  version: number;
}

export const rooms = {
  branch: (id: string) => `branch:${id}`,
  order: (id: string) => `order:${id}`,
  user: (id: string) => `user:${id}`,
};

/** Emits order events. Events are notifications only; clients refetch details over REST. */
@Injectable()
export class RealtimeService {
  private server: Namespace | null = null;

  attach(server: Namespace): void {
    this.server = server;
  }

  static payload(order: RealtimeOrder): OrderRealtimePayload {
    return {
      orderId: order.id,
      branchId: order.branchId,
      number: order.number,
      status: order.status,
      estimatedReadyAt: order.estimatedReadyAt?.toISOString() ?? null,
      updatedAt: order.updatedAt.toISOString(),
      version: order.version,
    };
  }

  orderCreated(order: RealtimeOrder): void {
    this.server
      ?.to(rooms.branch(order.branchId))
      .emit(RealtimeEvent.ORDER_CREATED, RealtimeService.payload(order));
  }

  orderUpdated(order: RealtimeOrder): void {
    this.server
      ?.to([
        rooms.branch(order.branchId),
        rooms.order(order.id),
        ...(order.customerId ? [rooms.user(order.customerId)] : []),
      ])
      .emit(RealtimeEvent.ORDER_UPDATED, RealtimeService.payload(order));
  }
}
