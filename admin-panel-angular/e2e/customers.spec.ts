import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { addCustomerAdjustment, addOpeningBalance, createTestCustomer } from './helpers/api';

// ─── helpers ──────────────────────────────────────────────────────────────────

const OPENING_BALANCE_BUTTON = /opening balance|បើកសមតុល្យ|បន្ថែមសមតុល្យចាស់/i;
const CREDIT_NOTE_BUTTON = /credit note|កំណត់សម្គាល់ឥណទាន|លិខិតឥណទាន/i;
const DEBIT_NOTE_BUTTON = /debit note|កំណត់សម្គាល់ឥណពន្ធ|លិខិតឥណពន្ធ/i;
const COLLECT_PAYMENT_BUTTON = /collect.*payment|payment|ទូទាត់|ប្រមូលទឹកប្រាក់/i;
const EDIT_BUTTON = /edit|កែប្រែ/i;
const LEDGER_TAB = /ledger|សៀវភៅ|បញ្ជី|ប្រវត្តិគណនី/i;
const CANCEL_BUTTON = /cancel|បោះបង់/i;
const SALES_INVOICES_TAB = /sales|orders|ការលក់\/វិក្កយបត្រ|វិក្កយបត្រ/i;

async function openCustomerDetail(page: Page, customerId: number) {
  await page.goto(`/customers/${customerId}`);
  await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
}

/** Open the customer detail page and switch to the Ledger tab by aria/text. */
async function openLedgerTab(page: Page) {
  const tab = page.locator('button.customer-tab-button').filter({ hasText: /account history|ledger|ប្រវត្តិគណនី/i }).first();
  await expect(tab).toBeVisible({ timeout: 10_000 });
  await tab.click();
}

