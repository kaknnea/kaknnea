import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';

// Sidebar translation reactivity test

test.describe('Sidebar translation', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto('/');
  });

  test('sidebar updates labels when switching language', async ({ page }) => {
    // Check English label
    await page.click('.topbar-lang-btn:has-text("EN")');
    await expect(page.locator('.sidebar-section-label')).toContainText('Home');
    await expect(page.locator('.sidebar-section-label')).toContainText('Sales');
    await expect(page.locator('.sidebar-section-label')).toContainText('Reports');

    // Switch to Khmer
    await page.click('.topbar-lang-btn:has-text("KM")');
    // Example Khmer label (adjust as needed)
    await expect(page.locator('.sidebar-section-label')).toContainText('ផ្ទះ'); // 'Home' in Khmer
    await expect(page.locator('.sidebar-section-label')).toContainText('ការលក់'); // 'Sales' in Khmer
    await expect(page.locator('.sidebar-section-label')).toContainText('របាយការណ៍'); // 'Reports' in Khmer
  });
});
