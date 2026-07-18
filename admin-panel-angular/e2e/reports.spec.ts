import { test, expect } from '@playwright/test';
import { skipIfNoBackend } from './helpers/backend';
import { createTestEmployee } from './helpers/api';

const businessReportRoutes = [
  { route: '/reports/sales-summary', kind: 'sales-summary', title: /Sales Summary Report/i },
  { route: '/reports/sales-by-product', kind: 'sales-product', title: /Sales by Product Report/i },
  { route: '/reports/sales-by-customer', kind: 'sales-customer', title: /Sales by Customer Report/i },
  { route: '/reports/customer-sales', kind: 'customer-sales', title: /Customer Sales Report/i },
  { route: '/reports/sales-by-category', kind: 'sales-category', title: /Sales by Category Report/i },
  { route: '/reports/sales-by-salesperson', kind: 'sales-salesperson', title: /Sales by Salesperson Report/i },
  { route: '/reports/discount-report', kind: 'sales-discount', title: /Discount Report/i },
  { route: '/reports/tax-vat-report', kind: 'sales-tax', title: /Tax\/VAT Report/i },
  { route: '/reports/sales-trends', kind: 'sales-trends', title: /Sales Trends Report/i },
  { route: '/reports/customer-outstanding', kind: 'customer-outstanding', title: /Customer Outstanding Report/i },
  { route: '/reports/customer-aging', kind: 'customer-aging', title: /Customer Aging Report/i },
  { route: '/reports/customer-collection', kind: 'customer-collection', title: /Customer Collection Report/i },
  { route: '/reports/customer-return', kind: 'customer-return', title: /Customer Return Report/i },
  { route: '/reports/customer-activity', kind: 'customer-activity', title: /Customer Activity Report/i },
  { route: '/reports/customer-profitability', kind: 'customer-profitability', title: /Customer Profitability Report/i },
  { route: '/reports/customer-credit-limit', kind: 'customer-credit-limit', title: /Customer Credit Limit Report/i },
  { route: '/reports/customer-sales-trend', kind: 'customer-sales-trend', title: /Customer Sales Trend Report/i },
  { route: '/reports/inactive-customers', kind: 'inactive-customers', title: /Inactive Customers Report/i },
  { route: '/reports/customer-geographic', kind: 'customer-geographic', title: /Customer Geographic Report/i },
  { route: '/reports/top-customers', kind: 'top-customers', title: /Top Customers Report/i },
  { route: '/reports/purchase-summary', kind: 'purchase-summary', title: /Purchase Summary Report/i },
  { route: '/reports/vendor-list', kind: 'vendor-list', title: /Vendor List Report/i },
  { route: '/reports/purchases-by-vendor', kind: 'purchase-vendor', title: /Purchases by Vendor Report/i },
  { route: '/reports/purchases-by-product', kind: 'purchase-product', title: /Purchases by Product Report/i },
  { route: '/reports/vendor-outstanding', kind: 'vendor-outstanding', title: /Outstanding Bills Report/i },
  { route: '/reports/vendor-aging', kind: 'vendor-aging', title: /Vendor Aging Report/i },
  { route: '/reports/top-vendors', kind: 'top-vendors', title: /Top Vendors Report/i },
  { route: '/reports/payment-report', kind: 'payment', title: /Payment Report/i },
  { route: '/reports/profit-loss', kind: 'profit-loss', title: /Profit & Loss Report/i },
  { route: '/reports/audit-trail', kind: 'audit-trail', title: /Audit Trail Report/i },
  { route: '/reports/activity-log', kind: 'activity-log', title: /Activity Log Report/i },
  { route: '/reports/stock-adjustment-report', kind: 'stock-adjustment-report', title: /Stock Adjustment Report/i },
  { route: '/reports/stock-count-variance', kind: 'stock-count-variance', title: /Stock Count Variance Report/i },
  { route: '/reports/price-change-audit', kind: 'price-change-audit', title: /Price Change Audit Report/i },
  { route: '/reports/user-permission-change', kind: 'user-permission-change', title: /User Permission Change Report/i },
  { route: '/reports/deleted-transactions', kind: 'deleted-transactions', title: /Deleted Transactions Report/i },
  { route: '/reports/login-history', kind: 'login-history', title: /Login History Report/i },
  { route: '/reports/cash-adjustment', kind: 'cash-adjustment', title: /Cash Adjustment Report/i },
  { route: '/reports/financial-adjustment', kind: 'financial-adjustment', title: /Financial Adjustment Report/i },
  { route: '/reports/approval-history', kind: 'approval-history', title: /Approval History Report/i },
  { route: '/reports/device-session-log', kind: 'device-session-log', title: /Device & Session Log Report/i },
  { route: '/reports/api-integration-log', kind: 'api-integration-log', title: /API & Integration Log Report/i },
  { route: '/reports/error-log', kind: 'error-log', title: /Error Log Report/i },
  { route: '/reports/data-change-history', kind: 'data-change-history', title: /Data Change History Report/i },
  { route: '/reports/employee-master', kind: 'employee-master', title: /Employee Master Report/i },
  { route: '/reports/headcount', kind: 'headcount', title: /Headcount Report/i },
  { route: '/reports/department-salary-cost', kind: 'department-salary-cost', title: /Department Salary Cost Report/i },
  { route: '/reports/employee-loan', kind: 'employee-loan', title: /Employee Loan Report/i },
  { route: '/reports/employee-expense', kind: 'employee-expense', title: /Employee Expense Report/i },
  { route: '/reports/employee-attendance', kind: 'employee-attendance', title: /Employee Attendance Report/i },
  { route: '/reports/employee-turnover', kind: 'employee-turnover', title: /Employee Turnover Report/i },
  { route: '/reports/late-early-leave', kind: 'late-early-leave', title: /Late & Early Leave Report/i },
  { route: '/reports/leave-report', kind: 'leave-report', title: /Leave Report/i },
];

