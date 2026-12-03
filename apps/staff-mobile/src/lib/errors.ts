import { errorMessage as translate } from '@pickuply/api-client';
import type { TFunction } from 'i18next';
import i18n from 'i18next';
import { ApiError } from './api';

/**
 * Translated message for any error thrown by an API call. The scanner and the board use short
 * contextual labels for a few codes; everything else comes from the mapping shared by the three
 * apps (@pickuply/api-client). The server's English `message` is never shown.
 */
export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    const scan = t(`scan.errors.${error.code}` as 'scan.errors.INVALID_TRACKING_TOKEN', {
      defaultValue: '',
    });
    if (scan) return scan;
    if (error.code === 'STALE_ORDER') return t('board.stale');
  }
  return translate(error, i18n.language);
}
