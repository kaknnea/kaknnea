// @ts-check
import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env['PLAYWRIGHT_BASE_URL'] || 'http://127.0.0.1:4300';
const AUTH_STATE = 'e2e/.auth/session.json';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 1,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: [['html', { open: 'never' }], ['list']],

  // Runs once before all tests: logs in and saves the auth session.
  // Tests reuse the session via storageState below.
  globalSetup: './e2e/global-setup.ts',

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 20_000,
    storageState: AUTH_STATE,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: AUTH_STATE },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], storageState: AUTH_STATE },
    },
    // Mobile smoke — dashboard + auth only, chromium only for speed
    {
      name: 'mobile',
      use: { ...devices['Pixel 5'], storageState: AUTH_STATE },
      testMatch: /dashboard\.spec\.ts|auth\.spec\.ts/,
    },
  ],

  // Starts Angular dev server (with proxy to Spring Boot) before tests.
  // Spring Boot must already be running on port 8081.
  webServer: {
    command: 'npx ng serve --host 127.0.0.1 --port 4300',
    url: BASE_URL,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
