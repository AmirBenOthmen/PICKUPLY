import { type ColorTheme, darkTheme, lightTheme, themeVars } from '@pickuply/design-tokens';
import { vars } from 'nativewind';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useColorScheme, View } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';
export type Script = 'latin' | 'arabic';

interface ThemeValue {
  scheme: 'light' | 'dark';
  colors: ColorTheme;
  script: Script;
}

const ThemeContext = createContext<ThemeValue>({
  scheme: 'light',
  colors: lightTheme,
  script: 'latin',
});

const LIGHT_VARS = vars(themeVars(lightTheme));
const DARK_VARS = vars(themeVars(darkTheme));

/**
 * Applies the PICKUPLY color theme as CSS variables (NativeWind classes such as `bg-surface`
 * resolve through them) and exposes raw colors for icons, status bar and SVG.
 */
export function ThemeProvider({
  preference = 'system',
  script = 'latin',
  children,
}: {
  preference?: ThemePreference;
  script?: Script;
  children: ReactNode;
}) {
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const value = useMemo<ThemeValue>(
    () => ({ scheme, colors: scheme === 'dark' ? darkTheme : lightTheme, script }),
    [scheme, script],
  );
  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, scheme === 'dark' ? DARK_VARS : LIGHT_VARS]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
