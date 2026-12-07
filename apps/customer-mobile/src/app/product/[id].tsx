import type { MenuProduct } from '@pickuply/shared-types';
import {
  Button,
  IconButton,
  PressableScale,
  QuantityStepper,
  Text,
  useTheme,
} from '@pickuply/ui-native';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Store, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodImage } from '../../components/image';
import { useCart } from '../../lib/cart';
import { useFormat } from '../../lib/format';
import { useMenu, useRemoteOrdering, useRestaurant } from '../../lib/queries';

function groupHint(t: ReturnType<typeof useTranslation>['t'], min: number, max: number): string {
  if (min === max) return t('product.chooseExactly', { count: min });
  if (min === 0) return t('product.chooseUpTo', { count: max });
  return t('product.chooseBetween', { min, max });
}

function Option({
  label,
  price,
  selected,
  disabled,
  radio,
  onPress,
}: {
  label: string;
  price: string | null;
  selected: boolean;
  disabled?: boolean;
  radio: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: selected, disabled: Boolean(disabled) }}
      className={`min-h-[52px] flex-row items-center gap-3 border-b border-border py-3 ${disabled ? 'opacity-40' : ''}`}
      haptic={false}
    >
      <View
        className={`h-6 w-6 items-center justify-center border-2 ${radio ? 'rounded-pill' : 'rounded-xs'} ${selected ? 'border-primary bg-primary' : 'border-border-strong'}`}
      >
        {selected ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
      </View>
      <Text className="flex-1">{label}</Text>
      {price ? (
        <Text variant="label" tone="secondary">
          {price}
        </Text>
      ) : null}
    </PressableScale>
  );
}

