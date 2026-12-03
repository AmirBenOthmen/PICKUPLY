import i18n from '@/i18n';
import { errorMessage } from '@pickuply/api-client';

/**
 * Translated message for any error thrown by an API call (shared code → message mapping in
 * @pickuply/api-client). The server's English `message` is never shown to users.
 */
export const apiErrorMessage = (error: unknown) => errorMessage(error, i18n.language);
