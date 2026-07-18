import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Inventory Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('inventory page loads', async ({ page }) => {
    await page.goto('/inventory');
    await expect(page).toHaveURL(/\/inventory/);
    await expect(page.getByText(/Inventory Workspace|Inventory/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test('workspace switch tabs are visible', async ({ page }) => {
    await page.goto('/inventory/stock-levels');
    await expect(
      page.locator('button.workspace-switch-button, a.workspace-switch-button').first()
    ).toBeVisible({ timeout: 10_000 });
    const count = await page.locator('button.workspace-switch-button, a.workspace-switch-button').count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test('stock-in tab shows product and quantity fields', async ({ page }) => {
    await page.goto('/inventory/stock-levels?action=stock-in');
    const tabs = page.locator('button.workspace-switch-button, a.workspace-switch-button');
    await tabs.first().waitFor({ timeout: 10_000 });
    const count = await tabs.count();
    if (count > 1) await tabs.nth(1).click();
    await expect(
      page.locator('select.pos-input, input.pos-input').first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('stock levels table or empty state renders', async ({ page }) => {
    await page.goto('/inventory/stock-levels');
    await expect(
      page.locator('table, [class*="stock-row"], [class*="empty"]').first()
        .or(page.locator('.pos-heading, h1').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('adjustment tab is present', async ({ page }) => {
    await page.goto('/inventory/stock-adjustments');
    await expect(page.locator('[class*="adjust"], table, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('stock transfers page loads', async ({ page }) => {
    await page.goto('/transfers');
    await expect(page).toHaveURL(/\/transfers/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });
});
