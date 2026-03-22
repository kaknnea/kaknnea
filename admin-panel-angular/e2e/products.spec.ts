import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Products page', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
    await page.goto('/products');
  });

  test('products list loads', async ({ page }) => {
    // Page uses div.products-row (CSS grid). With backend running, products load.
    // Accept rows, or an empty/loading state.
    await expect(
      page.locator('.products-row').first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 15_000 });
  });

  test('search field is present', async ({ page }) => {
    await expect(
      page.getByRole('searchbox').or(page.getByPlaceholder(/search/i))
    ).toBeVisible();
  });

  test('create product with image and edit', async ({ page }) => {
    const uniqueString = `E2E-${Date.now()}`;
    const productName = `E2E Product ${uniqueString}`;
    const productNameKm = `ផលិតផល ${uniqueString}`;


    await page.goto('/products/new');

    await page.fill('input[placeholder="Enter English name"]', productName);
    await page.fill('input[placeholder="ឈ្មោះខ្មែរ"]', productNameKm);

    // Wait for category select to be visible and enabled
    const categorySelect = page.locator('[data-testid="category-select"]');
    await expect(categorySelect).toBeVisible({ timeout: 10000 });
    await expect(categorySelect).toBeEnabled({ timeout: 10000 });
    await categorySelect.selectOption({ index: 1 });

    await page.locator('input[placeholder="0"]').nth(0).fill('19000');
    await page.locator('input[placeholder="0"]').nth(1).fill('12000');

    const imageInput = page.locator('app-image-upload-field input[type="file"]').first();
    await imageInput.setInputFiles('e2e/fixtures/product-image.png');

    // wait for image rendered by URL (if UI uses preview image). use while no src maybe state
    await page.waitForTimeout(1000);

    await page.click('button:has-text("Add Product")');

    await expect(page).toHaveURL(/\/products$/);
    await expect(page.locator(`text=${productName}`)).toBeVisible({ timeout: 15000 });

    // Edit via detail route
    const productRow = page.locator('.products-row', { hasText: productName }).first();
    await productRow.locator('app-more-menu button').click();
    await page.click('button:has-text("Edit")');

    await expect(page).toHaveURL(/\/products\/\d+\/edit$/);
    await expect(page.locator('input[placeholder="Enter English name"]')).toHaveValue(productName);

    const newThaiName = `${productName} Updated`;
    await page.fill('input[placeholder="Enter English name"]', newThaiName);
    await page.click('button:has-text("Save")');

    await expect(page).toHaveURL(/\/products$/);
    await expect(page.locator(`text=${newThaiName}`)).toBeVisible({ timeout: 15000 });
  });
});
