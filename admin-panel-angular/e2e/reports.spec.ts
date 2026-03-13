import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';
import { goTo } from './helpers/nav';

test.describe('Reports & Analytics', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  // ── Sales Summary (/reports) ───────────────────────────────────────────────

  test('reports page (sales summary) loads', async ({ page }) => {
    await goTo(page, '/reports');
    await expect(page).toHaveURL(/\/reports/);
  });

  test('date filter inputs are present', async ({ page }) => {
    await page.goto('/reports');
    // Date-from and date-to inputs
    await expect(
      page.locator('input[type="date"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('search/run report button is present', async ({ page }) => {
    await page.goto('/reports');
    // pos-button triggers the search/load
    await expect(
      page.locator('button.pos-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('export and print buttons are present', async ({ page }) => {
    await page.goto('/reports');
    // pos-secondary-button is used for export/print
    await expect(
      page.locator('button.pos-secondary-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('daily totals area is visible', async ({ page }) => {
    await page.goto('/reports');
    await expect(
      page.locator('[class*="total"], [class*="summary"], [class*="kpi"], [class*="stat"]').first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  // ── Shift Reports (/reports/shifts) ───────────────────────────────────────

  test('shift reports page loads', async ({ page }) => {
    await goTo(page, '/reports/shifts');
    await expect(page).toHaveURL(/\/reports\/shifts/);
  });

  // ── Inventory Reports (/reports/inventory) ────────────────────────────────

  test('inventory reports page loads', async ({ page }) => {
    await goTo(page, '/reports/inventory');
    await expect(page).toHaveURL(/\/reports\/inventory/);
  });

  // ── Day End (/reports/day-end) ────────────────────────────────────────────

  test('day-end report page loads', async ({ page }) => {
    await goTo(page, '/reports/day-end');
    await expect(page).toHaveURL(/\/reports\/day-end/);
  });
});
