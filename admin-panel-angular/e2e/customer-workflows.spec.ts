import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import {
  addCustomerAdjustment,
  addOpeningBalance,
  createTestCustomer,
} from './helpers/api';

// ─── shared helpers ────────────────────────────────────────────────────────────

/** Toast selectors */
const TOAST_SUCCESS = '.border-green-500';
const TOAST_ERROR   = '.border-red-500';

const CUSTOMER_NAME_INPUT = /enter english name|បញ្ចូលឈ្មោះអង់គ្លេស/i;
const CUSTOMER_CREATE_BUTTON = /add customer|បន្ថែមអតិថិជន/i;
const OPENING_BALANCE_BUTTON = /opening balance|បើកសមតុល្យ|បន្ថែមសមតុល្យចាស់/i;
const CREDIT_NOTE_BUTTON = /credit note|កំណត់សម្គាល់ឥណទាន|លិខិតឥណទាន/i;
const DEBIT_NOTE_BUTTON = /debit note|កំណត់សម្គាល់ឥណពន្ធ|លិខិតឥណពន្ធ/i;
const COLLECT_PAYMENT_BUTTON = /collect.*payment|payment|ទូទាត់|ប្រមូលទឹកប្រាក់/i;
const EDIT_BUTTON = /edit|កែប្រែ/i;
const LEDGER_TAB = /ledger|សៀវភៅ|បញ្ជី|ប្រវត្តិគណនី/i;
const CANCEL_BUTTON = /cancel|បោះបង់/i;

function visiblePrimaryButton(page: Page) {
  return page.locator('.pos-modal button.pos-button:visible').first();
}

async function openCustomerDetail(page: Page, customerId: number) {
  await page.goto(`/customers/${customerId}`);
  await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
}

/** Wait for a success toast to appear. */
async function expectToast(page: Page, type: 'success' | 'error' = 'success', timeout = 10_000) {
  const sel = type === 'success' ? TOAST_SUCCESS : TOAST_ERROR;
  await expect(page.locator(sel).first()).toBeVisible({ timeout });
}

