import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { getFirstCustomer } from './helpers/api';

// ─── shared helpers ────────────────────────────────────────────────────────────

/** Toast selectors */
const TOAST_SUCCESS = '.border-green-500';
const TOAST_ERROR   = '.border-red-500';

/** Wait for a success toast to appear. */
async function expectToast(page: Page, type: 'success' | 'error' = 'success', timeout = 10_000) {
  const sel = type === 'success' ? TOAST_SUCCESS : TOAST_ERROR;
  await expect(page.locator(sel).first()).toBeVisible({ timeout });
}

/** Navigate to the customer list, open the first row, and return its URL. */
async function navigateToFirstCustomer(page: Page): Promise<string | null> {
  await page.goto('/customers');
  const row = page.locator('tbody tr, [class*="customer-row"], [class*="customer-card"]').first();
  if (!await row.isVisible({ timeout: 10_000 }).catch(() => false)) return null;
  await row.click();
  await page.waitForURL(/\/customers\/\d+/, { timeout: 10_000 });
  return page.url();
}

/** Click a header action button matching a pattern. */
async function clickHeaderBtn(page: Page, pattern: RegExp) {
  await page.locator('button').filter({ hasText: pattern }).first().click();
}

// ─── Suite ─────────────────────────────────────────────────────────────────────

