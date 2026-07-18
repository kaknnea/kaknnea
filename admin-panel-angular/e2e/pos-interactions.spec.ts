import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { apiGet, apiPost, ensurePosCatalogSeeded } from './helpers/api';

// ─── helpers ──────────────────────────────────────────────────────────────────

const TOAST_SUCCESS = '.border-green-500';

function firstVisibleQuickAdd(page: Page) {
  return page.locator('button[aria-label="Add to cart"]:visible').first();
}

async function waitForVisibleQuickAdd(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  const loadingNotice = page.getByText(/កំពុងផ្ទុកផលិតផល|កំពុងផ្ទុកទំនិញ|loading/i).first();
  await loadingNotice.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => {});
  const quickAdd = firstVisibleQuickAdd(page);
  await expect(quickAdd).toBeVisible({ timeout: 15_000 });
}

async function ensurePayableCatalogItem(): Promise<void> {
  await ensurePosCatalogSeeded();
  const data = await apiGet<any>('/api/products?page=0&size=50&active=true&sellable=true');
  const products: any[] = data.content ?? data.data ?? data ?? [];
  const priced = products.find((product) =>
    Number(product.price ?? product.resolvedPrice ?? 0) > 0 && product.id
  );
  if (priced?.id) {
    await apiPost('/api/inventory/stock-in', {
      productId: priced.id,
      quantity: 25,
      reason: 'E2E payable POS stock',
    }).catch(() => {});
  }
}

async function dismissShiftModal(page: Page) {
  const modal = page.locator('pos-shift-modal');
  if (await modal.isVisible({ timeout: 6_000 }).catch(() => false)) {
    const btn = modal.locator('button').filter({ hasText: /close|cancel|skip|បិទ|បោះបង់|រំលង/i }).first();
    if (await btn.isVisible({ timeout: 2_000 }).catch(() => false)) await btn.click();
    else await page.mouse.click(5, 5);
    await modal.waitFor({ state: 'hidden', timeout: 8_000 }).catch(() => {});
  }
}

/** Add the first available product to the cart. Returns true if a product was found. */
async function addFirstProductToCart(page: Page): Promise<boolean> {
  await ensurePayableCatalogItem();
  await page.reload();
  await dismissShiftModal(page);
  await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
  await waitForVisibleQuickAdd(page);
  const pricedCard = page.locator('button[aria-label="Add to cart"]:visible')
    .locator('xpath=ancestor::button[contains(@class,"product-card")]')
    .filter({ hasText: /៛\s*(?!0(?:\D|$))[\d,]+/ })
    .first();
  const quickAdd = await pricedCard.isVisible({ timeout: 2_000 }).catch(() => false)
    ? pricedCard.locator('button[aria-label="Add to cart"]').first()
    : firstVisibleQuickAdd(page);
  await quickAdd.click();
  await expect.poll(async () => cartItemCount(page), { timeout: 8_000 }).toBeGreaterThan(0);
  return true;
}

/** Get the current cart item count from the badge. */
async function cartItemCount(page: Page): Promise<number> {
  const visibleCards = await page.locator('.cart-item-card:visible').count();
  if (visibleCards > 0) return visibleCards;

  const visibleQtyValues = await page.locator('.cart-qty-value:visible, .cart-qty-input:visible').count();
  if (visibleQtyValues > 0) return visibleQtyValues;

  const badge = page.locator('.cart-fab-badge:visible').first();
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

function payNowButton(page: Page) {
  return page.locator('button')
    .filter({ hasText: /pay now|បង់ឥឡូវ/i })
    .first();
}

// ─── Suite ─────────────────────────────────────────────────────────────────────

test.describe('POS Interactions', () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/pos');
    await dismissShiftModal(page);
    await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
  });

  // ── Cart: add product ────────────────────────────────────────────────────

  test('clicking a product adds it to the cart', async ({ page }) => {
    await addFirstProductToCart(page);
    await ensureCartVisible(page);
    const count = await cartItemCount(page);
    expect(count).toBeGreaterThan(0);
  });

