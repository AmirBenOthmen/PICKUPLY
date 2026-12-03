import type { Me, Session } from '@/lib/types';
import { api, configureApi } from '@pickuply/api-client';
import { create } from 'zustand';

const KEY = 'pickuply.admin.session';

/**
 * Web session. Tokens live in sessionStorage (cleared when the tab closes) — never in cookies
 * readable by other sites, never in localStorage shared across tabs indefinitely.
 */
interface SessionState {
  session: Session | null;
  me: Me | null;
  setSession: (s: Session | null) => void;
  setMe: (me: Me | null) => void;
  signOut: () => Promise<void>;
}

const read = (): Session | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
};

export const useSession = create<SessionState>()((set, get) => ({
  session: read(),
  me: null,
  setSession: (session) => {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
    set({ session });
  },
  setMe: (me) => {
    set({ me });
  },
  signOut: async () => {
    const s = get().session;
    get().setSession(null);
    set({ me: null });
    if (s)
      await api('/auth/logout', { method: 'POST', body: { refreshToken: s.refreshToken } }).catch(
        () => undefined,
      );
  },
}));

const env = import.meta.env as Record<string, string | undefined>;
configureApi({
  baseUrl: env.VITE_API_URL ?? window.location.origin,
  session: {
    get: () => useSession.getState().session,
    set: (s) => {
      useSession.getState().setSession(s);
    },
    clear: () => {
      useSession.getState().setSession(null);
    },
  },
});
