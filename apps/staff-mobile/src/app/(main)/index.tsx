import type {
  OrderItemStatus,
  OrderRealtimePayload,
  OrderStatus,
  OrderView,
} from '@pickuply/shared-types';
import { EmptyState, PressableScale, Skeleton, Text, useTheme } from '@pickuply/ui-native';
import { Redirect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { BellRing, CircleCheckBig, Radio, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { ErrorState, Screen } from '../../components/screen';
import { NEXT, Ticket, useNow } from '../../components/ticket';
import { errorMessage } from '../../lib/errors';
import { usePreferences } from '../../lib/preferences';
import { useAbilities } from '../../lib/roles';
import { useBoard, useItemStatus, useTransition } from '../../lib/queries';
import { useBranchLive } from '../../lib/realtime';
import { playNewOrderChime } from '../../lib/sound';

/** A cashier opens the app on the till once per launch, then may come back here (D-070). */
let cashierLanded = false;

const COLUMNS = [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
] as const satisfies readonly OrderStatus[];
type Column = (typeof COLUMNS)[number];

export default function Board() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const branch = usePreferences((s) => s.branch);
  const sound = usePreferences((s) => s.soundEnabled);
  const branchId = branch?.id ?? '';
  const board = useBoard(branchId);
  const transition = useTransition(branchId);
  const itemStatus = useItemStatus(branchId);
  const can = useAbilities();
  const now = useNow();
  const [tab, setTab] = useState<Column>('PENDING');
  const [alert, setAlert] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onNewOrder = useCallback(
    (p: OrderRealtimePayload) => {
      setAlert(t('board.newOrder', { number: p.number }));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => undefined,
      );
      if (sound) void playNewOrderChime();
      setTimeout(() => {
        setAlert(null);
      }, 6000);
    },
    [sound, t],
  );
  const live = useBranchLive(branchId || null, onNewOrder);

  const advance = (order: OrderView) => {
    const next = NEXT[order.status];
    if (!next) return;
    setError(null);
    transition.mutate(
      { order, to: next.to },
      {
        onError: (e) => {
          setError(errorMessage(t, e));
        },
      },
    );
  };
  const setItem = (order: OrderView, itemId: string, to: OrderItemStatus) => {
    setError(null);
    void Haptics.selectionAsync().catch(() => undefined);
    itemStatus.mutate(
      { order, itemId, to },
      {
        onError: (e) => {
          setError(errorMessage(t, e));
        },
      },
    );
  };
  const reject = (order: OrderView) => {
    Alert.alert(t('board.rejectTitle'), `#${order.number}`, [
      ...t('board.rejectReasons', { returnObjects: true }).map((reason) => ({
        text: reason,
        style: 'destructive' as const,
        onPress: () => {
          transition.mutate(
            { order, to: 'CANCELLED', reason },
            {
              onError: (e) => {
                setError(errorMessage(t, e));
              },
            },
          );
        },
      })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  const orders = board.data?.items ?? [];
  const byStatus = (s: Column) => orders.filter((o) => o.status === s);
  const busyId = transition.isPending ? transition.variables.order.id : null;
  const busyItemId = itemStatus.isPending ? itemStatus.variables.itemId : null;
  const tablet = width >= 900;
  const renderTicket = (o: OrderView) => (
    <Animated.View key={o.id} layout={LinearTransition} entering={FadeInUp}>
      <Ticket
        order={o}
        now={now}
        busy={busyId === o.id}
        onAdvance={advance}
        onReject={reject}
        busyItemId={busyItemId}
        onItem={setItem}
        canCook={can.cook}
        canHandOver={can.handOver}
      />
    </Animated.View>
  );

  if (can.sell && !can.cook && !cashierLanded) {
    cashierLanded = true;
    return <Redirect href="/(main)/till" />;
  }

  return (
    <Screen>
      <View className="flex-row items-center justify-between px-5 py-3">
        <View>
          <Text variant="h2">{branch?.restaurantName}</Text>
          <Text variant="caption" tone="secondary">
            {branch?.name}
          </Text>
        </View>
        <View
          className="flex-row items-center gap-2 rounded-pill bg-surface px-3 py-2"
          accessibilityLiveRegion="polite"
        >
          {live === 'live' ? (
            <Radio size={16} color={colors.success} />
          ) : (
            <WifiOff size={16} color={colors.danger} />
          )}
          <Text variant="label" tone={live === 'live' ? 'success' : 'danger'}>
            {live === 'live'
              ? t('board.live')
              : live === 'forbidden'
                ? t('board.forbidden')
                : t('board.offline')}
          </Text>
        </View>
      </View>

      {alert ? (
        <Animated.View
          entering={FadeInUp}
          exiting={FadeOutUp}
          className="mx-5 mb-2 flex-row items-center gap-3 rounded-md bg-primary p-4"
          accessibilityLiveRegion="assertive"
        >
          <BellRing size={24} color={colors.onPrimary} />
          <Text variant="h3" tone="onPrimary">
            {alert}
          </Text>
        </Animated.View>
      ) : null}
      {error ? (
        <Text tone="danger" className="px-5 pb-2">
          {error}
        </Text>
      ) : null}

      {board.isPending ? (
        <View className="flex-row gap-3 px-5">
          {COLUMNS.map((c) => (
            <Skeleton key={c} className="h-64 flex-1" />
          ))}
        </View>
      ) : board.isError ? (
        <ErrorState
          onRetry={() => {
            void board.refetch();
          }}
        />
      ) : tablet ? (
        <View className="flex-1 flex-row gap-3 px-3 pb-3">
          {COLUMNS.map((c) => (
            <View key={c} className="flex-1 rounded-lg bg-surface-muted p-2">
              <View className="flex-row items-center justify-between px-2 py-2">
                <Text variant="overline" tone="secondary">
                  {t(`board.columns.${c}`)}
                </Text>
                <View className="min-w-[28px] items-center rounded-pill bg-surface px-2 py-0.5">
                  <Text variant="label">{String(byStatus(c).length)}</Text>
                </View>
              </View>
              <ScrollView contentContainerClassName="gap-3 pb-6">
                {byStatus(c).length === 0 ? (
                  <Text tone="muted" className="p-4 text-center">
                    {t('board.empty')}
                  </Text>
                ) : (
                  byStatus(c).map(renderTicket)
                )}
              </ScrollView>
            </View>
          ))}
        </View>
      ) : (
        <>
          <View className="mx-5 mb-3 flex-row rounded-md bg-surface-muted p-1">
            {COLUMNS.map((c) => (
              <PressableScale
                key={c}
                onPress={() => {
                  setTab(c);
                }}
                accessibilityState={{ selected: tab === c }}
                className={`flex-1 items-center rounded-sm px-1 py-2.5 ${tab === c ? 'bg-surface' : ''}`}
              >
                {/* One line on narrow phones: long labels (« En préparation ») shrink instead of wrapping. */}
                <Text
                  variant="label"
                  tone={tab === c ? 'default' : 'secondary'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {t(`board.columns.${c}`)}
                </Text>
                <Text
                  variant="caption"
                  tone={byStatus(c).length > 0 && c === 'PENDING' ? 'primary' : 'muted'}
                >
                  {String(byStatus(c).length)}
                </Text>
              </PressableScale>
            ))}
          </View>
          <FlatList
            data={byStatus(tab)}
            keyExtractor={(o) => o.id}
            contentContainerClassName="gap-3 px-5 pb-8"
            renderItem={({ item }) => renderTicket(item)}
            ListEmptyComponent={
              <EmptyState
                icon={CircleCheckBig}
                title={t('board.empty')}
                message={orders.length === 0 ? t('board.emptyAll') : ''}
              />
            }
          />
        </>
      )}
    </Screen>
  );
}
