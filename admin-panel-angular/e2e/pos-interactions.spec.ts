import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

// ─── helpers ──────────────────────────────────────────────────────────────────

const TOAST_SUCCESS = '.border-green-500';

async function dismissShiftModal(page: Page) {
  const modal = page.locator('pos-shift-modal');
  if (await modal.isVisible({ timeout: 6_000 }).catch(() => false)) {
    const btn = modal.locator('button').filter({ hasText: /close|cancel|skip/i }).first();
    if (await btn.isVisible({ timeout: 2_000 }).catch(() => false)) await btn.click();
    else await page.mouse.click(5, 5);
    await modal.waitFor({ state: 'hidden', timeout: 8_000 }).catch(() => {});
  }
}

/** Add the first available product to the cart. Returns true if a product was found. */
async function addFirstProductToCart(page: Page): Promise<boolean> {
  const tile = page.locator('pos-product-card').first();
  if (!await tile.isVisible({ timeout: 12_000 }).catch(() => false)) return false;
  await tile.click();
  return true;
}

/** Get the current cart item count from the badge. */
async function cartItemCount(page: Page): Promise<number> {
  // Desktop: cart panel is always visible; Mobile: use cart-fab badge
  const panel = page.locator('pos-cart-panel');
  const badge = page.locator('.cart-fab-badge');
  if (await panel.isVisible({ timeout: 2_000 }).catch(() => false)) {
    const items = await panel.locator('[class*="cart-line"], [class*="cart-item"]').count();
    return items;
  }
  if (await badge.isVisible({ timeout: 2_000 }).catch(() => false)) {
    const text = await badge.textContent() ?? '0';
    return parseInt(text.trim(), 10) || 0;
  }
  return 0;
}

/** Open the cart panel (on mobile it's a drawer, on desktop it's visible). */
async function ensureCartVisible(page: Page) {
  const panel = page.locator('pos-cart-panel');
  if (await panel.isVisible({ timeout: 2_000 }).catch(() => false)) return;
  // Mobile: open cart drawer via FAB
  const fab = page.locator('.cart-fab');
  if (await fab.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await fab.click();
    await page.locator('.cart-drawer-open').waitFor({ timeout: 5_000 }).catch(() => {});
  }
}

// ─── Suite ─────────────────────────────────────────────────────────────────────

