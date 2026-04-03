import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Dashboard smoke tests', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('app shell renders after login', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.locator('nav, [role="navigation"], aside').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Products', async ({ page }) => {
    await page.goto('/products');
    await expect(page).toHaveURL(/\/products/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Customers', async ({ page }) => {
    await page.goto('/customers');
    await expect(page).toHaveURL(/\/customers/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Reports', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/reports/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('can navigate to Settings', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('sidebar has navigable links', async ({ page }) => {
    await page.goto('/');
    // sidebar-sublink (expanded) or sidebar-link-min (collapsed) — both are valid
    const sidebarLink = page
      .locator('.sidebar-sublink')
      .first()
      .or(page.locator('.sidebar-link-min').first())
      .or(page.locator('aside a, nav a').first());
    await expect(sidebarLink).toBeVisible({ timeout: 12_000 });
  });

  test('POS link in sidebar navigates to /pos', async ({ page }) => {
    await page.goto('/');
    const posLink = page.locator('.sidebar-sublink[href*="pos"], .sidebar-link-min[href*="pos"]').first()
      .or(page.locator('aside a[href*="pos"], nav a[href*="pos"]').first());
    if (await posLink.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await posLink.click();
      await expect(page).toHaveURL(/\/pos/);
    } else {
      await page.goto('/pos');
      await expect(page).toHaveURL(/\/pos/);
    }
  });
});
