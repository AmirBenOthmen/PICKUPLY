import { nativeFontFiles, textStyles, type TextStyleName } from '@pickuply/design-tokens';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTheme } from './theme';

export type TextTone =
  | 'default'
  | 'secondary'
  | 'muted'
  | 'inverse'
  | 'primary'
  | 'onPrimary'
  | 'success'
  | 'danger'
  | 'warning';

export interface TextProps extends RNTextProps {
  variant?: TextStyleName;
  tone?: TextTone;
  className?: string;
}

const TONE_CLASS: Record<TextTone, string> = {
  default: 'text-text',
  secondary: 'text-text-secondary',
  muted: 'text-text-muted',
  inverse: 'text-text-inverse',
  primary: 'text-primary-text',
  onPrimary: 'text-on-primary',
  success: 'text-success',
  danger: 'text-danger',
  warning: 'text-warning',
};

/** Typography from the design tokens; switches to IBM Plex Sans Arabic for Arabic. */
export function Text({
  variant = 'body',
  tone = 'default',
  className = '',
  style,
  ...rest
}: TextProps) {
  const { script } = useTheme();
  const t = textStyles[variant];
  const files = script === 'arabic' ? nativeFontFiles.arabic : nativeFontFiles[t.role];
  const fontFamily = files[t.fontWeight] ?? files[700] ?? files[400];
  const base: TextStyle = {
    fontFamily,
    fontSize: t.fontSize,
    lineHeight: script === 'arabic' ? Math.round(t.lineHeight * 1.1) : t.lineHeight,
    letterSpacing: script === 'arabic' ? 0 : t.letterSpacing,
    ...('textTransform' in t && script !== 'arabic' ? { textTransform: t.textTransform } : {}),
    ...('tabularNums' in t ? { fontVariant: ['tabular-nums'] } : {}),
  };
  return <RNText {...rest} className={`${TONE_CLASS[tone]} ${className}`} style={[base, style]} />;
}
