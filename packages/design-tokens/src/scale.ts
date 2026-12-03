/** Spacing on a 4px grid. Keys are multiples of 4px (e.g. `4` = 16px). */
export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
} as const;

/** Standard screen gutter on phones. */
export const screenGutter = spacing[5];

/** Corner radii. Cards are generous; inputs and chips are softer than default. */
export const radius = {
  none: 0,
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * Elevation as CSS box-shadow strings. React Native 0.76+ (new architecture) supports the
 * `boxShadow` style with the same syntax, so one definition serves web and mobile.
 * Shadows are tinted with Midnight Navy instead of black for a warmer, softer depth.
 */
export const shadows = {
  none: 'none',
  sm: '0 1px 2px rgba(17, 24, 39, 0.06), 0 1px 3px rgba(17, 24, 39, 0.08)',
  md: '0 4px 12px rgba(17, 24, 39, 0.08), 0 2px 4px rgba(17, 24, 39, 0.05)',
  lg: '0 12px 32px rgba(17, 24, 39, 0.12), 0 4px 8px rgba(17, 24, 39, 0.06)',
  /** Floating action bar / sticky cart button: orange glow. */
  glow: '0 8px 24px rgba(255, 107, 53, 0.35)',
} as const;

/** Layout breakpoints (min-width, px). */
export const breakpoints = {
  sm: 360,
  md: 600,
  lg: 900,
  xl: 1200,
  '2xl': 1440,
} as const;

/** Minimum touch target sizes (px). Staff UI is used with wet or gloved hands. */
export const touchTarget = {
  customer: 44,
  staff: 56,
} as const;

export const zIndex = {
  base: 0,
  sticky: 10,
  header: 20,
  overlay: 30,
  sheet: 40,
  modal: 50,
  toast: 60,
} as const;

/** Icon sizes (px). Icon set: Lucide (outline, 1.75 stroke) on every platform. */
export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
} as const;

export const iconStrokeWidth = 1.75;
