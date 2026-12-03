import { expect, type Page, test as base } from '@playwright/test';

export const PASSWORD = 'Pickuply2026';
const API = process.env.E2E_API_URL ?? 'http://localhost:3000';
const cache = new Map<string, { accessToken: string; refreshToken: string }>();

/**
 * Signs in through the API once per account and test run (the real API rate-limits logins to
 * 10/min/IP), then injects the session the dashboard keeps in sessionStorage.
 */
async function sessionFor(email: string) {
  const hit = cache.get(email);
  if (hit) return hit;
  const res = await fetch(`${API}/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status, `API login for ${email}`).toBe(200);
  const body = (await res.json()) as { tokens: { accessToken: string; refreshToken: string } };
  const session = { accessToken: body.tokens.accessToken, refreshToken: body.tokens.refreshToken };
  cache.set(email, session);
  return session;
}

/** Access token of a demo account (cached per run). */
export async function sessionToken(email: string): Promise<string> {
  return (await sessionFor(email)).accessToken;
}

/** Saves the language on a demo account (the dashboard applies it after sign-in). */
export async function setAccountLocale(email: string, locale: 'fr' | 'en' | 'ar') {
  const res = await fetch(`${API}/v1/me`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${await sessionToken(email)}`,
    },
    body: JSON.stringify({ locale }),
  });
  expect(res.status, `PATCH /me locale for ${email}`).toBe(200);
}

/** Restaurant id from its public slug (demo data). */
export async function restaurantId(slug: string): Promise<string> {
  const res = await fetch(`${API}/v1/restaurants/${slug}`);
  expect(res.status, `restaurant ${slug}`).toBe(200);
  return ((await res.json()) as { id: string }).id;
}

export const test = base.extend<{ signInAs: (email: string) => Promise<void> }>({
  signInAs: async ({ page }: { page: Page }, use) => {
    await use(async (email: string) => {
      const session = await sessionFor(email);
      await page.addInitScript((s) => {
        sessionStorage.setItem('pickuply.admin.session', JSON.stringify(s));
      }, session);
      await page.goto('/');
    });
  },
});
export { expect };
