import { errorMessage as translate } from '@pickuply/api-client';
import i18n from 'i18next';

/**
 * Translated message for any error thrown by an API call. The code → message mapping is shared
 * by the three apps (@pickuply/api-client); the server's English `message` is never shown.
 */
export const errorMessage = (error: unknown): string => translate(error, i18n.language);
