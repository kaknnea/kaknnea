import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';
import { goTo } from './helpers/nav';

test.describe('Customer Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  test('customers page loads', async ({ page }) => {
    await goTo(page, '/customers');
    await expect(page).toHaveURL(/\/customers/);
  });

  test('search field is present', async ({ page }) => {
    await page.goto('/customers');
    await expect(
      page.locator('input.pos-input').filter({ hasText: '' }).first()
        .or(page.getByPlaceholder(/search/i))
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create customer button is present', async ({ page }) => {
    await page.goto('/customers');
    await expect(
      page.locator('a.pos-button[href="/customers/new"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create customer page opens with required fields', async ({ page }) => {
    await page.goto('/customers');
    const addBtn = page.locator('a.pos-button[href="/customers/new"]').first();
    await addBtn.waitFor({ timeout: 10_000 });
    await addBtn.click();

    await expect(page).toHaveURL(/\/customers\/new/);
    await expect(page.locator('input.pos-input[placeholder], select.pos-input, textarea.pos-input').first()).toBeVisible({ timeout: 8_000 });
  });

  test('edit customer page is accessible from table row', async ({ page }) => {
    await page.goto('/customers');
    const firstCustomer = page.locator('tbody tr, [class*="customer-row"], [class*="customer-card"]').first();
    const hasCustomer = await firstCustomer.isVisible({ timeout: 8_000 }).catch(() => false);

    if (!hasCustomer) {
      test.skip(true, 'No customers to open edit for');
      return;
    }

    // open action menu and click edit
    await firstCustomer.locator('button.pos-secondary-button').first().click();
    await page.locator('.customer-action-menu').waitFor({ timeout: 5000 });
    await page.locator('.customer-action-item').filter({ hasText: /edit/i }).first().click();
    await expect(page).toHaveURL(/\/customers\/.+\/edit/);
    await expect(page.locator('input.pos-input[placeholder], select.pos-input, textarea.pos-input').first()).toBeVisible({ timeout: 8_000 });
  });

  test('customer table shell is visible', async ({ page }) => {
    await page.goto('/customers');
    // customer-table-shell wraps the list (exists even when empty)
    await expect(
      page.locator('div.customer-table-shell')
    ).toBeVisible({ timeout: 12_000 });
  });

  test('customer detail page is accessible', async ({ page }) => {
    await page.goto('/customers');
    const firstCustomer = page.locator('tbody tr, [class*="customer-row"], [class*="customer-card"]').first();
    const hasCustomer = await firstCustomer.isVisible({ timeout: 8_000 }).catch(() => false);

    if (!hasCustomer) {
      test.skip(true, 'No customers to open detail for');
      return;
    }

    await firstCustomer.click();
    await expect(page).toHaveURL(/\/customers\/\d+|\/customers\/.+/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
  });

  test('credit ledger is accessible from customer detail', async ({ page }) => {
    await page.goto('/customers');
    const firstCustomer = page.locator('tbody tr, [class*="customer-row"], [class*="customer-card"]').first();
    const hasCustomer = await firstCustomer.isVisible({ timeout: 8_000 }).catch(() => false);

    if (!hasCustomer) {
      test.skip(true, 'No customers to open credit ledger for');
      return;
    }

    await firstCustomer.click();
    await expect(page).toHaveURL(/\/customers\/.+/);

    const ledgerTab = page.locator('button.customer-tab-button').nth(4);
    await expect(ledgerTab).toBeVisible({ timeout: 10_000 });
    await ledgerTab.click();

    await expect(page.locator('section').filter({ hasText: /ledger/i })).toBeVisible({ timeout: 10_000 });
  });
});
