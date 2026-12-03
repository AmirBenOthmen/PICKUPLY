import { setValidationLanguage } from '@pickuply/validation';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';
import type { LanguagePreference } from '../lib/preferences';
import ar from './ar';
import en, { type Translation } from './en';
import fr from './fr';

export type Language = 'fr' | 'en' | 'ar';
const SUPPORTED: Language[] = ['fr', 'en', 'ar'];

/** French is the default for the Tunisian market. */
export function resolveLanguage(pref: LanguagePreference): Language {
  if (pref !== 'system') return pref;
  const device = getLocales().at(0)?.languageCode;
  return SUPPORTED.includes(device as Language) ? (device as Language) : 'fr';
}

/** Locale used for money/date formatting (TND, Tunisian conventions). */
export const formatLocale = (lang: Language) => `${lang}-TN`;

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en }, ar: { translation: ar } },
  lng: 'fr',
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

/**
 * Switches language. Arabic needs a right-to-left layout, which React Native applies only
 * after a restart; returns true when a restart is required.
 */
export function applyLanguage(lang: Language): boolean {
  void i18n.changeLanguage(lang);
  // Messages of the shared Zod schemas follow the interface language.
  setValidationLanguage(lang);
  const rtl = lang === 'ar';
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true;
  }
  return false;
}

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Translation };
  }
}

export default i18n;
