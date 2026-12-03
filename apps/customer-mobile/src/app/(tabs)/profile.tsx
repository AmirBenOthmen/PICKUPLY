import { Button, Card, Chip, PressableScale, Text, useTheme } from '@pickuply/ui-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Bell, ChevronRight, Heart, LogOut, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, ScrollView, View } from 'react-native';
import { Screen } from '../../components/screen';
import { applyLanguage, resolveLanguage } from '../../i18n';
import { useAuth } from '../../lib/auth';
import { type LanguagePreference, usePreferences } from '../../lib/preferences';
import { useMe } from '../../lib/queries';

function Row({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} className="min-h-[56px] flex-row items-center gap-3 px-4">
      <Icon size={20} color={colors.text} />
      <Text variant="label" className="flex-1">
        {label}
      </Text>
      <ChevronRight
        size={18}
        color={colors.textMuted}
        style={{ transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }}
      />
    </PressableScale>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user, status, signOut } = useAuth();
  const me = useMe();
  const prefs = usePreferences();
  const [rtlNotice, setRtlNotice] = useState(false);

  const setLanguage = (l: LanguagePreference) => {
    prefs.setLanguage(l);
    if (applyLanguage(resolveLanguage(l))) setRtlNotice(true);
  };

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-5 px-5 pb-40 pt-4">
        <Text variant="h1">{t('profile.title')}</Text>
        {status === 'signedIn' && user ? (
          <>
            <View className="flex-row items-center gap-4">
              <View className="h-16 w-16 items-center justify-center rounded-pill bg-primary">
                <Text variant="h2" tone="onPrimary">
                  {user.firstName.charAt(0)}
                  {user.lastName.charAt(0)}
                </Text>
              </View>
              <View className="flex-1">
                <Text variant="h2">
                  {user.firstName} {user.lastName}
                </Text>
                <Text tone="secondary">{user.email}</Text>
              </View>
            </View>
            <Card className="flex-row items-center gap-4 overflow-hidden bg-surface-inverse p-5">
              <View className="absolute -right-6 -top-10 h-32 w-32 rounded-pill bg-primary/25" />
              <Sparkles size={28} color={colors.accent} />
              <View className="flex-1">
                <Text variant="h2" tone="inverse">
                  {t('profile.points', { count: me.data?.loyalty.points ?? 0 })}
                </Text>
                <Text variant="caption" tone="inverse" style={{ opacity: 0.75 }}>
                  {t('profile.pointsHint')}
                </Text>
              </View>
            </Card>
            <Card>
              <Row
                icon={Heart}
                label={t('profile.favorites')}
                onPress={() => {
                  router.push('/favorites');
                }}
              />
              <View className="mx-4 h-px bg-border" />
              <Row
                icon={Bell}
                label={t('profile.notifications')}
                onPress={() => {
                  router.push('/notifications');
                }}
              />
            </Card>
          </>
        ) : (
          <Card className="gap-3 p-5">
            <Text variant="h3">{t('profile.signIn')}</Text>
            <Text tone="secondary">{t('profile.guestBody')}</Text>
            <Button
              label={t('auth.signIn')}
              onPress={() => {
                router.push('/(auth)/login');
              }}
            />
          </Card>
        )}

        <View className="gap-2">
          <Text variant="overline" tone="muted">
            {t('profile.language')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {(['system', 'fr', 'en', 'ar'] as const).map((l) => (
              <Chip
                key={l}
                label={t(`profile.languages.${l}`)}
                selected={prefs.language === l}
                onPress={() => {
                  setLanguage(l);
                }}
              />
            ))}
          </View>
          {rtlNotice ? (
            <Text variant="caption" tone="warning">
              {t('profile.rtlRestart')}
            </Text>
          ) : null}
        </View>
        <View className="gap-2">
          <Text variant="overline" tone="muted">
            {t('profile.theme')}
          </Text>
          <View className="flex-row gap-2">
            {(['system', 'light', 'dark'] as const).map((th) => (
              <Chip
                key={th}
                label={t(`profile.themes.${th}`)}
                selected={prefs.theme === th}
                onPress={() => {
                  prefs.setTheme(th);
                }}
              />
            ))}
          </View>
        </View>

        {status === 'signedIn' ? (
          <Button
            label={t('profile.signOut')}
            icon={LogOut}
            variant="secondary"
            onPress={() => {
              void signOut();
            }}
          />
        ) : null}
        <Text variant="caption" tone="muted" className="text-center">
          {t('profile.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </Text>
      </ScrollView>
    </Screen>
  );
}
