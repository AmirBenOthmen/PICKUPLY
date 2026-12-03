import { Button, Card, Text, useTheme } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { Banknote, CreditCard, MapPin } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen, ScreenHeader } from '../components/screen';
import { useCart } from '../lib/cart';
import { errorMessage } from '../lib/errors';
import { useFormat } from '../lib/format';
import { useCreateOrder } from '../lib/queries';
import { Totals, useCartQuote } from '../components/cart-summary';

const newKey = () => `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export default function Checkout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { money } = useFormat();
  const insets = useSafeAreaInsets();
  const { lines, restaurant, promoCode, clear } = useCart();
  const quote = useCartQuote();
  const create = useCreateOrder();
  const [notes, setNotes] = useState('');
  // One key per checkout attempt: retries after a timeout can never create a second order.
  const idempotencyKey = useMemo(newKey, []);

  if (!restaurant) return null;

  const place = () => {
    create.mutate(
      {
        idempotencyKey,
        input: {
          branchId: restaurant.branchId,
          paymentMethod: 'CASH_ON_PICKUP',
          items: lines.map((l) => ({
            productId: l.productId,
            ...(l.variantId ? { variantId: l.variantId } : {}),
            extraIds: l.extraIds,
            quantity: l.quantity,
            ...(l.notes ? { notes: l.notes } : {}),
          })),
          ...(promoCode ? { promoCode } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        },
      },
      {
        onSuccess: (order) => {
          clear();
          router.dismissAll();
          router.replace({ pathname: '/order/[id]', params: { id: order.id, placed: '1' } });
        },
      },
    );
  };

  return (
    <Screen edges={['top']}>
      <ScreenHeader title={t('checkout.title')} />
      <ScrollView contentContainerClassName="gap-4 px-5 pb-40">
        <Text variant="overline" tone="muted">
          {t('checkout.pickupFrom')}
        </Text>
        <Card className="flex-row items-center gap-3 p-4">
          <View className="h-11 w-11 items-center justify-center rounded-pill bg-primary-soft">
            <MapPin size={20} color={colors.primaryText} />
          </View>
          <View className="flex-1">
            <Text variant="h3">{restaurant.restaurantName}</Text>
            <Text tone="secondary">{restaurant.branchName}</Text>
          </View>
        </Card>

        <Text variant="overline" tone="muted" className="mt-2">
          {t('checkout.payment')}
        </Text>
        <Card
          className="flex-row items-center gap-3 border-2 border-primary p-4"
          accessibilityRole="radio"
          accessibilityState={{ checked: true }}
        >
          <Banknote size={24} color={colors.primaryText} />
          <View className="flex-1">
            <Text variant="label">{t('checkout.cash')}</Text>
            <Text variant="caption" tone="secondary">
              {t('checkout.cashBody')}
            </Text>
          </View>
        </Card>
        <Card
          className="flex-row items-center gap-3 p-4 opacity-50"
          accessibilityRole="radio"
          accessibilityState={{ disabled: true, checked: false }}
        >
          <CreditCard size={24} color={colors.textMuted} />
          <View className="flex-1">
            <Text variant="label">{t('checkout.online')}</Text>
            <Text variant="caption" tone="muted">
              {t('checkout.onlineSoon')}
            </Text>
          </View>
        </Card>

        <Text variant="overline" tone="muted" className="mt-2">
          {t('checkout.notes')}
        </Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          maxLength={300}
          multiline
          accessibilityLabel={t('checkout.notes')}
          className="min-h-[72px] rounded-sm border border-border bg-surface p-3 text-text"
          style={{
            fontFamily: 'PlusJakartaSans_400Regular',
            fontSize: 15,
            textAlignVertical: 'top',
          }}
        />

        <Totals quote={quote} currency={restaurant.currency} />
        {create.isError ? (
          <Text tone="danger" accessibilityLiveRegion="assertive">
            {errorMessage(t, create.error)}
          </Text>
        ) : null}
      </ScrollView>
      <View
        className="absolute bottom-0 w-full border-t border-border bg-surface px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button
          size="xl"
          loading={create.isPending}
          disabled={!quote.data || quote.isError}
          label={
            create.isPending
              ? t('checkout.placing')
              : t('checkout.place', { total: money(quote.data?.total ?? 0, restaurant.currency) })
          }
          onPress={place}
        />
      </View>
    </Screen>
  );
}
