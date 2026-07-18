import { Page } from '@playwright/test';

export const TEST_CREDENTIALS = {
  username: 'system.admin@kaknnea.local',
  password: 'Password123!',
  terminalId: 'POS-1',
};

export async function login(page: Page, credentials = TEST_CREDENTIALS) {
  await page.addInitScript(() => {
    localStorage.setItem('kaknnea_lang', 'en');
  });
  await page.goto('/login');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('kaknnea_lang', 'en');
  });
  await page.goto('/login');
  await page.locator('[formControlName="email"]').or(page.locator('input').nth(0)).fill(credentials.username);
  await page.locator('[formControlName="password"]').or(page.locator('input').nth(1)).fill(credentials.password);
  const terminal = page.locator('[formControlName="terminalId"]');
  if (await terminal.count() > 0) {
    await terminal.fill(credentials.terminalId);
  }


  // Try by class selector (robust to i18n)
  const loginButton = page.locator('[data-testid="login-submit"], button.login-submit, button.sign-in-button');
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
