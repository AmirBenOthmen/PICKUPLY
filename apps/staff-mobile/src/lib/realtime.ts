import {
  type OrderRealtimePayload,
  REALTIME_NAMESPACE,
  RealtimeEvent,
} from '@pickuply/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './auth';
import { API_URL } from './config';
import { keys } from './queries';

export type LiveState = 'connecting' | 'live' | 'offline' | 'forbidden';

/**
 * Joins the branch room. Every event and every reconnection triggers a REST refetch, so orders
 * created while the tablet was offline are never missed.
 */
export function useBranchLive(
  branchId: string | null,
  onNewOrder: (p: OrderRealtimePayload) => void,
): LiveState {
  const qc = useQueryClient();
  const token = useAuth((s) => s.session?.accessToken);
  const [state, setState] = useState<LiveState>('connecting');
  const onNew = useRef(onNewOrder);
  onNew.current = onNewOrder;

  useEffect(() => {
    if (!branchId || !token) return;
    const socket = io(`${API_URL}${REALTIME_NAMESPACE}`, {
      transports: ['websocket'],
      auth: { token },
      reconnectionDelayMax: 10_000,
    });
    const resync = () => {
      void qc.invalidateQueries({ queryKey: keys.board(branchId) });
      void qc.invalidateQueries({ queryKey: keys.stats(branchId) });
    };
    socket.on('connect', () => {
      void socket
        .emitWithAck(RealtimeEvent.JOIN_BRANCH, { branchId })
        .then((ack: { ok: boolean }) => {
          setState(ack.ok ? 'live' : 'forbidden');
        })
        .catch(() => {
          setState('offline');
        });
      resync();
    });
    socket.on('disconnect', () => {
      setState('offline');
    });
    socket.on('connect_error', () => {
      setState('offline');
    });
    socket.on(RealtimeEvent.ORDER_CREATED, (payload: OrderRealtimePayload) => {
      onNew.current(payload);
      resync();
    });
    socket.on(RealtimeEvent.ORDER_UPDATED, (payload: OrderRealtimePayload) => {
      void qc.invalidateQueries({ queryKey: keys.order(payload.orderId) });
      resync();
    });
    return () => {
      socket.disconnect();
    };
  }, [branchId, token, qc]);

  return state;
}
