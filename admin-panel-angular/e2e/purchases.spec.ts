import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Purchasing Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  // ── Suppliers ──────────────────────────────────────────────────────────

  test('suppliers page loads', async ({ page }) => {
    await page.goto('/suppliers');
    await expect(page).toHaveURL(/\/suppliers/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('create supplier button is present', async ({ page }) => {
    await page.goto('/suppliers');
    await expect(
      page.getByRole('button', { name: /add|new|create/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  test('supplier table is visible', async ({ page }) => {
    await page.goto('/suppliers');
    await expect(
      page.locator('table').first()
        .or(page.locator('[class*="table-shell"]').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  test('add supplier button is present', async ({ page }) => {
    await page.goto('/suppliers');
    await expect(
      page.locator('button.pos-button, a.pos-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Purchase Orders ────────────────────────────────────────────────────

  test('purchases page loads', async ({ page }) => {
    await page.goto('/purchases');
    await expect(page).toHaveURL(/\/purchases/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('create PO or RFQ button is present', async ({ page }) => {
    await page.goto('/purchases');
    await expect(
      page.locator('button.pos-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('purchase order tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=PO');
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 12_000 });
  });

  test('RFQ tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=RFQ');
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 12_000 });
  });

  test('goods receipt tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=GRN');
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 12_000 });
  });

  // ── Supplier detail form ───────────────────────────────────────────────

  test('new supplier form has input fields', async ({ page }) => {
    await page.goto('/suppliers/new');
    await expect(
      page.locator('input.pos-input, select.pos-input').first()
    ).toBeVisible({ timeout: 10_000 });
  });
});
