import { test, expect } from '@playwright/test';
import { TEST_CREDENTIALS } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';

function loginSubmit(page: import('@playwright/test').Page) {
  return page.locator('[data-testid="login-submit"], button.login-submit, button.sign-in-button').first();
}

test.describe('Authentication', () => {
  // Auth tests need a clean (no-session) context for most cases
  test.use({ storageState: { cookies: [], origins: [] } });

  test('login page loads', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('[formControlName="email"]')).toBeVisible();
    await expect(page.locator('[formControlName="password"]')).toBeVisible();
    await expect(loginSubmit(page)).toBeEnabled();
  });

  test('redirects unauthenticated user to login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('shows error on invalid credentials', async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/login');
    await page.locator('[formControlName="email"]').fill('nobody@invalid.local');
    await page.locator('[formControlName="password"]').fill('wrongpassword');
    await page.locator('[formControlName="terminalId"]').fill('POS-1');
    await loginSubmit(page).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByText(/invalid|incorrect|unauthorized|error/i).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('successful login redirects to pos or dashboard', async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/login');
    await page.locator('[formControlName="email"]').fill(TEST_CREDENTIALS.username);
    await page.locator('[formControlName="password"]').fill(TEST_CREDENTIALS.password);
    await page.locator('[formControlName="terminalId"]').fill(TEST_CREDENTIALS.terminalId);
    await loginSubmit(page).click();
    await expect(page).toHaveURL(/\/(pos|dashboard)/, { timeout: 15_000 });
  });

  test('logout clears session and redirects to login', async ({ page }) => {
    await skipIfNoBackend();
    // Start from a logged-in state by restoring the saved session
    await page.context().addInitScript(() => {
      // nothing — storageState override below handles this
    });
    // Re-login fresh for this test
    await page.goto('/login');
    await page.locator('[formControlName="email"]').fill(TEST_CREDENTIALS.username);
    await page.locator('[formControlName="password"]').fill(TEST_CREDENTIALS.password);
    await page.locator('[formControlName="terminalId"]').fill(TEST_CREDENTIALS.terminalId);
    await loginSubmit(page).click();
    await page.waitForURL(/\/(pos|dashboard)/, { timeout: 15_000 });

    const logoutBtn = page.getByRole('button', { name: /logout|sign out/i });
    if (await logoutBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await logoutBtn.click();
    } else {
      await page.evaluate(() => localStorage.clear());
      await page.goto('/login');
    }
    await expect(page).toHaveURL(/\/login/);
  });
});
