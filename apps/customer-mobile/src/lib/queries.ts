import type {
  Favorites,
  HomeFeed,
  Me,
  Menu,
  NotificationItem,
  OrderSummary,
  OrderView,
  Page,
  Quote,
  RestaurantDetail,
  RestaurantSummary,
  TrackingView,
  PublicConfig,
} from '@pickuply/shared-types';
import type { CreateOrderInput, QuoteOrderInput } from '@pickuply/validation';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useAuth } from './auth';

export const keys = {
  home: ['home'] as const,
  search: (q: object) => ['restaurants', q] as const,
  restaurant: (id: string) => ['restaurant', id] as const,
  menu: (id: string, branchId: string | null) => ['menu', id, branchId] as const,
  orders: ['orders'] as const,
  order: (id: string) => ['order', id] as const,
  tracking: (token: string) => ['tracking', token] as const,
  me: ['me'] as const,
  favorites: ['favorites'] as const,
  notifications: ['notifications'] as const,
};

export const useHome = () =>
  useQuery({ queryKey: keys.home, queryFn: () => api<HomeFeed>('/discover/home') });

export interface SearchParams {
  q?: string;
  cuisine?: string;
  lat?: number;
  lng?: number;
  openNow?: boolean;
  sort?: 'recommended' | 'distance' | 'rating' | 'prepTime';
}
export const useSearch = (params: SearchParams) =>
  useQuery({
    queryKey: keys.search(params),
    queryFn: ({ signal }) =>
      api<Page<RestaurantSummary>>('/restaurants', {
        signal,
        query: { ...params, openNow: params.openNow ? 'true' : undefined, pageSize: 50 },
      }),
    placeholderData: keepPreviousData,
  });

/** Server feature switches; refreshed when the app comes back to the foreground. */
export const usePublicConfig = () =>
  useQuery({
    queryKey: ['public-config'],
    queryFn: () => api<PublicConfig>('/public/config'),
    staleTime: 5 * 60_000,
  });

/**
 * Whether customers may order from the app. False while unknown, so ordering buttons never show
 * when the restaurant takes orders at the till only (D-068).
 */
export const useRemoteOrdering = () => usePublicConfig().data?.remoteOrdering === true;

export const useRestaurant = (idOrSlug: string) =>
  useQuery({
    queryKey: keys.restaurant(idOrSlug),
    queryFn: () => api<RestaurantDetail>(`/restaurants/${idOrSlug}`),
  });

export const useMenu = (restaurantId: string | undefined, branchId: string | null) =>
  useQuery({
    queryKey: keys.menu(restaurantId ?? '', branchId),
    queryFn: () => api<Menu>(`/restaurants/${restaurantId ?? ''}/menu`, { query: { branchId } }),
    enabled: Boolean(restaurantId),
  });

export const useQuote = (input: QuoteOrderInput | null) =>
  useQuery({
    queryKey: ['quote', input],
    queryFn: () => api<Quote>('/orders/quote', { method: 'POST', body: input }),
    enabled: input !== null && input.items.length > 0,
    retry: false,
    placeholderData: keepPreviousData,
  });

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: CreateOrderInput; idempotencyKey: string }) =>
      api<OrderView>('/orders', {
        method: 'POST',
        body: input,
        headers: { 'idempotency-key': idempotencyKey },
      }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

const signedIn = () => useAuth.getState().status === 'signedIn';

export const useOrders = () =>
  useQuery({
    queryKey: keys.orders,
    queryFn: () => api<Page<OrderSummary>>('/orders', { query: { pageSize: 50 } }),
    enabled: useAuth((s) => s.status === 'signedIn'),
  });

export const useOrder = (id: string) =>
  useQuery({
    queryKey: keys.order(id),
    queryFn: () => api<OrderView>(`/orders/${id}`),
    enabled: signedIn(),
  });

export const useTracking = (token: string) =>
  useQuery({
    queryKey: keys.tracking(token),
    queryFn: () => api<TrackingView>(`/public/tracking/${encodeURIComponent(token)}`),
    retry: 1,
  });

export const useMe = () =>
  useQuery({
    queryKey: keys.me,
    queryFn: () => api<Me>('/me'),
    enabled: useAuth((s) => s.status === 'signedIn'),
  });

export const useFavorites = () =>
  useQuery({
    queryKey: keys.favorites,
    queryFn: () => api<Favorites>('/me/favorites'),
    enabled: useAuth((s) => s.status === 'signedIn'),
  });

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id, on }: { kind: 'restaurants' | 'products'; id: string; on: boolean }) =>
      api(`/me/favorites/${kind}/${id}`, { method: on ? 'PUT' : 'DELETE' }),
    // Optimistic: the heart reacts instantly, rolls back on failure.
    onMutate: async ({ kind, id, on }) => {
      await qc.cancelQueries({ queryKey: keys.favorites });
      const previous = qc.getQueryData<Favorites>(keys.favorites);
      if (previous) {
        const list = previous[kind] as { id: string }[];
        qc.setQueryData<Favorites>(keys.favorites, {
          ...previous,
          [kind]: on ? [...list, { id }] : list.filter((x) => x.id !== id),
        });
      }
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous) qc.setQueryData(keys.favorites, context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.favorites }),
  });
}

export const useNotifications = () =>
  useQuery({
    queryKey: keys.notifications,
    queryFn: () =>
      api<Page<NotificationItem> & { unread: number }>('/me/notifications', {
        query: { pageSize: 50 },
      }),
    enabled: useAuth((s) => s.status === 'signedIn'),
  });

export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<OrderView>(`/orders/${id}/cancel`, { method: 'POST', body: {} }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

export function useReview(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: number; comment?: string }) =>
      api(`/orders/${orderId}/review`, { method: 'POST', body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.order(orderId) });
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}