export default function ProductSheet() {
  const { id, restaurantId, branchId } = useLocalSearchParams<{
    id: string;
    restaurantId: string;
    branchId: string;
  }>();
  const { t } = useTranslation();
  const { money } = useFormat();
  const insets = useSafeAreaInsets();
  const restaurant = useRestaurant(restaurantId);
  const menu = useMenu(restaurantId, branchId);
  const product: MenuProduct | undefined = useMemo(
    () => menu.data?.categories.flatMap((c) => c.products).find((p) => p.id === id),
    [menu.data, id],
  );
  const cart = useCart();
  const remoteOrdering = useRemoteOrdering();
  const { colors } = useTheme();

  const [variantId, setVariantId] = useState<string | undefined>(undefined);
  const [extras, setExtras] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  if (!product || !menu.data) return <View className="flex-1 bg-background" />;
  const currency = menu.data.currency;
  const variant =
    product.variants.find((v) => v.id === variantId) ??
    product.variants.find((v) => v.isDefault) ??
    product.variants[0];
  const chosenExtras = product.extraGroups.flatMap((g) =>
    g.extras.filter((e) => (extras[g.id] ?? []).includes(e.id)),
  );
  const unitPrice =
    product.price + (variant?.priceDelta ?? 0) + chosenExtras.reduce((s, e) => s + e.priceDelta, 0);
  const missing = product.extraGroups.some((g) => (extras[g.id] ?? []).length < g.minSelect);
  const delta = (n: number) => (n === 0 ? null : `${n > 0 ? '+' : ''}${money(n, currency)}`);

  const toggleExtra = (groupId: string, extraId: string, max: number) => {
    setExtras((prev) => {
      const current = prev[groupId] ?? [];
      if (current.includes(extraId))
        return { ...prev, [groupId]: current.filter((x) => x !== extraId) };
      if (max === 1) return { ...prev, [groupId]: [extraId] };
      if (current.length >= max) return prev;
      return { ...prev, [groupId]: [...current, extraId] };
    });
  };

  const add = () => {
    const r = restaurant.data;
    const branch = r?.branches.find((b) => b.id === branchId);
    if (!r || !branch) return;
    const doAdd = () => {
      cart.add(
        {
          restaurantId: r.id,
          restaurantName: r.name,
          branchId: branch.id,
          branchName: branch.name,
          currency,
        },
        {
          productId: product.id,
          name: product.name,
          imageUrl: product.imageUrl,
          ...(variant ? { variantId: variant.id, variantName: variant.name } : {}),
          extraIds: chosenExtras.map((e) => e.id),
          extraNames: chosenExtras.map((e) => e.name),
          unitPrice,
          quantity,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        },
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
      router.back();
    };
    if (cart.restaurant && cart.restaurant.branchId !== branch.id && cart.lines.length > 0) {
      Alert.alert(
        t('product.replaceCartTitle'),
        t('product.replaceCartBody', { name: cart.restaurant.restaurantName }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('product.replace'), style: 'destructive', onPress: doAdd },
        ],
      );
    } else doAdd();
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <Animated.View entering={FadeIn}>
          <FoodImage
            uri={product.imageUrl}
            className="h-72 w-full"
            rounded="rounded-none"
            iconSize={72}
          />
        </Animated.View>
        <View className="absolute right-4 top-4">
          <IconButton
            icon={X}
            label={t('common.close')}
            variant="scrim"
            onPress={() => {
              router.back();
            }}
          />
        </View>
        <View className="gap-2 px-5 pt-5">
          <Text variant="h1">{product.name}</Text>
          {product.description ? <Text tone="secondary">{product.description}</Text> : null}
          <Text variant="price" tone="primary">
            {money(product.price, currency)}
          </Text>
        </View>

        {product.variants.length > 0 ? (
          <View className="mt-6 px-5">
            <View className="flex-row items-center justify-between">
              <Text variant="h3">{t('product.chooseExactly', { count: 1 })}</Text>
              <Text variant="caption" tone="primary">
                {t('product.required')}
              </Text>
            </View>
            {product.variants.map((v) => (
              <Option
                key={v.id}
                radio
                label={v.name}
                price={delta(v.priceDelta)}
                selected={variant?.id === v.id}
                disabled={!v.isAvailable}
                onPress={() => {
                  setVariantId(v.id);
                }}
              />
            ))}
          </View>
        ) : null}

        {product.extraGroups.map((g) => (
          <View key={g.id} className="mt-6 px-5">
            <View className="flex-row items-center justify-between">
              <Text variant="h3">{g.name}</Text>
              <Text variant="caption" tone={g.minSelect > 0 ? 'primary' : 'muted'}>
                {g.minSelect > 0 ? `${t('product.required')} · ` : ''}
                {groupHint(t, g.minSelect, g.maxSelect)}
              </Text>
            </View>
            {g.extras.map((e) => (
              <Option
                key={e.id}
                radio={g.maxSelect === 1}
                label={e.name}
                price={delta(e.priceDelta)}
                selected={(extras[g.id] ?? []).includes(e.id)}
                disabled={!e.isAvailable}
                onPress={() => {
                  toggleExtra(g.id, e.id, g.maxSelect);
                }}
              />
            ))}
          </View>
        ))}

        <View className="mt-6 gap-2 px-5">
          <Text variant="h3">{t('product.notes')}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            maxLength={200}
            multiline
            placeholder={t('product.notesPlaceholder')}
            accessibilityLabel={t('product.notes')}
            className="min-h-[80px] rounded-sm border border-border bg-surface p-3 text-text"
            style={{
              fontFamily: 'PlusJakartaSans_400Regular',
              fontSize: 15,
              textAlignVertical: 'top',
            }}
          />
        </View>
      </ScrollView>

      <View
        className="absolute bottom-0 w-full flex-row items-center gap-3 border-t border-border bg-surface px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        {remoteOrdering ? (
          <>
            <QuantityStepper
              value={quantity}
              onChange={setQuantity}
              min={1}
              labels={{ decrease: t('common.decrease'), increase: t('common.increase') }}
            />
            <View className="flex-1">
              <Button
                label={t('product.add', { price: money(unitPrice * quantity, currency) })}
                disabled={missing}
                onPress={add}
              />
            </View>
          </>
        ) : (
          <View className="flex-1 flex-row items-center gap-3 py-1">
            <Store size={22} color={colors.primaryText} />
            <View className="flex-1">
              <Text variant="label">{money(unitPrice, currency)}</Text>
              <Text variant="caption" tone="secondary">
                {t('counter.orderAtTill')}
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
