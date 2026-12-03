/**
 * Raw PICKUPLY palette. Each scale is built around one brand reference color:
 * - ember 500    #FF6B35  Electric Orange (energy, appetite, primary actions)
 * - midnight 900 #111827  Midnight Navy   (ink, trust, dark surfaces)
 * - cream 100    #F8F5EF  Warm Cream      (calm, warm backgrounds)
 * - mint 200     #B9E4D0  Soft Mint       (freshness, "ready" moments)
 * - charcoal     #252525  Charcoal        (neutral ink for print / photography overlays)
 *
 * Apps never use these values directly in components — they use semantic tokens (colors.ts).
 */
export const palette = {
  ember: {
    50: '#FFF4EE',
    100: '#FFE5D6',
    200: '#FFC8AB',
    300: '#FFA47A',
    400: '#FF8552',
    500: '#FF6B35',
    600: '#EB5118',
    700: '#B93A0C',
    800: '#93300F',
    900: '#772912',
    950: '#401206',
  },
  midnight: {
    50: '#F5F7FA',
    100: '#E9EDF3',
    200: '#CFD6E1',
    300: '#A9B4C6',
    400: '#7C8AA3',
    500: '#5A6882',
    600: '#455169',
    700: '#374055',
    800: '#252C3D',
    900: '#111827',
    950: '#0A0F1A',
  },
  cream: {
    50: '#FDFCFA',
    100: '#F8F5EF',
    200: '#F0EBE1',
    300: '#E4DCCD',
    400: '#CFC3AE',
    500: '#B3A48A',
    600: '#93836A',
    700: '#736652',
    800: '#4F463A',
    900: '#332D26',
    950: '#1C1915',
  },
  mint: {
    50: '#F1FAF6',
    100: '#DCF2E8',
    200: '#B9E4D0',
    300: '#8DD2B4',
    400: '#5DB994',
    500: '#3A9E78',
    600: '#2B7F60',
    700: '#22654D',
    800: '#1D5040',
    900: '#184135',
    950: '#0B241D',
  },
  amber: {
    100: '#FEF1D6',
    300: '#FAC965',
    500: '#E9A21B',
    700: '#8F5A06',
    900: '#4D3104',
  },
  sky: {
    100: '#E3EEFE',
    300: '#93B8F8',
    500: '#3B7BEA',
    700: '#1D4FB0',
    900: '#102B61',
  },
  berry: {
    100: '#FDE6E4',
    300: '#F59C93',
    500: '#E0473A',
    700: '#A8261B',
    900: '#5C130D',
  },
  charcoal: '#252525',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type Palette = typeof palette;
