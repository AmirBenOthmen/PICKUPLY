import { palette as p } from './palette';

/**
 * Semantic color roles. Components use these, never raw palette values,
 * so light/dark themes (and future brand tweaks) change in one place.
 *
 * Accessibility rule: Electric Orange is a FILL color. Text on it is ink (`onPrimary`),
 * because white on #FF6B35 is only ~2.8:1. Orange used AS text uses `primaryText`.
 */
export interface ColorTheme {
  /** App canvas. */
  background: string;
  /** Cards, sheets, inputs. */
  surface: string;
  /** Secondary panels, chips, skeletons. */
  surfaceMuted: string;
  /** Dark block on light theme (and vice versa): promos, sticky cart bar. */
  surfaceInverse: string;
  /** Overlay behind modals and bottom sheets (alpha). */
  scrim: string;

  border: string;
  borderStrong: string;
  /** Keyboard focus ring. */
  focus: string;

  text: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  /** Orange used as text/icon on `background` or `surface` (links, prices, active tab label). */
  primaryText: string;

  accent: string;
  accentSoft: string;
  onAccent: string;

  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
}

export const lightTheme: ColorTheme = {
  background: p.cream[100],
  surface: p.white,
  surfaceMuted: p.cream[200],
  surfaceInverse: p.midnight[900],
  scrim: 'rgba(10, 15, 26, 0.48)',

  border: p.cream[300],
  borderStrong: p.cream[500],
  focus: p.sky[500],

  text: p.midnight[900],
  textSecondary: p.midnight[600],
  textMuted: p.midnight[500],
  textInverse: p.cream[100],

  primary: p.ember[500],
  primaryPressed: p.ember[600],
  primarySoft: p.ember[100],
  onPrimary: p.midnight[900],
  primaryText: p.ember[700],

  accent: p.mint[200],
  accentSoft: p.mint[50],
  onAccent: p.midnight[900],

  success: p.mint[700],
  successSoft: p.mint[100],
  warning: p.amber[700],
  warningSoft: p.amber[100],
  danger: p.berry[700],
  dangerSoft: p.berry[100],
  info: p.sky[700],
  infoSoft: p.sky[100],
};

export const darkTheme: ColorTheme = {
  background: p.midnight[950],
  surface: p.midnight[900],
  surfaceMuted: p.midnight[800],
  surfaceInverse: p.cream[100],
  scrim: 'rgba(0, 0, 0, 0.6)',

  border: p.midnight[700],
  borderStrong: p.midnight[500],
  focus: p.sky[300],

  text: p.cream[100],
  textSecondary: p.midnight[300],
  textMuted: p.midnight[400],
  textInverse: p.midnight[900],

  primary: p.ember[500],
  primaryPressed: p.ember[400],
  primarySoft: p.ember[950],
  onPrimary: p.midnight[950],
  primaryText: p.ember[400],

  accent: p.mint[200],
  accentSoft: p.mint[950],
  onAccent: p.midnight[950],

  success: p.mint[300],
  successSoft: p.mint[950],
  warning: p.amber[300],
  warningSoft: p.amber[900],
  danger: p.berry[300],
  dangerSoft: p.berry[900],
  info: p.sky[300],
  infoSoft: p.sky[900],
};

export const themes = { light: lightTheme, dark: darkTheme } as const;
export type ThemeName = keyof typeof themes;
