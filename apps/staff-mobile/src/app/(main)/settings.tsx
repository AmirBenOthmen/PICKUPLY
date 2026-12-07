import { Button, Card, Chip, Text } from '@pickuply/ui-native';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Switch, View } from 'react-native';
import { Screen } from '../../components/screen';
import { applyLanguage, resolveLanguage } from '../../i18n';
import { useAuth } from '../../lib/auth';
import { type LanguagePreference, usePreferences } from '../../lib/preferences';
import { useAbilities } from '../../lib/roles';

export default function Settings() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const prefs = usePreferences();
  const { user, signOut } = useAuth();
  const can = useAbilities();
  const [rtl, setRtl] = useState(false);
  const setLanguage = (l: LanguagePreference) => {
    prefs.setLanguage(l);
    if (applyLanguage(resolveLanguage(l))) setRtl(true);
  };
  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-5 self-center px-5 pb-10 pt-3 w-full max-w-[640px]">
        <Text variant="h1">{t('settings.title')}</Text>
        <Card className="flex-row items-center gap-3 p-4">
          <View className="flex-1">
            <Text variant="caption" tone="muted">
              {t('settings.branch')}
            </Text>
            <Text variant="h3">
              {prefs.branch?.restaurantName} — {prefs.branch?.name}
            </Text>
            {user ? (
              <Text variant="caption" tone="secondary">
                {user.firstName} {user.lastName} · {user.email}
              </Text>
            ) : null}
            {user ? (
              <Text variant="label" tone="primary">
                {t(`roles.${can.role}`)}
              </Text>
            ) : null}
          </View>
          <Button
            label={t('settings.change')}
            variant="secondary"
            size="md"
            fullWidth={false}
            onPress={() => {
              prefs.setBranch(null);
              router.replace('/branches');
            }}
          />
        </Card>
        <Card className="min-h-[64px] flex-row items-center justify-between px-4">
          <Text variant="bodyStrong">{t('settings.sound')}</Text>
          <Switch
            value={prefs.soundEnabled}
            onValueChange={prefs.setSound}
            accessibilityLabel={t('settings.sound')}
          />
        </Card>
        <View className="gap-2">
          <Text variant="overline" tone="muted">
            {t('settings.theme')}
          </Text>
          <View className="flex-row gap-2">
            {(['system', 'light', 'dark'] as const).map((th) => (
              <Chip
                key={th}
                label={t(`settings.themes.${th}`)}
                selected={prefs.theme === th}
                onPress={() => {
                  prefs.setTheme(th);
                }}
              />
            ))}
          </View>
        </View>
        <View className="gap-2">
          <Text variant="overline" tone="muted">
            {t('settings.language')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {(['system', 'fr', 'en', 'ar'] as const).map((l) => (
              <Chip
                key={l}
                label={t(`settings.languages.${l}`)}
                selected={prefs.language === l}
                onPress={() => {
                  setLanguage(l);
                }}
              />
            ))}
          </View>
          {rtl ? (
            <Text variant="caption" tone="warning">
              {t('settings.rtlRestart')}
            </Text>
          ) : null}
        </View>
        <Button
          label={t('settings.signOut')}
          icon={LogOut}
          variant="secondary"
          onPress={() => {
            void signOut().then(() => {
              prefs.setBranch(null);
              qc.clear();
              router.replace('/login');
            });
          }}
        />
        <Text variant="caption" tone="muted" className="text-center">
          PICKUPLY Staff {Constants.expoConfig?.version ?? ''}
        </Text>
      </ScrollView>
    </Screen>
  );
}
