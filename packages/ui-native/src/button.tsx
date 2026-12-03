import type { LucideIcon } from 'lucide-react-native';
import type { ComponentType, ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PressableScale, type PressableScaleProps } from './pressable-scale';
import { Text } from './text';
import { useTheme } from './theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse';

const CONTAINER: Record<Variant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-surface-muted',
  ghost: 'bg-transparent',
  danger: 'bg-danger-soft',
  inverse: 'bg-surface-inverse',
};
const TONE = {
  primary: 'onPrimary',
  secondary: 'default',
  ghost: 'primary',
  danger: 'danger',
  inverse: 'inverse',
} as const;

export interface ButtonProps extends Omit<PressableScaleProps, 'children'> {
  label: string;
  variant?: Variant;
  size?: 'md' | 'lg' | 'xl';
  icon?: LucideIcon;
  trailing?: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
}

const HEIGHT = { md: 44, lg: 52, xl: 60 } as const;

/** Primary actions use Electric Orange with ink text (WCAG AA, see design-system.md). */
export function Button({
  label,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  trailing,
  loading = false,
  fullWidth = true,
  disabled,
  className = '',
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const toneColor = {
    primary: colors.onPrimary,
    secondary: colors.text,
    ghost: colors.primaryText,
    danger: colors.danger,
    inverse: colors.textInverse,
  }[variant];
  const inactive = Boolean(disabled) || loading;
  return (
    <PressableScale
      {...rest}
      disabled={inactive}
      accessibilityLabel={rest.accessibilityLabel ?? label}
      accessibilityState={{ busy: loading, disabled: inactive }}
      className={`flex-row items-center justify-center rounded-md px-5 ${CONTAINER[variant]} ${fullWidth ? 'w-full' : 'self-start'} ${inactive ? 'opacity-50' : ''} ${className}`}
      style={{ minHeight: HEIGHT[size] }}
    >
      {loading ? (
        <ActivityIndicator color={toneColor} />
      ) : (
        <View className="flex-row items-center gap-2">
          {Icon ? <Icon size={20} color={toneColor} strokeWidth={2} /> : null}
          <Text
            variant="label"
            tone={TONE[variant]}
            className="text-center"
            style={size === 'xl' ? { fontSize: 16 } : undefined}
          >
            {label}
          </Text>
          {trailing}
        </View>
      )}
    </PressableScale>
  );
}

/** Any icon component taking Lucide-style props (Lucide icons or a custom render). */
export type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export function IconButton({
  icon: Icon,
  label,
  onPress,
  badge,
  variant = 'surface',
  size = 44,
}: {
  icon: IconComponent;
  label: string;
  onPress?: () => void;
  badge?: number;
  variant?: 'surface' | 'ghost' | 'scrim';
  size?: number;
}) {
  const { colors } = useTheme();
  const bg = { surface: 'bg-surface', ghost: 'bg-transparent', scrim: 'bg-surface/90' }[variant];
  return (
    <PressableScale
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      className={`items-center justify-center rounded-pill ${bg}`}
      style={{ width: size, height: size }}
    >
      <Icon size={20} color={colors.text} strokeWidth={1.75} />
      {badge ? (
        <View className="absolute -right-1 -top-1 min-w-[20px] items-center rounded-pill bg-primary px-1">
          <Text variant="caption" tone="onPrimary">
            {badge > 99 ? '99+' : String(badge)}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}
