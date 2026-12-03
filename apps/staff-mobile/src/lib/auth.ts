import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { api, configureApi, type Session } from './api';
import { API_URL } from './config';

const KEY = 'pickuply.staff.session';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  locale: string;
}

interface AuthState {
  status: 'loading' | 'signedIn' | 'signedOut';
  session: Session | null;
  user: AuthUser | null;
  hydrate: () => Promise<void>;
  signIn: (user: AuthUser, tokens: Session) => Promise<void>;
  setSession: (session: Session) => void;
  signOut: () => Promise<void>;
}

/** Session tokens live in the OS keychain/keystore (SecureStore), never in AsyncStorage. */
export const useAuth = create<AuthState>()((set, get) => ({
  status: 'loading',
  session: null,
  user: null,
  hydrate: async () => {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      const stored = raw ? (JSON.parse(raw) as { session: Session; user: AuthUser }) : null;
      set(stored ? { status: 'signedIn', ...stored } : { status: 'signedOut' });
    } catch {
      set({ status: 'signedOut' });
    }
  },
  signIn: async (user, tokens) => {
    const session = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
    set({ status: 'signedIn', session, user });
    await SecureStore.setItemAsync(KEY, JSON.stringify({ session, user }));
  },
  setSession: (session) => {
    const { user } = get();
    set({ session });
    if (user) void SecureStore.setItemAsync(KEY, JSON.stringify({ session, user }));
  },
  signOut: async () => {
    const { session } = get();
    set({ status: 'signedOut', session: null, user: null });
    await SecureStore.deleteItemAsync(KEY);
    if (session)
      await api('/auth/logout', {
        method: 'POST',
        body: { refreshToken: session.refreshToken },
      }).catch(() => undefined);
  },
}));

configureApi({
  baseUrl: API_URL,
  session: {
    get: () => useAuth.getState().session,
    set: (s) => {
      useAuth.getState().setSession(s);
    },
    clear: () => {
      void useAuth.getState().signOut();
    },
  },
});
