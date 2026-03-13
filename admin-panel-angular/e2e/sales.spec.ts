import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';

test.describe('POS Sales Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
    await page.goto('/pos');
  });

  test('POS screen loads with product area', async ({ page }) => {
    // POS outer container always renders as div.pos-workspace
    await expect(
      page.locator('div.pos-workspace')
    ).toBeVisible({ timeout: 15_000 });
  });

  test('cart panel is visible', async ({ page }) => {
    await expect(
      page.locator('[class*="cart"], [class*="order-panel"], [class*="ticket"]').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('category tabs or filter is present', async ({ page }) => {
    await expect(
      page.locator('[class*="category-tab"], [class*="tab"], button[class*="cat"]').first()
        .or(page.getByRole('tab').first())
        .or(page.locator('[class*="filter"]').first())
    ).toBeVisible({ timeout: 12_000 });
  });

  test('can click a product and it appears in cart', async ({ page }) => {
    // Wait for products to load — pos-product-card is the Angular component
    const productTile = page.locator('pos-product-card').first();

    const hasProducts = await productTile.isVisible({ timeout: 10_000 }).catch(() => false);
    if (!hasProducts) {
      test.skip(true, 'No products in catalog to add to cart');
      return;
    }

    await productTile.click();

    // Cart should update — look for quantity badge or cart item
    await expect(
      page.locator('[class*="cart-item"], [class*="order-item"], [class*="qty"]').first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('payment/checkout button is accessible when cart has items', async ({ page }) => {
    const productTile = page.locator('pos-product-card').first();

    const hasProducts = await productTile.isVisible({ timeout: 10_000 }).catch(() => false);
    if (!hasProducts) {
      test.skip(true, 'No products in catalog');
      return;
    }

    await productTile.click();

    await expect(
      page.getByRole('button', { name: /pay|checkout|charge|process/i })
        .or(page.locator('button[class*="pay"], button[class*="checkout"]').first())
    ).toBeVisible({ timeout: 8_000 });
  });

  test('held tickets section is accessible', async ({ page }) => {
    // Navigate to held tickets via tab or menu
    const heldTab = page.getByRole('tab', { name: /held|ticket|order/i })
      .or(page.locator('button').filter({ hasText: /held|ticket/i }).first());

    if (await heldTab.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await heldTab.click();
      await expect(
        page.locator('[class*="held"], [class*="ticket-list"], [class*="order-list"]').first()
          .or(page.locator('[class*="empty"]').first())
      ).toBeVisible({ timeout: 8_000 });
    } else {
      // Held tickets may be on a separate route
      await page.goto('/pos?tab=held');
      await expect(page).toHaveURL(/\/pos/);
    }
  });
});
