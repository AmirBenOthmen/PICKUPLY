/**
 * Typography system.
 *
 * - Display: Bricolage Grotesque — characterful, warm, food-poster energy. Headlines, prices, hero.
 * - Text:    Plus Jakarta Sans — clean and highly legible UI text.
 * - Arabic:  IBM Plex Sans Arabic — used for both roles when the locale is Arabic (RTL).
 *
 * All three are open-source (SIL OFL) and available on Google Fonts and @expo-google-fonts.
 * React Native needs one family name per weight, so `fontFiles` maps weights to the exact
 * names registered by @expo-google-fonts (e.g. "PlusJakartaSans_600SemiBold").
 */
export const fontFamilies = {
  display: 'Bricolage Grotesque',
  text: 'Plus Jakarta Sans',
  arabic: 'IBM Plex Sans Arabic',
} as const;

export type FontRole = 'display' | 'text';
export type FontWeight = 400 | 500 | 600 | 700 | 800;

/** Font family names as registered on native by @expo-google-fonts. */
export const nativeFontFiles: Record<
  keyof typeof fontFamilies,
  Partial<Record<FontWeight, string>>
> = {
  display: {
    600: 'BricolageGrotesque_600SemiBold',
    700: 'BricolageGrotesque_700Bold',
    800: 'BricolageGrotesque_800ExtraBold',
  },
  text: {
    400: 'PlusJakartaSans_400Regular',
    500: 'PlusJakartaSans_500Medium',
    600: 'PlusJakartaSans_600SemiBold',
    700: 'PlusJakartaSans_700Bold',
    800: 'PlusJakartaSans_800ExtraBold',
  },
  arabic: {
    400: 'IBMPlexSansArabic_400Regular',
    500: 'IBMPlexSansArabic_500Medium',
    600: 'IBMPlexSansArabic_600SemiBold',
    700: 'IBMPlexSansArabic_700Bold',
  },
};

/** CSS font stacks for the web dashboard and public tracking page. */
export const webFontStacks = {
  display: `'${fontFamilies.display}', '${fontFamilies.arabic}', ui-sans-serif, system-ui, sans-serif`,
  text: `'${fontFamilies.text}', '${fontFamilies.arabic}', ui-sans-serif, system-ui, sans-serif`,
  mono: `ui-monospace, 'SF Mono', 'Cascadia Code', Consolas, monospace`,
} as const;

export interface TextStyleToken {
  role: FontRole;
  fontSize: number;
  lineHeight: number;
  fontWeight: FontWeight;
  /** In px (React Native unit). */
  letterSpacing: number;
  textTransform?: 'uppercase';
  /** Tabular figures for prices, timers and order numbers. */
  tabularNums?: boolean;
}

/** Type scale (px). Ratio ~1.2; line heights on a 2px grid, tuned for reading comfort. */
export const textStyles = {
  displayXl: { role: 'display', fontSize: 40, lineHeight: 44, fontWeight: 800, letterSpacing: -1 },
  display: { role: 'display', fontSize: 32, lineHeight: 36, fontWeight: 800, letterSpacing: -0.6 },
  h1: { role: 'display', fontSize: 28, lineHeight: 32, fontWeight: 700, letterSpacing: -0.4 },
  h2: { role: 'display', fontSize: 22, lineHeight: 28, fontWeight: 700, letterSpacing: -0.2 },
  h3: { role: 'text', fontSize: 18, lineHeight: 24, fontWeight: 700, letterSpacing: -0.1 },
  bodyLg: { role: 'text', fontSize: 17, lineHeight: 26, fontWeight: 400, letterSpacing: 0 },
  body: { role: 'text', fontSize: 15, lineHeight: 22, fontWeight: 400, letterSpacing: 0 },
  bodyStrong: { role: 'text', fontSize: 15, lineHeight: 22, fontWeight: 600, letterSpacing: 0 },
  label: { role: 'text', fontSize: 14, lineHeight: 20, fontWeight: 600, letterSpacing: 0.1 },
  caption: { role: 'text', fontSize: 12, lineHeight: 16, fontWeight: 500, letterSpacing: 0.2 },
  overline: {
    role: 'text',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: 700,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  price: {
    role: 'display',
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 800,
    letterSpacing: -0.2,
    tabularNums: true,
  },
  timer: {
    role: 'display',
    fontSize: 28,
    lineHeight: 32,
    fontWeight: 700,
    letterSpacing: 0,
    tabularNums: true,
  },
} as const satisfies Record<string, TextStyleToken>;

export type TextStyleName = keyof typeof textStyles;
