import { duration, pressScale, statusTones } from '@pickuply/design-tokens';
import { formatMoney, type OrderStatus } from '@pickuply/shared-types';
import {
  ChefHat,
  CircleCheck,
  CircleX,
  Clock,
  type LucideIcon,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
} from 'lucide-react-native';
import { type ReactNode, useEffect } from 'react';
import { View, type ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Button } from './button';
import { PressableScale } from './pressable-scale';
import { Text } from './text';
import { useTheme } from './theme';

export function Card({
  className = '',
  onPress,
  children,
  ...rest
}: ViewProps & { className?: string; onPress?: () => void; children: ReactNode }) {
  const content = `rounded-lg bg-surface ${className}`;
  const shadow = {
    boxShadow: '0 1px 2px rgba(17, 24, 39, 0.06), 0 1px 3px rgba(17, 24, 39, 0.08)',
  };
  if (onPress) {
    return (
      <PressableScale
        scaleTo={pressScale.card}
        onPress={onPress}
        className={content}
        style={shadow}
        accessibilityRole="button"
      >
        {children}
      </PressableScale>
    );
  }
  return (
    <View {...rest} className={content} style={[shadow, rest.style]}>
      {children}
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon: Icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityState={{ selected }}
      className={`h-10 flex-row items-center gap-1.5 rounded-pill border px-4 ${selected ? 'border-surface-inverse bg-surface-inverse' : 'border-border bg-surface'}`}
    >
      {Icon ? (
        <Icon size={16} color={selected ? colors.textInverse : colors.text} strokeWidth={1.75} />
      ) : null}
      <Text variant="label" tone={selected ? 'inverse' : 'default'}>
        {label}
      </Text>
    </PressableScale>
  );
}

export function Badge({
  label,
  tone = 'accent',
}: {
  label: string;
  tone?: 'accent' | 'primary' | 'muted' | 'danger';
}) {
  const cls = {
    accent: 'bg-accent',
    primary: 'bg-primary',
    muted: 'bg-surface-muted',
    danger: 'bg-danger-soft',
  }[tone];
  const text = {
    accent: 'default',
    primary: 'onPrimary',
    muted: 'secondary',
    danger: 'danger',
  } as const;
  return (
    <View className={`self-start rounded-xs px-2 py-0.5 ${cls}`}>
      <Text variant="caption" tone={text[tone]}>
        {label}
      </Text>
    </View>
  );
}

const STATUS_ICON: Record<OrderStatus, LucideIcon> = {
  PENDING: Clock,
  CONFIRMED: CircleCheck,
  PREPARING: ChefHat,
  READY: ShoppingBag,
  COMPLETED: PackageCheck,
  CANCELLED: CircleX,
};

/** Status pill: color + icon + label (color is never the only signal). */
export function StatusPill({
  status,
  label,
  size = 'md',
}: {
  status: OrderStatus;
  label: string;
  size?: 'md' | 'lg';
}) {
  const { scheme } = useTheme();
  const tone = statusTones[scheme][status];
  const Icon = STATUS_ICON[status];
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={label}
      className={`flex-row items-center self-start rounded-pill ${size === 'lg' ? 'gap-2 px-4 py-2' : 'gap-1.5 px-3 py-1'}`}
      style={{ backgroundColor: tone.soft }}
    >
      <Icon size={size === 'lg' ? 18 : 14} color={tone.onSoft} strokeWidth={2} />
      <Text variant={size === 'lg' ? 'label' : 'caption'} style={{ color: tone.onSoft }}>
        {label}
      </Text>
    </View>
  );
}

export function Price({
  amount,
  currency,
  locale,
  variant = 'price',
  tone = 'default',
  strike = false,
}: {
  amount: number;
  currency: string;
  locale: string;
  variant?: 'price' | 'label' | 'body' | 'h2';
  tone?: 'default' | 'primary' | 'muted';
  strike?: boolean;
}) {
  return (
    <Text
      variant={variant}
      tone={tone}
      style={strike ? { textDecorationLine: 'line-through' } : undefined}
    >
      {formatMoney(amount, currency, locale)}
    </Text>
  );
}

/** Placeholder block shaped like the final content; gentle pulse unless reduced motion. */
export function Skeleton({
  className = '',
  style,
}: {
  className?: string;
  style?: ViewProps['style'];
}) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    opacity.value = withRepeat(
      withSequence(withTiming(0.5, { duration: 600 }), withTiming(1, { duration: 600 })),
      -1,
    );
  }, [opacity, reduced]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`rounded-md bg-surface-muted ${className}`}
      style={[animated, style]}
    />
  );
}

export function EmptyState({
  icon: Icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View className="items-center px-8 py-12">
      <View className="mb-5 h-20 w-20 items-center justify-center rounded-pill bg-primary-soft">
        <Icon size={36} color={colors.primaryText} strokeWidth={1.5} />
      </View>
      <Text variant="h3" className="mb-2 text-center">
        {title}
      </Text>
      <Text variant="body" tone="secondary" className="mb-6 text-center">
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} fullWidth={false} />
      ) : null}
    </View>
  );
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max = 50,
  labels,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  labels: { decrease: string; increase: string };
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center rounded-pill bg-surface-muted">
      <PressableScale
        accessibilityLabel={labels.decrease}
        disabled={value <= min}
        onPress={() => {
          onChange(Math.max(min, value - 1));
        }}
        className="h-11 w-11 items-center justify-center"
      >
        <Minus size={18} color={value <= min ? colors.textMuted : colors.text} />
      </PressableScale>
      <Text variant="label" className="min-w-[28px] text-center" accessibilityLiveRegion="polite">
        {String(value)}
      </Text>
      <PressableScale
        accessibilityLabel={labels.increase}
        disabled={value >= max}
        onPress={() => {
          onChange(Math.min(max, value + 1));
        }}
        className="h-11 w-11 items-center justify-center"
      >
        <Plus size={18} color={value >= max ? colors.textMuted : colors.text} />
      </PressableScale>
    </View>
  );
}

/** Animated horizontal progress for the tracker (fills to `progress` 0..1). */
export function ProgressTrack({ progress, active }: { progress: number; active: boolean }) {
  const reduced = useReducedMotion();
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = reduced
      ? progress
      : withTiming(progress, { duration: duration.slow, easing: Easing.bezier(0.2, 0, 0, 1) });
  }, [progress, reduced, width]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.round(width.value * 100)}%` }));
  return (
    <View className="h-2 overflow-hidden rounded-pill bg-surface-muted">
      <Animated.View
        className={`h-2 rounded-pill ${active ? 'bg-primary' : 'bg-success'}`}
        style={fill}
      />
    </View>
  );
}
