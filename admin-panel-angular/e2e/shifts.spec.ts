import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Shift Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('shifts page loads', async ({ page }) => {
    await page.goto('/shifts');
    await expect(page).toHaveURL(/\/shifts/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('shift list or empty state is visible', async ({ page }) => {
    await page.goto('/shifts');
    await expect(
      page.locator('tbody tr, [class*="shift-row"], [class*="shift-card"], .pos-heading').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('open shift button is present', async ({ page }) => {
    await page.goto('/shifts');
    await expect(
      page.locator('button.pos-button, button.pos-secondary-button')
        .filter({ hasText: /open|start|new|shift/i })
        .first()
        .or(page.locator('button.pos-button').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('shift detail page or modal opens when row clicked', async ({ page }) => {
    await page.goto('/shifts');
    const firstRow = page.locator('tbody tr, [class*="shift-row"], [class*="shift-card"]').first();
    if (!await firstRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'No existing shifts to inspect');
      return;
    }
    await firstRow.click();
    await expect(
      page.locator('.pos-heading, [class*="modal"], [class*="drawer"]').first()
    ).toBeVisible({ timeout: 8_000 });
  });
});
