import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';

// Automated test for language switching and sidebar label updates

test.describe('Language switching', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto('/');
  });

  test('sidebar labels update when switching language', async ({ page }) => {
    // Switch to English
    await page.click('.topbar-lang-btn:has-text("EN")');
    await expect(page.locator('.sidebar-section-label', { hasText: 'Home' })).toBeVisible();
    await expect(page.locator('.sidebar-section-label', { hasText: 'Sales' })).toBeVisible();
    await expect(page.locator('.sidebar-section-label', { hasText: 'Reports' })).toBeVisible();

    // Switch to Khmer
    await page.click('.topbar-lang-btn:has-text("KM")');
    await expect(page.locator('.sidebar-section-label', { hasText: 'ផ្ទះ' })).toBeVisible();
    await expect(page.locator('.sidebar-section-label', { hasText: 'ការលក់' })).toBeVisible();
    await expect(page.locator('.sidebar-section-label', { hasText: 'របាយការណ៍' })).toBeVisible();
  });
});
