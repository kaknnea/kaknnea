import { test, expect, Page } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

async function dismissShiftModal(page: Page) {
  const modal = page.locator('pos-shift-modal');
  if (await modal.isVisible({ timeout: 6_000 }).catch(() => false)) {
    const closeBtn = modal.locator('button').filter({ hasText: /close|cancel|skip/i }).first();
    if (await closeBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await closeBtn.click();
    } else {
      await page.mouse.click(5, 5);
    }
    await modal.waitFor({ state: 'hidden', timeout: 8_000 }).catch(() => {});
  }
}

test.describe('POS Page', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/pos');
    await dismissShiftModal(page);
  });

  test('pos page loads and shows toolbar', async ({ page }) => {
    await expect(page.locator('.pos-page')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.pos-toolbar')).toBeVisible();
    // Date/time row is visible
    await expect(page.locator('.ptb-row1, .ptb-row2').first()).toBeVisible();
  });

  test('shortcuts panel toggles open and close on outside click', async ({ page }) => {
    // Shortcut button (keyboard icon button)
    const shortcutsBtn = page.locator('button.ptb-shortcut-btn');
    await expect(shortcutsBtn).toBeVisible({ timeout: 10_000 });
    await shortcutsBtn.click();
    await expect(page.locator('.ptb-shortcuts-popup')).toBeVisible();

    await page.mouse.click(10, 10);
    await expect(page.locator('.ptb-shortcuts-popup')).toBeHidden({ timeout: 5_000 });
  });

  test('more actions menu toggles open and close on outside click', async ({ page }) => {
    const moreBtn = page.locator('button.ptb-more-btn');
    await expect(moreBtn).toBeVisible({ timeout: 10_000 });
    await moreBtn.click();
    await expect(page.locator('.ptb-more-menu')).toBeVisible();

    await page.mouse.click(10, 10);
    await expect(page.locator('.ptb-more-menu')).toBeHidden({ timeout: 5_000 });
  });

  test('Escape key closes open menus', async ({ page }) => {
    const shortcutsBtn = page.locator('button.ptb-shortcut-btn');
    await shortcutsBtn.click();
    await expect(page.locator('.ptb-shortcuts-popup')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.ptb-shortcuts-popup')).toBeHidden({ timeout: 5_000 });

    const moreBtn = page.locator('button.ptb-more-btn');
    await moreBtn.click();
    await expect(page.locator('.ptb-more-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.ptb-more-menu')).toBeHidden({ timeout: 5_000 });
  });

  test('cashier sections row is visible', async ({ page }) => {
    await expect(
      page.locator('.ptb-sections, .ptb-row1').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('product grid area is rendered', async ({ page }) => {
    await expect(
      page.locator('[class*="product-grid"], [class*="products-area"], div.pos-workspace').first()
    ).toBeVisible({ timeout: 12_000 });
  });
});
