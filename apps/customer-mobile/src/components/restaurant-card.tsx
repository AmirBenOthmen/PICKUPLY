import type { RestaurantSummary } from '@pickuply/shared-types';
import { Card, Text, useTheme } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { Clock, MapPin, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { FoodImage } from './image';

export function RestaurantCard({
  restaurant,
  width,
}: {
  restaurant: RestaurantSummary;
  width?: number;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Card
      onPress={() => {
        router.push({ pathname: '/restaurant/[id]', params: { id: restaurant.id } });
      }}
      className="overflow-hidden"
    >
      <View style={width ? { width } : undefined}>
        <View>
          <FoodImage
            uri={restaurant.coverUrl}
            icon={restaurant.cuisines[0]?.icon}
            className="h-36 w-full"
            rounded="rounded-none"
            iconSize={44}
          />
          {!restaurant.isOpen ? (
            <View className="absolute inset-0 items-center justify-center bg-surface-inverse/50">
              <View className="rounded-pill bg-surface px-3 py-1">
                <Text variant="caption">{t('common.closed')}</Text>
              </View>
            </View>
          ) : null}
        </View>
        <View className="gap-1 p-4">
          <Text variant="h3" numberOfLines={1}>
            {restaurant.name}
          </Text>
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {restaurant.cuisines.map((c) => c.name).join(' · ')}
          </Text>
          <View className="mt-1 flex-row items-center gap-3">
            {restaurant.ratingCount > 0 ? (
              <View className="flex-row items-center gap-1">
                <Star size={14} color={colors.warning} fill={colors.warning} />
                <Text variant="caption">{restaurant.ratingAvg.toFixed(1)}</Text>
                <Text variant="caption" tone="muted">
                  ({restaurant.ratingCount})
                </Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-1">
              <Clock size={14} color={colors.textSecondary} />
              <Text variant="caption" tone="secondary">
                {t('restaurant.prep', { count: restaurant.prepMinutes })}
              </Text>
            </View>
            {restaurant.distanceKm !== null ? (
              <View className="flex-row items-center gap-1">
                <MapPin size={14} color={colors.textSecondary} />
                <Text variant="caption" tone="secondary">
                  {t('common.km', { value: restaurant.distanceKm })}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Card>
  );
}
