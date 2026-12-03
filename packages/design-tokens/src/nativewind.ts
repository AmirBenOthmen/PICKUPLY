import { hexToRgb } from './contrast';
import { type ColorTheme, lightTheme } from './colors';
import { radius, spacing } from './scale';
import { nativeFontFiles, textStyles } from './typography';

const kebab = (value: string): string => value.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Semantic colors exposed as Tailwind classes (`bg-surface`, `text-primary-text`, ...). */
export const nativeColorNames = (Object.keys(lightTheme) as (keyof ColorTheme)[]).filter(
  (k) => k !== 'scrim',
);

/**
 * CSS variables for one theme, as "R G B" triplets so Tailwind opacity modifiers work
 * (`bg-primary/20`). Apply with NativeWind's `vars()` on the root view.
 */
export function themeVars(theme: ColorTheme): Record<string, string> {
  return Object.fromEntries(
    nativeColorNames.map((k) => [`--color-${kebab(k)}`, hexToRgb(theme[k]).join(' ')]),
  );
}

/** Tailwind (v3) preset content for NativeWind apps. Serialized to tailwind/preset.cjs by the build. */
export function buildTailwindPreset(): Record<string, unknown> {
  const colors = Object.fromEntries(
    nativeColorNames.map((k) => [kebab(k), `rgb(var(--color-${kebab(k)}) / <alpha-value>)`]),
  );
  const fontFamily: Record<string, string[]> = {};
  for (const [weight, file] of Object.entries(nativeFontFiles.text)) {
    fontFamily[weight === '400' ? 'sans' : `sans-${weight}`] = [file];
  }
  for (const [weight, file] of Object.entries(nativeFontFiles.display)) {
    fontFamily[`display-${weight}`] = [file];
  }
  const fontSize = Object.fromEntries(
    Object.entries(textStyles).map(([name, s]) => [
      kebab(name),
      [
        `${s.fontSize}px`,
        { lineHeight: `${s.lineHeight}px`, letterSpacing: `${s.letterSpacing}px` },
      ],
    ]),
  );
  return {
    theme: {
      extend: {
        colors,
        fontFamily,
        fontSize,
        borderRadius: Object.fromEntries(Object.entries(radius).map(([k, v]) => [k, `${v}px`])),
        spacing: Object.fromEntries(
          Object.entries(spacing).map(([k, v]) => [`s${k.replace('.', '_')}`, `${v}px`]),
        ),
      },
    },
  };
}
