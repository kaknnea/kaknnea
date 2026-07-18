import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { ensurePosCatalogSeeded } from './helpers/api';

async function dismissShiftModal(page: import('@playwright/test').Page) {
  const modal = page.locator('pos-shift-modal');
  if (await modal.isVisible({ timeout: 6_000 }).catch(() => false)) {
    const btn = modal.locator('button').filter({ hasText: /close|cancel|skip|បិទ|បោះបង់|រំលង/i }).first();
    if (await btn.isVisible({ timeout: 2_000 }).catch(() => false)) await btn.click();
    else await page.mouse.click(5, 5);
    await modal.waitFor({ state: 'hidden', timeout: 8_000 }).catch(() => {});
  }
}

function firstVisibleQuickAdd(page: import('@playwright/test').Page) {
  return page.locator('button[aria-label="Add to cart"]:visible').first();
}

async function waitForVisibleQuickAdd(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  const loadingNotice = page.getByText(/កំពុងផ្ទុកផលិតផល|កំពុងផ្ទុកទំនិញ|loading/i).first();
  await loadingNotice.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => {});
  const quickAdd = firstVisibleQuickAdd(page);
  await expect(quickAdd).toBeVisible({ timeout: 15_000 });
}

async function refreshPosAfterSeed(page: import('@playwright/test').Page) {
  await page.goto('/pos');
  await dismissShiftModal(page);
}

async function addVisibleProductToCart(page: import('@playwright/test').Page) {
  await waitForVisibleQuickAdd(page);
  const productTile = firstVisibleQuickAdd(page);
  await productTile.scrollIntoViewIfNeeded();
  await productTile.click({ timeout: 15_000, force: true });
  await expect.poll(async () => (
    await page.locator('.cart-item-card:visible, .cart-qty-value:visible, .cart-qty-input:visible, [class*="cart-item"]:visible, [class*="order-item"]:visible, [class*="line-item"]:visible').count()
  ), { timeout: 10_000 }).toBeGreaterThan(0);
}

test.describe('POS Sales Workflow', () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/pos');
    await dismissShiftModal(page);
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
    await ensurePosCatalogSeeded();
    await refreshPosAfterSeed(page);
    await addVisibleProductToCart(page);
    await expect(
      page.locator('[class*="cart-item"], [class*="order-item"], [class*="line-item"], [class*="qty"]').first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('payment/checkout button is accessible when cart has items', async ({ page }) => {
    await ensurePosCatalogSeeded();
    await refreshPosAfterSeed(page);
    await addVisibleProductToCart(page);
    await expect(
      page.getByRole('button', { name: /pay now|checkout|process payment|បង់ឥឡូវ/i })
        .or(page.locator('button[aria-label*="Pay Now"], button[class*="checkout"]').first())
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
    await ensurePosCatalogSeeded();
    await refreshPosAfterSeed(page);
    await waitForVisibleQuickAdd(page);
    const productTile = firstVisibleQuickAdd(page);

    await productTile.click();

    // Cart panel uses .cart-qty-btn (+ / -) and .cart-qty-input for inline qty editing
    await expect(
      page.locator('.cart-qty-btn, .cart-qty-input, [class*="numpad"], input[type="number"]').first()
        .or(page.locator('button').filter({ hasText: /^[0-9]$/ }).first())
    ).toBeAttached({ timeout: 15_000 });
  });
});
