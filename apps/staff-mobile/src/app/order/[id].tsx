import { Card, Skeleton, StatusPill, Text } from '@pickuply/ui-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { ErrorState, Screen, ScreenHeader } from '../../components/screen';
import { useFormat } from '../../lib/format';
import { useStaffOrder } from '../../lib/queries';

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { money, time } = useFormat();
  const order = useStaffOrder(id);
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
            <View key={i.id} className="flex-row gap-3">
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
