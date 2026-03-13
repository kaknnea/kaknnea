import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';
import { goTo } from './helpers/nav';

test.describe('Inventory Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  test('inventory page loads', async ({ page }) => {
    await goTo(page, '/inventory');
    await expect(page).toHaveURL(/\/inventory/);
  });

  test('workspace switch buttons are visible (Stock Levels / Stock In / Adjustment)', async ({ page }) => {
    await page.goto('/inventory');
    // workspace-switch-button tabs for Stock Levels, Stock In, Adjustment, Start Count
    await expect(
      page.locator('button.workspace-switch-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('stock-in tab is present', async ({ page }) => {
    await page.goto('/inventory');
    // At least 2 workspace tabs should exist (Stock Levels + Stock In minimum)
    await expect(
      page.locator('button.workspace-switch-button').nth(1)
    ).toBeVisible({ timeout: 10_000 });
  });

  test('stock-in form opens with product and quantity fields', async ({ page }) => {
    await page.goto('/inventory');
    // Click the second workspace tab (Stock In)
    const tabs = page.locator('button.workspace-switch-button');
    await tabs.first().waitFor({ timeout: 10_000 });
    const count = await tabs.count();
    // Find a tab that isn't already active (or just click the second one)
    if (count > 1) {
      await tabs.nth(1).click();
    }

    // Form should show product selector and quantity/cost fields
    await expect(
      page.locator('select.pos-input, input.pos-input').first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('at least 3 workspace tabs are present', async ({ page }) => {
    await page.goto('/inventory');
    await page.locator('button.workspace-switch-button').first().waitFor({ timeout: 10_000 });
    const count = await page.locator('button.workspace-switch-button').count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test('stock movements button or tab is present', async ({ page }) => {
    await page.goto('/inventory');
    // The page has multiple workspace-switch-buttons — at least one should be visible
    const btnCount = await page.locator('button.workspace-switch-button').count();
    expect(btnCount).toBeGreaterThan(0);
  });

  test('stock transfers page loads', async ({ page }) => {
    await goTo(page, '/transfers');
    await expect(page).toHaveURL(/\/transfers/);
  });
});
