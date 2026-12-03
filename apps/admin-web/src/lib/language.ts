import { isLanguage, type Language, setLanguage } from '@/i18n';
import { keys, useMe } from '@/lib/queries';
import type { Me } from '@/lib/types';
import { api } from '@pickuply/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import i18n from '@/i18n';

/**
 * The language is stored on the user account (`PATCH /me { locale }`), so each user gets their
 * own choice on every browser; localStorage only remembers it for the sign-in page.
 */
export function useLanguagePreference() {
  const queryClient = useQueryClient();
  return (lang: Language) => {
    setLanguage(lang);
    queryClient.setQueryData<Me>(keys.me, (me) => (me ? { ...me, locale: lang } : me));
    void api('/me', { method: 'PATCH', body: { locale: lang } }).catch(() => undefined);
  };
}

/** Applies the signed-in user's saved language once their profile is loaded. */
export function useAccountLanguage() {
  const me = useMe();
  const applied = useRef<string | null>(null);
  const userId = me.data?.id;
  const locale = me.data?.locale;
  useEffect(() => {
    if (!userId || applied.current === userId) return;
    applied.current = userId;
    if (isLanguage(locale) && locale !== i18n.language) setLanguage(locale);
  }, [userId, locale]);
}
