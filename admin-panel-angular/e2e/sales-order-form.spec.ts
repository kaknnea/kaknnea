import { test, expect, Locator } from '@playwright/test';
import { apiGet } from './helpers/api';
import { skipIfNoBackend } from './helpers/backend';

async function pickFirstSearchOption(trigger: Locator) {
  await trigger.click();
  const option = trigger.page().locator('.search-select-option:visible').first();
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
    const notesCard = page.getByTestId('sales-order-notes-card');
    const footerActions = page.getByTestId('sales-order-actions');

    await expect(productCard).toBeVisible();
    await expect(page.getByText(/subtotal/i).first()).toBeVisible();
    await expect(notesCard).toBeVisible();
    await expect(footerActions).toBeVisible();

    await productCard.scrollIntoViewIfNeeded();
    const productBox = await productCard.boundingBox();
    await notesCard.scrollIntoViewIfNeeded();
    const notesBox = await notesCard.boundingBox();
    await footerActions.scrollIntoViewIfNeeded();
    const actionsBox = await footerActions.boundingBox();

    expect(productBox).not.toBeNull();
    expect(notesBox).not.toBeNull();
    expect(actionsBox).not.toBeNull();

    expect(notesBox!.y).toBeGreaterThan(productBox!.y + 40);
    expect(actionsBox!.height).toBeGreaterThan(20);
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

    const productTrigger = page.locator('.so-line-items-table-product app-search-select .search-select-trigger').first();
    await expect(productTrigger).toBeVisible({ timeout: 10_000 });
    await productTrigger.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest' }));
    await productTrigger.click({ force: true });
    await expect(page.locator('.search-select-panel:visible').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.search-select-option:visible').first()).toBeVisible({ timeout: 10_000 });
    await page.locator('.search-select-option:visible').first().click();
    await expect(productTrigger).not.toContainText(/search item/i);

    await page.getByRole('button', { name: /^save$/i }).click();

    await page.waitForURL(/\/sales-orders$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: /sales orders|sales order/i }))
      .toBeVisible({ timeout: 10_000 });
  });
});
