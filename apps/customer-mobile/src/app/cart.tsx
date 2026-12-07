import { Button, Card, EmptyState, IconButton, QuantityStepper, Text } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { ShoppingBag, Store, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodImage } from '../components/image';
import { useAuth } from '../lib/auth';
import { cartEstimate, useCart } from '../lib/cart';
import { useRemoteOrdering } from '../lib/queries';
import { errorMessage } from '../lib/errors';
import { useFormat } from '../lib/format';
import { Totals, useCartQuote } from '../components/cart-summary';

export default function CartScreen() {
  const { t } = useTranslation();
  const { money } = useFormat();
  const insets = useSafeAreaInsets();
  const { lines, restaurant, promoCode, setQuantity, setPromo } = useCart();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const quote = useCartQuote();
  const remoteOrdering = useRemoteOrdering();
  const [promoInput, setPromoInput] = useState(promoCode ?? '');

  if (!remoteOrdering) {
    return (
      <View className="flex-1 justify-center bg-background" style={{ paddingTop: insets.top }}>
        <EmptyState
          icon={Store}
          title={t('counter.title')}
          message={t('counter.body')}
          actionLabel={t('cart.browse')}
          onAction={() => {
            router.replace('/(tabs)/search');
          }}
        />
      </View>
    );
  }

  if (!restaurant || lines.length === 0) {
    return (
      <View className="flex-1 justify-center bg-background" style={{ paddingTop: insets.top }}>
        <EmptyState
          icon={ShoppingBag}
          title={t('cart.empty')}
          message={t('cart.emptyBody')}
          actionLabel={t('cart.browse')}
          onAction={() => {
            router.replace('/(tabs)/search');
          }}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-5 py-3">
        <View>
          <Text variant="h1">{t('cart.title')}</Text>
          <Text variant="caption" tone="secondary">
            {restaurant.restaurantName} · {restaurant.branchName}
          </Text>
        </View>
        <IconButton
          icon={X}
          label={t('common.close')}
          onPress={() => {
            router.back();
          }}
        />
      </View>
      <ScrollView contentContainerClassName="gap-3 px-5 pb-48">
        {lines.map((l) => (
          <Animated.View key={l.key} layout={LinearTransition} exiting={FadeOut}>
            <Card className="flex-row items-center gap-3 p-3">
              <FoodImage
                uri={l.imageUrl}
                className="h-16 w-16"
                rounded="rounded-md"
                iconSize={22}
              />
              <View className="flex-1">
                <Text variant="label" numberOfLines={1}>
                  {l.name}
                </Text>
                {l.variantName || l.extraNames.length > 0 ? (
                  <Text variant="caption" tone="secondary" numberOfLines={2}>
                    {[l.variantName, ...l.extraNames].filter(Boolean).join(', ')}
                  </Text>
                ) : null}
                {l.notes ? (
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    “{l.notes}”
                  </Text>
                ) : null}
                <Text variant="label" tone="primary" className="mt-1">
                  {money(l.unitPrice * l.quantity, restaurant.currency)}
                </Text>
              </View>
              <QuantityStepper
                value={l.quantity}
                onChange={(q) => {
                  setQuantity(l.key, q);
                }}
                labels={{ decrease: t('common.decrease'), increase: t('common.increase') }}
              />
            </Card>
          </Animated.View>
        ))}

        <View className="mt-2 flex-row items-center gap-2">
          <TextInput
            value={promoInput}
            onChangeText={(v) => {
              setPromoInput(v.toUpperCase());
            }}
            autoCapitalize="characters"
            placeholder={t('cart.promo')}
            accessibilityLabel={t('cart.promo')}
            className="h-12 flex-1 rounded-sm border border-border bg-surface px-4 text-text"
            style={{ fontFamily: 'PlusJakartaSans_600SemiBold' }}
          />
          <Button
            label={promoCode ? t('cart.remove') : t('cart.apply')}
            variant="secondary"
            fullWidth={false}
            size="md"
            onPress={() => {
              if (promoCode) {
                setPromo(null);
                setPromoInput('');
              } else if (promoInput.trim().length >= 3) setPromo(promoInput.trim());
            }}
          />
        </View>
        {quote.isError ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {errorMessage(quote.error)}
          </Text>
        ) : null}
        <Totals quote={quote} currency={restaurant.currency} />
        <Text variant="caption" tone="muted">
          {t('cart.priceChanged')}
        </Text>
      </ScrollView>
      <View
        className="absolute bottom-0 w-full border-t border-border bg-surface px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button
          size="xl"
          label={`${t('cart.checkout')} · ${money(quote.data?.total ?? cartEstimate(lines), restaurant.currency)}`}
          disabled={quote.isError || quote.isFetching}
          onPress={() => {
            router.push(signedIn ? '/checkout' : '/(auth)/login');
          }}
        />
      </View>
    </View>
  );
}
