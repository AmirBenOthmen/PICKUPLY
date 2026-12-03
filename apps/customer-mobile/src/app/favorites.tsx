import { Card, EmptyState, Skeleton, Text } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { FoodImage } from '../components/image';
import { ErrorState, Screen, ScreenHeader } from '../components/screen';
import { useFormat } from '../lib/format';
import { useFavorites } from '../lib/queries';

export default function Favorites() {
  const { t } = useTranslation();
  const { money } = useFormat();
  const fav = useFavorites();
  return (
    <Screen>
      <ScreenHeader title={t('favorites.title')} />
      {fav.isPending ? (
        <View className="gap-3 p-5">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </View>
      ) : fav.isError ? (
        <ErrorState
          onRetry={() => {
            void fav.refetch();
          }}
        />
      ) : fav.data.restaurants.length + fav.data.products.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={t('favorites.emptyTitle')}
          message={t('favorites.emptyBody')}
        />
      ) : (
        <ScrollView contentContainerClassName="gap-3 px-5 pb-16">
          {fav.data.restaurants.map((r) => (
            <Card
              key={r.id}
              onPress={() => {
                router.push({ pathname: '/restaurant/[id]', params: { id: r.id } });
              }}
              className="flex-row items-center gap-3 p-3"
            >
              <FoodImage
                uri={r.logoUrl ?? r.coverUrl}
                className="h-14 w-14"
                rounded="rounded-md"
                iconSize={22}
              />
              <Text variant="h3" className="flex-1">
                {r.name}
              </Text>
            </Card>
          ))}
          {fav.data.products.map((p) => (
            <Card
              key={p.id}
              onPress={() => {
                router.push({ pathname: '/restaurant/[id]', params: { id: p.restaurant.id } });
              }}
              className="flex-row items-center gap-3 p-3"
            >
              <FoodImage
                uri={p.imageUrl}
                className="h-14 w-14"
                rounded="rounded-md"
                iconSize={22}
              />
              <View className="flex-1">
                <Text variant="label">{p.name}</Text>
                <Text variant="caption" tone="secondary">
                  {p.restaurant.name}
                </Text>
              </View>
              <Text variant="label" tone="primary">
                {money(p.price)}
              </Text>
            </Card>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}
