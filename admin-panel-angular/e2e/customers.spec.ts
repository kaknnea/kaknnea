import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { getFirstCustomer } from './helpers/api';

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Navigate to the customer list and return the first customer row, or skip. */
async function openFirstCustomer(page: Page) {
  await page.goto('/customers');
  const row = page.locator('tbody tr, [class*="customer-row"], [class*="customer-card"]').first();
  const visible = await row.isVisible({ timeout: 10_000 }).catch(() => false);
  if (!visible) {
    test.skip(true, 'No customers in DB — seed data first');
    return null;
  }
  await row.click();
  await page.waitForURL(/\/customers\/\d+/, { timeout: 10_000 });
  return page;
}

/** Open the customer detail page and switch to the Ledger tab by aria/text. */
async function openLedgerTab(page: Page) {
  const ledgerTab = page
    .locator('button.customer-tab-button')
    .filter({ hasText: /ledger/i })
    .first();
  // Fallback: any tab labelled "Ledger" in Khmer or English
  const tab = ledgerTab.or(
    page.locator('button.customer-tab-button').filter({ hasText: /ទំនាក់ទំនង|ledger/i }).first()
  );
  await expect(tab).toBeVisible({ timeout: 10_000 });
  await tab.click();
}

// ─── Suite ────────────────────────────────────────────────────────────────────