test.describe('Customer Workflows — Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  // ── Create customer ─────────────────────────────────────────────────────────

  test('create a new customer and redirect to detail page', async ({ page }) => {
    const suffix = Date.now();
    const name   = `E2E Customer ${suffix}`;

    await page.goto('/customers/new');

    // Fill English name (required)
    await page.locator('input[placeholder="Enter English name"]').fill(name);
    // Phone (optional but common)
    await page.locator('input[placeholder="+855 XX XXX XXX"]').fill('+855 12 000 000');

    // Submit
    await page.locator('button.pos-button').filter({ hasText: /add customer/i }).click();

    // Should redirect to the detail page of the new customer
    await expect(page).toHaveURL(/\/customers\/\d+/, { timeout: 12_000 });

    // Success toast
    await expectToast(page, 'success');

    // Customer name should appear on the detail page
    await expect(page.getByText(name)).toBeVisible({ timeout: 8_000 });
  });

  test('create customer form validates empty required fields', async ({ page }) => {
    await page.goto('/customers/new');
    // Submit without filling anything
    await page.locator('button.pos-button').filter({ hasText: /add customer/i }).click();

    // Should stay on /customers/new or show an error toast — not redirect
    await page.waitForTimeout(1_500);
    const onNewPage = page.url().includes('/new');
    const hasErrorToast = await page.locator(TOAST_ERROR).isVisible({ timeout: 3_000 }).catch(() => false);
    expect(onNewPage || hasErrorToast).toBe(true);
  });

  // ── Opening Balance ─────────────────────────────────────────────────────────

  test('add opening balance to a customer', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    // Open the modal
    await clickHeaderBtn(page, /opening balance/i);
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    // Fill amount
    await page.locator('input[type="number"]').first().fill('500');
    // Optional note
    await page.locator('textarea.pos-input').first().fill('Balance carried forward from old system');
    await page.locator('input[type="checkbox"]').first().check();

    // Submit
    await page.locator('button.pos-button').filter({ hasText: /add balance/i }).click();

    // Modal should close
    await expect(page.locator('input[type="number"]').first()).toBeHidden({ timeout: 8_000 });

    // Success toast
    await expectToast(page, 'success');
  });

  test('opening balance rejects zero amount', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    await clickHeaderBtn(page, /opening balance/i);
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    // Enter 0 and submit
    await page.locator('input[type="number"]').first().fill('0');
    await page.locator('input[type="checkbox"]').first().check();
    await page.locator('button.pos-button').filter({ hasText: /add balance/i }).click();

    // Should stay open (validation error)
    await page.waitForTimeout(1_000);
    const modalStillOpen = await page.locator('input[type="number"]').first().isVisible();
    const errorToast = await page.locator(TOAST_ERROR).isVisible({ timeout: 3_000 }).catch(() => false);
    expect(modalStillOpen || errorToast).toBe(true);
  });

  // ── Credit Note ─────────────────────────────────────────────────────────────

  test('issue a credit note to a customer', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    await clickHeaderBtn(page, /credit note/i);

    // Green hint banner must be visible
    await expect(page.locator('.bg-emerald-50').first()).toBeVisible({ timeout: 6_000 });

    // Fill amount and reason
    await page.locator('input[type="number"]').first().fill('100');
    await page.locator('input[type="text"]').first().fill('Price correction — over-charged');

    // Submit
    await page.locator('button.pos-button').filter({ hasText: /issue credit note/i }).click();

    // Modal closes
    await expect(page.locator('.bg-emerald-50').first()).toBeHidden({ timeout: 8_000 });

    // Success toast
    await expectToast(page, 'success');
  });

  test('credit note rejects zero amount', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    await clickHeaderBtn(page, /credit note/i);
    await expect(page.locator('.bg-emerald-50').first()).toBeVisible({ timeout: 6_000 });

    await page.locator('input[type="number"]').first().fill('0');
    await page.locator('button.pos-button').filter({ hasText: /issue credit note/i }).click();

    await page.waitForTimeout(1_000);
    const stillOpen = await page.locator('.bg-emerald-50').first().isVisible();
    const errorToast = await page.locator(TOAST_ERROR).isVisible({ timeout: 3_000 }).catch(() => false);
    expect(stillOpen || errorToast).toBe(true);
  });

  // ── Debit Note ──────────────────────────────────────────────────────────────

  test('issue a debit note to a customer', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    await clickHeaderBtn(page, /debit note/i);

    // Amber hint banner
    await expect(page.locator('.bg-amber-50').first()).toBeVisible({ timeout: 6_000 });

    await page.locator('input[type="number"]').first().fill('250');
    await page.locator('input[type="text"]').first().fill('Additional charge — late payment fee');

    await page.locator('button.pos-button').filter({ hasText: /issue debit note/i }).click();

    await expect(page.locator('.bg-amber-50').first()).toBeHidden({ timeout: 8_000 });
    await expectToast(page, 'success');
  });

  // ── Ledger reflects adjustments ─────────────────────────────────────────────

  test('ledger tab shows entries after adjustments', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    // Switch to Ledger tab
    const ledgerTab = page.locator('button.customer-tab-button').filter({ hasText: /ledger/i }).first();
    await expect(ledgerTab).toBeVisible({ timeout: 10_000 });
    await ledgerTab.click();

    // Table or entries must render (or empty state if no history yet)
    await expect(
      page.locator('table, [class*="ledger-entry"], [class*="empty"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Collect Payment (repayment) ─────────────────────────────────────────────

  test('collect payment modal opens and shows amount input', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    const collectBtn = page.locator('button').filter({ hasText: /collect.*payment|payment/i }).first();
    await expect(collectBtn).toBeVisible({ timeout: 8_000 });

    // If outstanding = 0 the button is disabled; check and handle
    const isDisabled = await collectBtn.isDisabled();
    if (isDisabled) {
      test.skip(true, 'No outstanding balance to collect — seed a credit sale first');
      return;
    }

    await collectBtn.click();
    // Repayment modal should open
    await expect(page.locator('input[type="number"].pos-input').first()).toBeVisible({ timeout: 6_000 });
    await expect(page.locator('select.pos-input').first()).toBeVisible({ timeout: 3_000 });
  });

  test('repayment modal can submit a partial payment', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    const collectBtn = page.locator('button').filter({ hasText: /collect.*payment|payment/i }).first();
    if (await collectBtn.isDisabled()) {
      test.skip(true, 'No outstanding balance');
      return;
    }

    await collectBtn.click();

    // Partial payment mode (default) — fill amount
    const amountInput = page.locator('input[type="number"].pos-input').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    await amountInput.fill('100');

    // Select payment method
    await page.locator('select.pos-input').first().selectOption({ index: 0 });

    // Submit
    const submitBtn = page.locator('button.pos-button').filter({ hasText: /collect|pay|submit/i }).first();
    await submitBtn.click();

    // Either success toast or modal closes
    const toastVisible = await page.locator(TOAST_SUCCESS).isVisible({ timeout: 8_000 }).catch(() => false);
    const modalClosed  = await amountInput.isHidden({ timeout: 8_000 }).catch(() => false);
    expect(toastVisible || modalClosed).toBe(true);
  });

  // ── Edit customer ───────────────────────────────────────────────────────────

  test('edit customer modal saves changes', async ({ page }) => {
    const url = await navigateToFirstCustomer(page);
    if (!url) { test.skip(true, 'No customers in DB'); return; }

    // Open edit modal
    await page.locator('button').filter({ hasText: /edit/i }).first().click();

    const noteField = page.locator('textarea.pos-input').filter({ hasAttribute: 'placeholder' }).last();
    await expect(noteField).toBeVisible({ timeout: 6_000 });

    await noteField.fill(`E2E note ${Date.now()}`);

    // Save
    await page.locator('button.pos-button').filter({ hasText: /save changes/i }).click();

    await expectToast(page, 'success');
  });

  // ── Customer search ─────────────────────────────────────────────────────────

  test('search filters the customer list', async ({ page }) => {
    await page.goto('/customers');

    const searchInput = page.getByPlaceholder(/search/i)
      .or(page.locator('input.pos-input').first());
    await expect(searchInput).toBeVisible({ timeout: 10_000 });

    // Type a query unlikely to match any customer
    await searchInput.fill('ZZZNOTEXIST999');
    await page.waitForTimeout(600); // debounce

    // Either no rows or an empty-state message
    const rowCount = await page.locator('tbody tr, [class*="customer-row"]').count();
    const hasEmpty  = await page.locator('[class*="empty"], [class*="no-result"]').isVisible({ timeout: 3_000 }).catch(() => false);
    expect(rowCount === 0 || hasEmpty).toBe(true);

    // Clear the search
    await searchInput.fill('');
  });
});
