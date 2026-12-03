import { expect, restaurantId, setAccountLocale, test } from './fixtures';

/**
 * README screenshots of the real dashboard (real API, demo data). Not part of the normal run:
 *   $env:SHOWCASE='1'; pnpm exec playwright test e2e/showcase.spec.ts --project=desktop
 */
test.skip(!process.env.SHOWCASE, 'set SHOWCASE=1 to regenerate docs/screenshots');

const OUT = '../../docs/screenshots';
const OWNER = 'owner@pickuply.dev';

for (const lang of ['fr', 'ar'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`dashboard overview — ${lang} ${theme}`, async ({ page, signInAs }) => {
      await setAccountLocale(OWNER, lang);
      await page.addInitScript((t) => {
        localStorage.setItem('pickuply.admin.theme', t);
      }, theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await signInAs(OWNER);
      await page.goto(`/r/${await restaurantId('dar-el-lablabi')}`);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/dashboard-overview-${lang}-${theme}.png` });
      await setAccountLocale(OWNER, 'fr');
    });
  }
}

for (const [name, path] of [
  ['orders', '/orders'],
  ['menu', '/menu'],
  ['analytics', '/analytics'],
] as const) {
  test(`dashboard ${name} — fr light`, async ({ page, signInAs }) => {
    await setAccountLocale(OWNER, 'fr');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signInAs(OWNER);
    await page.goto(`/r/${await restaurantId('dar-el-lablabi')}${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/dashboard-${name}-fr-light.png` });
  });
}
