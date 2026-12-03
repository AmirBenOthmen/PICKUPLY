import { setValidationLanguage } from '@pickuply/validation';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import ar from './ar';
import en from './en';
import fr, { type Translation } from './fr';

export const LANGUAGES = ['fr', 'en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Direction = 'ltr' | 'rtl';

/** Native names: a language is always offered in its own script. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  fr: 'Français',
  en: 'English',
  ar: 'العربية',
};

const KEY = 'pickuply.admin.lang';

export const isLanguage = (v: unknown): v is Language =>
  typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v);

export const directionOf = (lang: string): Direction => (lang === 'ar' ? 'rtl' : 'ltr');

const initial = (): Language => {
  try {
    const v = localStorage.getItem(KEY);
    if (isLanguage(v)) return v;
  } catch {
    /* ignore */
  }
  const nav = navigator.language.slice(0, 2);
  return isLanguage(nav) ? nav : 'fr';
};

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en }, ar: { translation: ar } },
  lng: initial(),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

const applyDocument = (lang: string) => {
  // Zod messages of the shared schemas follow the interface language.
  setValidationLanguage(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = directionOf(lang);
};

/**
 * Sets the language for this browser (localStorage, also used on the sign-in page) and the
 * document direction. The per-user choice is saved on the account by `useLanguage`.
 */
export function setLanguage(lang: Language) {
  void i18n.changeLanguage(lang);
  applyDocument(lang);
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
}
applyDocument(i18n.language);

/** BCP 47 locale for Intl: Tunisian conventions (TND, 3 decimals, Latin digits for `ar-TN`). */
export const intlLocale = (lang: string = i18n.language) => `${lang}-TN`;

/** Current language + direction, re-rendering on change. */
export function useLocale() {
  const { i18n: instance } = useTranslation();
  const lang = isLanguage(instance.language) ? instance.language : 'fr';
  return { lang, dir: directionOf(lang), locale: intlLocale(lang), rtl: lang === 'ar' };
}

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Translation };
  }
}

export default i18n;
