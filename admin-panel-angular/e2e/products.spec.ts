import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Products page', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/products');
  });

  test('products list loads', async ({ page }) => {
    await expect(
      page.locator('.products-row').first()
        .or(page.locator('.pos-heading').first())
    ).toBeVisible({ timeout: 15_000 });
  });

  test('search field is present', async ({ page }) => {
    await expect(
      page.getByRole('searchbox').or(page.getByPlaceholder(/search/i))
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create product button is present', async ({ page }) => {
    await expect(
      page.locator('a.pos-button[href*="products/new"], button.pos-button')
        .filter({ hasText: /add|new|create/i })
        .first()
        .or(page.locator('a[href*="products/new"]').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('new product form has required fields', async ({ page }) => {
    await page.goto('/products/new');
    await expect(page.locator('input[placeholder*="name"], input[placeholder*="Name"]').first())
      .toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-testid="category-select"]').or(page.locator('select.pos-input').first()))
      .toBeVisible({ timeout: 10_000 });
  });

  test('create product with image and edit', async ({ page }) => {
    const uniqueSuffix = `E2E-${Date.now()}`;
    const productName = `E2E Product ${uniqueSuffix}`;

    await page.goto('/products/new');

    await page.fill('input[placeholder="Enter English name"]', productName);
    await page.fill('input[placeholder="ឈ្មោះខ្មែរ"]', `ផលិតផល ${uniqueSuffix}`);

    const categorySelect = page.locator('[data-testid="category-select"]');
    await expect(categorySelect).toBeEnabled({ timeout: 10_000 });
    await categorySelect.selectOption({ index: 1 });

    const priceInputs = page.locator('input[placeholder="0"]');
    await priceInputs.nth(0).fill('19000');
    await priceInputs.nth(1).fill('12000');

    const imageInput = page.locator('app-image-upload-field input[type="file"]').first();
    await imageInput.setInputFiles('e2e/fixtures/product-image.png');
    await page.waitForTimeout(800);

    await page.click('button:has-text("Add Product")');
    await expect(page).toHaveURL(/\/products$/, { timeout: 15_000 });
    await expect(page.locator(`text=${productName}`)).toBeVisible({ timeout: 15_000 });

    // Edit the product
    const productRow = page.locator('.products-row', { hasText: productName }).first();
    await productRow.locator('app-more-menu button').click();
    await page.click('button:has-text("Edit")');
    await expect(page).toHaveURL(/\/products\/\d+\/edit$/);

    const updatedName = `${productName} Updated`;
    await page.fill('input[placeholder="Enter English name"]', updatedName);
    await page.click('button:has-text("Save")');

    await expect(page).toHaveURL(/\/products$/, { timeout: 15_000 });
    await expect(page.locator(`text=${updatedName}`)).toBeVisible({ timeout: 15_000 });
  });
});
