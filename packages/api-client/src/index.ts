/** Error returned by the PICKUPLY API (`{ code, message, details }`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export interface Session {
  accessToken: string;
  refreshToken: string;
}

export interface SessionBridge {
  get(): Session | null;
  set(session: Session): void;
  clear(): void;
}

let bridge: SessionBridge = { get: () => null, set: () => undefined, clear: () => undefined };
let baseUrl = 'http://localhost:3000';

/**
 * Configures the client once at startup: API origin and the app's session store
 * (SecureStore on mobile, memory/localStorage on web).
 */
export function configureApi(options: { baseUrl: string; session: SessionBridge }): void {
  baseUrl = options.baseUrl.replace(/\/$/, '');
  bridge = options.session;
}

export const apiBaseUrl = () => baseUrl;

let refreshing: Promise<boolean> | null = null;

/**
 * Single-flight refresh: concurrent 401s share one rotation instead of racing (a refresh token
 * is single-use). The shared promise is released as soon as it settles.
 */
function refreshSession(): Promise<boolean> {
  const current = bridge.get();
  if (!current) return Promise.resolve(false);
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${baseUrl}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        bridge.clear();
        return false;
      }
      const tokens = (await res.json()) as Session;
      bridge.set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
      return true;
    } catch {
      return false; // network error: keep the session, let the caller show the offline state
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export async function api<T>(path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const qs = opts.query
    ? Object.entries(opts.query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const session = bridge.get();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/v1${path}${qs ? `?${qs}` : ''}`, {
      method: opts.method ?? 'GET',
      headers: {
        accept: 'application/json',
        ...(opts.body !== undefined && { 'content-type': 'application/json' }),
        ...(session && { authorization: `Bearer ${session.accessToken}` }),
        ...opts.headers,
      },
      ...(opts.body !== undefined && { body: JSON.stringify(opts.body) }),
      ...(opts.signal && { signal: opts.signal }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'No connection');
  }
  if (res.status === 401 && session && !retried && (await refreshSession())) {
    return api<T>(path, opts, true);
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data ?? {}) as { code?: string; message?: string; details?: unknown };
    throw new ApiError(res.status, e.code ?? 'ERROR', e.message ?? 'Request failed', e.details);
  }
  return data as T;
}
