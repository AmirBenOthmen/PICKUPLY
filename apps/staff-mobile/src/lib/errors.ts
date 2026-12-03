import type { TFunction } from 'i18next';
import { ApiError } from './api';

export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    const auth = t(`auth.errors.${error.code}` as 'auth.errors.INVALID_CREDENTIALS', {
      defaultValue: '',
    });
    if (auth) return auth;
    const scan = t(`scan.errors.${error.code}` as 'scan.errors.INVALID_TRACKING_TOKEN', {
      defaultValue: '',
    });
    if (scan) return scan;
    if (error.code === 'STALE_ORDER') return t('board.stale');
  }
  return t('common.errorBody');
}
