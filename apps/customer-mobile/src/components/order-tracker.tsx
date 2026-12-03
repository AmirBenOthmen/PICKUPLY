import { springs, trackerSteps } from '@pickuply/design-tokens';
import type { OrderStatus } from '@pickuply/shared-types';
import { ProgressTrack, Text, useTheme } from '@pickuply/ui-native';
import { Check } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useFormat } from '../lib/format';

/** Step tracker CONFIRMED → PREPARING → READY → COMPLETED with a pulsing active step. */
export function OrderTracker({
  status,
  timeline,
}: {
  status: OrderStatus;
  timeline: { status: OrderStatus; at: string }[];
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { time } = useFormat();
  const reduced = useReducedMotion();
  const current = trackerSteps.indexOf(status as (typeof trackerSteps)[number]);
  const activeIndex = status === 'PENDING' ? -1 : current;
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduced || status === 'COMPLETED') return;
    pulse.value = withRepeat(
      withSequence(withTiming(1.25, { duration: 700 }), withTiming(1, { duration: 700 })),
      -1,
    );
  }, [reduced, status, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 2 - pulse.value,
  }));
  const pop = useSharedValue(0.6);
  useEffect(() => {
    pop.value = withSpring(1, springs.bouncy);
  }, [activeIndex, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const progress = Math.max(0, activeIndex) / (trackerSteps.length - 1);
  return (
    <View className="gap-5">
      <ProgressTrack
        progress={status === 'PENDING' ? 0.05 : progress}
        active={status !== 'COMPLETED'}
      />
      <View className="gap-4">
        {trackerSteps.map((step, i) => {
          const done = i < activeIndex || status === 'COMPLETED';
          const active = i === activeIndex && status !== 'COMPLETED';
          const at = timeline.find((h) => h.status === step)?.at;
          return (
            <View
              key={step}
              className="flex-row items-center gap-3"
              accessibilityState={{ selected: active }}
            >
              <View className="h-7 w-7 items-center justify-center">
                {active ? (
                  <Animated.View
                    style={pulseStyle}
                    className="absolute h-7 w-7 rounded-pill bg-primary/30"
                  />
                ) : null}
                <Animated.View
                  style={active ? popStyle : undefined}
                  className={`h-5 w-5 items-center justify-center rounded-pill ${done ? 'bg-success' : active ? 'bg-primary' : 'bg-surface-muted'}`}
                >
                  {done ? <Check size={12} color={colors.surface} strokeWidth={3} /> : null}
                </Animated.View>
              </View>
              <Text
                variant={active ? 'bodyStrong' : 'body'}
                tone={done || active ? 'default' : 'muted'}
                className="flex-1"
              >
                {t(`order.status.${step}`)}
              </Text>
              {at ? (
                <Text variant="caption" tone="muted">
                  {time(at)}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
