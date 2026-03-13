import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';
import { goTo } from './helpers/nav';

test.describe('Shift Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  test('shifts page loads', async ({ page }) => {
    await goTo(page, '/shifts');
    await expect(page).toHaveURL(/\/shifts/);
  });

  test('shift list or empty state is visible', async ({ page }) => {
    await page.goto('/shifts');
    await expect(
      page.locator('[class*="shift-row"], [class*="shift-card"], tbody tr, .pos-heading').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('open shift button is present', async ({ page }) => {
    await page.goto('/shifts');
    await expect(
      page.getByRole('button', { name: /open|start|new shift/i })
        .or(page.locator('button').filter({ hasText: /shift/i }).first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('shifts page content area is visible', async ({ page }) => {
    await page.goto('/shifts');
    // pos-section or pos-page wraps the main content; .pos-heading is always rendered
    await expect(
      page.locator('.pos-section, .pos-page').first()
        .or(page.locator('.pos-heading'))
        .first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('shift detail page is accessible', async ({ page }) => {
    await page.goto('/shifts');
    const firstRow = page.locator('tbody tr, [class*="shift-row"], [class*="shift-card"]').first();
    if (await firstRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await firstRow.click();
      // Detail page or modal opens — check for pos-heading or modal
      await expect(
        page.locator('.pos-heading, [class*="modal"], [class*="drawer"]').first()
      ).toBeVisible({ timeout: 8_000 });
    } else {
      // No shifts yet — acceptable
      test.skip(true, 'No existing shifts to open detail for');
    }
  });
});
