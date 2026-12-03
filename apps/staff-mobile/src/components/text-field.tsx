import { Text, useTheme } from '@pickuply/ui-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { type ComponentRef, forwardRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, type TextInputProps, View } from 'react-native';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | undefined;
  secure?: boolean;
}

/** Labeled input with error text and focus ring; secure fields get a show/hide toggle. */
export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(
  function TextField({ label, error, secure = false, ...rest }, ref) {
    const { colors } = useTheme();
    const [focused, setFocused] = useState(false);
    const { t } = useTranslation();
    const [hidden, setHidden] = useState(secure);
    return (
      <View className="gap-1.5">
        <Text variant="label" tone="secondary">
          {label}
        </Text>
        <View
          className={`h-[52px] flex-row items-center rounded-sm border bg-surface px-4 ${error ? 'border-danger' : focused ? 'border-focus' : 'border-border'}`}
        >
          <TextInput
            ref={ref}
            {...rest}
            accessibilityLabel={label}
            secureTextEntry={hidden}
            placeholderTextColor={colors.textMuted}
            onFocus={(e) => {
              setFocused(true);
              rest.onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              rest.onBlur?.(e);
            }}
            className="h-full flex-1 text-text"
            style={{ fontFamily: 'PlusJakartaSans_500Medium', fontSize: 16 }}
          />
          {secure ? (
            <Pressable
              onPress={() => {
                setHidden(!hidden);
              }}
              accessibilityRole="button"
              accessibilityLabel={hidden ? t('common.showPassword') : t('common.hidePassword')}
              hitSlop={10}
            >
              {hidden ? (
                <Eye size={20} color={colors.textMuted} />
              ) : (
                <EyeOff size={20} color={colors.textMuted} />
              )}
            </Pressable>
          ) : null}
        </View>
        {error ? (
          <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    );
  },
);
