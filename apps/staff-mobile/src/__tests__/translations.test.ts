import ar from '../i18n/ar';
import en from '../i18n/en';
import fr from '../i18n/fr';

/**
 * Translation completeness: every key exists in fr, en and ar, no value is empty, and each
 * translation uses the same {{placeholders}} as the French reference. Plural keys (`_one`,
 * `_other`, …) are checked per language with Intl.PluralRules: Arabic needs all six forms.
 */
interface Dict {
  [key: string]: string | Dict;
}

function flatten(d: Dict, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(d)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.set(key, v);
    else for (const [kk, vv] of flatten(v, key)) out.set(kk, vv);
  }
  return out;
}
const PLURAL = /_(zero|one|two|few|many|other)$/;
const base = (key: string) => key.replace(PLURAL, '');
const placeholders = (s: string) =>
  [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1] ?? '').sort();

const dicts = { fr, en, ar } as unknown as Record<'fr' | 'en' | 'ar', Dict>;
const reference = flatten(dicts.fr);
const referenceBases = new Set([...reference.keys()].map(base));
const pluralBases = new Set([...reference.keys()].filter((k) => PLURAL.test(k)).map(base));

describe('translations', () => {
  it('has a non-trivial French reference', () => {
    expect(reference.size).toBeGreaterThan(20);
  });

  for (const lang of ['en', 'ar'] as const) {
    const flat = flatten(dicts[lang]);
    const bases = new Set([...flat.keys()].map(base));

    it(`${lang}: has exactly the French keys`, () => {
      expect([...bases].filter((k) => !referenceBases.has(k))).toEqual([]);
      expect([...referenceBases].filter((k) => !bases.has(k))).toEqual([]);
    });

    it(`${lang}: has every plural form the language needs`, () => {
      const required =
        lang === 'ar'
          ? new Intl.PluralRules('ar').resolvedOptions().pluralCategories
          : ['one', 'other'];
      const missing = [...pluralBases].flatMap((b) =>
        required.filter((c) => !flat.has(`${b}_${c}`)).map((c) => `${b}_${c}`),
      );
      expect(missing).toEqual([]);
    });

    it(`${lang}: has no empty value and the same placeholders`, () => {
      for (const [key, value] of flat) {
        expect({ key, empty: value.trim() === '' }).toEqual({ key, empty: false });
        const plural = PLURAL.exec(key)?.[1];
        const ref = reference.get(key) ?? reference.get(`${base(key)}_other`) ?? '';
        // "one restaurant" / "two restaurants" are spelled out in Arabic: {{count}} is optional.
        const optional = plural === 'zero' || plural === 'one' || plural === 'two' ? ['count'] : [];
        const expected = placeholders(ref).filter((v) => !optional.includes(v));
        const actual = placeholders(value).filter((v) => !optional.includes(v));
        expect({ key, vars: actual }).toEqual({ key, vars: expected });
      }
    });
  }

  it('ar: is actually Arabic (no untranslated French or English copies)', () => {
    const latinOnly = [...flatten(dicts.ar)].filter(
      ([key, v]) => !/[؀-ۿ]/.test(v) && v === reference.get(key) && /[a-zà-ÿ]{4,}/i.test(v),
    );
    expect(latinOnly.map(([k]) => k)).toEqual(ALLOWED_SAME);
  });
});

/** Brand names and technical tokens that are intentionally identical in every language. */
const ALLOWED_SAME: string[] = ['settings.languages.fr', 'settings.languages.en'];
