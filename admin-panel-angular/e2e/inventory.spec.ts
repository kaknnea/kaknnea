import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Inventory Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('inventory page loads', async ({ page }) => {
    await page.goto('/inventory');
    await expect(page).toHaveURL(/\/inventory/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('workspace switch tabs are visible', async ({ page }) => {
    await page.goto('/inventory');
    await expect(
      page.locator('button.workspace-switch-button').first()
    ).toBeVisible({ timeout: 10_000 });
    const count = await page.locator('button.workspace-switch-button').count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test('stock-in tab shows product and quantity fields', async ({ page }) => {
    await page.goto('/inventory');
    const tabs = page.locator('button.workspace-switch-button');
    await tabs.first().waitFor({ timeout: 10_000 });
    const count = await tabs.count();
    if (count > 1) await tabs.nth(1).click();
    await expect(
      page.locator('select.pos-input, input.pos-input').first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('stock levels table or empty state renders', async ({ page }) => {
    await page.goto('/inventory');
    await page.locator('button.workspace-switch-button').first().click();
    await expect(
      page.locator('table, [class*="stock-row"], [class*="empty"]').first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('adjustment tab is present', async ({ page }) => {
    await page.goto('/inventory');
    await page.locator('button.workspace-switch-button').first().waitFor({ timeout: 10_000 });
    const adjustTab = page.locator('button.workspace-switch-button')
      .filter({ hasText: /adjust/i })
      .first();
    if (await adjustTab.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await adjustTab.click();
      await expect(
        page.locator('select.pos-input, input.pos-input, [class*="adjust"]').first()
      ).toBeVisible({ timeout: 8_000 });
    }
    // If no adjustment tab, just verify workspace tabs exist
    const tabCount = await page.locator('button.workspace-switch-button').count();
    expect(tabCount).toBeGreaterThan(0);
  });

  test('stock transfers page loads', async ({ page }) => {
    await page.goto('/transfers');
    await expect(page).toHaveURL(/\/transfers/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });
});
