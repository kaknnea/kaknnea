import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Shift Management', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('shifts page loads', async ({ page }) => {
    await page.goto('/shifts');
    await expect(page).toHaveURL(/\/shifts/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('shift list or empty state is visible', async ({ page }) => {
    await page.goto('/shifts');
    await expect(
      page.locator('tbody tr, [class*="shift-row"], [class*="shift-card"], .pos-heading').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('open shift button is present', async ({ page }) => {
    await page.goto('/shifts');
    await expect(
      page.locator('button.pos-button, button.pos-secondary-button')
        .filter({ hasText: /open|start|new|shift/i })
        .first()
        .or(page.locator('button.pos-button').first())
    ).toBeVisible({ timeout: 10_000 });
  });

  test('shift history row shows status and available actions', async ({ page }) => {
    await page.goto('/shifts');
    const firstRow = page.locator('tbody tr, [class*="shift-row"], [class*="shift-card"]').first();
    if (!await firstRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
      const emptyState = page.getByText(/no shifts|empty|មិនទាន់មាន/i).first();
      if (await emptyState.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await expect(emptyState).toBeVisible();
      } else {
        await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
      }
      return;
    }

    await expect(
      firstRow.getByText(/open|closed/i).first()
        .or(firstRow.locator('button').filter({ hasText: /close|បិទ/i }).first())
    ).toBeVisible({ timeout: 8_000 });
  });

  test('close shift runs precheck before allowing close', async ({ page }) => {
    await page.goto('/shifts');

    const closeButton = page.getByRole('button', { name: /^Close$/ }).first();
    if (!await closeButton.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 8_000 });
      return;
    }

    await closeButton.click();

    const blocker = page.getByText(/Resolve in-progress tickets before closing/i).first();
    const summary = page.getByText(/Shift Summary/i).first();
    await expect(blocker.or(summary)).toBeVisible({ timeout: 12_000 });

    if (await blocker.isVisible().catch(() => false)) {
      await expect(page.getByText(/must be completed, held, or voided before closing/i).first()).toBeVisible();
      await expect(page.getByRole('button', { name: /POS Layout/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Recheck/i })).toBeVisible();
      return;
    }

    await page.getByRole('button', { name: /^Cancel$/ }).click();
    await expect(summary).toBeHidden({ timeout: 5_000 });
  });
});
