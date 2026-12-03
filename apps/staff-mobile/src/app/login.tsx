import { zodResolver } from '@hookform/resolvers/zod';
import type { AuthResponse } from '@pickuply/shared-types';
import { Button, LogoMark, Text } from '@pickuply/ui-native';
import { loginSchema, type LoginInput } from '@pickuply/validation';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Screen } from '../components/screen';
import { TextField } from '../components/text-field';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/errors';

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
      qc.clear();
      router.replace('/branches');
    } catch (e) {
      setError(errorMessage(t, e));
    }
  });

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center gap-5 self-center px-6 py-10 w-full max-w-[480px]"
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center gap-3">
            <LogoMark size={72} />
            <Text variant="display" className="text-center">
              {t('auth.title')}
            </Text>
            <Text tone="secondary" className="text-center">
              {t('auth.subtitle')}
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
                error={fieldState.error?.message}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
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
                error={fieldState.error?.message}
                secure
                autoComplete="current-password"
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
          <Button
            label={t('auth.invited')}
            variant="ghost"
            onPress={() => {
              router.push('/set-password');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
