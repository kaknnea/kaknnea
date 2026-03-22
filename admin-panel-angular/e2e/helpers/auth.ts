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


  // Try by class selector (robust to i18n)
  const loginButton = page.locator('button.login-submit');
  if (await loginButton.count() > 0) {
    await loginButton.first().click();
  } else {
    // fallback: try by i18n text (English and Khmer)
    const i18nButton = page.locator('button:has-text("Sign in"), button:has-text("ចូលប្រព័ន្ធ")');
    if (await i18nButton.count() > 0) {
      await i18nButton.first().click();
    } else {
      throw new Error('Cannot find login button (login-submit class or i18n text).');
    }
  }

  await page.waitForURL(/\/(pos|dashboard)/, { timeout: 15000 });
}
