import type { MenuProduct, OrderView } from '@pickuply/shared-types';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  QuantityStepper,
  Skeleton,
  Text,
  useTheme,
} from '@pickuply/ui-native';
import * as Haptics from 'expo-haptics';
import { CircleCheckBig, Printer, Receipt, Search, ShoppingBag } from 'lucide-react-native';
import { useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { ProductOptions } from '../../components/product-options';
import { ErrorState, Screen } from '../../components/screen';
import { errorMessage } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { usePreferences } from '../../lib/preferences';
import { useCounterOrder, usePrintReceipt, useTillMenu, useTillQuote } from '../../lib/queries';
import {
  itemCount,
  matchesSearch,
  MAX_NOTES,
  needsOptions,
  newSaleKey,
  quickLine,
  type TillLine,
  tillReducer,
} from '../../lib/till';

/**
 * Till (D-068): the cashier enters the walk-in customer's order, takes the cash payment and
 * gives the ticket number. The order goes straight to the kitchen board.
 */
export default function Till() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const tablet = width >= 900;
  const branch = usePreferences((s) => s.branch);
  const branchId = branch?.id ?? '';
  const menu = useTillMenu(branch?.restaurantId ?? '', branchId);
  const [lines, dispatch] = useReducer(tillReducer, []);
  const quote = useTillQuote(branchId, lines);
  const counter = useCounterOrder(branchId);
  const [saleKey, setSaleKey] = useState(newSaleKey);
  const [choosing, setChoosing] = useState<MenuProduct | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [ticket, setTicket] = useState<OrderView | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const currency = menu.data?.currency ?? 'TND';
  const { money } = useFormat();
  const { colors } = useTheme();
  const categories = (menu.data?.categories ?? []).filter((c) => c.products.length > 0);
  const shown = categories
    .filter((c) => category === null || c.id === category)
    .map((c) => ({ ...c, products: c.products.filter((p) => matchesSearch(p, query)) }))
    .filter((c) => c.products.length > 0);

  const add = (line: Omit<TillLine, 'key'>) => {
    dispatch({ type: 'add', line });
    void Haptics.selectionAsync().catch(() => undefined);
  };
  const pick = (p: MenuProduct) => {
    if (needsOptions(p)) setChoosing(p);
    else add(quickLine(p));
  };
  const reset = () => {
    dispatch({ type: 'clear' });
    setSaleKey(newSaleKey());
    setShowCart(false);
  };

  const cashIn = (total: number) => {
    Alert.alert(t('till.confirmTitle', { amount: money(total, currency) }), t('till.confirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        onPress: () => {
          counter.mutate(
            { lines, saleKey },
            {
              onSuccess: (order) => {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                  () => undefined,
                );
                setTicket(order);
                reset();
              },
              onError: (e) => {
                Alert.alert(t('common.errorTitle'), errorMessage(t, e));
              },
            },
          );
        },
      },
    ]);
  };
  if (ticket) {
    return (
      <TicketView
        order={ticket}
        onNext={() => {
          setTicket(null);
        }}
      />
    );
  }

  const menuView = (
    <ScrollView
      contentContainerClassName="gap-4 px-5 pb-28 pt-3"
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={[1]}
    >
      <Text variant="h1">{t('till.title')}</Text>
      <View className="gap-3 bg-background pb-1">
        <View className="h-12 flex-row items-center gap-2 rounded-md border border-border bg-surface px-3">
          <Search size={18} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('till.search')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('till.search')}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            className="h-12 flex-1 text-text"
            style={{ fontFamily: 'PlusJakartaSans_500Medium', fontSize: 16 }}
          />
        </View>
        {categories.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2"
          >
            <Chip
              label={t('till.all')}
              selected={category === null}
              onPress={() => {
                setCategory(null);
              }}
            />
            {categories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={category === c.id}
                onPress={() => {
                  setCategory(category === c.id ? null : c.id);
                }}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>
      {menu.isPending ? (
        [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)
      ) : menu.isError ? (
        <ErrorState
          onRetry={() => {
            void menu.refetch();
          }}
        />
      ) : categories.length === 0 ? (
        <EmptyState icon={ShoppingBag} title={t('till.title')} message={t('till.menuEmpty')} />
      ) : shown.length === 0 ? (
        <EmptyState icon={Search} title={t('till.noResults')} message={t('till.noResultsHint')} />
      ) : (
        shown.map((c) => (
          <View key={c.id} className="gap-2">
            <Text variant="overline" tone="muted" className="mt-2">
              {c.name}
            </Text>
            <View className="flex-row flex-wrap gap-3">
              {c.products.map((p) => (
                <ProductTile
                  key={p.id}
                  product={p}
                  currency={currency}
                  columns={tablet ? 3 : 2}
                  onPress={() => {
                    pick(p);
                  }}
                />
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );

  const cart = (
    <CartPanel
      lines={lines}
      currency={currency}
      total={quote.data && !quote.isPlaceholderData ? quote.data.total : null}
      pricingError={quote.isError ? errorMessage(t, quote.error) : null}
      busy={counter.isPending}
      onQuantity={(key, quantity) => {
        dispatch({ type: 'setQuantity', key, quantity });
      }}
      onNotes={(key, notes) => {
        dispatch({ type: 'setNotes', key, notes });
      }}
      onClear={reset}
      onCashIn={cashIn}
      {...(tablet
        ? {}
        : {
            onBack: () => {
              setShowCart(false);
            },
          })}
    />
  );

  return (
    <Screen>
      {tablet ? (
        <View className="flex-1 flex-row">
          <View className="flex-1">{menuView}</View>
          <View className="w-[400px] border-l border-border">{cart}</View>
        </View>
      ) : showCart ? (
        cart
      ) : (
        <View className="flex-1">
          {menuView}
          {lines.length > 0 ? (
            <View className="absolute bottom-0 left-0 right-0 px-5 pb-4">
              <Button
                size="xl"
                icon={Receipt}
                label={`${t('till.viewCart')} · ${itemCount(lines)}`}
                onPress={() => {
                  setShowCart(true);
                }}
              />
            </View>
          ) : null}
        </View>
      )}
      {choosing ? (
        <ProductOptions
          product={choosing}
          currency={currency}
          onClose={() => {
            setChoosing(null);
          }}
          onAdd={(line) => {
            add(line);
            setChoosing(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

function ProductTile({
  product,
  currency,
  columns,
  onPress,
}: {
  product: MenuProduct;
  currency: string;
  columns: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { money } = useFormat();
  const available = product.isAvailable;
  const width = columns === 3 ? 'w-[31.5%]' : 'w-[47.5%]';
  return (
    <View className={width}>
      {available ? (
        <Card onPress={onPress} className="min-h-[96px] justify-between gap-2 p-4">
          <Text variant="bodyStrong" numberOfLines={2}>
            {product.name}
          </Text>
          <Text variant="label" tone="primary">
            {money(product.price, currency)}
          </Text>
        </Card>
      ) : (
        <Card className="min-h-[96px] justify-between gap-2 p-4 opacity-50">
          <Text variant="bodyStrong" tone="muted" numberOfLines={2}>
            {product.name}
          </Text>
          <Text variant="label" tone="danger">
            {t('till.soldOut')}
          </Text>
        </Card>
      )}
    </View>
  );
}

function CartPanel({
  lines,
  currency,
  total,
  pricingError,
  busy,
  onQuantity,
  onNotes,
  onClear,
  onCashIn,
  onBack,
}: {
  lines: TillLine[];
  currency: string;
  total: number | null;
  pricingError: string | null;
  busy: boolean;
  onQuantity: (key: string, quantity: number) => void;
  onNotes: (key: string, notes: string) => void;
  onClear: () => void;
  onCashIn: (total: number) => void;
  onBack?: () => void;
}) {
  const { t } = useTranslation();
  const { money } = useFormat();
  const { colors } = useTheme();
  return (
    <View className="flex-1">
      <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
        <Text variant="h2">
          {t('till.cart')} · {itemCount(lines)}
        </Text>
        {lines.length > 0 ? (
          <Button label={t('till.clear')} variant="ghost" fullWidth={false} onPress={onClear} />
        ) : null}
      </View>
      <ScrollView contentContainerClassName="gap-2 px-5 pb-4" keyboardShouldPersistTaps="handled">
        {lines.length === 0 ? (
          <Text tone="secondary" className="py-10 text-center">
            {t('till.cartEmpty')}
          </Text>
        ) : (
          lines.map((l) => (
            <Card key={l.key} className="gap-2 p-4">
              <View className="flex-row items-start gap-3">
                <View className="flex-1">
                  <Text variant="bodyStrong">{l.name}</Text>
                  {l.variantName || l.extraNames.length > 0 ? (
                    <Text variant="caption" tone="secondary">
                      {[l.variantName, ...l.extraNames].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                </View>
                <Text variant="label">{money(l.unitPrice * l.quantity, currency)}</Text>
              </View>
              <QuantityStepper
                value={l.quantity}
                onChange={(q) => {
                  onQuantity(l.key, q);
                }}
                labels={{ decrease: t('till.decrease'), increase: t('till.increase') }}
              />
              <TextInput
                value={l.notes ?? ''}
                onChangeText={(v) => {
                  onNotes(l.key, v);
                }}
                placeholder={t('till.notesPlaceholder')}
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={t('till.notes', { name: l.name })}
                maxLength={MAX_NOTES}
                returnKeyType="done"
                className="min-h-[44px] rounded-sm border border-border bg-background px-3 text-text"
                style={{ fontFamily: 'PlusJakartaSans_500Medium', fontSize: 15 }}
              />
            </Card>
          ))
        )}
      </ScrollView>
      <View className="gap-2 border-t border-border px-5 pb-4 pt-3">
        {pricingError ? (
          <Text tone="danger" accessibilityRole="alert">
            {pricingError}
          </Text>
        ) : null}
        <View className="flex-row items-baseline justify-between">
          <Text variant="h3">{t('till.total')}</Text>
          <Text variant="h2" accessibilityLiveRegion="polite">
            {lines.length === 0
              ? money(0, currency)
              : total === null
                ? t('till.pricing')
                : money(total, currency)}
          </Text>
        </View>
        <Button
          size="xl"
          label={
            total === null
              ? t('till.pricing')
              : t('till.checkout', { amount: money(total, currency) })
          }
          disabled={lines.length === 0 || total === null || pricingError !== null}
          loading={busy}
          onPress={() => {
            if (total !== null) onCashIn(total);
          }}
        />
        {onBack ? (
          <Button label={t('till.backToMenu')} variant="secondary" onPress={onBack} />
        ) : null}
      </View>
    </View>
  );
}

/** Shown after cash-in: the number to give (or read out) to the customer. */
function TicketView({ order, onNext }: { order: OrderView; onNext: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { money } = useFormat();
  const print = usePrintReceipt();
  const printTicket = () => {
    print.mutate(
      { orderId: order.id, lang: i18n.language },
      {
        onError: (e) => {
          Alert.alert(t('till.printFailed'), errorMessage(t, e));
        },
      },
    );
  };
  return (
    <Screen>
      <ScrollView contentContainerClassName="flex-grow items-center justify-center gap-5 px-6 py-8">
        <Animated.View entering={ZoomIn.springify().damping(14)}>
          <CircleCheckBig size={72} color={colors.success} />
        </Animated.View>
        <Text variant="h3" tone="secondary">
          {t('till.ticketTitle')}
        </Text>
        <Text
          variant="display"
          className="text-center"
          style={{ fontSize: 96, lineHeight: 104 }}
          accessibilityLabel={`${t('till.ticketTitle')} ${order.number}`}
        >
          {order.number}
        </Text>
        <Card className="w-full max-w-[480px] gap-2 p-5">
          {order.items.map((i) => (
            <View key={i.id} className="flex-row justify-between gap-3">
              <Text className="flex-1">
                {i.quantity}× {i.productName}
                {i.variantName ? ` (${i.variantName})` : ''}
                {i.notes ? ` · “${i.notes}”` : ''}
              </Text>
              <Text variant="label">{money(i.lineTotal, order.currency)}</Text>
            </View>
          ))}
          <View className="mt-2 flex-row justify-between border-t border-border pt-3">
            <Text variant="h3">{t('till.total')}</Text>
            <Text variant="h3">{money(order.total, order.currency)}</Text>
          </View>
          <Text variant="label" tone="success">
            {t('till.paid')} · {t('till.estimate', { min: order.estimatedPrepMinutes })}
          </Text>
        </Card>
        <Text tone="secondary" className="max-w-[480px] text-center">
          {t('till.ticketHint')}
        </Text>
        <View className="w-full max-w-[480px] gap-3">
          <Button
            size="xl"
            icon={Printer}
            label={t('till.print')}
            loading={print.isPending}
            onPress={printTicket}
          />
          <Button size="xl" variant="secondary" label={t('till.newSale')} onPress={onNext} />
        </View>
      </ScrollView>
    </Screen>
  );
}
