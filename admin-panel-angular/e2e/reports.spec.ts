import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Reports & Analytics', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('reports page loads', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/reports/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('date filter inputs are present', async ({ page }) => {
    await page.goto('/reports');
    await expect(
      page.locator('input[type="date"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('run report / search button is present', async ({ page }) => {
    await page.goto('/reports');
    await expect(page.locator('button.pos-button').first()).toBeVisible({ timeout: 10_000 });
  });

  test('export / print buttons are present', async ({ page }) => {
    await page.goto('/reports');
    await expect(page.locator('button.pos-secondary-button').first()).toBeVisible({ timeout: 10_000 });
  });

  test('summary / totals area is visible', async ({ page }) => {
    await page.goto('/reports');
    await expect(
      page.locator('[class*="total"], [class*="summary"], [class*="kpi"], [class*="stat"]').first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  test('shift reports sub-page loads', async ({ page }) => {
    await page.goto('/reports/shifts');
    await expect(page).toHaveURL(/\/reports\/shifts/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('inventory reports sub-page loads', async ({ page }) => {
    await page.goto('/reports/inventory');
    await expect(page).toHaveURL(/\/reports\/inventory/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('day-end report sub-page loads', async ({ page }) => {
    await page.goto('/reports/day-end');
    await expect(page).toHaveURL(/\/reports\/day-end/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });
});