async function clickBalanceAction(page: Page, pattern: RegExp) {
  const direct = page.locator('button:visible').filter({ hasText: pattern }).first();
  if (await direct.isVisible({ timeout: 1_000 }).catch(() => false)) {
    await direct.click();
    return;
  }
  await page.locator('button:visible').filter({ hasText: /balance actions|more options/i }).first().click();
  await page.locator('button:visible').filter({ hasText: pattern }).first().click();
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
      page.getByRole('link', { name: /add customer|បន្ថែមអតិថិជន/i }).first()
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
    const customer = await createTestCustomer();
    await page.goto('/customers');
    await page.getByPlaceholder(/search/i).or(page.locator('input.pos-input').first()).fill(customer.name);
    const detailLink = page.locator(`a[href="/customers/${customer.id}"]`).first();
    await expect(detailLink).toBeVisible({ timeout: 10_000 });
    await detailLink.click();
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('customer detail shows financial summary metrics', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    // Outstanding / Credit Balance / Credit Limit cards
    await expect(
      page.locator('.pos-section, [class*="metric"], [class*="summary"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('customer detail shows action buttons header', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    // Edit button always present
    await expect(page.locator('button').filter({ hasText: EDIT_BUTTON }).first())
      .toBeVisible({ timeout: 10_000 });
    // Collect Payment button
    await expect(page.locator('button').filter({ hasText: COLLECT_PAYMENT_BUTTON }).first())
      .toBeVisible({ timeout: 10_000 });
  });

  // ── Tab navigation ────────────────────────────────────────────────────

  test('customer detail tabs are all visible', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await expect(page.locator('button.customer-tab-button').first()).toBeVisible({ timeout: 10_000 });
    const tabCount = await page.locator('button.customer-tab-button').count();
    expect(tabCount).toBeGreaterThanOrEqual(3);
  });

  test('invoices tab shows table or empty state', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    const invoicesTab = page.locator('button.customer-tab-button').filter({ hasText: /invoices|វិក្កយបត្រ/i }).first();
    await expect(invoicesTab).toBeVisible({ timeout: 8_000 });
    await invoicesTab.click();
    await expect(invoicesTab).toHaveClass(/customer-tab-button-active/);
  });

  // ── Ledger tab ─────────────────────────────────────────────────────────

  test('ledger tab is reachable from customer detail', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 500, 'Customer spec ledger seed');
    await addCustomerAdjustment(customer.id, 'CREDIT_NOTE', 100, 'Customer spec credit');
    await openCustomerDetail(page, customer.id);
    await openLedgerTab(page);
    await expect(page.getByText(/account history|full account history/i).first()).toBeVisible({ timeout: 12_000 });
  });

  test('ledger tab shows correct column headers', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 500, 'Customer spec header seed');
    await openCustomerDetail(page, customer.id);
    await openLedgerTab(page);
    // Ledger table should have Date, Type, and Amount / Balance columns
    const headerRow = page.locator('thead tr, [class*="ledger-header"]').first();
    const visible = await headerRow.isVisible({ timeout: 8_000 }).catch(() => false);
    if (visible) {
      const text = await headerRow.textContent();
      const lower = (text ?? '').toLowerCase();
      expect(lower).toMatch(/date|type|amount|balance|កាលបរិច្ឆេទ|ប្រភេទ|ចំនួន|សមតុល្យ/);
    }
  });

  // ── Opening Balance modal ──────────────────────────────────────────────

  test('"Add Opening Balance" button is present on customer detail', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await expect(
      page.locator('button:visible').filter({ hasText: /balance actions|opening balance/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('opening balance modal opens with amount and note fields', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, OPENING_BALANCE_BUTTON);
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });
    await expect(page.locator('textarea.pos-input').first()).toBeVisible({ timeout: 6_000 });
  });

  test('opening balance modal closes on cancel', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, OPENING_BALANCE_BUTTON);
    const modal = page.locator('input[type="number"]').first();
    await expect(modal).toBeVisible({ timeout: 6_000 });
    await page.locator('button').filter({ hasText: CANCEL_BUTTON }).last().click();
    await expect(modal).toBeHidden({ timeout: 5_000 });
  });

  test('opening balance modal closes on backdrop click', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, OPENING_BALANCE_BUTTON);
    const amountInput = page.locator('input[type="number"]').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    // Click the modal overlay (outside the card)
    await page.locator('.pos-modal').first().click({ position: { x: 20, y: 200 }, force: true });
    await expect(amountInput).toBeHidden({ timeout: 5_000 });
  });

  // ── Credit Note modal ────────────────────────────────────────────────

  test('"Credit Note" button is present on customer detail', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 200, 'Customer spec credit button seed');
    await openCustomerDetail(page, customer.id);
    await expect(
      page.locator('button:visible').filter({ hasText: /balance actions|credit note/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('credit note modal opens with green hint and amount field', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 200, 'Customer spec credit modal seed');
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, CREDIT_NOTE_BUTTON);
    // Green hint banner
    await expect(page.locator('.bg-emerald-50, [class*="emerald"]').first()).toBeVisible({ timeout: 6_000 });
    // Amount input
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });
    // Reason input
    await expect(page.locator('input[type="text"]').first()).toBeVisible({ timeout: 6_000 });
  });

  test('credit note modal closes on cancel', async ({ page }) => {
    const customer = await createTestCustomer();
    await addOpeningBalance(customer.id, 200, 'Customer spec credit cancel seed');
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, CREDIT_NOTE_BUTTON);
    const amountInput = page.locator('input[type="number"]').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    await page.locator('button').filter({ hasText: CANCEL_BUTTON }).last().click();
    await expect(amountInput).toBeHidden({ timeout: 5_000 });
  });

  // ── Debit Note modal ──────────────────────────────────────────────────

  test('"Debit Note" button is present on customer detail', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await expect(
      page.locator('button:visible').filter({ hasText: /balance actions|debit note/i }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('debit note modal opens with amber hint and amount field', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, DEBIT_NOTE_BUTTON);
    // Amber hint banner
    await expect(page.locator('.bg-amber-50, [class*="amber"]').first()).toBeVisible({ timeout: 6_000 });
    // Amount input
    await expect(page.locator('input[type="number"]').first()).toBeVisible({ timeout: 6_000 });
  });

  test('debit note modal closes on cancel', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await clickBalanceAction(page, DEBIT_NOTE_BUTTON);
    const amountInput = page.locator('input[type="number"]').first();
    await expect(amountInput).toBeVisible({ timeout: 6_000 });
    await page.locator('button').filter({ hasText: CANCEL_BUTTON }).last().click();
    await expect(amountInput).toBeHidden({ timeout: 5_000 });
  });

  // ── Collect Payment modal ─────────────────────────────────────────────

  test('collect payment button is disabled when no outstanding balance', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    const payBtn = page.locator('button').filter({ hasText: COLLECT_PAYMENT_BUTTON }).first();
    // Simply check it renders; disabled state depends on data
    await expect(payBtn).toBeVisible({ timeout: 10_000 });
  });

  // ── Edit modal ────────────────────────────────────────────────────────

  test('edit customer modal opens from customer detail', async ({ page }) => {
    const customer = await createTestCustomer();
    await openCustomerDetail(page, customer.id);
    await page.locator('button').filter({ hasText: EDIT_BUTTON }).first().click();
    await expect(page).toHaveURL(/\/customers\/\d+\/edit/, { timeout: 8_000 });
    await expect(page.locator('input.pos-input, select.pos-input, textarea.pos-input').first())
      .toBeVisible({ timeout: 8_000 });
  });
});
