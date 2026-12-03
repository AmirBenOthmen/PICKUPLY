import { afterEach, describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth.js';
import { promotionSchema } from './admin.js';
import { phoneSchema } from './common.js';
import { setValidationLanguage, VALIDATION_MESSAGES, validationMessage } from './messages.js';

const first = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues[0]?.message;
const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

describe('localized validation messages', () => {
  afterEach(() => {
    setValidationLanguage('en');
  });

  it('has the same keys and placeholders in fr, en and ar', () => {
    const keys = Object.keys(VALIDATION_MESSAGES.fr).sort();
    for (const lang of ['en', 'ar'] as const) {
      expect(Object.keys(VALIDATION_MESSAGES[lang]).sort()).toEqual(keys);
      for (const key of keys) {
        const k = key as keyof typeof VALIDATION_MESSAGES.fr;
        expect({ key, vars: vars(VALIDATION_MESSAGES[lang][k]) }).toEqual({
          key,
          vars: vars(VALIDATION_MESSAGES.fr[k]),
        });
      }
    }
  });

  it('is English by default (API logs)', () => {
    expect(first(phoneSchema.safeParse('123'))).toBe('Invalid phone number.');
  });

  it('follows the language chosen by the app', () => {
    setValidationLanguage('fr');
    expect(first(phoneSchema.safeParse('123'))).toBe('Numéro de téléphone invalide.');
    expect(first(loginSchema.safeParse({ email: 'nope', password: 'x' }))).toBe(
      'Adresse e-mail invalide.',
    );
    setValidationLanguage('ar-TN');
    expect(first(phoneSchema.safeParse('123'))).toBe('رقم الهاتف غير صالح.');
  });

  it('translates built-in checks (required, length, numbers) with locale numbers', () => {
    setValidationLanguage('fr');
    const r = registerSchema.safeParse({
      email: 'a@b.tn',
      password: 'short1',
      firstName: '',
      lastName: 'B',
    });
    const messages = r.error?.issues.map((i) => i.message) ?? [];
    expect(messages).toContain('Au moins 8 caractères.');
    expect(messages).toContain('Ce champ est obligatoire.');
    setValidationLanguage('ar');
    expect(validationMessage('tooBig', { max: 1000 })).toBe('يجب أن تكون القيمة 1.000 على الأكثر.');
  });

  it('translates cross-field rules of the shared schemas', () => {
    setValidationLanguage('ar');
    const r = promotionSchema.safeParse({
      code: 'SUMMER',
      title: 'Summer',
      type: 'PERCENT',
      value: 150,
    });
    expect(r.error?.issues.map((i) => i.message)).toContain('لا يمكن أن تتجاوز النسبة 100.');
  });
});
