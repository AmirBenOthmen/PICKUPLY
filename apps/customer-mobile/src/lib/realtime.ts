import {
  type OrderRealtimePayload,
  REALTIME_NAMESPACE,
  RealtimeEvent,
} from '@pickuply/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './auth';
import { API_URL } from './config';
import { keys } from './queries';

export type LiveState = 'connecting' | 'live' | 'offline';

/**
 * Follows one order in real time. Events are only signals: on every event and on every
 * (re)connection the order is refetched over REST, so nothing is lost while offline.
 */
export function useLiveOrder(target: {
  orderId?: string;
  trackingToken?: string | null;
}): LiveState {
  const qc = useQueryClient();
  const accessToken = useAuth((s) => s.session?.accessToken);
  const [state, setState] = useState<LiveState>('connecting');
  const { orderId, trackingToken } = target;

  useEffect(() => {
    if (!trackingToken) return;
    const socket = io(`${API_URL}${REALTIME_NAMESPACE}`, {
      transports: ['websocket'],
      auth: accessToken ? { token: accessToken } : {},
      reconnectionDelayMax: 10_000,
    });
    const resync = () => {
      if (orderId) void qc.invalidateQueries({ queryKey: keys.order(orderId) });
      void qc.invalidateQueries({ queryKey: keys.tracking(trackingToken) });
    };
    socket.on('connect', () => {
      setState('live');
      void socket
        .emitWithAck(RealtimeEvent.TRACK_ORDER, { token: trackingToken })
        .catch(() => undefined);
      resync();
    });
    socket.on('disconnect', () => {
      setState('offline');
    });
    socket.on('connect_error', () => {
      setState('offline');
    });
    socket.on(RealtimeEvent.ORDER_UPDATED, (_payload: OrderRealtimePayload) => {
      resync();
      void qc.invalidateQueries({ queryKey: keys.orders });
    });
    return () => {
      socket.disconnect();
    };
  }, [orderId, trackingToken, accessToken, qc]);

  return state;
}