const liveHubCards = [
  { testId: 'report-card-reports.hub.item.sales_summary', route: /\/reports\/sales-summary$/ },
  { testId: 'report-card-reports.hub.item.sales_detail', route: /\/reports\/sales-detail$/ },
  { testId: 'report-card-reports.hub.item.sales_by_product', route: /\/reports\/sales-by-product$/ },
  { testId: 'report-card-reports.hub.item.sales_by_customer', route: /\/reports\/sales-by-customer$/ },
  { testId: 'report-card-reports.hub.item.sales_by_category', route: /\/reports\/sales-by-category$/ },
  { testId: 'report-card-reports.hub.item.sales_by_salesperson', route: /\/reports\/sales-by-salesperson$/ },
  { testId: 'report-card-reports.hub.item.daily_sales', route: /\/reports\/daily-sales$/ },
  { testId: 'report-card-reports.hub.item.profit_report', route: /\/reports\/profit-loss$/ },
  { testId: 'report-card-reports.hub.item.outstanding_invoices', route: /\/reports\/customer-outstanding$/ },
  { testId: 'report-card-reports.hub.item.customer_statements', route: /\/reports\/customer-statement$/ },
  { testId: 'report-card-reports.hub.item.sales_return', route: /\/reports\/customer-return$/ },
  { testId: 'report-card-reports.hub.item.payment_collections', route: /\/reports\/payment-in-out\?view=received&direction=IN$/ },
  { testId: 'report-card-reports.hub.item.discount_report', route: /\/reports\/discount-report$/ },
  { testId: 'report-card-reports.hub.item.tax_report', route: /\/reports\/tax-vat-report$/ },
  { testId: 'report-card-reports.hub.item.sales_trends', route: /\/reports\/sales-trends$/ },
  { testId: 'report-card-reports.hub.item.customer_list', route: /\/customers$/ },
  { testId: 'report-card-reports.hub.item.customer_sales', route: /\/reports\/customer-sales$/ },
  { testId: 'report-card-reports.hub.item.outstanding_report', route: /\/reports\/customer-outstanding$/ },
  { testId: 'report-card-reports.hub.item.customer_statement', route: /\/reports\/customer-statement$/ },
  { testId: 'report-card-reports.hub.item.customer_payment_report', route: /\/reports\/payment-in-out\?view=received&direction=IN$/ },
  { testId: 'report-card-reports.hub.item.aging_report', route: /\/reports\/customer-aging$/ },
  { testId: 'report-card-reports.hub.item.top_customers', route: /\/reports\/top-customers$/ },
  { testId: 'report-card-reports.hub.item.collection_report', route: /\/reports\/customer-collection$/ },
  { testId: 'report-card-reports.hub.item.customer_activity', route: /\/reports\/customer-activity$/ },
  { testId: 'report-card-reports.hub.item.customer_profitability', route: /\/reports\/customer-profitability$/ },
  { testId: 'report-card-reports.hub.item.customer_credit_limit', route: /\/reports\/customer-credit-limit$/ },
  { testId: 'report-card-reports.hub.item.customer_sales_trend', route: /\/reports\/customer-sales-trend$/ },
  { testId: 'report-card-reports.hub.item.inactive_customers', route: /\/reports\/inactive-customers$/ },
  { testId: 'report-card-reports.hub.item.customer_geographic', route: /\/reports\/customer-geographic$/ },
  { testId: 'report-card-reports.hub.item.stock_summary', route: /\/reports\/stock-summary$/ },
  { testId: 'report-card-reports.hub.item.inventory_valuation', route: /\/reports\/inventory-valuation$/ },
  { testId: 'report-card-reports.hub.item.stock_movement', route: /\/reports\/stock-movement$/ },
  { testId: 'report-card-reports.hub.item.low_stock', route: /\/reports\/low-stock$/ },
  { testId: 'report-card-reports.hub.item.out_of_stock', route: /\/reports\/out-of-stock$/ },
  { testId: 'report-card-reports.hub.item.fast_slow_moving', route: /\/reports\/fast-slow-moving$/ },
  { testId: 'report-card-reports.hub.item.inventory_stock_count_variance', route: /\/reports\/inventory-variance$/ },
  { testId: 'report-card-reports.hub.item.warehouse_transfer', route: /\/reports\/warehouse-transfer$/ },
  { testId: 'report-card-reports.hub.item.audit_trail', route: /\/reports\/audit-trail$/ },
  { testId: 'report-card-reports.hub.item.activity_logs', route: /\/reports\/activity-log$/ },
  { testId: 'report-card-reports.hub.item.stock_adjustment_report', route: /\/reports\/stock-adjustment-report$/ },
  { testId: 'report-card-reports.hub.item.stock_count_variance', route: /\/reports\/stock-count-variance$/ },
  { testId: 'report-card-reports.hub.item.price_change_audit', route: /\/reports\/price-change-audit$/ },
  { testId: 'report-card-reports.hub.item.user_permission_change', route: /\/reports\/user-permission-change$/ },
  { testId: 'report-card-reports.hub.item.deleted_transactions', route: /\/reports\/deleted-transactions$/ },
  { testId: 'report-card-reports.hub.item.login_history', route: /\/reports\/login-history$/ },
  { testId: 'report-card-reports.hub.item.cash_adjustment', route: /\/reports\/cash-adjustment$/ },
  { testId: 'report-card-reports.hub.item.financial_adjustment', route: /\/reports\/financial-adjustment$/ },
  { testId: 'report-card-reports.hub.item.approval_history', route: /\/reports\/approval-history$/ },
  { testId: 'report-card-reports.hub.item.device_session_log', route: /\/reports\/device-session-log$/ },
  { testId: 'report-card-reports.hub.item.api_integration_log', route: /\/reports\/api-integration-log$/ },
  { testId: 'report-card-reports.hub.item.error_logs', route: /\/reports\/error-log$/ },
  { testId: 'report-card-reports.hub.item.data_change_history', route: /\/reports\/data-change-history$/ },
  { testId: 'report-card-reports.hub.item.vendor_list', route: /\/reports\/vendor-list$/ },
  { testId: 'report-card-reports.hub.item.purchases_by_vendor', route: /\/reports\/purchases-by-vendor$/ },
  { testId: 'report-card-reports.hub.item.outstanding_bills', route: /\/reports\/vendor-outstanding$/ },
  { testId: 'report-card-reports.hub.item.vendor_statement', route: /\/suppliers$/ },
  { testId: 'report-card-reports.hub.item.vendor_payment_report', route: /\/reports\/payment-in-out\?direction=OUT$/ },
  { testId: 'report-card-reports.hub.item.vendor_aging', route: /\/reports\/vendor-aging$/ },
  { testId: 'report-card-reports.hub.item.purchase_return_report', route: /\/purchases\/returns$/ },
  { testId: 'report-card-reports.hub.item.top_vendors', route: /\/reports\/top-vendors$/ },
  { testId: 'report-card-reports.hub.item.expense', route: /\/reports\/expense$/ },
  { testId: 'report-card-reports.hub.item.profit_loss', route: /\/reports\/profit-loss$/ },
  { testId: 'report-card-reports.hub.item.employee_list', route: /\/employees$/ },
  { testId: 'report-card-reports.hub.item.employee_master', route: /\/reports\/employee-master$/ },
  { testId: 'report-card-reports.hub.item.headcount', route: /\/reports\/headcount$/ },
  { testId: 'report-card-reports.hub.item.department_salary_cost', route: /\/reports\/department-salary-cost$/ },
  { testId: 'report-card-reports.hub.item.employee_loan', route: /\/reports\/employee-loan$/ },
  { testId: 'report-card-reports.hub.item.employee_expense_report', route: /\/reports\/employee-expense$/ },
  { testId: 'report-card-reports.hub.item.employee_attendance', route: /\/reports\/employee-attendance$/ },
  { testId: 'report-card-reports.hub.item.employee_turnover', route: /\/reports\/employee-turnover$/ },
  { testId: 'report-card-reports.hub.item.late_early_leave', route: /\/reports\/late-early-leave$/ },
  { testId: 'report-card-reports.hub.item.leave_report', route: /\/reports\/leave-report$/ },
  { testId: 'report-card-reports.hub.item.payroll', route: /\/payroll$/ },
  { testId: 'report-card-reports.hub.item.employee_expenses', route: /\/employee-expenses$/ },
  { testId: 'report-card-reports.hub.item.employee_advances', route: /\/employee-advances$/ },
];

