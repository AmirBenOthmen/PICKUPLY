import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Text } from '@pickuply/ui-native';
import { resetPasswordSchema } from '@pickuply/validation';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import type { z } from 'zod';
import { Screen, ScreenHeader } from '../components/screen';
import { TextField } from '../components/text-field';
import { api } from '../lib/api';
import { errorMessage } from '../lib/errors';

/** New team members set their password with the invitation code emailed by their manager. */
export default function SetPassword() {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: '', password: '' },
  });
  const submit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      await api('/auth/password/reset', {
        method: 'POST',
        body: { token: v.token.trim(), password: v.password },
      });
      setDone(true);
    } catch (e) {
      setError(errorMessage(t, e));
    }
  });
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title={t('auth.setTitle')} />
      <ScrollView
        contentContainerClassName="gap-5 self-center px-6 py-6 w-full max-w-[480px]"
        keyboardShouldPersistTaps="handled"
      >
        {done ? (
          <>
            <Text tone="success">{t('auth.saved')}</Text>
            <Button
              label={t('auth.signIn')}
              size="xl"
              onPress={() => {
                router.replace('/login');
              }}
            />
          </>
        ) : (
          <>
            <Controller
              control={form.control}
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
              control={form.control}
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
            {error ? <Text tone="danger">{error}</Text> : null}
            <Button
              label={t('auth.save')}
              size="xl"
              loading={form.formState.isSubmitting}
              onPress={() => {
                void submit();
              }}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