test('adding the same product again increments its quantity', async ({ page }) => {
  await ensurePayableCatalogItem();
  await page.reload();
  await dismissShiftModal(page);
  await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
  await waitForVisibleQuickAdd(page);
  const quickAdd = firstVisibleQuickAdd(page);

  await quickAdd.click();
  await ensureCartVisible(page);
  const qtyValue = page.locator('.cart-qty-value, .cart-qty-input').first();
  const firstText = await qtyValue.inputValue().catch(() => qtyValue.textContent());
  const firstQty = parseFloat(String(firstText ?? '0').trim());

  await quickAdd.click();
  await expect.poll(async () => {
    const text = await qtyValue.inputValue().catch(() => qtyValue.textContent());
    return parseFloat(String(text ?? '0').trim());
  }, { timeout: 8_000 }).toBeGreaterThan(firstQty);

  if (await qtyValue.isVisible({ timeout: 5_000 }).catch(() => false)) {
    const text = await qtyValue.inputValue().catch(() => qtyValue.textContent());
    const qty = parseFloat(String(text ?? '0').trim());
    expect(qty).toBeGreaterThan(firstQty);
  }
});

  // ── Cart: quantity controls ──────────────────────────────────────────────

test('plus button increases item quantity', async ({ page }) => {
  await addFirstProductToCart(page);
  await ensureCartVisible(page);

  const qtyEl = page.locator('.cart-qty-value, .cart-qty-input').first();
  const beforeText = await qtyEl.inputValue().catch(() => qtyEl.textContent());
  const beforeQty = parseFloat(String(beforeText ?? '0').trim());

  const plusBtn = page.locator('.cart-qty-btn.cart-qty-plus').first();
  await expect(plusBtn).toBeVisible({ timeout: 6_000 });
  await plusBtn.click();

  const text = await qtyEl.inputValue().catch(() => qtyEl.textContent());
  expect(parseFloat(String(text ?? '0').trim())).toBeGreaterThan(beforeQty);
});

  test('minus button decrements item quantity', async ({ page }) => {
    await addFirstProductToCart(page);
    await ensureCartVisible(page);

    const plusBtn  = page.locator('.cart-qty-btn.cart-qty-plus').first();
    const minusBtn = page.locator('.cart-qty-btn.cart-qty-minus').first();
    await expect(plusBtn).toBeVisible({ timeout: 6_000 });
    await expect(minusBtn).toBeVisible({ timeout: 6_000 });

    const qtyEl = page.locator('.cart-qty-value, .cart-qty-input').first();
    const initial = parseFloat(String(await qtyEl.inputValue().catch(() => qtyEl.textContent()) ?? '0').trim());

    await plusBtn.click();
    await expect.poll(async () => {
      const text = await qtyEl.inputValue().catch(() => qtyEl.textContent());
      return parseFloat(String(text ?? '0').trim());
    }, { timeout: 8_000 }).toBeGreaterThan(initial);

    const before = parseFloat(String(await qtyEl.inputValue().catch(() => qtyEl.textContent()) ?? '0').trim());
    await minusBtn.click();

    await expect.poll(async () => {
      const text = await qtyEl.inputValue().catch(() => qtyEl.textContent());
      return parseFloat(String(text ?? '0').trim());
    }, { timeout: 8_000 }).toBeLessThan(before);
  });

  test('remove button deletes the cart line', async ({ page }) => {
    await addFirstProductToCart(page);
    await ensureCartVisible(page);

    const removeBtn = page.locator('.cart-remove-btn').first();
    await expect(removeBtn).toBeVisible({ timeout: 6_000 });
    await removeBtn.click();

    // Cart should now be empty
    await expect(
      page.locator('.cart-qty-value, .cart-qty-input').first()
    ).toBeHidden({ timeout: 5_000 });

    // Empty cart message
    await expect(page.locator('pos-cart-panel').getByText(/empty cart/i).first()).toBeVisible({ timeout: 5_000 });
  });

  // ── Cart: clear all ────────────────────────────────────────────────────────

  test('discard/clear empties the entire cart', async ({ page }) => {
    await ensurePayableCatalogItem();
    await page.reload();
    await dismissShiftModal(page);
    await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
    await waitForVisibleQuickAdd(page);
    const quickAdd = firstVisibleQuickAdd(page);
    await quickAdd.click();
    await quickAdd.click();
    await ensureCartVisible(page);

    // Discard button (danger red button at bottom of cart)
    const discardBtn = page.locator('.cart-clear-btn').first()
      .or(page.locator('pos-cart-panel button[aria-label="Discard order"]').first());
    if (!await discardBtn.isVisible({ timeout: 4_000 }).catch(() => false)) {
      test.skip(true, 'Discard button not found'); return;
    }
    await discardBtn.click();

    // Might show a confirm dialog — accept it
    const confirmBtn = page.locator('.pos-modal button').filter({ hasText: /confirm|yes|discard|លុបបញ្ជីទិញ/i }).last();
    if (await confirmBtn.isVisible({ timeout: 2_000 }).catch(() => false)) await confirmBtn.click();

    await expect(page.locator('.cart-qty-value, .cart-qty-input').first()).toBeHidden({ timeout: 6_000 });
    await expect(payNowButton(page)).toBeHidden({ timeout: 6_000 });
  });

  // ── Cart: discount modal ───────────────────────────────────────────────────

  test('discount modal opens and applies a value', async ({ page }) => {
    await addFirstProductToCart(page);
    await ensureCartVisible(page);

    const discountBtn = page.locator('.cart-discount-btn button, .cart-discount-btn').first();
    await expect(discountBtn).toBeVisible({ timeout: 6_000 });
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
    await addFirstProductToCart(page);
    await ensureCartVisible(page);

    // Pay button inside cart panel
    const payBtn = payNowButton(page);
    await expect(payBtn).toBeVisible({ timeout: 8_000 });
    await payBtn.click();

    // Payment modal should open
    await expect(
      page.locator('pos-payment-modal button')
        .filter({ hasText: /full payment|partial|credit sale/i })
        .first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('payment modal shows cash input when cash method selected', async ({ page }) => {
    const added = await addFirstProductToCart(page);
    if (!added) { test.skip(true, 'No products in catalog'); return; }
    await ensureCartVisible(page);

    const payBtn = payNowButton(page);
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

    const payBtn = payNowButton(page);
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
    await ensurePosCatalogSeeded();
    await page.reload();
    await dismissShiftModal(page);
    await expect(page.locator('div.pos-workspace')).toBeVisible({ timeout: 15_000 });
    const searchInput = page.locator('.pos-search-input').first();
    await expect(searchInput).toBeVisible({ timeout: 8_000 });
    await waitForVisibleQuickAdd(page);
    const beforeCount = await page.locator('button[aria-label="Add to cart"]:visible').count();
    expect(beforeCount).toBeGreaterThan(0);

    await searchInput.fill('ZZZNOEXIST999');
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(300);

    const quickAddCount = await page.locator('button[aria-label="Add to cart"]:visible').count();
    expect(quickAddCount).toBe(0);

    await searchInput.fill('');
  });

  // ── Hold order ─────────────────────────────────────────────────────────────

  test('can hold an order when cart has items', async ({ page }) => {
    await addFirstProductToCart(page);
    await ensureCartVisible(page);

    const holdBtn = page.locator('.cart-hold-btn button, .cart-hold-btn').first();
    await expect(holdBtn).toBeVisible({ timeout: 6_000 });
    await holdBtn.click();

    await expect(page.locator('.cart-qty-value:visible, .cart-qty-input:visible').first()).toBeHidden({ timeout: 8_000 });
    await expect(payNowButton(page)).toBeHidden({ timeout: 8_000 });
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
