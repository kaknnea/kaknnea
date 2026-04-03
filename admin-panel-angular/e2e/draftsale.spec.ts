import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Draft Sale page', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
    await page.goto('/draftsale');
  });

  test('loads the draft-sale workspace and key controls', async ({ page }) => {
    await expect(page.locator('.pos-heading').filter({ hasText: 'Draft Sale' })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('input.pos-input[placeholder*="Search"]').first()).toBeVisible();
    const chips = page.locator('.bills-chips');
    await expect(chips.getByRole('button', { name: 'All', exact: true })).toBeVisible();
    await expect(chips.getByRole('button', { name: 'Draft', exact: true })).toBeVisible();
    await expect(chips.getByRole('button', { name: 'Hold', exact: true })).toBeVisible();
  });

  test('shows either cards or the empty state and keeps actions usable', async ({ page }) => {
    await page.locator('.bills-card, .bills-empty').first().waitFor({ state: 'visible', timeout: 15_000 });
    const cards = page.locator('.bills-card');
    const count = await cards.count();

    if (count === 0) {
      await expect(page.locator('.bills-empty')).toBeVisible();
      return;
    }

    await expect(cards.first()).toBeVisible();
    await expect(cards.first().getByRole('button', { name: /Resume/ })).toBeVisible();

    const moreButton = cards.first().locator('.ticket-action-trigger');
    await moreButton.click();
    await expect(page.locator('.ticket-action-menu')).toBeVisible();
    await expect(page.locator('.ticket-action-menu .ticket-action-menu-item').first()).toBeVisible();
  });
});
