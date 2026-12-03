import { formatMoney } from '@pickuply/shared-types';
import { moneyLocale } from '@/i18n';

export const money = (amount: number, currency = 'TND') =>
  formatMoney(amount, currency, moneyLocale());
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat(moneyLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat(moneyLocale(), { day: '2-digit', month: 'short' }).format(new Date(iso));
/** Charts animate only when the user has not asked for reduced motion. */
export const chartsAnimate = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const daysAgo = (n: number) => isoDay(new Date(Date.now() - n * 86_400_000));
/** Converts dinars typed in a form to millimes stored by the API, and back. */
export const toMinor = (dinars: number) => Math.round(dinars * 1000);
export const fromMinor = (minor: number) => minor / 1000;
