import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';
import { goTo } from './helpers/nav';

test.describe('Purchasing Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  // ── Suppliers ──────────────────────────────────────────────────────────────

  test('suppliers page loads', async ({ page }) => {
    await goTo(page, '/suppliers');
    await expect(page).toHaveURL(/\/suppliers/);
  });

  test('create supplier button is present', async ({ page }) => {
    await page.goto('/suppliers');
    await expect(
      page.getByRole('button', { name: /add|new|create/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  test('supplier table is visible', async ({ page }) => {
    await page.goto('/suppliers');
    // Table always renders (tbody may be empty)
    await expect(
      page.locator('table.min-w-full').first()
        .or(page.locator('table').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  // ── Purchase Orders ────────────────────────────────────────────────────────

  test('purchases page loads', async ({ page }) => {
    await goTo(page, '/purchases');
    await expect(page).toHaveURL(/\/purchases/);
  });

  test('purchase order tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=PO');
    await expect(
      page.locator('[class*="tab"][class*="active"], [aria-selected="true"]').first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  test('create RFQ or PO button is present', async ({ page }) => {
    await page.goto('/purchases');
    // pos-button is the primary action button for creating a new document
    await expect(
      page.locator('button.pos-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Goods Receipt ──────────────────────────────────────────────────────────

  test('goods receipt tab or section is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=GRN');
    await expect(
      page.locator('.pos-heading, [class*="receipt"], [class*="grn"], [class*="empty"]').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  // ── RFQ ───────────────────────────────────────────────────────────────────

  test('RFQ tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=RFQ');
    await expect(
      page.locator('.pos-heading, [class*="rfq"], [class*="quote"], [class*="empty"]').first()
    ).toBeVisible({ timeout: 12_000 });
  });
});
