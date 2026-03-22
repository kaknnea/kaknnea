import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';

test.describe('POS Page', () => {
  async function ensureShiftModalClosed(page: any) {
    const modal = page.locator('pos-shift-modal');
    if (await modal.isVisible({ timeout: 5000 }).catch(() => false)) {
      const closeBtn = modal.locator('button', { hasText: /close/i });
      if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await closeBtn.click();
      }
      await expect(modal).toBeHidden({ timeout: 8000 });
    }
  }

  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  test('pos page loads and shows icon toolbar', async ({ page }) => {
    await page.goto('/pos');
    await ensureShiftModalClosed(page);
    await expect(page.locator('.pos-page')).toBeVisible({ timeout: 15000 });
    const iconCount = await page.locator('app-icon').count();
    expect(iconCount).toBeGreaterThan(0);
    await expect(page.locator('.pos-toolbar .logo')).toBeVisible();
    await expect(page.locator('.cashier-menu-row')).toBeVisible();
  });

  test('shortcuts panel toggles and closes on outside click', async ({ page }) => {
    await page.goto('/pos');
    await ensureShiftModalClosed(page);

    const shortcutsBtn = page.getByRole('button', { name: /shortcuts/i });
    await expect(shortcutsBtn).toBeVisible();
    await shortcutsBtn.click();
    await expect(page.locator('.pos-shortcuts-popup')).toBeVisible();

    await page.mouse.click(10, 10);
    await expect(page.locator('.pos-shortcuts-popup')).toBeHidden();
  });

  test('more actions menu toggles and closes on outside click', async ({ page }) => {
    await page.goto('/pos');
    await ensureShiftModalClosed(page);

    const moreBtn = page.locator('.more-actions-trigger');
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await expect(page.locator('.cashier-more-menu')).toBeVisible();

    await page.mouse.click(10, 10);
    await expect(page.locator('.cashier-more-menu')).toBeHidden();
  });

  test('escape closes the open menus', async ({ page }) => {
    await page.goto('/pos');
    await ensureShiftModalClosed(page);

    const shortcutsBtn = page.getByRole('button', { name: /shortcuts/i });
    await shortcutsBtn.click();
    await expect(page.locator('.pos-shortcuts-popup')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('.pos-shortcuts-popup')).toBeHidden();

    const moreBtn = page.locator('.more-actions-trigger');
    await moreBtn.click();
    await expect(page.locator('.cashier-more-menu')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('.cashier-more-menu')).toBeHidden();
  });
});
