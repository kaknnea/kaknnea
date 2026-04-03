import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Settings & Configuration', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('settings page loads', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('general settings has a save button', async ({ page }) => {
    await page.goto('/settings');
    await expect(
      page.getByRole('button', { name: /save|update|apply/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  test('payment methods page loads', async ({ page }) => {
    await page.goto('/settings/payment-methods');
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('add payment method button is present', async ({ page }) => {
    await page.goto('/settings/payment-methods');
    await expect(
      page.getByRole('button', { name: /add|new|create/i })
        .or(page.locator('button.pos-button, a.pos-button').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('new payment method form has fields', async ({ page }) => {
    await page.goto('/settings/payment-methods/new');
    await expect(
      page.locator('input.pos-input, select.pos-input').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('tax settings page loads', async ({ page }) => {
    await page.goto('/settings/tax');
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('tax settings has a save button', async ({ page }) => {
    await page.goto('/settings/tax');
    await expect(
      page.getByRole('button', { name: /save|update/i })
    ).toBeVisible({ timeout: 10_000 });
  });

  test('users page loads', async ({ page }) => {
    await page.goto('/users');
    await expect(page).toHaveURL(/\/users/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('stores page loads', async ({ page }) => {
    await page.goto('/stores');
    await expect(page).toHaveURL(/\/stores/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });
});
