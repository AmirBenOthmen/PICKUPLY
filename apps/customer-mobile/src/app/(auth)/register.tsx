import { zodResolver } from '@hookform/resolvers/zod';
import type { AuthResponse } from '@pickuply/shared-types';
import { Button, Text } from '@pickuply/ui-native';
import { registerSchema } from '@pickuply/validation';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import type { z } from 'zod';
import { Screen, ScreenHeader } from '../../components/screen';
import { TextField } from '../../components/text-field';
import { resolveLanguage } from '../../i18n';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorMessage } from '../../lib/errors';
import { usePreferences } from '../../lib/preferences';
import { registerForPush } from '../../lib/push';

type RegisterForm = z.input<typeof registerSchema>;

export default function Register() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const signIn = useAuth((s) => s.signIn);
  const language = resolveLanguage(usePreferences((s) => s.language));
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', firstName: '', lastName: '', locale: language },
  });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      const body = { ...values, phone: values.phone?.trim() ? values.phone.trim() : undefined };
      const res = await api<AuthResponse>('/auth/register', { method: 'POST', body });
      await signIn(res.user, res.tokens);
      void qc.invalidateQueries();
      void registerForPush().catch(() => undefined);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(t, e));
    }
  });

  const field = (
    name: 'firstName' | 'lastName' | 'email' | 'phone' | 'password',
    label: string,
    extra: object = {},
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field: f, fieldState }) => (
        <TextField
          label={label}
          value={f.value ?? ''}
          onChangeText={f.onChange}
          onBlur={f.onBlur}
          error={fieldState.error?.message}
          {...extra}
        />
      )}
    />
  );

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="gap-4 px-6 pb-10"
          keyboardShouldPersistTaps="handled"
        >
          <View className="mb-2 gap-2">
            <Text variant="display">{t('auth.createAccount')}</Text>
            <Text variant="bodyLg" tone="secondary">
              {t('auth.createBody')}
            </Text>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              {field('firstName', t('auth.firstName'), { autoComplete: 'given-name' })}
            </View>
            <View className="flex-1">
              {field('lastName', t('auth.lastName'), { autoComplete: 'family-name' })}
            </View>
          </View>
          {field('email', t('auth.email'), {
            keyboardType: 'email-address',
            autoCapitalize: 'none',
            autoComplete: 'email',
          })}
          {field('phone', t('auth.phone'), {
            keyboardType: 'phone-pad',
            autoComplete: 'tel',
            placeholder: '+216 …',
          })}
          {field('password', t('auth.password'), {
            secure: true,
            autoComplete: 'new-password',
            textContentType: 'newPassword',
          })}
          {error ? (
            <Text tone="danger" accessibilityLiveRegion="assertive">
              {error}
            </Text>
          ) : null}
          <Button
            label={t('auth.signUp')}
            size="xl"
            loading={formState.isSubmitting}
            onPress={() => {
              void submit();
            }}
          />
          <Button
            label={t('auth.haveAccount')}
            variant="ghost"
            onPress={() => {
              router.replace('/(auth)/login');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
