import { useTheme } from '@pickuply/ui-native';
import { Tabs } from 'expo-router';
import { House, ReceiptText, Search, UserRound, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { type ColorValue, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartBar } from '../../components/cart-bar';

const icon = (Icon: LucideIcon) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon size={24} color={String(color)} strokeWidth={focused ? 2.25 : 1.75} />;
  };

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const barHeight = 60 + insets.bottom;
  return (
    <View className="flex-1">
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primaryText,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: barHeight,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
          animation: 'shift',
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: icon(House) }} />
        <Tabs.Screen
          name="search"
          options={{ title: t('tabs.search'), tabBarIcon: icon(Search) }}
        />
        <Tabs.Screen
          name="orders"
          options={{ title: t('tabs.orders'), tabBarIcon: icon(ReceiptText) }}
        />
        <Tabs.Screen
          name="profile"
          options={{ title: t('tabs.profile'), tabBarIcon: icon(UserRound) }}
        />
      </Tabs>
      <CartBar bottomOffset={barHeight + 12} />
    </View>
  );
}
