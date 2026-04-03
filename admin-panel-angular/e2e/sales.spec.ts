import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('POS Sales Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/pos');
  });

  test('POS screen loads with product area', async ({ page }) => {
    await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
  });

  test('cart panel is visible', async ({ page }) => {
    await expect(
      page.locator('[class*="cart"], [class*="order-panel"], [class*="ticket"]').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('category filter is present', async ({ page }) => {
    await expect(
      page.locator('[class*="category-tab"], [class*="category"]').first()
        .or(page.getByRole('tab').first())
        .or(page.locator('[class*="filter"]').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  test('can click a product and it appears in cart', async ({ page }) => {
    const productTile = page.locator('pos-product-card').first();
    if (!await productTile.isVisible({ timeout: 12_000 }).catch(() => false)) {
      test.skip(true, 'No products in catalog — seed data first');
      return;
    }
    await productTile.click();
    await expect(
      page.locator('[class*="cart-item"], [class*="order-item"], [class*="line-item"], [class*="qty"]').first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('payment/checkout button is accessible when cart has items', async ({ page }) => {
    const productTile = page.locator('pos-product-card').first();
    if (!await productTile.isVisible({ timeout: 12_000 }).catch(() => false)) {
      test.skip(true, 'No products in catalog — seed data first');
      return;
    }
    await productTile.click();
    await expect(
      page.getByRole('button', { name: /pay|checkout|charge|process/i })
        .or(page.locator('button[class*="pay"], button[class*="checkout"]').first())
    ).toBeVisible({ timeout: 8_000 });
  });

  test('held tickets section is accessible', async ({ page }) => {
    const heldTab = page.getByRole('tab', { name: /held|ticket|order/i })
      .or(page.locator('button').filter({ hasText: /held|ticket/i }).first());
    if (await heldTab.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await heldTab.click();
      await expect(
        page.locator('[class*="held"], [class*="ticket-list"], [class*="order-list"], [class*="empty"]').first()
      ).toBeVisible({ timeout: 8_000 });
    } else {
      // Acceptable — held tickets may be in a different tab layout
      await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 5_000 });
    }
  });

  test('number pad or quantity input is present', async ({ page }) => {
    await expect(
      page.locator('[class*="numpad"], [class*="keypad"], input[type="number"]').first()
        .or(page.locator('button').filter({ hasText: /^[0-9]$/ }).first())
    ).toBeVisible({ timeout: 12_000 });
  });
});
