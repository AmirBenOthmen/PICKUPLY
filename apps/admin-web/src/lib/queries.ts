import { api } from '@pickuply/api-client';
import type { Me, OrderView, Page } from '@pickuply/shared-types';
import { REALTIME_NAMESPACE, RealtimeEvent } from '@pickuply/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useSession } from './session';

export interface Branch {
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
  openingHours: { dayOfWeek: number; opensAt: string; closesAt: string }[];
}

export interface ManagedRestaurant {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  phone: string | null;
  email: string | null;
  currency: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED';
  ratingAvg: number;
  ratingCount: number;
  myRole: 'OWNER' | 'MANAGER' | 'STAFF' | 'CASHIER' | 'COOK';
  cuisines: { id: string; slug: string; name: string }[];
  subscription: {
    status: string;
    plan: {
      code: string;
      name: string;
      maxBranches: number | null;
      maxEmployees: number | null;
      features: string[];
    };
  } | null;
  branches: Branch[];
}

export interface Analytics {
  range: { from: string; to: string; previousFrom: string; previousTo: string; timezone: string };
  kpis: Kpis;
  previous: Kpis;
  daily: {
    date: string;
    orders: number;
    completed: number;
    cancelled: number;
    revenue: number;
    avgPrepMinutes: number | null;
  }[];
  topProducts: { productId: string; name: string; quantity: number; revenue: number }[];
  branches: {
    branchId: string;
    name: string;
    orders: number;
    revenue: number;
    cancelled: number;
    avgPrepMinutes: number | null;
  }[];
  hourly: { hour: number; orders: number }[];
}
export interface Kpis {
  orders: number;
  completed: number;
  cancelled: number;
  revenue: number;
  avgOrderValue: number;
  avgPrepMinutes: number | null;
  cancellationRate: number;
  uniqueCustomers: number;
}

export const keys = {
  me: ['me'] as const,
  restaurant: (id: string) => ['restaurant', id] as const,
  analytics: (id: string, from: string, to: string, branchId?: string) =>
    ['analytics', id, from, to, branchId ?? 'all'] as const,
  orders: (id: string, params: object) => ['orders', id, params] as const,
  menu: (id: string) => ['menu', id] as const,
  team: (id: string) => ['team', id] as const,
  promotions: (id: string) => ['promotions', id] as const,
  subscription: (id: string) => ['subscription', id] as const,
};

export const useMe = () =>
  useQuery({
    queryKey: keys.me,
    queryFn: () => api<Me>('/me'),
    enabled: useSession((s) => s.session !== null),
    staleTime: 60_000,
  });

export const useRestaurant = (id: string) =>
  useQuery({
    queryKey: keys.restaurant(id),
    queryFn: () => api<ManagedRestaurant>(`/manage/restaurants/${id}`),
  });

export const useAnalytics = (id: string, from: string, to: string, branchId?: string) =>
  useQuery({
    queryKey: keys.analytics(id, from, to, branchId),
    queryFn: () =>
      api<Analytics>(`/manage/restaurants/${id}/analytics`, { query: { from, to, branchId } }),
  });

export const useRestaurantOrders = (
  id: string,
  params: { status?: string; branchId?: string; q?: string; page: number },
) =>
  useQuery({
    queryKey: keys.orders(id, params),
    queryFn: () =>
      api<Page<OrderView>>(`/manage/restaurants/${id}/orders`, {
        query: { ...params, pageSize: 25 },
      }),
    placeholderData: (prev) => prev,
  });

/**
 * Live dashboard: joins the room of every branch the user can see and refreshes order data on
 * each event (REST stays the source of truth).
 */
export function useLiveBranches(branchIds: string[]): 'live' | 'offline' {
  const qc = useQueryClient();
  const token = useSession((s) => s.session?.accessToken);
  const [state, setState] = useState<'live' | 'offline'>('offline');
  const ids = branchIds.join(',');
  useEffect(() => {
    if (!token || !ids) return;
    const env = import.meta.env as Record<string, string | undefined>;
    const socket = io(`${env.VITE_API_URL ?? window.location.origin}${REALTIME_NAMESPACE}`, {
      transports: ['websocket'],
      auth: { token },
    });
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['analytics'] });
    };
    socket.on('connect', () => {
      setState('live');
      for (const branchId of ids.split(','))
        void socket.emitWithAck(RealtimeEvent.JOIN_BRANCH, { branchId }).catch(() => undefined);
      refresh();
    });
    socket.on('disconnect', () => {
      setState('offline');
    });
    socket.on(RealtimeEvent.ORDER_CREATED, refresh);
    socket.on(RealtimeEvent.ORDER_UPDATED, refresh);
    return () => {
      socket.disconnect();
    };
  }, [ids, token, qc]);
  return state;
}
