import type { MenuProduct } from '@pickuply/shared-types';
import { Button, IconButton, PressableScale, Text, useTheme } from '@pickuply/ui-native';
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFormat } from '../lib/format';
import type { TillLine } from '../lib/till';

function Option({
  label,
  price,
  selected,
  radio,
  disabled,
  onPress,
}: {
  label: string;
  price: string | null;
  selected: boolean;
  radio: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic={false}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: selected, disabled: Boolean(disabled) }}
      className={`min-h-[56px] flex-row items-center gap-3 border-b border-border py-3 ${disabled ? 'opacity-40' : ''}`}
    >
      <View
        className={`h-7 w-7 items-center justify-center border-2 ${radio ? 'rounded-pill' : 'rounded-xs'} ${selected ? 'border-primary bg-primary' : 'border-border-strong'}`}
      >
        {selected ? <Check size={16} color={colors.onPrimary} strokeWidth={3} /> : null}
      </View>
      <Text variant="bodyStrong" className="flex-1">
        {label}
      </Text>
      {price ? (
        <Text variant="label" tone="secondary">
          {price}
        </Text>
      ) : null}
    </PressableScale>
  );
}

/** Variant and extras picker shown at the till for products that have choices. */
export function ProductOptions({
  product,
  currency,
  onAdd,
  onClose,
}: {
  product: MenuProduct;
  currency: string;
  onAdd: (line: Omit<TillLine, 'key'>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { money } = useFormat();
  const insets = useSafeAreaInsets();
  const variants = product.variants.filter((v) => v.isAvailable);
  const [variantId, setVariantId] = useState(
    (variants.find((v) => v.isDefault) ?? variants[0])?.id,
  );
  const [extras, setExtras] = useState<Record<string, string[]>>({});

  const variant = variants.find((v) => v.id === variantId);
  const chosen = product.extraGroups.flatMap((g) =>
    g.extras.filter((e) => (extras[g.id] ?? []).includes(e.id)),
  );
  const unitPrice =
    product.price + (variant?.priceDelta ?? 0) + chosen.reduce((s, e) => s + e.priceDelta, 0);
  const missing = product.extraGroups.some((g) => (extras[g.id] ?? []).length < g.minSelect);
  const delta = (n: number) => (n === 0 ? null : `${n > 0 ? '+' : ''}${money(n, currency)}`);
  const hint = (min: number, max: number) =>
    min === max
      ? t('till.chooseExactly', { count: min })
      : min === 0
        ? t('till.chooseUpTo', { count: max })
        : t('till.chooseBetween', { min, max });

  const toggle = (groupId: string, extraId: string, max: number) => {
    setExtras((prev) => {
      const current = prev[groupId] ?? [];
      if (current.includes(extraId))
        return { ...prev, [groupId]: current.filter((x) => x !== extraId) };
      if (max === 1) return { ...prev, [groupId]: [extraId] };
      if (current.length >= max) return prev;
      return { ...prev, [groupId]: [...current, extraId] };
    });
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <View
          className="max-h-[90%] self-center rounded-t-xl bg-background w-full max-w-[640px]"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="flex-row items-center gap-3 px-5 pb-2 pt-4">
            <Text variant="h2" className="flex-1" numberOfLines={2}>
              {product.name}
            </Text>
            <IconButton icon={X} label={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView contentContainerClassName="gap-5 px-5 pb-4">
            {variants.length > 1 ? (
              <View accessibilityRole="radiogroup">
                {variants.map((v) => (
                  <Option
                    key={v.id}
                    radio
                    label={v.name}
                    price={delta(v.priceDelta)}
                    selected={v.id === variantId}
                    onPress={() => {
                      setVariantId(v.id);
                    }}
                  />
                ))}
              </View>
            ) : null}
            {product.extraGroups.map((g) => (
              <View key={g.id}>
                <View className="flex-row items-baseline justify-between">
                  <Text variant="h3">{g.name}</Text>
                  <Text variant="caption" tone={g.minSelect > 0 ? 'primary' : 'muted'}>
                    {g.minSelect > 0 ? `${t('till.required')} · ` : ''}
                    {hint(g.minSelect, g.maxSelect)}
                  </Text>
                </View>
                {g.extras.map((e) => {
                  const selected = (extras[g.id] ?? []).includes(e.id);
                  const full = (extras[g.id] ?? []).length >= g.maxSelect && g.maxSelect > 1;
                  return (
                    <Option
                      key={e.id}
                      radio={g.maxSelect === 1}
                      label={e.isAvailable ? e.name : `${e.name} · ${t('till.soldOut')}`}
                      price={delta(e.priceDelta)}
                      selected={selected}
                      disabled={!e.isAvailable || (!selected && full)}
                      onPress={() => {
                        toggle(g.id, e.id, g.maxSelect);
                      }}
                    />
                  );
                })}
              </View>
            ))}
          </ScrollView>
          <View className="px-5 pt-2">
            <Button
              size="xl"
              label={`${t('till.add')} · ${money(unitPrice, currency)}`}
              disabled={missing}
              onPress={() => {
                onAdd({
                  productId: product.id,
                  name: product.name,
                  ...(variant ? { variantId: variant.id, variantName: variant.name } : {}),
                  extraIds: chosen.map((e) => e.id),
                  extraNames: chosen.map((e) => e.name),
                  unitPrice,
                  quantity: 1,
                });
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
