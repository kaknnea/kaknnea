import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';
import { skipIfNoBackend } from './helpers/backend';
import { goTo } from './helpers/nav';

test.describe('Settings & Configuration', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await login(page);
  });

  // ── General Settings ───────────────────────────────────────────────────────

  test('settings page loads', async ({ page }) => {
    await goTo(page, '/settings');
    await expect(page).toHaveURL(/\/settings/);
  });

  test('general settings save button is present', async ({ page }) => {
    await page.goto('/settings');
    await expect(
      page.getByRole('button', { name: /save|update|apply/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Payment Methods ────────────────────────────────────────────────────────

  test('payment methods section is accessible', async ({ page }) => {
    await page.goto('/settings/payment-methods');
    await expect(
      page.locator('.pos-heading').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('create payment method button is present', async ({ page }) => {
    await page.goto('/settings/payment-methods');
    await expect(
      page.getByRole('button', { name: /add|new|create/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  test('new payment method page has form fields', async ({ page }) => {
    // "New payment method" button uses routerLink — navigates to /settings/payment-methods/new
    await page.goto('/settings/payment-methods/new');
    await expect(
      page.locator('input.pos-input, select.pos-input').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Tax Settings ───────────────────────────────────────────────────────────

  test('tax settings page loads', async ({ page }) => {
    await page.goto('/settings/tax');
    await expect(
      page.locator('.pos-heading').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('tax settings save button is present', async ({ page }) => {
    await page.goto('/settings/tax');
    await expect(
      page.getByRole('button', { name: /save|update/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  // ── Users & Stores ─────────────────────────────────────────────────────────

  test('users page loads', async ({ page }) => {
    await goTo(page, '/users');
    await expect(page).toHaveURL(/\/users/);
  });

  test('stores page loads', async ({ page }) => {
    await goTo(page, '/stores');
    await expect(page).toHaveURL(/\/stores/);
  });
});
