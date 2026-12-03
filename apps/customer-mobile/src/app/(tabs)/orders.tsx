import type { OrderSummary } from '@pickuply/shared-types';
import { Button, Card, EmptyState, Skeleton, StatusPill, Text } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { ReceiptText, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, SectionList, View } from 'react-native';
import { FoodImage } from '../../components/image';
import { ErrorState, Screen } from '../../components/screen';
import { useAuth } from '../../lib/auth';
import { useFormat } from '../../lib/format';
import { useOrders } from '../../lib/queries';

const ACTIVE = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'];

function OrderRow({ order }: { order: OrderSummary }) {
  const { t } = useTranslation();
  const { money, date } = useFormat();
  return (
    <Card
      onPress={() => {
        router.push({ pathname: '/order/[id]', params: { id: order.id } });
      }}
      className="flex-row gap-3 p-3"
    >
      <FoodImage
        uri={order.restaurant.logoUrl}
        className="h-14 w-14"
        rounded="rounded-md"
        iconSize={22}
      />
      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between">
          <Text variant="label" numberOfLines={1} className="flex-1">
            {order.restaurant.name}
          </Text>
          <Text variant="label">{money(order.total, order.currency)}</Text>
        </View>
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {order.summary}
        </Text>
        <View className="mt-1 flex-row items-center justify-between">
          <StatusPill status={order.status} label={t(`order.status.${order.status}`)} />
          <Text variant="caption" tone="muted">
            #{order.number} · {date(order.createdAt)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

export default function Orders() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const orders = useOrders();

  if (!signedIn) {
    return (
      <Screen>
        <View className="flex-1 justify-center">
          <EmptyState
            icon={UserRound}
            title={t('common.signInRequired')}
            message={t('profile.guestBody')}
            actionLabel={t('auth.signIn')}
            onAction={() => {
              router.push('/(auth)/login');
            }}
          />
        </View>
      </Screen>
    );
  }
  const items = orders.data?.items ?? [];
  const sections = [
    { title: t('orders.active'), data: items.filter((o) => ACTIVE.includes(o.status)) },
    { title: t('orders.past'), data: items.filter((o) => !ACTIVE.includes(o.status)) },
  ].filter((s) => s.data.length > 0);

  return (
    <Screen>
      <Text variant="h1" className="px-5 pb-2 pt-4">
        {t('orders.title')}
      </Text>
      {orders.isPending ? (
        <View className="gap-3 px-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </View>
      ) : orders.isError ? (
        <ErrorState
          onRetry={() => {
            void orders.refetch();
          }}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(o) => o.id}
          contentContainerClassName="gap-3 px-5 pb-40"
          refreshControl={
            <RefreshControl
              refreshing={orders.isRefetching}
              onRefresh={() => {
                void orders.refetch();
              }}
            />
          }
          renderSectionHeader={({ section }) => (
            <Text variant="overline" tone="muted" className="bg-background pb-1 pt-4">
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => <OrderRow order={item} />}
          ListEmptyComponent={
            <View>
              <EmptyState
                icon={ReceiptText}
                title={t('orders.emptyTitle')}
                message={t('orders.emptyBody')}
              />
              <Button
                label={t('cart.browse')}
                variant="secondary"
                onPress={() => {
                  router.push('/(tabs)/search');
                }}
              />
            </View>
          }
        />
      )}
    </Screen>
  );
}
