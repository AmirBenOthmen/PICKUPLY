import type { TFunction } from 'i18next';
import { ApiError } from './api';

/** Maps API error codes to translated messages, with a generic fallback. */
export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    const auth = t(`auth.errors.${error.code}` as 'auth.errors.INVALID_CREDENTIALS', {
      defaultValue: '',
    });
    if (auth) return auth;
    const pricing = t(`pricingErrors.${error.code}` as 'pricingErrors.PROMO_INVALID', {
      defaultValue: '',
    });
    if (pricing) return pricing;
    if (error.code === 'NETWORK_ERROR') return t('common.offline');
  }
  return t('common.errorBody');
}
