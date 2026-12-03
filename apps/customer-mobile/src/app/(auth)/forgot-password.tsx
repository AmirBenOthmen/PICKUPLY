import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Text } from '@pickuply/ui-native';
import { forgotPasswordSchema, resetPasswordSchema } from '@pickuply/validation';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';
import { Screen, ScreenHeader } from '../../components/screen';
import { TextField } from '../../components/text-field';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errors';

/** Two steps on one screen: request a code, then set a new password with it. */
export default function ForgotPassword() {
  const { t } = useTranslation();
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [message, setMessage] = useState<string | null>(null);
  const request = useForm<z.input<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const reset = useForm<z.input<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: '', password: '' },
  });

  const send = request.handleSubmit(async (v) => {
    try {
      await api('/auth/password/forgot', { method: 'POST', body: v });
      setMessage(t('auth.codeSent'));
      setStep('reset');
    } catch (e) {
      setMessage(errorMessage(t, e));
    }
  });
  const apply = reset.handleSubmit(async (v) => {
    try {
      await api('/auth/password/reset', {
        method: 'POST',
        body: { token: v.token.trim(), password: v.password },
      });
      setStep('done');
      setMessage(t('auth.resetDone'));
    } catch (e) {
      setMessage(errorMessage(t, e));
    }
  });

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader />
      <ScrollView contentContainerClassName="gap-5 px-6 pb-10" keyboardShouldPersistTaps="handled">
        <View className="gap-2">
          <Text variant="display">
            {step === 'request' ? t('auth.forgotTitle') : t('auth.resetTitle')}
          </Text>
          {step === 'request' ? (
            <Text variant="bodyLg" tone="secondary">
              {t('auth.forgotBody')}
            </Text>
          ) : null}
        </View>
        {message ? (
          <Text tone={step === 'done' ? 'success' : 'secondary'} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
        {step === 'request' ? (
          <>
            <Controller
              control={request.control}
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
            <Button
              label={t('auth.sendCode')}
              size="xl"
              loading={request.formState.isSubmitting}
              onPress={() => {
                void send();
              }}
            />
            <Button
              label={t('auth.haveCode')}
              variant="ghost"
              onPress={() => {
                setStep('reset');
              }}
            />
          </>
        ) : step === 'reset' ? (
          <>
            <Controller
              control={reset.control}
              name="token"
              render={({ field, fieldState }) => (
                <TextField
                  label={t('auth.code')}
                  value={field.value}
                  onChangeText={field.onChange}
                  error={fieldState.error?.message}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              )}
            />
            <Controller
              control={reset.control}
              name="password"
              render={({ field, fieldState }) => (
                <TextField
                  label={t('auth.newPassword')}
                  value={field.value}
                  onChangeText={field.onChange}
                  error={fieldState.error?.message}
                  secure
                  autoComplete="new-password"
                />
              )}
            />
            <Button
              label={t('common.save')}
              size="xl"
              loading={reset.formState.isSubmitting}
              onPress={() => {
                void apply();
              }}
            />
          </>
        ) : (
          <Button
            label={t('auth.signIn')}
            size="xl"
            onPress={() => {
              router.replace('/(auth)/login');
            }}
          />
        )}
      </ScrollView>
    </Screen>
  );
}
