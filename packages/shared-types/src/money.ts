/**
 * Money is stored and transmitted as integer minor units to avoid floating-point errors.
 * TND has 3 decimals (1 TND = 1000 millimes), so 12.500 TND = 12500.
 */
export type MinorUnits = number;

export const CURRENCY_DECIMALS: Readonly<Record<string, number>> = {
  TND: 3,
  EUR: 2,
  USD: 2,
};

export function currencyDecimals(currency: string): number {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

/** Formats minor units for display, e.g. formatMoney(12500, 'TND', 'fr-TN') → "12,500 DT". */
export function formatMoney(amount: MinorUnits, currency: string, locale: string): string {
  const decimals = currencyDecimals(currency);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount / 10 ** decimals);
}
