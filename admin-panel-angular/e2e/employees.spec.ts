import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { createTestEmployee } from './helpers/api';

test.describe('Employee Management', () => {
  test.beforeEach(async () => {
    await skipIfNoBackend();
  });

  test('list opens employee detail on its own route', async ({ page }) => {
    const employee = await createTestEmployee();
    await page.goto('/employees');
    await expect(page).toHaveURL(/\/employees$/);
    const row = page.locator('[data-testid="employee-row"]').filter({ hasText: employee.name }).first();
    await expect(row).toBeVisible({ timeout: 10_000 });
    await row.click();
    await expect(page).toHaveURL(new RegExp(`/employees/${employee.id}`));
    await expect(page.locator('.pos-heading, h1').filter({ hasText: employee.name }).first()).toBeVisible();
    await expect(page.getByText(/Employee Profile/i)).toBeVisible();
  });

  test('create employee uses a separate form page and redirects to detail', async ({ page }) => {
    const suffix = Date.now();
    const name = `E2E Form Employee ${suffix}`;
    await page.goto('/employees/new');
    await expect(page).toHaveURL(/\/employees\/new$/);
    await page.locator('[data-testid="employee-full-name"]').fill(name);
    await page.locator('[data-testid="employee-save"]').click();
    await expect(page).toHaveURL(/\/employees\/\d+$/, { timeout: 10_000 });
    await expect(page.locator('.pos-heading, h1').filter({ hasText: name }).first()).toBeVisible();
  });

  test('edit employee uses a separate edit page', async ({ page }) => {
    const employee = await createTestEmployee();
    await page.goto(`/employees/${employee.id}`);
    await page.getByRole('link', { name: /edit/i }).click();
    await expect(page).toHaveURL(new RegExp(`/employees/${employee.id}/edit`));
    const updatedName = `${employee.name} Updated`;
    await page.locator('[data-testid="employee-full-name"]').fill(updatedName);
    await page.locator('[data-testid="employee-save"]').click();
    await expect(page).toHaveURL(new RegExp(`/employees/${employee.id}`), { timeout: 10_000 });
    await expect(page.locator('.pos-heading, h1').filter({ hasText: updatedName }).first()).toBeVisible({ timeout: 10_000 });
  });
});
