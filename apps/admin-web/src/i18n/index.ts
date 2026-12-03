import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en';
import fr, { type Translation } from './fr';

export type Language = 'fr' | 'en';
const KEY = 'pickuply.admin.lang';

const initial = (): Language => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'fr' || v === 'en') return v;
  } catch {
    /* ignore */
  }
  return navigator.language.startsWith('en') ? 'en' : 'fr';
};

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: initial(),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

/** Sets the language and the document direction (ready for Arabic: dir="rtl"). */
export function setLanguage(lang: Language) {
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = 'ltr';
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
}
document.documentElement.lang = i18n.language;

export const moneyLocale = () => `${i18n.language}-TN`;

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Translation };
  }
}

export default i18n;
