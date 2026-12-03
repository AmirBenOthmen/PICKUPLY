import { stagger } from '@pickuply/design-tokens';
import {
  Card,
  Chip,
  IconButton,
  PressableScale,
  Skeleton,
  Text,
  useTheme,
} from '@pickuply/ui-native';
import { router } from 'expo-router';
import { Bell, Search, Tag } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { cuisineIcon, FoodImage } from '../../components/image';
import { RestaurantCard } from '../../components/restaurant-card';
import { ErrorState, Screen } from '../../components/screen';
import { useAuth } from '../../lib/auth';
import { useFormat } from '../../lib/format';
import { useHome, useNotifications } from '../../lib/queries';

function SectionTitle({ title }: { title: string }) {
  return (
    <Text variant="h2" className="mb-3 mt-8 px-5">
      {title}
    </Text>
  );
}

function HomeSkeleton() {
  return (
    <View className="gap-4 px-5 pt-6">
      <Skeleton className="h-10 w-2/3" />
      <View className="flex-row gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-10 w-24 rounded-pill" />
        ))}
      </View>
      <Skeleton className="h-56 w-full rounded-lg" />
      <Skeleton className="h-56 w-full rounded-lg" />
    </View>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { money } = useFormat();
  const user = useAuth((s) => s.user);
  const home = useHome();
  const unread = useNotifications().data?.unread ?? 0;

  return (
    <Screen>
      <ScrollView
        contentContainerClassName="pb-40"
        refreshControl={
          <RefreshControl
            refreshing={home.isRefetching}
            onRefresh={() => {
              void home.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View className="flex-row items-start justify-between px-5 pt-4">
          <View className="flex-1">
            <Text variant="label" tone="secondary">
              {user ? t('home.greeting', { name: user.firstName }) : t('home.greetingGuest')}
            </Text>
            <Text variant="display" className="mt-1">
              {t('home.headline')}
            </Text>
          </View>
          {user ? (
            <IconButton
              icon={Bell}
              label={t('notifications.title')}
              badge={unread}
              onPress={() => {
                router.push('/notifications');
              }}
            />
          ) : null}
        </View>

        <PressableScale
          onPress={() => {
            router.push('/(tabs)/search');
          }}
          accessibilityLabel={t('home.searchPlaceholder')}
          className="mx-5 mt-5 h-14 flex-row items-center gap-3 rounded-md border border-border bg-surface px-4"
        >
          <Search size={20} color={colors.textMuted} />
          <Text tone="muted">{t('home.searchPlaceholder')}</Text>
        </PressableScale>

        {home.isPending ? (
          <HomeSkeleton />
        ) : home.isError ? (
          <ErrorState
            onRetry={() => {
              void home.refetch();
            }}
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2 px-5 pt-5"
            >
              {home.data.cuisines.map((c, i) => (
                <Animated.View key={c.id} entering={FadeInRight.delay(i * stagger.delay)}>
                  <Chip
                    label={c.name}
                    icon={cuisineIcon(c.icon)}
                    onPress={() => {
                      router.push({ pathname: '/(tabs)/search', params: { cuisine: c.slug } });
                    }}
                  />
                </Animated.View>
              ))}
            </ScrollView>

            {home.data.promotions.length > 0 ? (
              <>
                <SectionTitle title={t('home.offers')} />
                <FlatList
                  horizontal
                  data={home.data.promotions}
                  keyExtractor={(p) => p.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-3 px-5"
                  renderItem={({ item }) => (
                    <PressableScale
                      onPress={() => {
                        router.push({
                          pathname: '/restaurant/[id]',
                          params: { id: item.restaurant.id },
                        });
                      }}
                      className="w-72 overflow-hidden rounded-lg bg-surface-inverse p-5"
                    >
                      <View className="absolute -right-8 -top-8 h-32 w-32 rounded-pill bg-primary/30" />
                      <View className="mb-3 h-9 w-9 items-center justify-center rounded-pill bg-primary">
                        <Tag size={18} color={colors.onPrimary} />
                      </View>
                      <Text variant="h3" tone="inverse" numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text
                        variant="caption"
                        tone="inverse"
                        className="mt-1"
                        style={{ opacity: 0.75 }}
                      >
                        {item.restaurant.name}
                      </Text>
                      <View className="mt-4 self-start rounded-xs bg-accent px-2 py-1">
                        <Text variant="overline" style={{ color: colors.onAccent }}>
                          {t('home.code', { code: item.code })}
                        </Text>
                      </View>
                    </PressableScale>
                  )}
                />
              </>
            ) : null}

            <SectionTitle title={t('home.featured')} />
            <View className="gap-4 px-5">
              {home.data.featuredRestaurants.slice(0, 8).map((r, i) => (
                <Animated.View
                  key={r.id}
                  entering={FadeInDown.delay(Math.min(i, stagger.maxItems) * stagger.delay)
                    .springify()
                    .damping(20)}
                >
                  <RestaurantCard restaurant={r} />
                </Animated.View>
              ))}
            </View>

            {home.data.popularProducts.length > 0 ? (
              <>
                <SectionTitle title={t('home.popular')} />
                <FlatList
                  horizontal
                  data={home.data.popularProducts}
                  keyExtractor={(p) => p.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-3 px-5"
                  renderItem={({ item }) => (
                    <Card
                      onPress={() => {
                        router.push({
                          pathname: '/restaurant/[id]',
                          params: { id: item.restaurant.id },
                        });
                      }}
                      className="w-44 overflow-hidden"
                    >
                      <FoodImage uri={item.imageUrl} className="h-28 w-44" rounded="rounded-none" />
                      <View className="gap-1 p-3">
                        <Text variant="label" numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text variant="caption" tone="secondary" numberOfLines={1}>
                          {item.restaurant.name}
                        </Text>
                        <Text variant="label" tone="primary">
                          {money(item.price)}
                        </Text>
                      </View>
                    </Card>
                  )}
                />
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
