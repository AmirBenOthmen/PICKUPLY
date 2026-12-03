import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, restaurantId, sessionToken, test } from './fixtures';

const API = process.env.E2E_API_URL ?? 'http://localhost:3000';

/** WCAG 2.2 AA audit; serious and critical violations fail the test. */
async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    blocking.map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(' | ')}`,
    ),
  ).toEqual([]);
}

test.describe('accessibility (axe, WCAG 2.2 AA)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium');

  for (const path of ['', '/orders', '/menu', '/analytics', '/team']) {
    test(`dashboard page "${path || '/'}" has no serious violations`, async ({
      page,
      signInAs,
    }) => {
      await signInAs('owner@pickuply.dev');
      await page.goto(`/r/${await restaurantId('dar-el-lablabi')}${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForTimeout(1600);
      await audit(page);
    });
  }

  test('login page has no serious violations', async ({ page }) => {
    await page.goto('/login');
    await audit(page);
  });
});

test('public tracking page from a customer QR link', async ({ page }, info) => {
  const access = await sessionToken('customer@pickuply.dev');
  const headers = { authorization: `Bearer ${access}` };
  const list = (await (
    await fetch(`${API}/v1/orders?status=PENDING,CONFIRMED,PREPARING,READY`, { headers })
  ).json()) as { items: { id: string }[] };
  expect(list.items.length).toBeGreaterThan(0);
  const order = (await (
    await fetch(`${API}/v1/orders/${list.items[0]?.id ?? ''}`, { headers })
  ).json()) as { number: string; tracking: { token: string } };
  // The QR encodes PUBLIC_TRACKING_BASE_URL/<token>; here we open it on the local API.
  await page.goto(`${API}/t/${order.tracking.token}`);
  await expect(page.locator('h1')).toContainText(`#${order.number}`);
  await expect(page.getByRole('link', { name: /PICKUPLY/ })).toHaveAttribute(
    'href',
    `pickuply://t/${order.tracking.token}`,
  );
  await page.screenshot({
    path: `e2e/screenshots/tracking-${info.project.name}.png`,
    fullPage: true,
  });
  if (info.project.name === 'desktop') await audit(page);
});
