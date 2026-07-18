import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Language switching', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/');
  });

  test('sidebar labels update when switching language', async ({ page }) => {
    // Switch to English — button carries "EN" text or lang code
    const enBtn = page
      .locator('.topbar-lang-btn')
      .filter({ hasText: /^EN$/i })
      .or(page.locator('button').filter({ hasText: /^EN$/i }))
      .first();

    if (!await enBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'Language switcher not present on this build');
      return;
    }

    await enBtn.click();
    // Some key navigation labels must appear in English
    await expect(page.getByRole('button', { name: /^sales$/i }))
      .toBeVisible({ timeout: 8_000 });
    await expect(page.getByRole('button', { name: /^reports$/i }))
      .toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('button', { name: /^setting$/i }))
      .toBeVisible({ timeout: 5_000 });

    // Switch to Khmer
    const kmBtn = page
      .locator('.topbar-lang-btn')
      .filter({ hasText: /^KM$/i })
      .or(page.locator('button').filter({ hasText: /^KM$/i }))
      .first();
    await kmBtn.click();

    await expect(page.getByRole('button', { name: 'ការលក់', exact: true }))
      .toBeVisible({ timeout: 8_000 });
    await expect(page.getByRole('button', { name: 'របាយការណ៍', exact: true }))
      .toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('button', { name: 'ការកំណត់', exact: true }))
      .toBeVisible({ timeout: 5_000 });
  });

  test('switching back to English restores English labels', async ({ page }) => {
    const kmBtn = page
      .locator('.topbar-lang-btn')
      .filter({ hasText: /^KM$/i })
      .or(page.locator('button').filter({ hasText: /^KM$/i }))
      .first();

    if (!await kmBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'Language switcher not present on this build');
      return;
    }

    await kmBtn.click();
    await expect(page.getByRole('button', { name: 'ការលក់', exact: true }))
      .toBeVisible({ timeout: 8_000 });

    const enBtn = page
      .locator('.topbar-lang-btn')
      .filter({ hasText: /^EN$/i })
      .or(page.locator('button').filter({ hasText: /^EN$/i }))
      .first();
    await enBtn.click();

    await expect(page.getByRole('button', { name: /^sales$/i }))
      .toBeVisible({ timeout: 8_000 });
  });
});