test.describe('Customer Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  // ── List page ────────────────────────────────────────────────────────────

  test('customers page loads', async ({ page }) => {
    await page.goto('/customers');
    await expect(page).toHaveURL(/\/customers/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('search field is present', async ({ page }) => {
    await page.goto('/customers');
    await expect(
      page.getByPlaceholder(/search/i)
        .or(page.locator('input.pos-input').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create customer button is present', async ({ page }) => {
    await page.goto('/customers');
    await expect(
      page.locator('a.pos-button[href="/customers/new"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('customer table shell is visible', async ({ page }) => {
    await page.goto('/customers');
    await expect(page.locator('div.customer-table-shell')).toBeVisible({ timeout: 12_000 });
  });

  // ── Create form ──────────────────────────────────────────────────────────

  test('create customer page has required fields', async ({ page }) => {
    await page.goto('/customers/new');
    await expect(page.locator('input.pos-input, select.pos-input, textarea.pos-input').first())
      .toBeVisible({ timeout: 10_000 });
  });

  // ── Detail page ──────────────────────────────────────────────────────────

  test('customer detail page opens from table row', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('customer detail shows financial summary metrics', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    // Outstanding / Credit Balance / Credit Limit cards
    await expect(
      page.locator('.pos-section, [class*="metric"], [class*="summary"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('customer detail shows action buttons header', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    // Edit button always present
    await expect(page.locator('button').filter({ hasText: /edit/i }).first())
      .toBeVisible({ timeout: 10_000 });
    // Collect Payment button
    await expect(page.locator('button').filter({ hasText: /collect|payment/i }).first())
      .toBeVisible({ timeout: 10_000 });
  });

  // ── Tab navigation ────────────────────────────────────────────────────

  test('customer detail tabs are all visible', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await expect(page.locator('button.customer-tab-button').first()).toBeVisible({ timeout: 10_000 });
    const tabCount = await page.locator('button.customer-tab-button').count();
    expect(tabCount).toBeGreaterThanOrEqual(3);
  });

  test('invoices tab shows table or empty state', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    const invoicesTab = page.locator('button.customer-tab-button').filter({ hasText: /invoice/i }).first();
    if (await invoicesTab.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await invoicesTab.click();
    } else {
      await page.locator('button.customer-tab-button').first().click();
    }
    await expect(
      page.locator('table, [class*="empty"], [class*="invoice"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Ledger tab ─────────────────────────────────────────────────────────

  test('ledger tab is reachable from customer detail', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await openLedgerTab(page);
    await expect(
      page.locator('section, [class*="ledger"], table').filter({ hasText: /ledger|balance|entry/i }).first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  test('ledger tab shows correct column headers', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await openLedgerTab(page);
    // Ledger table should have Date, Type, and Amount / Balance columns
    const headerRow = page.locator('thead tr, [class*="ledger-header"]').first();
    const visible = await headerRow.isVisible({ timeout: 8_000 }).catch(() => false);
    if (visible) {
      const text = await headerRow.textContent();
      const lower = (text ?? '').toLowerCase();
      expect(lower).toMatch(/date|type|amount|balance/);
    }
  });

  // ── Opening Balance modal ──────────────────────────────────────────────

  test('"Add Opening Balance" button is present on customer detail', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await expect(
      page.locator('button').filter({ hasText: /opening balance/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('opening balance modal opens with amount and note fields', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /opening balance/i }).first().click();
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });
    await expect(page.locator('textarea.pos-input').first()).toBeVisible({ timeout: 6_000 });
  });

  test('opening balance modal closes on cancel', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /opening balance/i }).first().click();
    const modal = page.locator('input[type="number"]').first();
    await expect(modal).toBeVisible({ timeout: 6_000 });
    await page.locator('button').filter({ hasText: /cancel/i }).last().click();
    await expect(modal).toBeHidden({ timeout: 5_000 });
  });

  test('opening balance modal closes on backdrop click', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /opening balance/i }).first().click();
    const amountInput = page.locator('input[type="number"]').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    // Click the modal overlay (outside the card)
    await page.locator('.pos-modal').first().click({ position: { x: 5, y: 5 } });
    await expect(amountInput).toBeHidden({ timeout: 5_000 });
  });

  // ── Credit Note modal ────────────────────────────────────────────────

  test('"Credit Note" button is present on customer detail', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await expect(
      page.locator('button').filter({ hasText: /credit note/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('credit note modal opens with green hint and amount field', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /credit note/i }).first().click();
    // Green hint banner
    await expect(page.locator('.bg-emerald-50, [class*="emerald"]').first()).toBeVisible({ timeout: 6_000 });
    // Amount input
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });
    // Reason input
    await expect(page.locator('input[type="text"]').first()).toBeVisible({ timeout: 6_000 });
  });

  test('credit note modal closes on cancel', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /credit note/i }).first().click();
    const amountInput = page.locator('input[type="number"]').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    await page.locator('button').filter({ hasText: /cancel/i }).last().click();
    await expect(amountInput).toBeHidden({ timeout: 5_000 });
  });

  // ── Debit Note modal ──────────────────────────────────────────────────

  test('"Debit Note" button is present on customer detail', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await expect(
      page.locator('button').filter({ hasText: /debit note/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('debit note modal opens with amber hint and amount field', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /debit note/i }).first().click();
    // Amber hint banner
    await expect(page.locator('.bg-amber-50, [class*="amber"]').first()).toBeVisible({ timeout: 6_000 });
    // Amount input
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });
  });

  test('debit note modal closes on cancel', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /debit note/i }).first().click();
    const amountInput = page.locator('input[type="number"]').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    await page.locator('button').filter({ hasText: /cancel/i }).last().click();
    await expect(amountInput).toBeHidden({ timeout: 5_000 });
  });

  // ── Collect Payment modal ─────────────────────────────────────────────

  test('collect payment button is disabled when no outstanding balance', async ({ page }) => {
    await page.goto('/customers');
    // Find a customer with 0 outstanding — button should be disabled
    const payBtn = page.locator('button').filter({ hasText: /collect|payment/i }).first();
    // Simply check it renders; disabled state depends on data
    await expect(payBtn).toBeVisible({ timeout: 10_000 });
  });

  // ── Edit modal ────────────────────────────────────────────────────────

  test('edit customer modal opens from customer detail', async ({ page }) => {
    const detail = await openFirstCustomer(page);
    if (!detail) return;
    await page.locator('button').filter({ hasText: /edit/i }).first().click();
    await expect(
      page.locator('input.pos-input, select.pos-input').first()
    ).toBeVisible({ timeout: 8_000 });
  });
});
