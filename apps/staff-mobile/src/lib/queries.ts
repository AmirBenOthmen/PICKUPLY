import {
  ACTIVE_ORDER_STATUSES,
  type MemberRole,
  type Menu,
  type OrderItemStatus,
  type OrderStatus,
  type OrderView,
  type Page,
  type Quote,
} from '@pickuply/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Print from 'expo-print';
import { api, ApiError } from './api';
import { toOrderItems, type TillLine } from './till';

export interface StaffBranch {
  id: string;
  name: string;
  city: string;
  role: MemberRole;
  restaurant: { id: string; name: string; logoUrl: string | null };
}

export interface BranchStats {
  date: string;
  totalOrders: number;
  completed: number;
  cancelled: number;
  active: number;
  revenue: number;
  avgPrepMinutes: number | null;
  hourly: { hour: number; count: number }[];
}

export interface StaffMenuCategory {
  id: string;
  name: string;
  products: {
    id: string;
    name: string;
    price: number;
    isAvailable: boolean;
    branchOverrides: { branchId: string; isAvailable: boolean; priceOverride: number | null }[];
  }[];
}

export const keys = {
  branches: ['staff', 'branches'] as const,
  board: (branchId: string) => ['staff', 'board', branchId] as const,
  order: (id: string) => ['staff', 'order', id] as const,
  stats: (branchId: string) => ['staff', 'stats', branchId] as const,
  menu: (restaurantId: string) => ['staff', 'menu', restaurantId] as const,
  tillMenu: (branchId: string) => ['staff', 'till-menu', branchId] as const,
  quote: (branchId: string, lines: TillLine[]) =>
    ['staff', 'quote', branchId, toOrderItems(lines)] as const,
};

export const useMyBranches = () =>
  useQuery({ queryKey: keys.branches, queryFn: () => api<StaffBranch[]>('/me/branches') });

/** Active orders of the branch (oldest first). Polls every 30 s as a safety net behind realtime. */
export const useBoard = (branchId: string) =>
  useQuery({
    queryKey: keys.board(branchId),
    queryFn: () =>
      api<Page<OrderView>>(`/staff/branches/${branchId}/orders`, {
        query: { status: ACTIVE_ORDER_STATUSES.join(','), pageSize: 100 },
      }),
    refetchInterval: 30_000,
  });

export const useStaffOrder = (id: string) =>
  useQuery({ queryKey: keys.order(id), queryFn: () => api<OrderView>(`/staff/orders/${id}`) });

export const useStats = (branchId: string) =>
  useQuery({
    queryKey: keys.stats(branchId),
    queryFn: () => api<BranchStats>(`/staff/branches/${branchId}/stats`),
    refetchInterval: 60_000,
  });

export const useStaffMenu = (restaurantId: string) =>
  useQuery({
    queryKey: keys.menu(restaurantId),
    queryFn: () => api<StaffMenuCategory[]>(`/manage/restaurants/${restaurantId}/menu`),
  });

/**
 * Status change with optimistic UI and version check: the board updates instantly; if another
 * device changed the order first (409), the board is refetched and the error surfaced.
 */
export function useTransition(branchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ order, to, reason }: { order: OrderView; to: OrderStatus; reason?: string }) =>
      api<OrderView>(`/staff/orders/${order.id}/transitions`, {
        method: 'POST',
        body: { to, expectedVersion: order.version, ...(reason ? { reason } : {}) },
      }),
    onMutate: async ({ order, to }) => {
      await qc.cancelQueries({ queryKey: keys.board(branchId) });
      const previous = qc.getQueryData<Page<OrderView>>(keys.board(branchId));
      if (previous) {
        const items = ['COMPLETED', 'CANCELLED'].includes(to)
          ? previous.items.filter((o) => o.id !== order.id)
          : previous.items.map((o) => (o.id === order.id ? { ...o, status: to } : o));
        qc.setQueryData(keys.board(branchId), { ...previous, items });
      }
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(keys.board(branchId), ctx.previous);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.board(branchId) });
      void qc.invalidateQueries({ queryKey: keys.stats(branchId) });
    },
  });
}

