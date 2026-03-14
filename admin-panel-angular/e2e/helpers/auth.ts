import { Page } from '@playwright/test';

export const TEST_CREDENTIALS = {
  username: 'owner@kaknnea.local',
  password: 'Password123!',
  terminalId: 'POS-1',
};

export async function login(page: Page, credentials = TEST_CREDENTIALS) {
  await page.goto('/login');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await page.locator('[formControlName="email"]').fill(credentials.username);
  await page.locator('[formControlName="password"]').fill(credentials.password);
  await page.locator('[formControlName="terminalId"]').fill(credentials.terminalId);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/(pos|dashboard)/, { timeout: 15_000 });
}
