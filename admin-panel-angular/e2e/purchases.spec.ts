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
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('create supplier button is present', async ({ page }) => {
    await page.goto('/suppliers');
    await expect(
      page.locator('button:visible, a:visible').filter({ hasText: /new vendor|new supplier|vendor|supplier/i }).first()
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
      page.locator('button:visible, a:visible').filter({ hasText: /new vendor|new supplier|អ្នកផ្គត់ផ្គង់ថ្មី/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Purchase Orders ────────────────────────────────────────────────────

  test('purchases page loads', async ({ page }) => {
    await page.goto('/purchases');
    await expect(page).toHaveURL(/\/purchases/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('create PO or RFQ button is present', async ({ page }) => {
    await page.goto('/purchases');
    await expect(
      page.locator('button, a').filter({ hasText: /new|create|purchase|rfq/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('purchase order tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=PO');
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 12_000 });
  });

  test('purchase orders page uses QuickBooks workspace layout', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/purchases/orders');
    await expect(page).toHaveURL(/\/purchases\/orders/);
    await expect(page.getByRole('heading', { name: /purchase orders/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/purchase workspace/i)).toBeVisible();
    await expect(page.getByText(/ready to receive/i)).toBeVisible();
    await expect(page.getByPlaceholder(/search orders/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /new po/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^list$/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /open orders/i })).toBeVisible();
    await expect(page.getByText(/unable to load purchase orders/i)).toHaveCount(0);

    await page.getByRole('link', { name: /new po/i }).first().click();
    await expect(page).toHaveURL(/\/purchases\/orders\/new/);
    const editor = page.locator('.qb-po-form');
    await expect(editor).toBeVisible({ timeout: 10_000 });
    await expect(editor.getByRole('heading', { name: /purchase order/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^purchase orders$/i })).toHaveCount(0);
    await expect(editor.getByText(/vendor/i).first()).toBeVisible();
    await expect(editor.getByText(/mailing address/i)).toBeVisible();
    await expect(editor.getByText(/category details/i)).toBeVisible();
    await expect(editor.getByRole('button', { name: /copy to bill/i })).toBeVisible();
    await expect(editor.getByText(/amount/i).first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('RFQ tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=RFQ');
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 12_000 });
  });

  test('goods receipt tab is accessible', async ({ page }) => {
    await page.goto('/purchases?tab=GRN');
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 12_000 });
  });

  test('supplier bills page loads and stays interactive', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/purchases/bills');
    await expect(page).toHaveURL(/\/purchases\/bills/);
    await expect(page.getByRole('heading', { name: /supplier bills/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/loading supplier bills/i)).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole('link', { name: /new bill/i }).last()).toBeVisible();
    await expect(page.getByRole('link', { name: /new bill/i }).last()).toBeEnabled();
    await expect(page.getByText(/unable to load supplier bills/i)).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  // ── Supplier detail form ───────────────────────────────────────────────

  test('new supplier form has input fields', async ({ page }) => {
    await page.goto('/suppliers?create=1');
    await expect(
      page.locator('input, select').first()
    ).toBeVisible({ timeout: 10_000 });
  });
});
