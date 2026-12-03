import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';
const KEY = 'pickuply.admin.theme';

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

/** Applies `data-theme` on <html>; tokens.css switches every color variable from it. */
export function applyTheme(pref: ThemePreference): 'light' | 'dark' {
  const resolved = pref === 'system' ? (systemDark() ? 'dark' : 'light') : pref;
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

const stored = (): ThemePreference => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
};

export const useThemeStore = create<{
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  set: (p: ThemePreference) => void;
}>()((set) => {
  const preference = stored();
  return {
    preference,
    resolved: applyTheme(preference),
    set: (p) => {
      try {
        localStorage.setItem(KEY, p);
      } catch {
        /* storage unavailable: preference lasts for this session only */
      }
      set({ preference: p, resolved: applyTheme(p) });
    },
  };
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  const { preference } = useThemeStore.getState();
  if (preference === 'system') useThemeStore.setState({ resolved: applyTheme('system') });
});
