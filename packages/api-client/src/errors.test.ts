import { API_ERROR_CODES, CLIENT_ERROR_CODES } from '@pickuply/shared-types';
import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { ERROR_MESSAGES, errorMessage } from './errors';

const LANGS = ['fr', 'en', 'ar'] as const;

describe('error-code mapping', () => {
  it('translates every API and client error code in fr, en and ar', () => {
    for (const lang of LANGS) {
      for (const code of [...API_ERROR_CODES, ...CLIENT_ERROR_CODES, 'UNKNOWN' as const]) {
        expect({ lang, code, text: ERROR_MESSAGES[lang][code].trim().length > 0 }).toEqual({
          lang,
          code,
          text: true,
        });
      }
    }
  });

  it('uses Arabic script for every Arabic message', () => {
    for (const [code, text] of Object.entries(ERROR_MESSAGES.ar))
      expect({ code, arabic: /[؀-ۿ]/.test(text) }).toEqual({ code, arabic: true });
  });

  it('maps codes to the message of the current language', () => {
    const e = new ApiError(409, 'PROMO_EXPIRED', 'Promotion expired');
    expect(errorMessage(e, 'fr')).toBe('Ce code a expiré.');
    expect(errorMessage(e, 'en')).toBe('This code has expired.');
    expect(errorMessage(e, 'ar')).toBe('انتهت صلاحية هذا الرمز.');
    expect(errorMessage(e, 'ar-TN')).toBe('انتهت صلاحية هذا الرمز.');
    expect(errorMessage(new ApiError(409, 'INVALID_TRANSITION', 'x'), 'fr')).toBe(
      'Ce changement de statut n’est pas possible pour cette commande.',
    );
  });

  it('never shows the raw English server message', () => {
    const raw = 'Cannot move an order from READY to PREPARING';
    for (const lang of LANGS) {
      expect(errorMessage(new ApiError(409, 'INVALID_TRANSITION', raw), lang)).not.toContain(raw);
      expect(errorMessage(new ApiError(400, 'SOMETHING_NEW', raw), lang)).not.toContain(raw);
    }
  });

  it('falls back on the HTTP status, then on a generic message', () => {
    expect(errorMessage(new ApiError(429, 'RATE', 'x'), 'en')).toBe(
      ERROR_MESSAGES.en.TOO_MANY_REQUESTS,
    );
    expect(errorMessage(new ApiError(403, 'NEW_CODE', 'x'), 'en')).toBe(
      ERROR_MESSAGES.en.FORBIDDEN,
    );
    expect(errorMessage(new ApiError(418, 'NEW_CODE', 'x'), 'en')).toBe(ERROR_MESSAGES.en.UNKNOWN);
    expect(errorMessage(new Error('boom'), 'ar')).toBe(ERROR_MESSAGES.ar.UNKNOWN);
    expect(errorMessage(new ApiError(0, 'NETWORK_ERROR', 'No connection'), 'fr')).toBe(
      ERROR_MESSAGES.fr.NETWORK_ERROR,
    );
  });

  it('unknown languages fall back to French (the default market language)', () => {
    expect(errorMessage(new ApiError(409, 'PROMO_EXPIRED', 'x'), 'de')).toBe('Ce code a expiré.');
  });
});
