import { ITEM_EDITABLE_ORDER_STATUSES } from '@pickuply/shared-types';
import { Button, Card, Skeleton, StatusPill, Text } from '@pickuply/ui-native';
import { Printer } from 'lucide-react-native';
import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { ErrorState, Screen, ScreenHeader } from '../../components/screen';
import { useFormat } from '../../lib/format';
import { LineStatus } from '../../components/line-status';
import { errorMessage } from '../../lib/errors';
import { usePreferences } from '../../lib/preferences';
import { useAbilities } from '../../lib/roles';
import { useItemStatus, usePrintReceipt, useStaffOrder } from '../../lib/queries';

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { money, time } = useFormat();
  const order = useStaffOrder(id);
  const branchId = usePreferences((s) => s.branch?.id ?? '');
  const itemStatus = useItemStatus(branchId);
  const print = usePrintReceipt();
  const can = useAbilities();
  const [error, setError] = useState<string | null>(null);
  if (order.isPending)
    return (
      <Screen>
        <ScreenHeader />
        <Skeleton className="m-5 h-64" />
      </Screen>
    );
  if (order.isError)
    return (
      <Screen>
        <ScreenHeader />
        <ErrorState
          onRetry={() => {
            void order.refetch();
          }}
        />
      </Screen>
    );
  const o = order.data;
  const perLine = o.items.length > 1 && o.status !== 'PENDING' && o.status !== 'CANCELLED';
  const editable = can.cook && ITEM_EDITABLE_ORDER_STATUSES.includes(o.status);
  return (
    <Screen>
      <ScreenHeader title={t('order.title', { number: o.number })} />
      <ScrollView contentContainerClassName="gap-4 self-center px-5 pb-10 w-full max-w-[720px]">
        <StatusPill
          status={o.status}
          label={t(`board.columns.${o.status}` as 'board.columns.PENDING', {
            defaultValue: o.status,
          })}
          size="lg"
        />
        {error ? (
          <Text tone="danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        {o.customer ? (
          <Card className="gap-1 p-4">
            <Text variant="caption" tone="muted">
              {t('order.customer')}
            </Text>
            <Text variant="h3">
              {o.customer.firstName} {o.customer.lastInitial}.
            </Text>
            {o.customer.phone ? <Text tone="secondary">{o.customer.phone}</Text> : null}
          </Card>
        ) : null}
        <Card className="gap-3 p-4">
          {o.items.map((i) => (
            <View key={i.id} className="gap-2">
              <View className="flex-row gap-3">
                <Text variant="h3" tone="primary">
                  {i.quantity}×
                </Text>
                <View className="flex-1">
                  <Text variant="bodyStrong">
                    {i.productName}
                    {i.variantName ? ` · ${i.variantName}` : ''}
                  </Text>
                  {i.extras.length > 0 ? (
                    <Text tone="secondary">+ {i.extras.map((e) => e.name).join(', ')}</Text>
                  ) : null}
                  {i.notes ? <Text tone="warning">“{i.notes}”</Text> : null}
                </View>
                <Text variant="label">{money(i.lineTotal, o.currency)}</Text>
              </View>
              {perLine ? (
                <View className="items-end">
                  <LineStatus
                    status={i.status}
                    editable={editable}
                    busy={itemStatus.isPending && itemStatus.variables.itemId === i.id}
                    onChange={(to) => {
                      setError(null);
                      itemStatus.mutate(
                        { order: o, itemId: i.id, to },
                        {
                          onError: (e) => {
                            setError(errorMessage(t, e));
                          },
                        },
                      );
                    }}
                  />
                </View>
              ) : null}
            </View>
          ))}
          {o.notes ? (
            <Text tone="warning">
              {t('board.notes')}: {o.notes}
            </Text>
          ) : null}
          <View className="h-px bg-border" />
          <View className="flex-row justify-between">
            <Text variant="h3">{t('order.total')}</Text>
            <Text variant="price">{money(o.total, o.currency)}</Text>
          </View>
          <Text variant="caption" tone="secondary">
            {o.channel === 'COUNTER' ? t('order.paidCounter') : t('order.cash')}
          </Text>
        </Card>
        {o.channel === 'COUNTER' ? (
          <Button
            label={t('till.print')}
            icon={Printer}
            variant="secondary"
            loading={print.isPending}
            onPress={() => {
              setError(null);
              print.mutate(
                { orderId: o.id, lang: i18n.language },
                {
                  onError: (e) => {
                    setError(errorMessage(t, e));
                  },
                },
              );
            }}
          />
        ) : null}
        <Card className="gap-2 p-4">
          <Text variant="h3">{t('order.history')}</Text>
          {o.statusHistory.map((h) => (
            <View key={`${h.to}-${h.at}`} className="flex-row justify-between">
              <Text>
                {h.to}
                {h.reason ? ` — ${h.reason}` : ''}
              </Text>
              <Text tone="secondary">{time(h.at)}</Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </Screen>
  );
}
