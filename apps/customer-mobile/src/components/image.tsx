import { useTheme } from '@pickuply/ui-native';
import { Image } from 'expo-image';
import {
  Beef,
  Coffee,
  Fish,
  Flame,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';

const ICONS: Record<string, LucideIcon> = {
  soup: Soup,
  sandwich: Sandwich,
  beef: Beef,
  pizza: Pizza,
  salad: Salad,
  coffee: Coffee,
  flame: Flame,
  fish: Fish,
};
export const cuisineIcon = (name?: string): LucideIcon =>
  (name ? ICONS[name] : undefined) ?? UtensilsCrossed;

/** Food image with blur-up fade; branded placeholder (cream + cuisine icon) when there is no photo. */
export function FoodImage({
  uri,
  icon,
  className = '',
  iconSize = 40,
  rounded = 'rounded-lg',
}: {
  uri: string | null | undefined;
  icon?: string;
  className?: string;
  iconSize?: number;
  rounded?: string;
}) {
  const { colors } = useTheme();
  const Icon = cuisineIcon(icon);
  if (!uri) {
    return (
      <View
        className={`items-center justify-center overflow-hidden bg-primary-soft ${rounded} ${className}`}
        accessibilityElementsHidden
      >
        <View className="absolute -right-6 -top-6 h-24 w-24 rounded-pill bg-primary/10" />
        <View className="absolute -bottom-8 -left-4 h-20 w-20 rounded-pill bg-accent/40" />
        <Icon size={iconSize} color={colors.primaryText} strokeWidth={1.5} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      className={`${rounded} ${className}`}
      contentFit="cover"
      transition={240}
      accessibilityIgnoresInvertColors
    />
  );
}
