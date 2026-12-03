import {
  Badge,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Skeleton,
  Text,
  useTheme,
} from '@pickuply/ui-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Heart,
  MapPin,
  Star,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, ScrollView, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartBar } from '../../components/cart-bar';
import { FoodImage } from '../../components/image';
import { ErrorState } from '../../components/screen';
import { useAuth } from '../../lib/auth';
import { useFormat } from '../../lib/format';
import { useFavorites, useMenu, useRestaurant, useToggleFavorite } from '../../lib/queries';

const COVER = 260;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function RestaurantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { money, locale } = useFormat();
  const insets = useSafeAreaInsets();
  const restaurant = useRestaurant(id);
  const [branchId, setBranchId] = useState<string | null>(null);
  const branch =
    restaurant.data?.branches.find((b) => b.id === branchId) ??
    restaurant.data?.branches.find((b) => b.isOpen) ??
    restaurant.data?.branches[0];
  const menu = useMenu(restaurant.data?.id, branch?.id ?? null);
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const favorites = useFavorites();
  const toggle = useToggleFavorite();
  const isFavorite = favorites.data?.restaurants.some((r) => r.id === restaurant.data?.id) ?? false;
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const offsets = useRef<Record<string, number>>({});
  const scrollRef = useRef<Animated.ScrollView>(null);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Parallax cover: moves at half speed and stretches on overscroll.
  const coverStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(scrollY.value, [-COVER, 0, COVER], [-COVER / 2, 0, COVER * 0.5]) },
      { scale: interpolate(scrollY.value, [-COVER, 0], [2, 1], 'clamp') },
    ],
  }));
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [COVER - 120, COVER - 60], [0, 1], 'clamp'),
  }));

  const dayNames = useMemo(
    () =>
      DAYS.map((_, i) =>
        new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2026, 10, 1 + i)),
      ),
    [locale],
  );
  const BackIcon = I18nManager.isRTL ? ArrowRight : ArrowLeft;

  if (restaurant.isPending) {
    return (
      <View className="flex-1 bg-background">
        <Skeleton className="h-64 w-full rounded-none" />
        <View className="gap-3 p-5">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-28 w-full" />
        </View>
      </View>
    );
  }
  if (restaurant.isError)
    return (
      <View className="flex-1 justify-center bg-background">
        <ErrorState
          onRetry={() => {
            void restaurant.refetch();
          }}
        />
      </View>
    );
  const r = restaurant.data;

  return (
    <View className="flex-1 bg-background">
      <Animated.View
        className="absolute left-0 right-0 top-0 z-10 flex-row items-center gap-3 bg-surface px-4 pb-3"
        style={[{ paddingTop: insets.top + 8 }, headerStyle]}
        pointerEvents="none"
      >
        <View className="w-11" />
        <Text variant="h3" numberOfLines={1} className="flex-1">
          {r.name}
        </Text>
      </Animated.View>
      <View
        className="absolute z-20 w-full flex-row justify-between px-4"
        style={{ top: insets.top + 8 }}
      >
        <IconButton
          icon={BackIcon}
          label={t('common.back')}
          variant="scrim"
          onPress={() => {
            router.back();
          }}
        />
        {signedIn ? (
          <IconButton
            icon={() => (
              <Heart
                size={20}
                color={isFavorite ? colors.danger : colors.text}
                fill={isFavorite ? colors.danger : 'transparent'}
              />
            )}
            label={isFavorite ? t('favorites.remove') : t('favorites.add')}
            variant="scrim"
            onPress={() => {
              toggle.mutate({ kind: 'restaurants', id: r.id, on: !isFavorite });
            }}
          />
        ) : null}
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerClassName="pb-40"
        stickyHeaderIndices={[2]}
      >
        <Animated.View style={[{ height: COVER }, coverStyle]}>
          <FoodImage
            uri={r.coverUrl}
            icon={r.cuisines[0]?.icon}
            className="h-full w-full"
            rounded="rounded-none"
            iconSize={64}
          />
        </Animated.View>
        <View className="-mt-6 rounded-t-xl bg-background px-5 pt-6">
          <Text variant="display">{r.name}</Text>
          <Text tone="secondary" className="mt-1">
            {r.cuisines.map((c) => c.name).join(' · ')}
          </Text>
          <View className="mt-3 flex-row flex-wrap items-center gap-4">
            {r.ratingCount > 0 ? (
              <View className="flex-row items-center gap-1">
                <Star size={16} color={colors.warning} fill={colors.warning} />
                <Text variant="label">{r.ratingAvg.toFixed(1)}</Text>
                <Text variant="caption" tone="muted">
                  {t('restaurant.reviews', { count: r.ratingCount })}
                </Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-1">
              <Clock size={16} color={colors.textSecondary} />
              <Text variant="label" tone="secondary">
                {t('restaurant.prep', { count: branch?.prepMinutes ?? r.prepMinutes })}
              </Text>
            </View>
          </View>
          {r.description ? (
            <Text tone="secondary" className="mt-3">
              {r.description}
            </Text>
          ) : null}

          {r.branches.length > 1 ? (
            <View className="mt-5 gap-2">
              <Text variant="overline" tone="muted">
                {t('restaurant.chooseBranch')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2"
              >
                {r.branches.map((b) => (
                  <Chip
                    key={b.id}
                    label={`${b.name}${b.isOpen ? '' : ` · ${t('common.closed')}`}`}
                    icon={MapPin}
                    selected={b.id === branch?.id}
                    onPress={() => {
                      setBranchId(b.id);
                    }}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {branch ? (
            <Card className="mt-4 flex-row items-center gap-3 p-4">
              <View className="h-10 w-10 items-center justify-center rounded-pill bg-primary-soft">
                <MapPin size={20} color={colors.primaryText} />
              </View>
              <View className="flex-1">
                <Text variant="caption" tone="muted">
                  {t('restaurant.pickupAt')}
                </Text>
                <Text variant="label">
                  {branch.name} — {branch.street}, {branch.city}
                </Text>
              </View>
              <Badge
                label={branch.isOpen ? t('common.open') : t('common.closed')}
                tone={branch.isOpen ? 'accent' : 'muted'}
              />
            </Card>
          ) : null}
          {branch && !branch.isOpen ? (
            <Text variant="caption" tone="warning" className="mt-3">
              {t('restaurant.closedNotice')}
            </Text>
          ) : null}
          {r.promotions.map((p) => (
            <View
              key={p.id}
              className="mt-3 flex-row items-center gap-2 rounded-md bg-accent-soft p-3"
            >
              <Badge label={p.code} tone="accent" />
              <Text variant="label" className="flex-1">
                {p.title}
              </Text>
            </View>
          ))}
        </View>

        <View className="border-b border-border bg-background">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2 px-5 py-3"
          >
            {menu.data?.categories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={activeCategory === c.id}
                onPress={() => {
                  setActiveCategory(c.id);
                  scrollRef.current?.scrollTo({
                    y: (offsets.current[c.id] ?? 0) - 64,
                    animated: true,
                  });
                }}
              />
            ))}
          </ScrollView>
        </View>

        <View className="px-5">
          {menu.isPending ? (
            <View className="gap-3 pt-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </View>
          ) : menu.isError ? (
            <ErrorState
              onRetry={() => {
                void menu.refetch();
              }}
            />
          ) : menu.data.categories.length === 0 ? (
            <EmptyState icon={UtensilsCrossed} title={t('search.emptyTitle')} message="" />
          ) : (
            menu.data.categories.map((c) => (
              <View
                key={c.id}
                onLayout={(e) => {
                  offsets.current[c.id] = e.nativeEvent.layout.y + COVER + 200;
                }}
                className="pt-6"
              >
                <Text variant="h2" className="mb-3">
                  {c.name}
                </Text>
                <View className="gap-3">
                  {c.products.map((p) => (
                    <Card
                      key={p.id}
                      onPress={
                        p.isAvailable && branch
                          ? () => {
                              router.push({
                                pathname: '/product/[id]',
                                params: { id: p.id, restaurantId: r.id, branchId: branch.id },
                              });
                            }
                          : undefined
                      }
                      className={`flex-row gap-3 p-3 ${p.isAvailable ? '' : 'opacity-50'}`}
                    >
                      <View className="flex-1 justify-between py-1">
                        <View>
                          <View className="flex-row items-center gap-2">
                            <Text variant="h3" numberOfLines={1} className="shrink">
                              {p.name}
                            </Text>
                            {p.isFeatured ? (
                              <Star
                                size={14}
                                color={colors.primaryText}
                                fill={colors.primaryText}
                              />
                            ) : null}
                          </View>
                          {p.description ? (
                            <Text
                              variant="caption"
                              tone="secondary"
                              numberOfLines={2}
                              className="mt-1"
                            >
                              {p.description}
                            </Text>
                          ) : null}
                        </View>
                        <View className="mt-2 flex-row items-center gap-2">
                          <Text variant="label" tone="primary">
                            {money(p.price, menu.data.currency)}
                          </Text>
                          {!p.isAvailable ? (
                            <Badge label={t('restaurant.unavailable')} tone="muted" />
                          ) : null}
                          {p.tags.slice(0, 2).map((tag) => (
                            <Badge key={tag} label={tag} tone="muted" />
                          ))}
                        </View>
                      </View>
                      <FoodImage
                        uri={p.imageUrl}
                        icon={r.cuisines[0]?.icon}
                        className="h-24 w-24"
                        rounded="rounded-md"
                        iconSize={28}
                      />
                    </Card>
                  ))}
                </View>
              </View>
            ))
          )}

          {branch && branch.openingHours.length > 0 ? (
            <View className="mt-8 gap-2">
              <Text variant="h3">{t('restaurant.hours')}</Text>
              {branch.openingHours.map((h, i) => (
                <View key={`${h.dayOfWeek}-${h.opensAt}-${i}`} className="flex-row justify-between">
                  <Text tone="secondary">{dayNames[h.dayOfWeek]}</Text>
                  <Text variant="label">
                    {h.opensAt} – {h.closesAt}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>
      <CartBar bottomOffset={insets.bottom + 16} />
    </View>
  );
}
