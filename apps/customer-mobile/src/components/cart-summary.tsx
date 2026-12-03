import { Card, Text, useTheme } from '@pickuply/ui-native';
import { Clock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useCart } from '../lib/cart';
import { useFormat } from '../lib/format';
import { useQuote } from '../lib/queries';

export function useCartQuote() {
  const { lines, restaurant, promoCode } = useCart();
  return useQuote(
    restaurant && lines.length > 0
      ? {
          branchId: restaurant.branchId,
          items: lines.map((l) => ({
            productId: l.productId,
            ...(l.variantId ? { variantId: l.variantId } : {}),
            extraIds: l.extraIds,
            quantity: l.quantity,
            ...(l.notes ? { notes: l.notes } : {}),
          })),
          ...(promoCode ? { promoCode } : {}),
        }
      : null,
  );
}

export function Totals({
  quote,
  currency,
}: {
  quote: ReturnType<typeof useCartQuote>;
  currency: string;
}) {
  const { t } = useTranslation();
  const { money } = useFormat();
  const { colors } = useTheme();
  if (!quote.data) return null;
  const row = (label: string, value: string, strong = false) => (
    <View className="flex-row justify-between">
      <Text variant={strong ? 'h3' : 'body'} tone={strong ? 'default' : 'secondary'}>
        {label}
      </Text>
      <Text variant={strong ? 'price' : 'label'}>{value}</Text>
    </View>
  );
  return (
    <Card className="gap-2 p-4">
      {row(t('cart.subtotal'), money(quote.data.subtotal, currency))}
      {quote.data.discount > 0
        ? row(t('cart.discount'), `− ${money(quote.data.discount, currency)}`)
        : null}
      {quote.data.serviceFee > 0
        ? row(t('cart.serviceFee'), money(quote.data.serviceFee, currency))
        : null}
      <View className="my-1 h-px bg-border" />
      {row(t('cart.total'), money(quote.data.total, currency), true)}
      <View className="mt-2 flex-row items-center gap-2">
        <Clock size={16} color={colors.success} />
        <Text variant="label" tone="success">
          {t('cart.estimate', { count: quote.data.estimate.minutes })}
        </Text>
      </View>
    </Card>
  );
}
