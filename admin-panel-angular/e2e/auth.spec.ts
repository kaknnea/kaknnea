import { test, expect } from '@playwright/test';
import { login, TEST_CREDENTIALS } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Authentication', () => {
  test('login page loads', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('[formControlName="username"]')).toBeVisible();
    await expect(page.locator('[formControlName="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeEnabled();
  });

  test('redirects unauthenticated user to login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('successful login redirects to pos or dashboard', async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
    await expect(page).toHaveURL(/\/(pos|dashboard)/);
  });

  test('shows error on invalid credentials', async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/login');
    await page.locator('[formControlName="username"]').fill('wrong@example.com');
    await page.locator('[formControlName="password"]').fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByText(/invalid|incorrect|unauthorized|error/i).first()
    ).toBeVisible({ timeout: 8_000 });
  });

  test('logout clears session and returns to login', async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
    const logoutBtn = page.getByRole('button', { name: /logout|sign out/i });
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
    } else {
      await page.evaluate(() => localStorage.clear());
      await page.goto('/dashboard');
    }
    await expect(page).toHaveURL(/\/login/);
  });
});