const inventoryReportRoutes = [
  { route: '/reports/stock-summary', kind: 'summary', title: /Stock Summary Report/i },
  { route: '/reports/inventory-valuation', kind: 'valuation', title: /Inventory Valuation Report/i },
  { route: '/reports/stock-movement', kind: 'movement', title: /Stock Movement Report/i },
  { route: '/reports/low-stock', kind: 'low-stock', title: /Low Stock Report/i },
  { route: '/reports/out-of-stock', kind: 'out-of-stock', title: /Out of Stock Report/i },
  { route: '/reports/fast-slow-moving', kind: 'fast-slow', title: /Fast Moving \/ Slow Moving Report/i },
  { route: '/reports/inventory-variance', kind: 'variance', title: /Stock Count Variance Report/i },
  { route: '/reports/warehouse-transfer', kind: 'transfer', title: /Warehouse Transfer Report/i },
];

test.describe('Reports & Analytics', () => {
  test.beforeEach(async ({ page }) => {
    await skipIfNoBackend();
  });

  test('reports hub page loads', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/^.*\/reports$/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Business Reports|របាយការណ៍អាជីវកម្ម/).first()).toBeVisible({ timeout: 10_000 });
  });

  test('reports hub shows grouped report cards', async ({ page }) => {
    await page.goto('/reports');
    await expect(page.getByTestId('reports-hub-groups')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-testid^="report-card-"]').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Sales & Revenue|ការលក់ និងចំណូល/).first()).toBeVisible({ timeout: 10_000 });
  });

  test('sales summary page loads on dedicated route', async ({ page }) => {
    await page.goto('/reports/sales-summary');
    await expect(page).toHaveURL(/\/reports\/sales-summary/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  for (const report of businessReportRoutes) {
    test(`business report route renders ${report.kind}`, async ({ page }) => {
      await page.goto(report.route);
      await expect(page).toHaveURL(new RegExp(`${report.route.replace(/\//g, '\\/')}$`));
      await expect(page.getByTestId('business-report-template')).toHaveAttribute('data-report-kind', report.kind);
      await expect(page.getByText(report.title).first()).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('input[type="date"]')).toHaveCount(2);
      await expect(page.locator('button').filter({ hasText: /search|run|រក|ស្វែងរក/i }).first()).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('button').filter({ hasText: /export|នាំចេញ/i }).first()).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('button').filter({ hasText: /print|បោះពុម្ព/i }).first()).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('business-report-summary-cards')).toBeVisible({ timeout: 10_000 });
      if (report.kind !== 'profit-loss') {
        await expect(page.getByTestId('business-report-table')).toBeVisible({ timeout: 10_000 });
      }
      await expect(page.getByTestId('business-report-footer-note')).toBeVisible({ timeout: 10_000 });
    });
  }

  test('sales summary date filter inputs are present', async ({ page }) => {
    await page.goto('/reports/sales-summary');
    await expect(page.locator('input[type="date"]').first()).toBeVisible({ timeout: 10_000 });
  });

  test('sales summary run report / search button is present', async ({ page }) => {
    await page.goto('/reports/sales-summary');
    await expect(page.locator('button').filter({ hasText: /search|run|រក|ស្វែងរក/i }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('sales summary export / print buttons are present', async ({ page }) => {
    await page.goto('/reports/sales-summary');
    await expect(page.locator('button').filter({ hasText: /export|print|នាំចេញ|បោះពុម្ព/i }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('sales summary totals area is visible', async ({ page }) => {
    await page.goto('/reports/sales-summary');
    await expect(
      page.locator('[class*="total"], [class*="summary"], [class*="kpi"], [class*="stat"], .pos-heading, h1').first()
    ).toBeVisible({ timeout: 12_000 });
  });

  test('sales summary shows business filters and date rows drill to sales detail', async ({ page }) => {
    await page.goto('/reports/sales-summary');
    await expect(page.locator('select')).toHaveCount(3);
    await expect(page.locator('select').nth(0)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('select').nth(1)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('select').nth(2)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('select').nth(0)).toHaveValue('');
    await expect(page.locator('select').nth(1)).toHaveValue('');
    await expect(page.locator('select').nth(2)).toHaveValue('');

    await expect(page.getByTestId('business-report-table')).toBeVisible({ timeout: 10_000 });
    const drillRow = page.locator('tbody tr.drill-row').first();
    if (!await drillRow.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true).catch(() => false)) {
      test.skip(true, 'No sales summary rows available for drill-down in this dataset');
      return;
    }
    await drillRow.click();
    await expect(page).toHaveURL(/\/reports\/sales-detail\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/);
  });

  test('employee master rows drill to employee profile', async ({ page }) => {
    const employee = await createTestEmployee();
    await page.goto('/reports/employee-master');
    await expect(page.getByTestId('business-report-table')).toBeVisible({ timeout: 10_000 });
    const row = page.getByTestId('business-report-data-row').filter({ hasText: employee.name }).first();
    await expect(row).toBeVisible({ timeout: 10_000 });
    await row.click();
    await expect(page).toHaveURL(new RegExp(`/employees/${employee.id}\\?from=\\d{4}-\\d{2}-\\d{2}&to=\\d{4}-\\d{2}-\\d{2}`));
    await expect(page.locator('.pos-heading, h1').filter({ hasText: employee.name }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('employee master report supports employee filtering, totals, export, and mobile layout', async ({ page }) => {
    const employee = await createTestEmployee({ baseSalary: 432 });
    await page.goto(`/reports/employee-master?employeeId=${employee.id}`);
    await expect(page.getByTestId('business-report-template')).toHaveAttribute('data-report-kind', 'employee-master');
    await expect(page.getByTestId('business-report-data-row')).toHaveCount(1, { timeout: 10_000 });
    await expect(page.getByTestId('business-report-data-row').first()).toContainText(employee.name);
    await expect(page.getByTestId('business-report-total-row')).toContainText(/Total Employees/i);
    await expect(page.getByTestId('business-report-summary-cards')).toContainText(/Total Employees\s*1/i);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('button').filter({ hasText: /export|នាំចេញ/i }).first().click()
    ]);
    expect(download.suggestedFilename()).toMatch(/^employee-master-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.xls$/);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByTestId('business-report-data-row')).toHaveCount(1, { timeout: 10_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBeFalsy();
  });

  test('hub card navigates to sales summary route', async ({ page }) => {
    await page.goto('/reports');
    const salesSummaryCard = page.getByTestId('report-card-reports.hub.item.sales_summary').first();
    await expect(salesSummaryCard).toBeVisible({ timeout: 10_000 });
    await salesSummaryCard.click();
    await expect(page).toHaveURL(/\/reports\/sales-summary/);
  });

  test('purchase summary page loads on dedicated route', async ({ page }) => {
    await page.goto('/reports/purchase-summary');
    await expect(page).toHaveURL(/\/reports\/purchase-summary/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('hub card navigates to purchase summary route', async ({ page }) => {
    await page.goto('/reports');
    const purchaseSummaryCard = page.getByTestId('report-card-reports.hub.item.purchase_summary').first();
    await expect(purchaseSummaryCard).toBeVisible({ timeout: 10_000 });
    await purchaseSummaryCard.click();
    await expect(page).toHaveURL(/\/reports\/purchase-summary/);
  });

  test('payment in / out page loads on dedicated route', async ({ page }) => {
    await page.goto('/reports/payment-in-out');
    await expect(page).toHaveURL(/\/reports\/payment-in-out/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('hub card navigates to payment in / out route', async ({ page }) => {
    await page.goto('/reports');
    const paymentCard = page.getByTestId('report-card-reports.hub.item.payment_in_out').first();
    await expect(paymentCard).toBeVisible({ timeout: 10_000 });
    await paymentCard.click();
    await expect(page).toHaveURL(/\/reports\/payment-in-out/);
  });

  test('expense report page loads on dedicated route', async ({ page }) => {
    await page.goto('/reports/expense');
    await expect(page).toHaveURL(/\/reports\/expense/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('hub card navigates to expense report route', async ({ page }) => {
    await page.goto('/reports');
    const expenseCard = page.getByTestId('report-card-reports.hub.item.expense').first();
    await expect(expenseCard).toBeVisible({ timeout: 10_000 });
    await expenseCard.click();
    await expect(page).toHaveURL(/\/reports\/expense/);
  });

  for (const card of liveHubCards) {
    test(`hub card ${card.testId} navigates to its live report`, async ({ page }) => {
      await page.goto('/reports');
      const reportCard = page.getByTestId(card.testId).first();
      await expect(reportCard).toBeVisible({ timeout: 10_000 });
      await reportCard.click();
      await expect(page).toHaveURL(card.route);
    });
  }

  test('reports hub supports Khmer labels after language switch', async ({ page }) => {
    await page.goto('/reports');
    const kmBtn = page
      .locator('.topbar-lang-btn')
      .filter({ hasText: /^KM$/i })
      .or(page.locator('button').filter({ hasText: /^KM$/i }))
      .first();
    if (!await kmBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      test.skip(true, 'Language switcher not present on this build');
      return;
    }
    await kmBtn.click();
    await expect(page.getByText('ការលក់ និងចំណូល').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('report-card-reports.hub.item.sales_summary')).toContainText('សង្ខេបការលក់');
  });

  test('sales detail sub-page loads', async ({ page }) => {
    await page.goto('/reports/sales-detail');
    await expect(page).toHaveURL(/\/reports\/sales-detail/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('shift reports sub-page loads', async ({ page }) => {
    await page.goto('/reports/shifts');
    await expect(page).toHaveURL(/\/reports\/shifts/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('inventory reports sub-page loads', async ({ page }) => {
    await page.goto('/reports/inventory');
    await expect(page).toHaveURL(/\/reports\/inventory/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  for (const report of inventoryReportRoutes) {
    test(`inventory report route renders ${report.kind}`, async ({ page }) => {
      await page.goto(report.route);
      await expect(page).toHaveURL(new RegExp(`${report.route.replace(/\//g, '\\/')}$`));
      await expect(page.getByTestId('inventory-report-template')).toHaveAttribute('data-report-kind', report.kind);
      await expect(page.getByText(report.title).first()).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('inventory-report-summary-cards')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('inventory-report-table')).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('input[type="date"]')).toHaveCount(2);
      await expect(page.locator('button').filter({ hasText: /run|ដំណើរការ/i }).first()).toBeVisible({ timeout: 10_000 });
    });
  }

  test('day-end report sub-page loads', async ({ page }) => {
    await page.goto('/reports/day-end');
    await expect(page).toHaveURL(/\/reports\/day-end/);
    await expect(page.locator('.pos-heading').first()).toBeVisible({ timeout: 10_000 });
  });

  test('profit loss detail sub-page loads', async ({ page }) => {
    await page.goto('/reports/profit-loss-detail');
    await expect(page).toHaveURL(/\/reports\/profit-loss-detail/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });

  test('owner EOD report sub-page loads', async ({ page }) => {
    await page.goto('/reports/owner-eod');
    await expect(page).toHaveURL(/\/reports\/owner-eod/);
    await expect(page.locator('.pos-heading, h1').first()).toBeVisible({ timeout: 10_000 });
  });
});
