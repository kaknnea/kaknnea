import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

const TOAST_SUCCESS = '.border-green-500';
const TOAST_ERROR   = '.border-red-500';

async function expectToast(page: Page, type: 'success' | 'error' = 'success') {
  const sel = type === 'success' ? TOAST_SUCCESS : TOAST_ERROR;
  await expect(page.locator(sel).first()).toBeVisible({ timeout: 10_000 });
}

// ─── Supplier Workflows ─────────────────────────────────────────────────────

test.describe('Supplier Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('create a new supplier via the drawer', async ({ page }) => {
    await page.goto('/suppliers');

    // Click "Add Supplier"
    const addBtn = page.locator('button.pos-button').filter({ hasText: /add supplier/i });
    await expect(addBtn).toBeVisible({ timeout: 10_000 });
    await addBtn.click();

    // Drawer opens
    await expect(page.locator('aside.side-drawer')).toBeVisible({ timeout: 6_000 });

    // Fill required name field (first input in the drawer)
    const name = `E2E Supplier ${Date.now()}`;
    const nameInput = page.locator('aside.side-drawer input.pos-input').first();
    await expect(nameInput).toBeVisible({ timeout: 5_000 });
    await nameInput.fill(name);

    // Fill phone (optional)
    const inputs = page.locator('aside.side-drawer input.pos-input');
    if (await inputs.nth(2).isVisible({ timeout: 2_000 }).catch(() => false)) {
      await inputs.nth(2).fill('+855 12 111 222');
    }

    // Save
    await page.locator('aside.side-drawer button.pos-button')
      .filter({ hasText: /save supplier/i })
      .click();

    // Drawer closes and success toast appears
    await expect(page.locator('aside.side-drawer')).toBeHidden({ timeout: 8_000 });
    await expectToast(page, 'success');

    // Supplier name should appear in the table
    await expect(page.locator(`text=${name}`)).toBeVisible({ timeout: 8_000 });
  });

  test('supplier name is required — shows error when empty', async ({ page }) => {
    await page.goto('/suppliers');

    const addBtn = page.locator('button.pos-button').filter({ hasText: /add supplier/i });
    await expect(addBtn).toBeVisible({ timeout: 10_000 });
    await addBtn.click();
    await expect(page.locator('aside.side-drawer')).toBeVisible({ timeout: 6_000 });

    // Submit without filling name
    await page.locator('aside.side-drawer button.pos-button')
      .filter({ hasText: /save supplier/i })
      .click();

    // Should show error toast (name required)
    await expectToast(page, 'error');

    // Drawer should stay open
    await expect(page.locator('aside.side-drawer')).toBeVisible({ timeout: 3_000 });
  });

  test('supplier drawer closes on backdrop click', async ({ page }) => {
    await page.goto('/suppliers');
    await page.locator('button.pos-button').filter({ hasText: /add supplier/i }).click();
    await expect(page.locator('aside.side-drawer')).toBeVisible({ timeout: 6_000 });

    // Click overlay
    await page.locator('.drawer-overlay').click();
    await expect(page.locator('aside.side-drawer')).toBeHidden({ timeout: 5_000 });
  });

  test('supplier search filters the table', async ({ page }) => {
    await page.goto('/suppliers');

    const search = page.locator('input.pos-input').filter({ hasAttribute: 'placeholder' }).first();
    await expect(search).toBeVisible({ timeout: 8_000 });

    await search.fill('ZZZNOEXIST999');
    await page.waitForTimeout(500);

    const rows = await page.locator('tbody tr, [class*="supplier-row"]').count();
    const hasEmpty = await page.locator('[class*="empty"]').isVisible({ timeout: 3_000 }).catch(() => false);
    expect(rows === 0 || hasEmpty).toBe(true);

    await search.fill('');
  });

  test('edit existing supplier via row action menu', async ({ page }) => {
    await page.goto('/suppliers');

    const firstRow = page.locator('tbody tr').first();
    if (!await firstRow.isVisible({ timeout: 8_000 }).catch(() => false)) {
      test.skip(true, 'No suppliers in DB'); return;
    }

    // Open the action menu
    const actionMenuBtn = firstRow.locator('button').last();
    await actionMenuBtn.click();

    const editItem = page.locator('.supplier-action-menu-item').filter({ hasText: /edit/i });
    await expect(editItem).toBeVisible({ timeout: 5_000 });
    await editItem.click();

    // Drawer opens with existing data
    await expect(page.locator('aside.side-drawer')).toBeVisible({ timeout: 6_000 });
    const nameInput = page.locator('aside.side-drawer input.pos-input').first();
    const existingName = await nameInput.inputValue();
    expect(existingName.length).toBeGreaterThan(0);

    // Edit the notes field
    const notesField = page.locator('aside.side-drawer textarea.pos-input').last();
    if (await notesField.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await notesField.fill(`E2E updated note ${Date.now()}`);
    }

    await page.locator('aside.side-drawer button.pos-button')
      .filter({ hasText: /save supplier/i })
      .click();

    await expect(page.locator('aside.side-drawer')).toBeHidden({ timeout: 8_000 });
    await expectToast(page, 'success');
  });
});

