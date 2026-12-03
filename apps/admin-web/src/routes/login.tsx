import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LANGUAGES, LANGUAGE_NAMES, setLanguage, useLocale } from '@/i18n';
import { useSession } from '@/lib/session';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, ApiError } from '@pickuply/api-client';
import type { AuthResponse } from '@pickuply/shared-types';
import { loginSchema, type LoginInput } from '@pickuply/validation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

export default function Login() {
  const { t } = useTranslation();
  const { lang } = useLocale();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const setSession = useSession((s) => s.setSession);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      const res = await api<AuthResponse>('/auth/login', { method: 'POST', body: values });
      setSession({ accessToken: res.tokens.accessToken, refreshToken: res.tokens.refreshToken });
      qc.clear();
      await navigate('/');
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'INVALID_CREDENTIALS'
          ? t('auth.invalid')
          : e instanceof ApiError && e.status === 429
            ? t('auth.tooMany')
            : t('common.error'),
      );
    }
  });

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-inverse p-12 text-inverse-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -end-24 -top-24 size-96 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute -bottom-32 -start-16 size-80 rounded-full bg-mint/20 blur-3xl" />
        <img src="/logo-mark.svg" alt="" className="relative size-14" />
        <div className="relative max-w-md space-y-4">
          <h1 className="text-5xl font-extrabold leading-tight">pickuply</h1>
          <p className="text-lg opacity-80">{t('auth.subtitle')}</p>
        </div>
        <p className="relative text-sm opacity-60">© PICKUPLY</p>
      </div>
      <div className="relative flex items-center justify-center p-6">
        <div
          role="group"
          aria-label={t('common.language')}
          className="absolute end-4 top-4 flex gap-1 rounded-full border bg-card p-1"
        >
          {LANGUAGES.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={lang === l}
              onClick={() => {
                setLanguage(l);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${lang === l ? 'bg-inverse text-inverse-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {LANGUAGE_NAMES[l]}
            </button>
          ))}
        </div>
        <Card className="w-full max-w-sm border-0 shadow-none sm:border sm:shadow-sm">
          <CardContent className="space-y-6 p-6">
            <div className="space-y-1">
              <img src="/logo-mark.svg" alt="" className="mb-4 size-10 lg:hidden" />
              <h2 className="text-2xl font-extrabold">{t('auth.title')}</h2>
              <p className="text-sm text-muted-foreground">{t('auth.subtitle')}</p>
            </div>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                void submit(e);
              }}
              noValidate
            >
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(formState.errors.email)}
                  {...register('email')}
                />
                {formState.errors.email ? (
                  <p className="text-xs text-destructive">{formState.errors.email.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(formState.errors.password)}
                  {...register('password')}
                />
              </div>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <Button
                type="submit"
                className="h-11 w-full font-bold"
                disabled={formState.isSubmitting}
              >
                {formState.isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}{' '}
                {t('auth.submit')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
