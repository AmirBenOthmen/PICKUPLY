import type { MemberRole } from '@pickuply/shared-types';
import type { ThemePreference } from '@pickuply/ui-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistStorage } from './storage';

export type LanguagePreference = 'system' | 'fr' | 'en' | 'ar';

export interface SelectedBranch {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  /** Role at this branch when it was chosen (D-070); refreshed from the server. */
  role?: MemberRole;
}

interface StaffPreferences {
  language: LanguagePreference;
  theme: ThemePreference;
  branch: SelectedBranch | null;
  soundEnabled: boolean;
  setLanguage: (l: LanguagePreference) => void;
  setTheme: (t: ThemePreference) => void;
  setBranch: (b: SelectedBranch | null) => void;
  setSound: (on: boolean) => void;
}

export const usePreferences = create<StaffPreferences>()(
  persist(
    (set) => ({
      language: 'system',
      theme: 'dark',
      branch: null,
      soundEnabled: true,
      setLanguage: (language) => {
        set({ language });
      },
      setTheme: (theme) => {
        set({ theme });
      },
      setBranch: (branch) => {
        set({ branch });
      },
      setSound: (soundEnabled) => {
        set({ soundEnabled });
      },
    }),
    { name: 'pickuply.staff.preferences', storage: persistStorage },
  ),
);
