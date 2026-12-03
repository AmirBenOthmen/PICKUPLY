import { describe, expect, it } from 'vitest';
import { darkTheme, lightTheme, type ColorTheme } from '../src/colors';
import { contrastRatio, hexToRgb, WCAG_AA } from '../src/contrast';

describe('contrast utilities', () => {
  it('parses short and long hex', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(hexToRgb('#111827')).toEqual([17, 24, 39]);
    expect(() => hexToRgb('red')).toThrow();
  });

  it('matches known WCAG ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });
});

type Pair = [fg: keyof ColorTheme, bg: keyof ColorTheme, min: number];

/** Every foreground/background combination the components are allowed to use. */
const textPairs: Pair[] = [
  ['text', 'background', WCAG_AA.text],
  ['text', 'surface', WCAG_AA.text],
  ['text', 'surfaceMuted', WCAG_AA.text],
  ['textSecondary', 'background', WCAG_AA.text],
  ['textSecondary', 'surface', WCAG_AA.text],
  ['textMuted', 'background', WCAG_AA.text],
  ['textMuted', 'surface', WCAG_AA.text],
  ['textInverse', 'surfaceInverse', WCAG_AA.text],
  ['onPrimary', 'primary', WCAG_AA.text],
  ['onPrimary', 'primaryPressed', WCAG_AA.text],
  ['primaryText', 'background', WCAG_AA.text],
  ['primaryText', 'surface', WCAG_AA.text],
  ['primaryText', 'primarySoft', WCAG_AA.text],
  ['onAccent', 'accent', WCAG_AA.text],
  ['success', 'successSoft', WCAG_AA.text],
  ['success', 'surface', WCAG_AA.text],
  ['warning', 'warningSoft', WCAG_AA.text],
  ['warning', 'surface', WCAG_AA.text],
  ['danger', 'dangerSoft', WCAG_AA.text],
  ['danger', 'surface', WCAG_AA.text],
  ['info', 'infoSoft', WCAG_AA.text],
  ['info', 'surface', WCAG_AA.text],
  ['focus', 'background', WCAG_AA.ui],
  ['focus', 'surface', WCAG_AA.ui],
];

describe.each([
  ['light', lightTheme],
  ['dark', darkTheme],
] as const)('%s theme meets WCAG AA', (_name, theme) => {
  it.each(textPairs)('%s on %s', (fg, bg, min) => {
    const ratio = contrastRatio(theme[fg], theme[bg]);
    expect(
      ratio,
      `${fg} ${theme[fg]} on ${bg} ${theme[bg]} = ${ratio.toFixed(2)}`,
    ).toBeGreaterThanOrEqual(min);
  });
});
