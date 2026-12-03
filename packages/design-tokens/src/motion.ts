/**
 * Motion tokens. Principles (see docs/product/design-system.md#motion):
 * 1. Purposeful — motion explains a change (where something came from / went).
 * 2. Fast — UI feedback ≤ 160 ms, screen-level transitions ≤ 360 ms. Never block navigation.
 * 3. Physical — interactive elements use springs; opacity/color use timing curves.
 * 4. Respectful — when "reduce motion" is on, use `reducedMotion` substitutes (fades, no movement).
 */
export const duration = {
  instant: 100,
  fast: 160,
  base: 240,
  slow: 360,
  deliberate: 520,
} as const;

/** Cubic-bezier control points [x1, y1, x2, y2] — usable by CSS and Reanimated `Easing.bezier`. */
export const easing = {
  standard: [0.2, 0, 0, 1],
  enter: [0, 0, 0, 1],
  exit: [0.3, 0, 1, 1],
  emphasized: [0.2, 0, 0, 1.2],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export const cssEasing = (name: keyof typeof easing): string =>
  `cubic-bezier(${easing[name].join(', ')})`;

/** Spring configs for Reanimated `withSpring`. */
export const springs = {
  /** Default for sheets, cards and layout changes. No overshoot. */
  gentle: { damping: 22, stiffness: 200, mass: 1 },
  /** Press feedback, toggles, tab indicator. */
  snappy: { damping: 20, stiffness: 380, mass: 0.8 },
  /** Celebratory moments only: add-to-cart badge, order ready. */
  bouncy: { damping: 11, stiffness: 240, mass: 0.9 },
} as const;

/** Lists: stagger delay between items and the number of items that animate (the rest appear at once). */
export const stagger = {
  delay: 40,
  maxItems: 8,
} as const;

/** Press feedback scale applied to pressable cards and buttons. */
export const pressScale = {
  button: 0.97,
  card: 0.985,
} as const;

/** What to use instead of movement when the OS "reduce motion" setting is on. */
export const reducedMotion = {
  /** Replace translate/scale entrances with a short opacity fade. */
  fadeDuration: duration.fast,
  /** Disable parallax, auto-playing loops, confetti and shimmer; show static skeletons. */
  disableDecorative: true,
} as const;
