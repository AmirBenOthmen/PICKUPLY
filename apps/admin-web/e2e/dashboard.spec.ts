import { expect, PASSWORD, restaurantId, test } from './fixtures';

const LABLABI = 'dar-el-lablabi';

test('owner signs in with the login form and lands on the overview', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one real form login per run (API rate limit)');
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('owner@pickuply.dev');
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL(/\/r\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Chiffre d’affaires').first()).toBeVisible();
});

test('overview shows KPIs, charts and best sellers', async ({ page, signInAs }, info) => {
  await signInAs('owner@pickuply.dev');
  await page.goto(`/r/${await restaurantId(LABLABI)}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dar El Lablabi');
  await expect(page.getByText('Chiffre d’affaires').first()).toBeVisible();
  await expect(page.getByText('Plats les plus vendus')).toBeVisible();
  await page.waitForTimeout(1600); // let chart entrance animations finish before the screenshot
  await page.screenshot({
    path: `e2e/screenshots/overview-${info.project.name}.png`,
    fullPage: true,
  });
});

test('owner browses orders and opens one', async ({ page, signInAs }) => {
  await signInAs('owner@pickuply.dev');
  await page.goto(`/r/${await restaurantId(LABLABI)}/orders`);
  const firstRow = page.getByRole('row').nth(1);
  await expect(firstRow).toBeVisible();
  await firstRow.click();
  await expect(page.getByRole('dialog')).toContainText('Commande #');
});

test('owner opens the menu editor', async ({ page, signInAs }, info) => {
  await signInAs('owner@pickuply.dev');
  await page.goto(`/r/${await restaurantId(LABLABI)}/menu`);
  await expect(page.getByText('Lablabi', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Modifier Lablabi' }).click();
  await expect(page.getByRole('dialog')).toContainText('Tailles / variantes');
  await page.screenshot({ path: `e2e/screenshots/menu-editor-${info.project.name}.png` });
});

test('staff accounts cannot reach platform administration', async ({ page, signInAs }) => {
  await signInAs('staff@pickuply.dev');
  await page.waitForURL(/\/r\//);
  await page.goto('/platform');
  await expect(page).not.toHaveURL(/\/platform/);
});

test('super admin manages restaurants on the platform', async ({ page, signInAs }, info) => {
  await signInAs('admin@pickuply.dev');
  await page.waitForURL(/\/platform/);
  await page.goto('/platform/restaurants');
  await expect(page.getByText('Sushi Lac 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Valider' })).toBeVisible();
  await page.screenshot({
    path: `e2e/screenshots/platform-${info.project.name}.png`,
    fullPage: true,
  });
});
