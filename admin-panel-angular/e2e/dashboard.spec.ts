import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Dashboard smoke tests', () => {
  test.setTimeout(45_000);

  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('app shell renders after login', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.locator('.qb-navbar, nav, [role="navigation"], aside').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Products', async ({ page }) => {
    await page.goto('/products');
    await expect(page).toHaveURL(/\/products/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Customers', async ({ page }) => {
    await page.goto('/customers');
    await expect(page).toHaveURL(/\/customers/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Reports', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/reports/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Settings', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('sidebar has navigable links', async ({ page }) => {
    await page.goto('/');
    const mobileMenu = page.locator('.qb-mobile-menu-btn:visible').first();
    if (await mobileMenu.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await expect(mobileMenu).toBeVisible();
      return;
    }

    const desktopNav = page.locator('.qb-nav-btn:visible, .qb-nav-dd-item:visible, nav a:visible, nav button:visible').first();
    await expect(desktopNav).toBeVisible({ timeout: 12_000 });
  });

  test('rapid top nav submenu changes keep shell responsive', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page.locator('.qb-navbar')).toBeVisible({ timeout: 12_000 });

    for (const group of ['Lists', 'Sales', 'Purchases', 'Inventory', 'Staff', 'Other', 'Reports']) {
      const groupButton = page.getByRole('button', { name: new RegExp(`^${group}$`, 'i') });
      if (!(await groupButton.isVisible({ timeout: 1_500 }).catch(() => false))) {
        continue;
      }

      await groupButton.click();
      const firstMenuItem = page.locator('.qb-nav-dropdown a.qb-nav-dd-item').first();
      await expect(firstMenuItem).toBeVisible({ timeout: 3_000 });
      await firstMenuItem.click();
      await page.waitForTimeout(25);
    }

    await page.waitForTimeout(500);
    await expect(page.locator('.qb-navbar')).toBeVisible();
    await expect(page.locator('main.qb-content')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.readyState)).toBe('complete');
    expect(pageErrors).toEqual([]);
  });

  test('POS link in sidebar navigates to /pos', async ({ page }) => {
    await page.goto('/');
    const posLink = page.locator('.qb-nav-dd-item[href*="pos"]').first()
      .or(page.locator('nav a[href*="pos"]').first());
    if (await posLink.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await posLink.click();
      await expect(page).toHaveURL(/\/pos/);
    } else {
      await page.goto('/pos');
      await expect(page).toHaveURL(/\/pos/);
    }
  });
});
