import { useTheme } from '@pickuply/ui-native';
import { Redirect, Tabs } from 'expo-router';
import {
  BarChart3,
  ChefHat,
  Receipt,
  Settings,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { type ColorValue, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { usePreferences } from '../../lib/preferences';
import { useAbilities } from '../../lib/roles';

const icon = (Icon: LucideIcon) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon size={26} color={String(color)} strokeWidth={focused ? 2.25 : 1.75} />;
  };

export default function MainLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const branch = usePreferences((s) => s.branch);
  const can = useAbilities();
  if (!signedIn) return <Redirect href="/login" />;
  if (!branch) return <Redirect href="/branches" />;
  const tablet = width >= 900;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: (tablet ? 72 : 64) + insets.bottom,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
        tabBarLabelPosition: tablet ? 'beside-icon' : 'below-icon',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: can.cook ? t('tabs.board') : t('tabs.orders'),
          tabBarIcon: icon(ChefHat),
        }}
      />
      <Tabs.Screen
        name="till"
        options={{
          title: t('tabs.till'),
          tabBarIcon: icon(Receipt),
          ...(can.sell ? {} : { href: null }),
        }}
      />
      <Tabs.Screen
        name="availability"
        options={{
          title: t('tabs.availability'),
          tabBarIcon: icon(UtensilsCrossed),
          ...(can.availability ? {} : { href: null }),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t('tabs.stats'),
          tabBarIcon: icon(BarChart3),
          ...(can.stats ? {} : { href: null }),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: t('tabs.settings'), tabBarIcon: icon(Settings) }}
      />
    </Tabs>
  );
}
