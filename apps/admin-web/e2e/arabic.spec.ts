import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, restaurantId, setAccountLocale, test } from './fixtures';

const LABLABI = 'dar-el-lablabi';
const OWNER = 'owner@pickuply.dev';
const ADMIN = 'admin@pickuply.dev';

/**
 * The dashboard in Arabic: the language is saved on the account, the whole layout is mirrored
 * (dir="rtl", sidebar on the right, value axis on the right) and every screen is translated.
 */
test.describe('dashboard in Arabic (RTL)', () => {
  test.beforeEach(async () => {
    await setAccountLocale(OWNER, 'ar');
    await setAccountLocale(ADMIN, 'ar');
  });
  test.afterEach(async () => {
    // Other specs expect the French default.
    await setAccountLocale(OWNER, 'fr');
    await setAccountLocale(ADMIN, 'fr');
  });

  async function openArabic(page: Page, signInAs: (e: string) => Promise<void>, path = '') {
    await signInAs(OWNER);
    await page.goto(`/r/${await restaurantId(LABLABI)}${path}`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  }

  test('overview is mirrored with Arabic labels, TND amounts and RTL charts', async ({
    page,
    signInAs,
  }, info) => {
    await openArabic(page, signInAs);
    await expect(page.getByText('الإيرادات').first()).toBeVisible();
    await expect(page.getByText('الأكثر مبيعًا')).toBeVisible();
    await expect(page.getByText(/د\.ت/).first()).toBeVisible();

    const width = page.viewportSize()?.width ?? 0;
    if (info.project.name === 'desktop') {
      // Sidebar on the right.
      const aside = await page.locator('aside').boundingBox();
      expect(aside?.x ?? 0).toBeGreaterThan(width / 2);
      await expect(page.getByRole('navigation', { name: 'التنقل الرئيسي' })).toBeVisible();
    } else {
      // Phone: the navigation drawer slides in from the right.
      await page.getByRole('button', { name: 'فتح القائمة' }).click();
      const drawer = await page.getByRole('dialog').boundingBox();
      expect((drawer?.x ?? 0) + (drawer?.width ?? 0)).toBeGreaterThan(width - 2);
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /Close|إغلاق/ })
        .click();
      await expect(page.getByRole('dialog')).toBeHidden();
    }

    // Revenue chart: the value axis is drawn on the right-hand side of the plot.
    const chart = page.locator('.recharts-wrapper').first();
    await chart.scrollIntoViewIfNeeded();
    const plot = await chart.boundingBox();
    const tick = await chart
      .locator('.recharts-yAxis-tick-labels text, .recharts-yAxis text')
      .first()
      .boundingBox();
    expect(tick?.x ?? 0).toBeGreaterThan((plot?.x ?? 0) + (plot?.width ?? 0) / 2);
    await page.waitForTimeout(1600); // chart entrance animation
    await page.screenshot({ path: `e2e/screenshots/overview-ar-${info.project.name}.png` });
  });

  const screens: [string, string][] = [
    ['/orders', 'الطلبات'],
    ['/menu', 'قائمة الطعام'],
    ['/analytics', 'الإحصائيات'],
    ['/promotions', 'العروض'],
    ['/team', 'الفريق'],
    ['/restaurant', 'المطعم والفروع'],
    ['/subscription', 'الاشتراك'],
  ];
  for (const [path, heading] of screens) {
    test(`"${path}" is translated`, async ({ page, signInAs }) => {
      await openArabic(page, signInAs, path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      // No French UI copy leaks into the Arabic screen.
      const text = await page.locator('main').innerText();
      expect(text).not.toMatch(/\b(Commandes|Enregistrer|Annuler|Statut|Succursale|Équipe)\b/);
    });
  }

  test('platform admin screens are translated', async ({ page, signInAs }) => {
    await signInAs(ADMIN);
    await page.goto('/platform');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByText('المطاعم النشطة')).toBeVisible();
    await page.goto('/platform/audit');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('tables are aligned to the right in RTL', async ({ page, signInAs }, info) => {
    test.skip(info.project.name !== 'desktop');
    await openArabic(page, signInAs, '/orders');
    const header = page.getByRole('columnheader').first();
    await expect(header).toHaveCSS('text-align', 'start');
    const row = await page.getByRole('row').nth(1).boundingBox();
    const firstCell = await page.getByRole('row').nth(1).getByRole('cell').first().boundingBox();
    // The first column sits at the right edge of the row.
    expect((firstCell?.x ?? 0) + (firstCell?.width ?? 0)).toBeGreaterThan(
      (row?.x ?? 0) + (row?.width ?? 0) * 0.75,
    );
  });

  for (const path of ['', '/orders', '/menu', '/analytics']) {
    test(`Arabic page "${path || '/'}" has no serious accessibility violations`, async ({
      page,
      signInAs,
    }, info) => {
      test.skip(info.project.name !== 'desktop');
      await openArabic(page, signInAs, path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForTimeout(1600);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => v.id),
      ).toEqual([]);
    });
  }
});

test('language switcher saves the choice on the account', async ({ page, signInAs }, info) => {
  test.skip(info.project.name !== 'desktop');
  await setAccountLocale(OWNER, 'fr');
  await signInAs(OWNER);
  await page.goto(`/r/${await restaurantId(LABLABI)}`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: /Karim/ }).click();
  await page.getByRole('menuitemradio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  // A new browser (fresh localStorage) gets the account's language back.
  await page.evaluate(() => {
    localStorage.clear();
  });
  await expect
    .poll(async () => {
      await page.reload();
      return page.locator('html').getAttribute('dir');
    })
    .toBe('rtl');
  await page.getByRole('button', { name: /Karim/ }).click();
  await page.getByRole('menuitemradio', { name: 'Français' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await setAccountLocale(OWNER, 'fr');
});

test('login page offers FR / EN / AR', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'تسجيل الدخول' })).toBeVisible();
  await expect(page.getByLabel('البريد الإلكتروني')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'Français' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});
