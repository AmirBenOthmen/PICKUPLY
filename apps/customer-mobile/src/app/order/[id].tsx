import { Button, Card, PressableScale, Skeleton, Text, useTheme } from '@pickuply/ui-native';
import { router, useLocalSearchParams } from 'expo-router';
import { RotateCcw, Star } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { OrderLiveView } from '../../components/order-live';
import { ErrorState, Screen, ScreenHeader } from '../../components/screen';
import { useCart } from '../../lib/cart';
import { errorMessage } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useCancelOrder, useOrder, useRemoteOrdering, useReview } from '../../lib/queries';
import { useLiveOrder } from '../../lib/realtime';

function Review({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const review = useReview(orderId);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  return (
    <Card className="gap-3 p-4">
      <Text variant="h3">{t('order.rate')}</Text>
      <View
        className="flex-row gap-2"
        accessibilityRole="adjustable"
        accessibilityValue={{ min: 0, max: 5, now: rating }}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <PressableScale
            key={n}
            onPress={() => {
              setRating(n);
            }}
            accessibilityLabel={`${n}/5`}
            className="p-1"
          >
            <Star
              size={32}
              color={colors.warning}
              fill={n <= rating ? colors.warning : 'transparent'}
            />
          </PressableScale>
        ))}
      </View>
      {rating > 0 ? (
        <>
          <TextInput
            value={comment}
            onChangeText={setComment}
            maxLength={500}
            multiline
            className="min-h-[64px] rounded-sm border border-border bg-surface p-3 text-text"
            style={{ fontFamily: 'PlusJakartaSans_400Regular', textAlignVertical: 'top' }}
          />
          <Button
            label={t('order.send')}
            loading={review.isPending}
            onPress={() => {
              review.mutate({ rating, ...(comment.trim() ? { comment: comment.trim() } : {}) });
            }}
          />
        </>
      ) : null}
    </Card>
  );
}

export default function OrderScreen() {
  const { id, placed } = useLocalSearchParams<{ id: string; placed?: string }>();
  const { t } = useTranslation();
  const { money } = useFormat();
  const order = useOrder(id);
  const live = useLiveOrder({ orderId: id, trackingToken: order.data?.tracking?.token ?? null });
  const cancel = useCancelOrder();
  const cart = useCart();
  const remoteOrdering = useRemoteOrdering();

  if (order.isPending)
    return (
      <Screen>
        <ScreenHeader />
        <View className="gap-4 p-5">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </View>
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

  const reorder = () => {
    for (const item of o.items) {
      cart.add(
        {
          restaurantId: o.restaurant.id,
          restaurantName: o.restaurant.name,
          branchId: o.branch.id,
          branchName: o.branch.name,
          currency: o.currency,
        },
        {
          productId: item.productId,
          name: item.productName,
          imageUrl: null,
          ...(item.variantId
            ? { variantId: item.variantId, variantName: item.variantName ?? '' }
            : {}),
          extraIds: item.extras.map((e) => e.extraId),
          extraNames: item.extras.map((e) => e.name),
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          ...(item.notes ? { notes: item.notes } : {}),
        },
      );
    }
    router.push('/cart');
  };

  return (
    <Screen>
      <ScreenHeader title={t('order.number', { number: o.number })} />
      <ScrollView
        contentContainerClassName="gap-5 px-5 pb-16"
        refreshControl={
          <RefreshControl
            refreshing={order.isRefetching}
            onRefresh={() => {
              void order.refetch();
            }}
          />
        }
      >
        <OrderLiveView
          justPlaced={placed === '1'}
          live={live}
          data={{
            number: o.number,
            status: o.status,
            estimatedReadyAt: o.estimatedReadyAt,
            timeline: o.statusHistory.map((h) => ({ status: h.to, at: h.at })),
            restaurantName: o.restaurant.name,
            branch: o.branch,
            qrValue: o.tracking?.url ?? null,
          }}
        />

        <Card className="gap-3 p-4">
          <Text variant="overline" tone="muted">
            {t('order.items')}
          </Text>
          {o.items.map((i) => (
            <View key={i.id} className="flex-row gap-3">
              <Text variant="label" tone="primary">
                {i.quantity}×
              </Text>
              <View className="flex-1">
                <Text variant="label">{i.productName}</Text>
                {i.variantName || i.extras.length > 0 ? (
                  <Text variant="caption" tone="secondary">
                    {[i.variantName, ...i.extras.map((e) => e.name)].filter(Boolean).join(', ')}
                  </Text>
                ) : null}
                {i.notes ? (
                  <Text variant="caption" tone="muted">
                    “{i.notes}”
                  </Text>
                ) : null}
              </View>
              <Text variant="label">{money(i.lineTotal, o.currency)}</Text>
            </View>
          ))}
          <View className="h-px bg-border" />
          {o.discountTotal > 0 ? (
            <View className="flex-row justify-between">
              <Text tone="secondary">{t('cart.discount')}</Text>
              <Text>− {money(o.discountTotal, o.currency)}</Text>
            </View>
          ) : null}
          <View className="flex-row justify-between">
            <Text variant="h3">{t('cart.total')}</Text>
            <Text variant="price">{money(o.total, o.currency)}</Text>
          </View>
          <Text variant="caption" tone="secondary">
            {t('checkout.cash')}
          </Text>
        </Card>

        {o.status === 'COMPLETED' && !o.review ? <Review orderId={o.id} /> : null}
        {o.review ? (
          <Text tone="success" className="text-center">
            {t('order.rateThanks')}
          </Text>
        ) : null}
        {cancel.isError ? <Text tone="danger">{errorMessage(cancel.error)}</Text> : null}
        {o.status === 'PENDING' ? (
          <Button
            label={t('order.cancel')}
            variant="danger"
            loading={cancel.isPending}
            onPress={() => {
              Alert.alert(t('order.cancel'), t('order.cancelConfirm'), [
                { text: t('common.close'), style: 'cancel' },
                {
                  text: t('order.cancel'),
                  style: 'destructive',
                  onPress: () => {
                    cancel.mutate(o.id);
                  },
                },
              ]);
            }}
          />
        ) : null}
        {remoteOrdering && ['COMPLETED', 'CANCELLED'].includes(o.status) ? (
          <Button
            label={t('order.reorder')}
            icon={RotateCcw}
            variant="secondary"
            onPress={reorder}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
