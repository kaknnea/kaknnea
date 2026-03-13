import { expect, Page } from '@playwright/test';

/** Waits for the Angular page shell to render its heading. */
export async function waitForPage(page: Page, timeout = 10_000) {
  await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout });
}

/** Navigate to a route and wait for the page heading to appear. */
export async function goTo(page: Page, route: string) {
  await page.goto(route);
  await waitForPage(page);
}
