import { palette as p } from './palette';
import type { ThemeName } from './colors';

/**
 * Visual language of the order lifecycle, shared by the customer tracker, the kitchen board
 * and the admin tables. Status keys match the backend `OrderStatus` enum.
 *
 * Each tone has: `solid` (dots, progress fill, kanban column accent), `soft` (pill background)
 * and `onSoft` (pill text, ≥ 4.5:1 on `soft`). Colors are never the only signal: every status
 * also has an icon (Lucide name) and a label.
 */
export const orderStatuses = [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
] as const;
export type OrderStatusKey = (typeof orderStatuses)[number];

export interface StatusTone {
  solid: string;
  soft: string;
  onSoft: string;
}

export const statusIcons: Record<OrderStatusKey, string> = {
  PENDING: 'clock',
  CONFIRMED: 'circle-check',
  PREPARING: 'chef-hat',
  READY: 'shopping-bag',
  COMPLETED: 'package-check',
  CANCELLED: 'circle-x',
};

export const statusTones: Record<ThemeName, Record<OrderStatusKey, StatusTone>> = {
  light: {
    PENDING: { solid: p.amber[500], soft: p.amber[100], onSoft: p.amber[700] },
    CONFIRMED: { solid: p.sky[500], soft: p.sky[100], onSoft: p.sky[700] },
    PREPARING: { solid: p.ember[500], soft: p.ember[100], onSoft: p.ember[700] },
    READY: { solid: p.mint[500], soft: p.mint[100], onSoft: p.mint[700] },
    COMPLETED: { solid: p.midnight[400], soft: p.midnight[100], onSoft: p.midnight[600] },
    CANCELLED: { solid: p.berry[500], soft: p.berry[100], onSoft: p.berry[700] },
  },
  dark: {
    PENDING: { solid: p.amber[300], soft: p.amber[900], onSoft: p.amber[300] },
    CONFIRMED: { solid: p.sky[300], soft: p.sky[900], onSoft: p.sky[300] },
    PREPARING: { solid: p.ember[400], soft: p.ember[950], onSoft: p.ember[300] },
    READY: { solid: p.mint[300], soft: p.mint[950], onSoft: p.mint[300] },
    COMPLETED: { solid: p.midnight[400], soft: p.midnight[800], onSoft: p.midnight[200] },
    CANCELLED: { solid: p.berry[300], soft: p.berry[900], onSoft: p.berry[300] },
  },
};

/** The happy-path order shown by the progress tracker (CANCELLED is a terminal side branch). */
export const trackerSteps = [
  'CONFIRMED',
  'PREPARING',
  'READY',
  'COMPLETED',
] as const satisfies readonly OrderStatusKey[];
