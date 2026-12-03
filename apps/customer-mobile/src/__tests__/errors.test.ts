import { loginSchema } from '@pickuply/validation';
import i18n from 'i18next';
import { applyLanguage } from '../i18n';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/errors';

describe('translated errors (customer app)', () => {
  afterAll(() => {
    applyLanguage('fr');
  });

  it('maps API error codes to the current language, never the server message', async () => {
    const e = new ApiError(422, 'PROMO_MIN_SUBTOTAL', 'Subtotal below the promotion minimum');
    applyLanguage('fr');
    await i18n.changeLanguage('fr');
    expect(errorMessage(e)).toBe('Votre commande est trop petite pour ce code.');
    applyLanguage('ar');
    await i18n.changeLanguage('ar');
    expect(errorMessage(e)).toBe('قيمة طلبك أقل من الحد الأدنى لهذا الرمز.');
    expect(errorMessage(e)).not.toContain('Subtotal');
  });

  it('localizes form validation messages with the app language', () => {
    applyLanguage('fr');
    const r = loginSchema.safeParse({ email: 'nope', password: '' });
    expect(r.error?.issues[0]?.message).toBe('Adresse e-mail invalide.');
    applyLanguage('ar');
    const r2 = loginSchema.safeParse({ email: 'nope', password: '' });
    expect(r2.error?.issues[0]?.message).toBe('البريد الإلكتروني غير صالح.');
  });
});