// ─── Product Workflows ──────────────────────────────────────────────────────

test.describe('Product Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('create a product and verify it appears in the list', async ({ page }) => {
    const suffix = Date.now();
    const name   = `E2E Product ${suffix}`;

    await page.goto('/products/new');
    await page.fill('input[placeholder="Enter English name"]', name);
    await page.fill('input[placeholder="ឈ្មោះខ្មែរ"]', `ផលិតផល ${suffix}`);

    // Category select must be enabled
    const catSel = page.locator('[data-testid="category-select"]').or(page.locator('select.pos-input').first());
    await expect(catSel).toBeEnabled({ timeout: 10_000 });
    await catSel.selectOption({ index: 1 });

    // Sale price
    await page.locator('input[placeholder="0"]').nth(0).fill('15000');

    await page.locator('button.pos-button').filter({ hasText: /add product/i }).click();

    await expect(page).toHaveURL(/\/products$/, { timeout: 12_000 });
    await expect(page.getByText(name)).toBeVisible({ timeout: 12_000 });
  });

  test('edit an existing product name', async ({ page }) => {
    await page.goto('/products');

    const firstCard = page.locator('.products-row').first();
    if (!await firstCard.isVisible({ timeout: 10_000 }).catch(() => false)) {
      test.skip(true, 'No products in the list'); return;
    }

    // Open the more-menu and click edit
    await firstCard.locator('app-more-menu button').click();
    const editItem = page.locator('button').filter({ hasText: /^edit$/i }).first();
    await expect(editItem).toBeVisible({ timeout: 5_000 });
    await editItem.click();

    await expect(page).toHaveURL(/\/products\/\d+\/edit/);

    const nameInput = page.locator('input[placeholder="Enter English name"]');
    const currentName = await nameInput.inputValue();
    const newName = `${currentName} (E2E Edited)`;
    await nameInput.fill(newName);

    await page.locator('button.pos-button').filter({ hasText: /save/i }).click();

    await expect(page).toHaveURL(/\/products$/, { timeout: 12_000 });
    await expect(page.getByText(newName)).toBeVisible({ timeout: 12_000 });
  });

  test('product search filters results', async ({ page }) => {
    await page.goto('/products');

    const search = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first();
    await expect(search).toBeVisible({ timeout: 8_000 });

    await search.fill('ZZZNOEXIST999');
    await page.waitForTimeout(600);

    const cardCount = await page.locator('.products-row').count();
    const hasEmpty  = await page.locator('[class*="empty"]').isVisible({ timeout: 3_000 }).catch(() => false);
    expect(cardCount === 0 || hasEmpty).toBe(true);

    await search.fill('');
  });

  test('toggle product active/inactive status', async ({ page }) => {
    await page.goto('/products');

    const firstCard = page.locator('.products-row').first();
    if (!await firstCard.isVisible({ timeout: 10_000 }).catch(() => false)) {
      test.skip(true, 'No products in list'); return;
    }

    await firstCard.locator('app-more-menu button').click();

    // Look for a Deactivate or Activate toggle
    const toggleItem = page.locator('button').filter({ hasText: /deactivate|activate/i }).first();
    if (!await toggleItem.isVisible({ timeout: 3_000 }).catch(() => false)) {
      test.skip(true, 'No status toggle in product menu'); return;
    }
    const label = await toggleItem.textContent() ?? '';
    await toggleItem.click();

    // Toast should confirm the action
    await expectToast(page, 'success');

    // Re-open menu — status should have flipped
    await firstCard.locator('app-more-menu button').click();
    const opposite = label.match(/deactivate/i) ? /activate/i : /deactivate/i;
    await expect(
      page.locator('button').filter({ hasText: opposite }).first()
    ).toBeVisible({ timeout: 6_000 });
  });
});
