import { test, expect, Locator } from '@playwright/test';
import { apiGet } from './helpers/api';
import { skipIfNoBackend } from './helpers/backend';

async function pickFirstSearchOption(trigger: Locator) {
  await trigger.click();
  const option = trigger.page().locator('.search-select-option').first();
  await expect(option).toBeVisible({ timeout: 10_000 });
  await option.click();
}

test.describe('Sales order form', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/sales-orders/new');
    await expect(page.locator('.so-page')).toBeVisible({ timeout: 15_000 });
  });

  test('keeps the form in a single-column invoice flow', async ({ page }) => {
    await expect(page.locator('.so-sidebar')).toHaveCount(0);

    const productCard = page.getByTestId('sales-order-products-card');
    const summaryCard = page.getByTestId('sales-order-summary-card');
    const notesCard = page.getByTestId('sales-order-notes-card');
    const footerActions = page.getByTestId('sales-order-actions');

    await expect(productCard).toBeVisible();
    await expect(summaryCard).toBeVisible();
    await expect(notesCard).toBeVisible();
    await expect(footerActions).toBeVisible();

    const productBox = await productCard.boundingBox();
    const summaryBox = await summaryCard.boundingBox();
    const notesBox = await notesCard.boundingBox();
    const actionsBox = await footerActions.boundingBox();

    expect(productBox).not.toBeNull();
    expect(summaryBox).not.toBeNull();
    expect(notesBox).not.toBeNull();
    expect(actionsBox).not.toBeNull();

    expect(summaryBox!.y).toBeGreaterThan(productBox!.y + 40);
    expect(notesBox!.y).toBeGreaterThan(summaryBox!.y + 40);
    expect(actionsBox!.y).toBeGreaterThan(notesBox!.y + 40);
  });

  test('can save a draft order from the form', async ({ page }) => {
    const customers = await apiGet<any>('/api/customers?page=0&size=5');
    const products = await apiGet<any>('/api/products?page=0&size=5&active=true&sellable=true');

    const customerList: any[] = customers.content ?? customers.data ?? customers ?? [];
    const productList: any[] = products.content ?? products.data ?? products ?? [];

    test.skip(!customerList.length, 'No customers available for sales-order form test');
    test.skip(!productList.length, 'No sellable products available for sales-order form test');

    const customerTrigger = page.locator('.so-card').first().locator('.search-select-trigger').first();
    await pickFirstSearchOption(customerTrigger);
    await expect(customerTrigger).not.toContainText(/select customer/i);

    const productTrigger = page.locator('.so-line-row').first().locator('.search-select-trigger').first();
    await productTrigger.click();
    await expect(page.locator('.search-select-option').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.search-select-list .search-select-meta')).toHaveCount(0);
    await page.locator('.search-select-option').first().click();
    await expect(productTrigger).not.toContainText(/search item/i);

    await page.locator('.so-btn-draft').click();

    await page.waitForURL(/\/sales-orders\/\d+\/edit$/, { timeout: 20_000 });
    await expect(page.locator('.so-quick-actions')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.so-status-badge')).toBeVisible();
  });
});
