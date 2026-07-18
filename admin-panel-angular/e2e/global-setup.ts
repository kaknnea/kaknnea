import { chromium, FullConfig } from '@playwright/test';
import { mkdirSync } from 'fs';
import { TEST_CREDENTIALS } from './helpers/auth';
import { isBackendUp } from './helpers/backend';

/**
 * Runs once before the entire test suite.
 * Logs in and saves the authenticated storage state so every test
 * can reuse the session instead of logging in individually.
 */
async function globalSetup(_config: FullConfig) {
  const baseURL = process.env['PLAYWRIGHT_BASE_URL'] || 'http://127.0.0.1:4300';
  const backendUp = await isBackendUp();
  if (!backendUp) {
    console.warn('[global-setup] Backend not reachable — skipping auth state save.');
    return;
  }

  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.addInitScript(() => {
    localStorage.setItem('kaknnea_lang', 'en');
  });
  await page.goto(`${baseURL}/login`);
  const email = page.locator('[formControlName="email"]').or(page.locator('input').nth(0));
  const password = page.locator('[formControlName="password"]').or(page.locator('input').nth(1));
  const terminal = page.locator('[formControlName="terminalId"]');
  await email.fill(TEST_CREDENTIALS.username);
  await password.fill(TEST_CREDENTIALS.password);
  if (await terminal.count() > 0) {
    await terminal.fill(TEST_CREDENTIALS.terminalId);
  }

  const loginButton = page.locator('button.login-submit');
  if (await loginButton.count() > 0) {
    await loginButton.first().click();
  } else {
    await page.locator('button:has-text("Sign in"), button:has-text("ចូលប្រព័ន្ធ")').first().click();
  }

  await page.waitForURL(/\/(pos|dashboard)/, { timeout: 20_000 });
  await page.evaluate(() => localStorage.setItem('kaknnea_lang', 'en'));
  mkdirSync('e2e/.auth', { recursive: true });
  await page.context().storageState({ path: 'e2e/.auth/session.json' });

  await browser.close();
  console.log('[global-setup] Auth state saved to e2e/.auth/session.json');
}

export default globalSetup;
