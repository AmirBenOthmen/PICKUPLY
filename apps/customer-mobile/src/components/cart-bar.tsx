import { springs } from '@pickuply/design-tokens';
import { PressableScale, Text, useTheme } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { ShoppingBag } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { cartCount, cartEstimate, useCart } from '../lib/cart';
import { useFormat } from '../lib/format';
import { useRemoteOrdering } from '../lib/queries';

/** Floating cart bar: appears with the first item, badge bounces on every change. */
export function CartBar({ bottomOffset = 16 }: { bottomOffset?: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { money } = useFormat();
  const lines = useCart((s) => s.lines);
  const restaurant = useCart((s) => s.restaurant);
  const count = cartCount(lines);
  const remoteOrdering = useRemoteOrdering();
  const reduced = useReducedMotion();
  const bump = useSharedValue(1);

  useEffect(() => {
    if (count > 0 && !reduced)
      bump.value = withSequence(withSpring(1.25, springs.bouncy), withSpring(1, springs.bouncy));
  }, [count, bump, reduced]);
  const badge = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));

  if (!remoteOrdering || count === 0 || !restaurant) return null;
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown}
      className="absolute left-5 right-5"
      style={{ bottom: bottomOffset }}
    >
      <PressableScale
        onPress={() => {
          router.push('/cart');
        }}
        accessibilityLabel={t('cart.view', { count })}
        className="h-16 flex-row items-center rounded-lg bg-surface-inverse px-4"
        style={{ boxShadow: '0 8px 24px rgba(255, 107, 53, 0.35)' }}
      >
        <Animated.View
          style={badge}
          className="h-10 w-10 items-center justify-center rounded-pill bg-primary"
        >
          <ShoppingBag size={20} color={colors.onPrimary} />
          <View className="absolute -right-1 -top-1 h-5 min-w-[20px] items-center justify-center rounded-pill bg-accent px-1">
            <Text variant="caption" style={{ color: colors.onAccent }}>
              {String(count)}
            </Text>
          </View>
        </Animated.View>
        <View className="ms-3 flex-1">
          <Text variant="label" tone="inverse">
            {t('cart.view', { count })}
          </Text>
          <Text variant="caption" tone="inverse" numberOfLines={1} style={{ opacity: 0.75 }}>
            {restaurant.restaurantName}
          </Text>
        </View>
        <Text variant="price" tone="inverse">
          {money(cartEstimate(lines), restaurant.currency)}
        </Text>
      </PressableScale>
    </Animated.View>
  );
}