/** Click a header action button matching a pattern. */
async function clickHeaderBtn(page: Page, pattern: RegExp) {
  const direct = page.locator('button:visible').filter({ hasText: pattern }).first();
  if (await direct.isVisible({ timeout: 1_000 }).catch(() => false)) {
    await direct.click();
    return;
  }
  await page.locator('button:visible').filter({ hasText: /balance actions|more options/i }).first().click();
  await page.locator('button:visible').filter({ hasText: pattern }).first().click();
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
    await page.getByPlaceholder(CUSTOMER_NAME_INPUT).fill(name);
    // Phone (optional but common)
    await page.locator('input[placeholder="+855 XX XXX XXX"]').fill('+855 12 000 000');

    // Submit
    await page.locator('button').filter({ hasText: CUSTOMER_CREATE_BUTTON }).first().click();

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
    await page.locator('button').filter({ hasText: CUSTOMER_CREATE_BUTTON }).first().click();

    // Should stay on /customers/new or show an error toast — not redirect
    await page.waitForTimeout(1_500);
    const onNewPage = page.url().includes('/new');
    const hasErrorToast = await page.locator(TOAST_ERROR).isVisible({ timeout: 3_000 }).catch(() => false);
    expect(onNewPage || hasErrorToast).toBe(true);
  });

  // ── Opening Balance ─────────────────────────────────────────────────────────

  test('add opening balance to a customer', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);

    // Open the modal
    await clickHeaderBtn(page, OPENING_BALANCE_BUTTON);
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    // Fill amount
    await page.locator('input[type="number"]').first().fill('500');
    // Optional note
    await page.locator('textarea.pos-input').first().fill('Balance carried forward from old system');

    // Submit
    await visiblePrimaryButton(page).click();

    // Modal should close
    await expect(page.locator('input[type="number"]').first()).toBeHidden({ timeout: 8_000 });

    // Success toast
    await expectToast(page, 'success');
    await expect(page.getByText(/500/)).toBeVisible({ timeout: 8_000 });
  });

  test('opening balance rejects zero amount', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);

    await clickHeaderBtn(page, OPENING_BALANCE_BUTTON);
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    // Enter 0 and submit
    await page.locator('input[type="number"]').first().fill('0');
    await expect(visiblePrimaryButton(page)).toBeDisabled();
  });

  // ── Credit Note ─────────────────────────────────────────────────────────────

  test('issue a credit note to a customer', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 200, 'Credit note seed balance');
    await openCustomerDetail(page, customer.id);

    await clickHeaderBtn(page, CREDIT_NOTE_BUTTON);

    await expect(page.locator('.pos-modal input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    // Fill amount and reason
    await page.locator('input[type="number"]').first().fill('100');
    await page.locator('input[type="text"]').first().fill('Price correction — over-charged');

    // Submit
    await visiblePrimaryButton(page).click();

    // Success toast
    await expectToast(page, 'success');
    await expect(page.getByText(/៛ 100/).first()).toBeVisible({ timeout: 8_000 });
  });

  test('credit note rejects zero amount', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);

    await clickHeaderBtn(page, CREDIT_NOTE_BUTTON);
    await expect(page.locator('.pos-modal input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    await page.locator('input[type="number"]').first().fill('0');
    await expect(visiblePrimaryButton(page)).toBeDisabled();
  });

  // ── Debit Note ──────────────────────────────────────────────────────────────

  test('issue a debit note to a customer', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);

    await clickHeaderBtn(page, DEBIT_NOTE_BUTTON);

    await expect(page.locator('.pos-modal input[type="number"]').first()).toBeVisible({ timeout: 6_000 });

    await page.locator('input[type="number"]').first().fill('250');
    await page.locator('input[type="text"]').first().fill('Additional charge — late payment fee');

    await visiblePrimaryButton(page).click();

    await expect(page.locator('.pos-modal input[type="number"]').first()).toBeHidden({ timeout: 8_000 });
    await expectToast(page, 'success');
  });

  // ── Ledger reflects adjustments ─────────────────────────────────────────────

  test('ledger tab shows entries after adjustments', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 500, 'Ledger seed opening balance');
    await addCustomerAdjustment(customer.id, 'CREDIT_NOTE', 100, 'Ledger seed credit');
    await addCustomerAdjustment(customer.id, 'DEBIT_NOTE', 50, 'Ledger seed debit');
    await openCustomerDetail(page, customer.id);

    // Switch to Ledger tab
    const ledgerTab = page.locator('button.customer-tab-button').filter({ hasText: /account history|ledger|ប្រវត្តិគណនី/i }).first();
    await expect(ledgerTab).toBeVisible({ timeout: 10_000 });
    await ledgerTab.click();

    await expect(page.getByText(/account history|full account history/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/3 entries|3 ប្រតិបត្តិការ|transactions/i).first()).toBeVisible({ timeout: 10_000 });
  });

  // ── Collect Payment (repayment) ─────────────────────────────────────────────

  test('collect payment modal opens and shows amount input', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 700, 'Repayment modal seed');
    await openCustomerDetail(page, customer.id);

    const collectBtn = page.locator('button').filter({ hasText: COLLECT_PAYMENT_BUTTON }).first();
    await expect(collectBtn).toBeVisible({ timeout: 8_000 });
    await expect(collectBtn).toBeEnabled({ timeout: 8_000 });

    await collectBtn.click();
    // Repayment modal should open
    await expect(page.locator('input[type="number"].pos-input').first()).toBeVisible({ timeout: 6_000 });
    await expect(page.locator('select.pos-input').first()).toBeVisible({ timeout: 3_000 });
  });

  test('repayment modal can submit a partial payment', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 700, 'Partial repayment seed');
    await openCustomerDetail(page, customer.id);

    const collectBtn = page.locator('button').filter({ hasText: COLLECT_PAYMENT_BUTTON }).first();
    await expect(collectBtn).toBeEnabled({ timeout: 8_000 });

    await collectBtn.click();

    // Partial payment mode (default) — fill amount
    const amountInput = page.locator('input[type="number"].pos-input').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    await amountInput.fill('100');

    // Select payment method
    await page.locator('select.pos-input').first().selectOption({ index: 0 });

    // Submit
    const submitBtn = visiblePrimaryButton(page);
    await submitBtn.click();

    // Either success toast or modal closes
    await expect(page.getByText(/បានកត់ត្រាការទូទាត់|payment recorded/i).first()).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText(/៛ 600/).first()).toBeVisible({ timeout: 8_000 });
  });

  // ── Edit customer ───────────────────────────────────────────────────────────

  test('edit customer modal saves changes', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);

    await page.locator('button').filter({ hasText: EDIT_BUTTON }).first().click();
    await expect(page).toHaveURL(/\/customers\/\d+\/edit/, { timeout: 8_000 });

    const noteField = page.locator('textarea.pos-input').last();
    await expect(noteField).toBeVisible({ timeout: 6_000 });

    await noteField.fill(`E2E note ${Date.now()}`);

    await page.locator('button.pos-button').last().click();

    await expectToast(page, 'success');
  });

  // ── Customer search ─────────────────────────────────────────────────────────

  test('search filters the customer list', async ({ page }) => {
    const customer = await createTestCustomer({ nameEn: `ZZZ Searchable ${Date.now()}` });
    await page.goto('/customers');

    const searchInput = page.getByPlaceholder(/search/i)
      .or(page.locator('input.pos-input').first());
    await expect(searchInput).toBeVisible({ timeout: 10_000 });

    await searchInput.fill(customer.name);
    await page.waitForTimeout(600); // debounce

    await expect(page.getByText(customer.name)).toBeVisible({ timeout: 8_000 });
  });
});
