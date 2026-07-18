import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { createTestEmployee } from './helpers/api';

function isoDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

test.describe('Payroll Management', () => {
  test.beforeEach(async () => {
    await skipIfNoBackend();
  });

  test('creates, generates, edits, approves, and pays a payroll run', async ({ page }) => {
    const employee = await createTestEmployee({ baseSalary: 325 });
    const periodStart = isoDate(-6);
    const periodEnd = isoDate(-1);
    const payDate = isoDate();

    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/payroll');
    await expect(page).toHaveURL(/\/payroll/);
    await expect(page.locator('.pos-heading, h1').filter({ hasText: /payroll/i }).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-testid="payroll-new-run"]')).toBeVisible();

    await page.locator('[data-testid="payroll-new-run"]').click();
    await expect(page).toHaveURL(/\/payroll\/new/);
    await page.locator('[data-testid="payroll-period-start"]').fill(periodStart);
    await page.locator('[data-testid="payroll-period-end"]').fill(periodEnd);
    await page.locator('[data-testid="payroll-pay-date"]').fill(payDate);
    await page.locator('[data-testid="payroll-save-run"]').click();

    await expect(page).toHaveURL(/\/payroll\/\d+/, { timeout: 10_000 });
    await expect(page.locator('[data-testid="payroll-selected-status"]')).toContainText('DRAFT', { timeout: 10_000 });
    await expect(page.locator('[data-testid="payroll-generate"]')).toBeEnabled();

    await page.locator('[data-testid="payroll-generate"]').click();
    const employeeLine = page.locator('[data-testid="payroll-line-row"]').filter({ hasText: employee.name }).first();
    await expect(employeeLine).toBeVisible({ timeout: 10_000 });

    await employeeLine.locator('[data-testid="payroll-line-bonus"]').fill('25');
    await employeeLine.locator('[data-testid="payroll-line-deductions"]').fill('10');
    await employeeLine.locator('[data-testid="payroll-line-save"]').click();
    await expect(employeeLine).toContainText(/340\.00|340/);

    page.once('dialog', dialog => dialog.accept());
    await page.locator('[data-testid="payroll-approve"]').click();
    await expect(page.locator('[data-testid="payroll-selected-status"]')).toContainText('APPROVED', { timeout: 10_000 });

    page.once('dialog', dialog => dialog.accept());
    await page.locator('[data-testid="payroll-mark-paid"]').click();
    await expect(page.locator('[data-testid="payroll-selected-status"]')).toContainText('PAID', { timeout: 10_000 });
    await expect(page.locator('[data-testid="payroll-mark-paid"]')).toHaveCount(0);

    await page.goto('/payroll');
    await expect(page.locator('[data-testid="payroll-run-row"]').first()).toBeVisible({ timeout: 10_000 });
    expect(consoleErrors).toEqual([]);
  });

  test('validates payroll period dates before submitting', async ({ page }) => {
    await page.goto('/payroll/new');
    await page.locator('[data-testid="payroll-period-start"]').fill(isoDate());
    await page.locator('[data-testid="payroll-period-end"]').fill(isoDate(-1));
    await page.locator('[data-testid="payroll-save-run"]').click();
    await expect(page.locator('.payroll-error')).toContainText(/period end cannot be before period start/i);
  });
});
