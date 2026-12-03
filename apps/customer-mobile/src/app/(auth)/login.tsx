import { zodResolver } from '@hookform/resolvers/zod';
import type { AuthResponse } from '@pickuply/shared-types';
import { Button, LogoMark, PressableScale, Text } from '@pickuply/ui-native';
import { loginSchema, type LoginInput } from '@pickuply/validation';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Screen, ScreenHeader } from '../../components/screen';
import { TextField } from '../../components/text-field';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorMessage } from '../../lib/errors';
import { registerForPush } from '../../lib/push';

export default function Login() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const signIn = useAuth((s) => s.signIn);
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      const res = await api<AuthResponse>('/auth/login', { method: 'POST', body: values });
      await signIn(res.user, res.tokens);
      void qc.invalidateQueries();
      void registerForPush().catch(() => undefined);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(t, e));
    }
  });

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="gap-5 px-6 pb-10"
          keyboardShouldPersistTaps="handled"
        >
          <LogoMark size={56} />
          <View className="gap-2">
            <Text variant="display">{t('auth.welcome')}</Text>
            <Text variant="bodyLg" tone="secondary">
              {t('auth.welcomeBody')}
            </Text>
          </View>
          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => (
              <TextField
                label={t('auth.email')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field, fieldState }) => (
              <TextField
                label={t('auth.password')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                secure
                autoComplete="current-password"
                textContentType="password"
                onSubmitEditing={() => {
                  void submit();
                }}
              />
            )}
          />
          {error ? (
            <Text tone="danger" accessibilityLiveRegion="assertive">
              {error}
            </Text>
          ) : null}
          <Button
            label={t('auth.signIn')}
            size="xl"
            loading={formState.isSubmitting}
            onPress={() => {
              void submit();
            }}
          />
          <PressableScale
            onPress={() => {
              router.push('/(auth)/forgot-password');
            }}
            className="self-center py-2"
          >
            <Text variant="label" tone="primary">
              {t('auth.forgot')}
            </Text>
          </PressableScale>
          <Button
            label={t('auth.noAccount')}
            variant="secondary"
            onPress={() => {
              router.replace('/(auth)/register');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
