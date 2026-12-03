import { api, ApiError, configureApi, type Session } from '../lib/api';

let session: Session | null;
const cleared = jest.fn();

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);

describe('api client', () => {
  beforeEach(() => {
    session = { accessToken: 'old', refreshToken: 'r1' };
    cleared.mockReset();
    configureApi({
      baseUrl: 'http://api.test',
      session: {
        get: () => session,
        set: (s) => {
          session = s;
        },
        clear: () => {
          session = null;
          cleared();
        },
      },
    });
  });

  it('maps API errors to ApiError with the server code', async () => {
    globalThis.fetch = jest.fn(() => json(422, { code: 'PRODUCT_UNAVAILABLE', message: 'x' }));
    await expect(api('/orders/quote')).rejects.toMatchObject({
      status: 422,
      code: 'PRODUCT_UNAVAILABLE',
    });
  });

  it('reports network failures as NETWORK_ERROR', async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new Error('offline')));
    await expect(api('/me')).rejects.toBeInstanceOf(ApiError);
    await expect(api('/me')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('refreshes once on 401, shares the refresh between parallel calls and retries', async () => {
    let refreshes = 0;
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        refreshes += 1;
        return json(200, { accessToken: 'new', refreshToken: 'r2' });
      }
      const auth = (init?.headers as Record<string, string>).authorization;
      return auth === 'Bearer new'
        ? json(200, { ok: true })
        : json(401, { code: 'UNAUTHENTICATED' });
    }) as unknown as typeof fetch;

    const results = await Promise.all([api('/me'), api('/orders'), api('/me/favorites')]);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refreshes).toBe(1);
    expect(session).toEqual({ accessToken: 'new', refreshToken: 'r2' });
  });

  it('signs out when the refresh token is rejected', async () => {
    globalThis.fetch = jest.fn((url: string) =>
      url.endsWith('/auth/refresh') ? json(401, {}) : json(401, { code: 'UNAUTHENTICATED' }),
    ) as unknown as typeof fetch;
    await expect(api('/me')).rejects.toMatchObject({ status: 401 });
    expect(cleared).toHaveBeenCalled();
  });
});
