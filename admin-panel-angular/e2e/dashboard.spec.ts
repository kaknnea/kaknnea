import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Dashboard smoke tests', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  test('app shell renders after login', async ({ page }) => {
    await expect(
      page.locator('nav, [role="navigation"], aside').first()
    ).toBeVisible();
  });

  // Pages use <div class="pos-heading"> not <h1>/<h2>.
  // Nav labels are Khmer — navigate by route path directly.
  test('can navigate to Products', async ({ page }) => {
    await page.goto('/products');
    await expect(page).toHaveURL(/\/products/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
  });

  test('can navigate to Customers', async ({ page }) => {
    await page.goto('/customers');
    await expect(page).toHaveURL(/\/customers/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
  });

  test('can navigate to Reports', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/reports/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
  });

  test('can navigate to Settings', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
  });

  // Sidebar uses .sidebar-sublink (expanded) or .sidebar-link-min (minimised)
  test('sidebar has navigable links', async ({ page }) => {
    await page.goto('/products');
    await expect(
      page.locator('.sidebar-sublink, .sidebar-link-min').first()
    ).toBeVisible({ timeout: 8_000 });
  });
});