export function useBranchAvailability(branchId: string, restaurantId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, isAvailable }: { productId: string; isAvailable: boolean }) =>
      api(`/manage/branches/${branchId}/products/${productId}`, {
        method: 'PUT',
        body: { isAvailable },
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.menu(restaurantId) }),
  });
}

/** Branch menu as customers see it: branch prices, sold-out items, variants and extras. */
export const useTillMenu = (restaurantId: string, branchId: string) =>
  useQuery({
    queryKey: keys.tillMenu(branchId),
    queryFn: () => api<Menu>(`/restaurants/${restaurantId}/menu`, { query: { branchId } }),
    enabled: Boolean(restaurantId && branchId),
    refetchInterval: 60_000,
  });

/** Server-side price of the till cart (the only total ever shown on the cash-in button). */
export const useTillQuote = (branchId: string, lines: TillLine[]) =>
  useQuery({
    queryKey: keys.quote(branchId, lines),
    queryFn: () =>
      api<Quote>('/orders/quote', {
        method: 'POST',
        body: { branchId, items: toOrderItems(lines) },
      }),
    enabled: lines.length > 0,
    placeholderData: (previous) => previous,
  });

/** Cash-in: creates the paid counter order; it appears on the kitchen board at once. */
export function useCounterOrder(branchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lines, saleKey }: { lines: TillLine[]; saleKey: string }) =>
      api<OrderView>(`/staff/branches/${branchId}/orders`, {
        method: 'POST',
        body: { items: toOrderItems(lines) },
        headers: { 'Idempotency-Key': saleKey },
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.board(branchId) });
      void qc.invalidateQueries({ queryKey: keys.stats(branchId) });
    },
  });
}

/**
 * Kitchen progress of one line (D-069). Optimistic on the board and the order screen; the server
 * moves the order itself when the first line starts or the last one is ready.
 */
export function useItemStatus(branchId: string) {
  const qc = useQueryClient();
  const patch = (order: OrderView, itemId: string, to: OrderItemStatus): OrderView => ({
    ...order,
    items: order.items.map((i) => (i.id === itemId ? { ...i, status: to } : i)),
  });
  return useMutation({
    mutationFn: ({
      order,
      itemId,
      to,
    }: {
      order: OrderView;
      itemId: string;
      to: OrderItemStatus;
    }) =>
      api<OrderView>(`/staff/orders/${order.id}/items/${itemId}/status`, {
        method: 'POST',
        body: { to },
      }),
    onMutate: async ({ order, itemId, to }) => {
      await qc.cancelQueries({ queryKey: keys.board(branchId) });
      await qc.cancelQueries({ queryKey: keys.order(order.id) });
      const board = qc.getQueryData<Page<OrderView>>(keys.board(branchId));
      const single = qc.getQueryData<OrderView>(keys.order(order.id));
      if (board)
        qc.setQueryData(keys.board(branchId), {
          ...board,
          items: board.items.map((o) => (o.id === order.id ? patch(o, itemId, to) : o)),
        });
      if (single) qc.setQueryData(keys.order(order.id), patch(single, itemId, to));
      return { board, single };
    },
    onSuccess: (updated) => {
      qc.setQueryData(keys.order(updated.id), updated);
    },
    onError: (_e, { order }, ctx) => {
      if (ctx?.board) qc.setQueryData(keys.board(branchId), ctx.board);
      if (ctx?.single) qc.setQueryData(keys.order(order.id), ctx.single);
    },
    onSettled: (_d, _e, { order }) => {
      void qc.invalidateQueries({ queryKey: keys.board(branchId) });
      void qc.invalidateQueries({ queryKey: keys.order(order.id) });
    },
  });
}

/** Opens the system print dialog with the customer ticket rendered by the server (D-069). */
export function usePrintReceipt() {
  return useMutation({
    mutationFn: async ({ orderId, lang }: { orderId: string; lang: string }) => {
      const { html } = await api<{ html: string }>(`/staff/orders/${orderId}/receipt`, {
        headers: { 'Accept-Language': lang },
      });
      await Print.printAsync({ html });
    },
  });
}

export const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409;