test.describe('POS Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/pos');
    await dismissShiftModal(page);
    await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
  });

  // ── Cart: add product ────────────────────────────────────────────────────

  test('clicking a product adds it to the cart', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }

    await ensureCartVisible(page);
    const count = await cartItemCount(page);
    expect(count).toBeGreaterThan(0);
  });

  test('adding the same product again increments its quantity', async ({ page }) => {
    const tile = page.locator('pos-product-card').first();
    if (!await tile.isVisible({ timeout: 12_000 }).catch(() => false)) {
      test.skip(true, 'No products in catalog'); return;
    }

    await tile.click();
    await tile.click();

    await ensureCartVisible(page);
    // Quantity should be 2 — look for the qty value or controls
    const qtyValue = page.locator('.cart-qty-value, .cart-qty-input').first();
    if (await qtyValue.isVisible({ timeout: 5_000 }).catch(() => false)) {
      const text = await qtyValue.inputValue().catch(() => qtyValue.textContent());
      const qty = parseInt(String(text ?? '1').trim(), 10);
      expect(qty).toBeGreaterThanOrEqual(2);
    }
  });

  // ── Cart: quantity controls ──────────────────────────────────────────────

  test('plus button increases item quantity', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    const plusBtn = page.locator('.cart-qty-btn.cart-qty-plus').first();
    await expect(plusBtn).toBeVisible({ timeout: 6_000 });
    await plusBtn.click();

    const qtyEl = page.locator('.cart-qty-value, .cart-qty-input').first();
    const text = await qtyEl.inputValue().catch(() => qtyEl.textContent());
    expect(parseInt(String(text ?? '0').trim(), 10)).toBeGreaterThanOrEqual(2);
  });

  test('minus button decrements item quantity', async ({ page }) => {
    const tile = page.locator('pos-product-card').first();
    if (!await tile.isVisible({ timeout: 12_000 }).catch(() => false)) {
      test.skip(true, 'No products in catalog'); return;
    }
    // Add twice so qty = 2, then minus back to 1
    await tile.click();
    await tile.click();
    await ensureCartVisible(page);

    const plusBtn  = page.locator('.cart-qty-btn.cart-qty-plus').first();
    const minusBtn = page.locator('.cart-qty-btn.cart-qty-minus').first();
    await expect(plusBtn).toBeVisible({ timeout: 6_000 });

    // Get qty before
    const qtyEl   = page.locator('.cart-qty-value, .cart-qty-input').first();
    const before   = parseInt(String(await qtyEl.inputValue().catch(() => qtyEl.textContent()) ?? '2').trim(), 10);

    await minusBtn.click();
    await page.waitForTimeout(300);

    const after = parseInt(String(await qtyEl.inputValue().catch(() => qtyEl.textContent()) ?? '1').trim(), 10);
    expect(after).toBe(Math.max(1, before - 1));
  });

  test('remove button deletes the cart line', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    const removeBtn = page.locator('.cart-remove-btn').first();
    await expect(removeBtn).toBeVisible({ timeout: 6_000 });
    await removeBtn.click();

    // Cart should now be empty
    await expect(
      page.locator('.cart-qty-value, .cart-qty-input').first()
    ).toBeHidden({ timeout: 5_000 });

    // Empty cart message
    await expect(
      page.locator('pos-cart-panel').getByText(/empty cart/i)
        .or(page.locator('pos-cart-panel').locator('[class*="empty"]').first())
    ).toBeVisible({ timeout: 5_000 });
  });

  // ── Cart: clear all ────────────────────────────────────────────────────────

  test('discard/clear empties the entire cart', async ({ page }) => {
    const tile = page.locator('pos-product-card').first();
    if (!await tile.isVisible({ timeout: 12_000 }).catch(() => false)) {
      test.skip(true, 'No products in catalog'); return;
    }
    await tile.click();
    await tile.click();
    await ensureCartVisible(page);

    // Discard button (danger red button at bottom of cart)
    const discardBtn = page.locator('.cart-clear-btn').first()
      .or(page.locator('pos-cart-panel button[aria-label="Discard order"]').first());
    if (!await discardBtn.isVisible({ timeout: 4_000 }).catch(() => false)) {
      test.skip(true, 'Discard button not found'); return;
    }
    await discardBtn.click();

    // Might show a confirm dialog — accept it
    const confirmBtn = page.getByRole('button', { name: /confirm|yes|discard/i });
    if (await confirmBtn.isVisible({ timeout: 2_000 }).catch(() => false)) await confirmBtn.click();

    await expect(
      page.locator('pos-cart-panel').getByText(/empty cart/i)
        .or(page.locator('pos-cart-panel').locator('[class*="empty"]').first())
    ).toBeVisible({ timeout: 6_000 });
  });

  // ── Cart: discount modal ───────────────────────────────────────────────────

  test('discount modal opens and applies a value', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    // Discount button in cart or toolbar
    const discountBtn = page.locator('button').filter({ hasText: /discount/i }).first()
      .or(page.locator('[aria-label*="discount" i]').first());
    if (!await discountBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'No discount button found on this build'); return;
    }
    await discountBtn.click();

    const discountInput = page.locator('.discount-modal-card input[type="number"]')
      .or(page.locator('input[type="number"]').last());
    await expect(discountInput).toBeVisible({ timeout: 6_000 });

    await discountInput.fill('500');
    await page.locator('button').filter({ hasText: /apply|confirm|ok/i }).last().click();

    // Toast or modal closes
    const toastVisible = await page.locator(TOAST_SUCCESS).isVisible({ timeout: 6_000 }).catch(() => false);
    const modalClosed  = await discountInput.isHidden({ timeout: 5_000 }).catch(() => false);
    expect(toastVisible || modalClosed).toBe(true);
  });

  // ── Payment modal ──────────────────────────────────────────────────────────

  test('payment modal opens when cart has items', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    // Pay button inside cart panel
    const payBtn = page.locator('.cart-pay-btn button, .cart-pay-btn app-button').first()
      .or(page.locator('button.confirm-btn').first())
      .or(page.getByRole('button', { name: /pay|charge|checkout/i }).first());
    await expect(payBtn).toBeVisible({ timeout: 8_000 });
    await payBtn.click();

    // Payment modal should open
    await expect(
      page.locator('pos-payment-modal').first()
        .or(page.locator('[class*="payment-modal"]').first())
    ).toBeVisible({ timeout: 8_000 });
  });

  test('payment modal shows cash input when cash method selected', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    const payBtn = page.locator('.cart-pay-btn button, .cart-pay-btn app-button').first()
      .or(page.getByRole('button', { name: /pay|charge|checkout/i }).first());
    if (!await payBtn.isVisible({ timeout: 8_000 }).catch(() => false)) {
      test.skip(true, 'Pay button not found'); return;
    }
    await payBtn.click();

    // Select Cash payment method
    const cashBtn = page.locator('pos-payment-modal button')
      .filter({ hasText: /^cash$/i })
      .or(page.locator('.payment-method-btn').filter({ hasText: /cash/i }))
      .first();
    if (await cashBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await cashBtn.click();
    }

    // Cash amount input should appear
    await expect(page.locator('.amount-input').first()).toBeVisible({ timeout: 6_000 });
  });

  test('confirm payment button is enabled when exact cash entered', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    const payBtn = page.locator('.cart-pay-btn button, .cart-pay-btn app-button').first()
      .or(page.getByRole('button', { name: /pay|charge|checkout/i }).first());
    if (!await payBtn.isVisible({ timeout: 8_000 }).catch(() => false)) {
      test.skip(true, 'Pay button not found'); return;
    }
    await payBtn.click();

    // Ensure cash is selected
    const cashBtn = page.locator('pos-payment-modal button').filter({ hasText: /^cash$/i }).first();
    if (await cashBtn.isVisible({ timeout: 3_000 }).catch(() => false)) await cashBtn.click();

    const amountInput = page.locator('.amount-input').first();
    if (!await amountInput.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'Cash input not found'); return;
    }

    // Enter a large enough amount to cover the total
    await amountInput.fill('999999');

    const confirmBtn = page.locator('button.confirm-btn').first();
    await expect(confirmBtn).toBeEnabled({ timeout: 4_000 });
  });

  // ── Product search in POS ──────────────────────────────────────────────────

  test('product search filters the grid', async ({ page }) => {
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i], input[placeholder*="product" i]').first();
    if (!await searchInput.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'Product search not visible on this layout'); return;
    }

    await searchInput.fill('ZZZNOEXIST999');
    await page.waitForTimeout(500);

    const tileCount = await page.locator('pos-product-card').count();
    const hasEmpty  = await page.locator('[class*="empty"]').isVisible({ timeout: 3_000 }).catch(() => false);
    expect(tileCount === 0 || hasEmpty).toBe(true);

    await searchInput.fill('');
  });

  // ── Hold order ─────────────────────────────────────────────────────────────

  test('can hold an order when cart has items', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    const holdBtn = page.locator('button').filter({ hasText: /hold|park/i }).first()
      .or(page.locator('[aria-label*="hold" i]').first());
    if (!await holdBtn.isVisible({ timeout: 4_000 }).catch(() => false)) {
      test.skip(true, 'Hold button not present on this build'); return;
    }
    await holdBtn.click();

    // Should clear the cart and optionally show a toast
    await page.waitForTimeout(800);
    const cartEmpty = await page.locator('pos-cart-panel').getByText(/empty cart/i).isVisible({ timeout: 5_000 }).catch(() => false);
    const toastVisible = await page.locator(TOAST_SUCCESS).isVisible({ timeout: 3_000 }).catch(() => false);
    expect(cartEmpty || toastVisible).toBe(true);
  });

  test('mobile cart customer picker opens and assigns a customer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/customers', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 101, nameEn: 'Alice Sok', nameKm: 'អាលីស', phone: '012345678' },
          { id: 102, nameEn: 'Bora Chan', nameKm: 'បូរ៉ា', phone: '098765432' }
        ])
      });
    });

    await page.reload();
    await dismissShiftModal(page);
    await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });

    const fab = page.locator('.cart-fab');
    if (!await fab.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'Mobile cart FAB not visible');
      return;
    }

    await fab.click();
    await expect(page.locator('.cart-drawer.cart-drawer-open')).toBeVisible({ timeout: 5_000 });

    const customerCard = page.locator('.cart-customer-card');
    await expect(customerCard).toBeVisible({ timeout: 5_000 });
    await customerCard.click();

    const picker = page.locator('.customer-mobile-card');
    await expect(picker).toBeVisible({ timeout: 5_000 });

    const search = picker.locator('.cust-search-input');
    await search.fill('Alice');

    const aliceOption = picker.locator('.cust-option').filter({ hasText: /Alice|អាលីស/ }).first();
    await expect(aliceOption).toBeVisible({ timeout: 5_000 });
    await aliceOption.click();

    await expect(picker).toBeHidden({ timeout: 5_000 });
    await expect(page.locator('.cart-customer-name')).toContainText(/Alice|អាលីស/);
    await expect(page.locator('.cart-customer-sub')).toContainText('012345678');
  });
});
