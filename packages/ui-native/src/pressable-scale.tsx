import { pressScale, springs } from '@pickuply/design-tokens';
import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends PressableProps {
  /** Scale while pressed (defaults to the button press scale). */
  scaleTo?: number;
  haptic?: boolean;
  className?: string;
}

/** Subtle press feedback (snappy spring + light haptic). No movement with reduced motion. */
export function PressableScale({
  scaleTo = pressScale.button,
  haptic = true,
  onPressIn,
  onPressOut,
  style,
  disabled,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityState={{ disabled: Boolean(disabled), ...rest.accessibilityState }}
      onPressIn={(e) => {
        if (!reduced) scale.value = withSpring(scaleTo, springs.snappy);
        if (haptic)
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, springs.snappy);
        onPressOut?.(e);
      }}
      style={[animated, style]}
    />
  );
}
