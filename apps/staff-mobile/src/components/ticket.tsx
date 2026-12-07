import {
  ITEM_EDITABLE_ORDER_STATUSES,
  type OrderItemStatus,
  type OrderStatus,
  type OrderView,
} from '@pickuply/shared-types';
import { Badge, Button, Card, PressableScale, Text, useTheme } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { MessageSquareText, Timer } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { LineStatus } from './line-status';

/** Next action per status: the one big button a cook needs. */
export const NEXT: Partial<
  Record<OrderStatus, { to: OrderStatus; label: 'accept' | 'start' | 'ready' | 'handOver' }>
> = {
  PENDING: { to: 'CONFIRMED', label: 'accept' },
  CONFIRMED: { to: 'PREPARING', label: 'start' },
  PREPARING: { to: 'READY', label: 'ready' },
  READY: { to: 'COMPLETED', label: 'handOver' },
};

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, ms);
    return () => {
      clearInterval(id);
    };
  }, [ms]);
  return now;
}

/** mm:ss since the order was placed. */
const elapsed = (from: string, now: number) => {
  const s = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function Ticket({
  order,
  now,
  busy,
  onAdvance,
  onReject,
  busyItemId = null,
  onItem,
  canCook = true,
  canHandOver = true,
}: {
  order: OrderView;
  now: number;
  busy: boolean;
  onAdvance: (o: OrderView) => void;
  onReject: (o: OrderView) => void;
  /** Line being saved (spinner on its status button). */
  busyItemId?: string | null;
  /** Kitchen progress per line (D-069); shown when the order has several lines. */
  onItem?: (o: OrderView, itemId: string, to: OrderItemStatus) => void;
  /** Kitchen actions (D-070): a cashier sees the board read-only. */
  canCook?: boolean;
  /** Hand-over of ready orders (cashier and cook). */
  canHandOver?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const lateBy =
    order.estimatedReadyAt && order.status !== 'READY'
      ? (now - new Date(order.estimatedReadyAt).getTime()) / 60_000
      : -1;
  const level = lateBy > 5 ? 'danger' : lateBy > 0 ? 'warning' : 'default';
  const step = NEXT[order.status];
  const next = step && (step.to === 'COMPLETED' ? canHandOver : canCook) ? step : undefined;
  const count = order.items.reduce((s, i) => s + i.quantity, 0);
  const perLine = Boolean(onItem) && order.items.length > 1 && order.status !== 'PENDING';
  const editable = canCook && ITEM_EDITABLE_ORDER_STATUSES.includes(order.status);
  const ready = order.items.filter((i) => i.status === 'READY').length;

  return (
    <Card
      className={`gap-3 p-4 ${level === 'danger' ? 'border-2 border-danger' : level === 'warning' ? 'border-2 border-warning' : ''}`}
    >
      <PressableScale
        onPress={() => {
          router.push({ pathname: '/order/[id]', params: { id: order.id } });
        }}
        haptic={false}
        accessibilityLabel={t('order.title', { number: order.number })}
        className="gap-3"
      >
        <View className="flex-row items-start justify-between">
          <View>
            <Text variant="timer">#{order.number}</Text>
            <Text variant="caption" tone="secondary">
              {order.channel === 'COUNTER'
                ? t('board.counter')
                : order.customer
                  ? `${order.customer.firstName} ${order.customer.lastInitial}.`
                  : ''}{' '}
              · {t('board.items', { count })}
            </Text>
            {perLine ? (
              <Text variant="caption" tone={ready === order.items.length ? 'success' : 'secondary'}>
                {t('kitchen.progress', { ready, total: order.items.length })}
              </Text>
            ) : null}
          </View>
          <View className="items-end gap-1">
            <View className="flex-row items-center gap-1">
              <Timer size={16} color={level === 'default' ? colors.textSecondary : colors[level]} />
              <Text
                variant="h3"
                tone={level === 'default' ? 'secondary' : level}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {elapsed(order.createdAt, now)}
              </Text>
            </View>
            {level !== 'default' ? <Badge label={t('board.late')} tone="danger" /> : null}
          </View>
        </View>
        <View className="gap-2">
          {order.items.map((i) => (
            <View key={i.id} className="flex-row items-center gap-2">
              <Text variant="h3" tone="primary" className="w-9">
                {i.quantity}×
              </Text>
              <View className="flex-1">
                <Text variant="bodyStrong">
                  {i.productName}
                  {i.variantName ? ` · ${i.variantName}` : ''}
                </Text>
                {i.extras.length > 0 ? (
                  <Text variant="body" tone="secondary">
                    + {i.extras.map((e) => e.name).join(', ')}
                  </Text>
                ) : null}
                {i.notes ? (
                  <Text variant="body" tone="warning">
                    “{i.notes}”
                  </Text>
                ) : null}
              </View>
              {perLine && onItem ? (
                <LineStatus
                  status={i.status}
                  editable={editable}
                  busy={busyItemId === i.id}
                  onChange={(to) => {
                    onItem(order, i.id, to);
                  }}
                />
              ) : null}
            </View>
          ))}
        </View>
        {order.notes ? (
          <View className="flex-row gap-2 rounded-sm bg-warning-soft p-3">
            <MessageSquareText size={18} color={colors.warning} />
            <Text variant="bodyStrong" tone="warning" className="flex-1">
              {order.notes}
            </Text>
          </View>
        ) : null}
      </PressableScale>
      {next ? (
        <View className="flex-row gap-2">
          {order.status === 'PENDING' ? (
            <View className="w-1/3">
              <Button
                label={t('board.actions.reject')}
                variant="danger"
                size="xl"
                onPress={() => {
                  onReject(order);
                }}
                disabled={busy}
              />
            </View>
          ) : null}
          <View className="flex-1">
            <Button
              label={t(`board.actions.${next.label}`)}
              size="xl"
              variant={order.status === 'READY' ? 'inverse' : 'primary'}
              loading={busy}
              onPress={() => {
                onAdvance(order);
              }}
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
