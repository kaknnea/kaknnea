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
    // Products page uses a plain pos-input (not role=searchbox)
    await expect(
      page.locator('input.pos-input').first()
        .or(page.getByPlaceholder(/search/i).first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create product button is present', async ({ page }) => {
    // Desktop: a.pos-button in toolbar; mobile: a.qb-mobile-item — check either
    await expect(
      page.locator('a[href*="products/new"]').first()
    ).toBeAttached({ timeout: 10_000 });
  });

  test('new product form has required fields', async ({ page }) => {
    await page.goto('/products/new');
    await expect(page.locator('input[placeholder*="name"], input[placeholder*="Name"]').first())
      .toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-testid="category-select"]').or(page.locator('select.pos-input').first()))
      .toBeVisible({ timeout: 10_000 });
  });

  test('create product with image and open edit form', async ({ page }) => {
    const uniqueSuffix = `E2E-${Date.now()}`;
    const productName = `E2E Product ${uniqueSuffix}`;

    await page.goto('/products/new');

    await page.locator('[data-testid="product-name-en"]').fill(productName);
    await page.locator('[data-testid="product-name-km"]').fill(`ផលិតផល ${uniqueSuffix}`);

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
    await page.getByPlaceholder(/search/i).first().fill(productName);
    await page.getByPlaceholder(/search/i).first().press('Enter');
    await expect(page.locator(`text=${productName}`)).toBeVisible({ timeout: 15_000 });

    // Product editing behavior is covered in supplier-product-workflows.spec.ts.
    // This spec owns image create + edit-route reachability.
    const productRow = page.locator('.products-row', { hasText: productName }).first();
    await expect(productRow).toBeVisible({ timeout: 10_000 });
    const productHref = await productRow.locator('a.product-content-link').first().getAttribute('href');
    expect(productHref).toMatch(/\/products\/\d+$/);
    await page.goto(`${productHref}/edit`);
    await expect(page).toHaveURL(/\/products\/\d+\/edit$/);
    const nameInput = page.locator('[data-testid="product-name-en"]');
    await expect(nameInput).toHaveValue(productName, { timeout: 10_000 });
  });
});
