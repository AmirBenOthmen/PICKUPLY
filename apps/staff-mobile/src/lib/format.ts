import { formatMoney } from '@pickuply/shared-types';
import { useTranslation } from 'react-i18next';
import { formatLocale, type Language } from '../i18n';

/** Locale-aware money and time helpers bound to the current language. */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = formatLocale(i18n.language as Language);
  return {
    locale,
    money: (amount: number, currency = 'TND') => formatMoney(amount, currency, locale),
    time: (iso: string) =>
      new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date(iso)),
    date: (iso: string) =>
      new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date(iso)),
  };
}

export const minutesUntil = (iso: string | null) =>
  iso ? Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60_000)) : null;
