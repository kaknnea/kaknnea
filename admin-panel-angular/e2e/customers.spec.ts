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
      page.getByRole('searchbox')
        .or(page.getByPlaceholder(/search/i))
        .or(page.locator('input[type="search"], input[type="text"]').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create customer button is present', async ({ page }) => {
    await page.goto('/customers');
    // Primary action button (pos-button class) — text is i18n "Add" or Khmer equivalent
    await expect(
      page.locator('button.pos-button').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create customer form opens with required fields', async ({ page }) => {
    await page.goto('/customers');
    // Use .first() to avoid strict-mode failure when multiple "Add" buttons are present
    const addBtn = page.locator('button.pos-button').first();
    await addBtn.waitFor({ timeout: 10_000 });
    await addBtn.click();

    // Modal renders pos-input fields — match any visible input inside the modal
    await expect(
      page.locator('input.pos-input[placeholder], select.pos-input, textarea.pos-input').first()
    ).toBeVisible({ timeout: 8_000 });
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

    await expect(
      page.getByRole('tab', { name: /credit|ledger|balance/i })
        .or(page.locator('a, button').filter({ hasText: /credit|ledger/i }).first())
    ).toBeVisible({ timeout: 10_000 });
  });
});
