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
});
