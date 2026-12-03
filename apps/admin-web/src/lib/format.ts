import { formatMoney } from '@pickuply/shared-types';
import { intlLocale } from '@/i18n';

/** All display formatting goes through Intl with the current language (`fr-TN`, `en-TN`, `ar-TN`). */
export const money = (amount: number, currency = 'TND') =>
  formatMoney(amount, currency, intlLocale());
export const count = (n: number) => new Intl.NumberFormat(intlLocale()).format(n);
/** `value` is already a percentage (12.5 → "12,5 %"). */
export const percent = (value: number) =>
  new Intl.NumberFormat(intlLocale(), { style: 'percent', maximumFractionDigits: 1 }).format(
    value / 100,
  );
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat(intlLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat(intlLocale(), { day: '2-digit', month: 'short' }).format(new Date(iso));
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat(intlLocale(), { dateStyle: 'medium' }).format(new Date(iso));
/** Charts animate only when the user has not asked for reduced motion. */
export const chartsAnimate = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const daysAgo = (n: number) => isoDay(new Date(Date.now() - n * 86_400_000));
/** Converts dinars typed in a form to millimes stored by the API, and back. */
export const toMinor = (dinars: number) => Math.round(dinars * 1000);
export const fromMinor = (minor: number) => minor / 1000;
