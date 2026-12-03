import type { ThemePreference } from '@pickuply/ui-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistStorage } from './storage';

export type LanguagePreference = 'system' | 'fr' | 'en' | 'ar';

interface PreferencesState {
  onboarded: boolean;
  language: LanguagePreference;
  theme: ThemePreference;
  setOnboarded: () => void;
  setLanguage: (l: LanguagePreference) => void;
  setTheme: (t: ThemePreference) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      onboarded: false,
      language: 'system',
      theme: 'system',
      setOnboarded: () => {
        set({ onboarded: true });
      },
      setLanguage: (language) => {
        set({ language });
      },
      setTheme: (theme) => {
        set({ theme });
      },
    }),
    { name: 'pickuply.preferences', storage: persistStorage },
  ),
);
