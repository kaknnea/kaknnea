import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { systemAdminGuard } from './core/guards/system-admin.guard';
import { pendingChangesGuard } from './core/guards/pending-changes.guard';
import { AppShellComponent } from './core/layout/app-shell.component';

const LoginPageComponent = () => import('./features/auth/login-page.component').then(m => m.LoginPageComponent);
const PosPageComponent = () => import('./features/pos/pos-page.component').then(m => m.PosPageComponent);
const ProductsPageComponent = () => import('./features/products/products-page.component').then(m => m.ProductsPageComponent);
const ProductDetailPageComponent = () => import('./features/products/product-detail-page.component').then(m => m.ProductDetailPageComponent);
const ProductFormPageComponent = () => import('./features/products/product-form-page.component').then(m => m.ProductFormPageComponent);
const InventoryPageComponent = () => import('./features/inventory/inventory-page.component').then(m => m.InventoryPageComponent);
const CustomersPageComponent = () => import('./features/customers/customers-page.component').then(m => m.CustomersPageComponent);
const CustomerFormPageComponent = () => import('./features/customers/customer-form-page.component').then(m => m.CustomerFormPageComponent);
const CustomerDetailPageComponent = () => import('./features/customers/customer-detail-page.component').then(m => m.CustomerDetailPageComponent);
const InvoicePageComponent = () => import('./features/invoice/invoice-page.component').then(m => m.InvoicePageComponent);
const ShiftsPageComponent = () => import('./features/shifts/shifts-page.component').then(m => m.ShiftsPageComponent);
const ReportsHubPageComponent = () => import('./features/reports/reports-hub-page.component').then(m => m.ReportsHubPageComponent);
const PaymentInOutReportPageComponent = () => import('./features/reports/payment-in-out-report-page.component').then(m => m.PaymentInOutReportPageComponent);
const ExpenseReportPageComponent = () => import('./features/reports/expense-report-page.component').then(m => m.ExpenseReportPageComponent);
const DetailSaleReportPageComponent = () => import('./features/reports/detail-sale-report-page.component').then(m => m.DetailSaleReportPageComponent);
const DayEndPageComponent = () => import('./features/reports/day-end-page.component').then(m => m.DayEndPageComponent);
const InventoryReportsPageComponent = () => import('./features/reports/inventory-reports-page.component').then(m => m.InventoryReportsPageComponent);
const ShiftReportsPageComponent = () => import('./features/reports/shift-reports-page.component').then(m => m.ShiftReportsPageComponent);
const OwnerEodPageComponent = () => import('./features/reports/owner-eod-page.component').then(m => m.OwnerEodPageComponent);
const ProfitLossReportPageComponent = () => import('./features/reports/profit-loss-report-page.component').then(m => m.ProfitLossReportPageComponent);
const BusinessReportPageComponent = () => import('./features/reports/business-report-page.component').then(m => m.BusinessReportPageComponent);
const CustomerStatementReportPageComponent = () => import('./features/reports/customer-statement-report-page.component').then(m => m.CustomerStatementReportPageComponent);
const SettingsGeneralPageComponent = () => import('./features/settings/settings-general-page.component').then(m => m.SettingsGeneralPageComponent);
const SettingsCompanyProfilePageComponent = () => import('./features/settings/settings-company-profile-page.component').then(m => m.SettingsCompanyProfilePageComponent);
const SettingsTaxPageComponent = () => import('./features/settings/settings-tax-page.component').then(m => m.SettingsTaxPageComponent);
const SettingsPaymentMethodsPageComponent = () => import('./features/settings/settings-payment-methods-page.component').then(m => m.SettingsPaymentMethodsPageComponent);
const SettingsPaymentMethodFormPageComponent = () => import('./features/settings/settings-payment-method-form-page.component').then(m => m.SettingsPaymentMethodFormPageComponent);
const SettingsUnitsPageComponent = () => import('./features/settings/settings-units-page.component').then(m => m.SettingsUnitsPageComponent);
const SettingsUnitFormPageComponent = () => import('./features/settings/settings-unit-form-page.component').then(m => m.SettingsUnitFormPageComponent);
const SettingsCurrenciesPageComponent = () => import('./features/settings/settings-currencies-page.component').then(m => m.SettingsCurrenciesPageComponent);
const SettingsCurrencyFormPageComponent = () => import('./features/settings/settings-currency-form-page.component').then(m => m.SettingsCurrencyFormPageComponent);
const SettingsPrintersPageComponent = () => import('./features/settings/settings-printers-page.component').then(m => m.SettingsPrintersPageComponent);
const SettingsImportExportPageComponent = () => import('./features/settings/settings-import-export-page.component').then(m => m.SettingsImportExportPageComponent);
const SettingsPosLayoutPageComponent = () => import('./features/settings/settings-pos-layout-page.component').then(m => m.SettingsPosLayoutPageComponent);
const SettingsPageComponent = () => import('./features/settings/settings-page.component').then(m => m.SettingsPageComponent);
const SuppliersPageComponent = () => import('./features/suppliers/suppliers-page.component').then(m => m.SuppliersPageComponent);
const SupplierDetailPageComponent = () => import('./features/suppliers/supplier-detail-page.component').then(m => m.SupplierDetailPageComponent);
const PurchasesPageComponent = () => import('./features/purchases/purchases-page.component').then(m => m.PurchasesPageComponent);
const SupplierBillEntryPageComponent = () => import('./features/purchases/supplier-bill-entry-page.component').then(m => m.SupplierBillEntryPageComponent);
const FinancePageComponent = () => import('./features/finance/finance-page.component').then(m => m.FinancePageComponent);
const TransfersPageComponent = () => import('./features/transfers/transfers-page.component').then(m => m.TransfersPageComponent);
const StoresPageComponent = () => import('./features/stores/stores-page.component').then(m => m.StoresPageComponent);
const UsersPageComponent = () => import('./features/users/users-page.component').then(m => m.UsersPageComponent);
const ModifiersPageComponent = () => import('./features/modifiers/modifiers-page.component').then(m => m.ModifiersPageComponent);
const TablesPageComponent = () => import('./features/tables/tables-page.component').then(m => m.TablesPageComponent);
const ProductionPageComponent = () => import('./features/production/production-page.component').then(m => m.ProductionPageComponent);
const DeliveryNotesPageComponent = () => import('./features/delivery-notes/delivery-notes-page.component').then(m => m.DeliveryNotesPageComponent);
const QrMenuPageComponent = () => import('./pos/pages/qr-menu-page.component').then(m => m.QrMenuPageComponent);
const CashdrawerPageComponent = () => import('./pos/pages/cashdrawer-page.component').then(m => m.CashdrawerPageComponent);
const TransactionsPageComponent = () => import('./pos/pages/transactions-page.component').then(m => m.TransactionsPageComponent);
const BillsPageComponent = () => import('./pos/pages/bills-page.component').then(m => m.BillsPageComponent);
const CustomerDisplayPageComponent = () => import('./pos/pages/customer-display-page.component').then(m => m.CustomerDisplayPageComponent);
const DashboardPageComponent = () => import('./features/dashboard/dashboard-page.component').then(m => m.DashboardPageComponent);
const HelpPageComponent = () => import('./features/help/help-page.component').then(m => m.HelpPageComponent);
const SalesOrdersPageComponent = () => import('./features/sales-orders/sales-orders-page.component').then(m => m.SalesOrdersPageComponent);
const SalesOrderFormPageComponent = () => import('./features/sales-orders/sales-order-form-page.component').then(m => m.SalesOrderFormPageComponent);
const SalesReceiptFormPageComponent = () => import('./features/sales-orders/sales-receipt-form-page.component').then(m => m.SalesReceiptFormPageComponent);
const ReceivePaymentPageComponent = () => import('./features/sales-payments/receive-payment-page.component').then(m => m.ReceivePaymentPageComponent);
const CompositesPageComponent = () => import('./features/composites/composites-page.component').then(m => m.CompositesPageComponent);
const CategoriesPageComponent = () => import('./features/categories/categories-page.component').then(m => m.CategoriesPageComponent);
const PriceListsPageComponent = () => import('./features/price-lists/price-lists-page.component').then(m => m.PriceListsPageComponent);
const ExpensesPageComponent = () => import('./features/expenses/expenses-page.component').then(m => m.ExpensesPageComponent);
const OtherIncomePageComponent = () => import('./features/other-income/other-income-page.component').then(m => m.OtherIncomePageComponent);
const EmployeesPageComponent = () => import('./features/employees/employees-page.component').then(m => m.EmployeesPageComponent);
const EmployeeDetailPageComponent = () => import('./features/employees/employee-detail-page.component').then(m => m.EmployeeDetailPageComponent);
const EmployeeFormPageComponent = () => import('./features/employees/employee-form-page.component').then(m => m.EmployeeFormPageComponent);
const EmployeeExpensesPageComponent = () => import('./features/employees/employee-expenses-page.component').then(m => m.EmployeeExpensesPageComponent);
const EmployeeAdvancesPageComponent = () => import('./features/employees/employee-advances-page.component').then(m => m.EmployeeAdvancesPageComponent);
const EmployeeAdvanceFormPageComponent = () => import('./features/employees/employee-advance-form-page.component').then(m => m.EmployeeAdvanceFormPageComponent);
const PayrollPageComponent = () => import('./features/employees/payroll-page.component').then(m => m.PayrollPageComponent);
const PayrollDetailPageComponent = () => import('./features/employees/payroll-detail-page.component').then(m => m.PayrollDetailPageComponent);
const PayrollFormPageComponent = () => import('./features/employees/payroll-form-page.component').then(m => m.PayrollFormPageComponent);
const RecurringInvoicesPageComponent = () => import('./features/recurring-invoices/recurring-invoices-page.component').then(m => m.RecurringInvoicesPageComponent);
const EstimateFormPageComponent = () => import('./features/sales-orders/sales-order-form-page.component').then(m => m.SalesOrderFormPageComponent);

export const routes: Routes = [
  { path: 'login', loadComponent: LoginPageComponent },
  { path: 'qr-menu', loadComponent: QrMenuPageComponent },
  { path: 'customer-display', loadComponent: CustomerDisplayPageComponent },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', loadComponent: DashboardPageComponent },
      { path: 'pos', loadComponent: PosPageComponent, data: { preload: true, preloadDelay: 900 } },
      { path: 'sales-orders', loadComponent: SalesOrdersPageComponent, data: { preload: true, preloadDelay: 1200 } },
      { path: 'sales-orders/new', loadComponent: SalesOrderFormPageComponent, canDeactivate: [pendingChangesGuard] },
      { path: 'sales-orders/:id/edit', loadComponent: SalesOrderFormPageComponent, canDeactivate: [pendingChangesGuard] },
      { path: 'sales-receipts', loadComponent: SalesOrdersPageComponent, data: { listMode: 'receipts', preload: true, preloadDelay: 1200 } },
      { path: 'sales-receipts/new', loadComponent: SalesReceiptFormPageComponent },
      { path: 'sales-invoices', loadComponent: SalesOrdersPageComponent, data: { listMode: 'invoices', preload: true, preloadDelay: 1200 } },
      { path: 'sales-invoices/new', loadComponent: SalesOrderFormPageComponent, canDeactivate: [pendingChangesGuard] },
      { path: 'sales-invoices/:id/edit', loadComponent: SalesOrderFormPageComponent, canDeactivate: [pendingChangesGuard] },
      { path: 'sales-invoice-transactions', loadComponent: TransactionsPageComponent, data: { transactionType: 'invoice' } },
      { path: 'sales-payments', loadComponent: TransactionsPageComponent, data: { transactionType: 'payment' } },
      { path: 'sales-payments/new', loadComponent: ReceivePaymentPageComponent },
      { path: 'sales-refunds', loadComponent: TransactionsPageComponent, data: { transactionType: 'refund' } },
      { path: 'sales-transactions', loadComponent: TransactionsPageComponent, data: { transactionType: 'all' } },
      { path: 'products', loadComponent: ProductsPageComponent, data: { preload: true, preloadDelay: 1800 } },
      { path: 'products/new', loadComponent: ProductFormPageComponent },
      { path: 'products/:id/edit', loadComponent: ProductFormPageComponent },
      { path: 'products/:id', loadComponent: ProductDetailPageComponent },
      { path: 'price-lists', loadComponent: PriceListsPageComponent },
      { path: 'categories', loadComponent: CategoriesPageComponent },
      { path: 'modifiers', loadComponent: ModifiersPageComponent },
      { path: 'composites', loadComponent: CompositesPageComponent },
      { path: 'inventory/stock-levels', loadComponent: InventoryPageComponent },
      { path: 'inventory/stock-adjustments/new', loadComponent: InventoryPageComponent },
      { path: 'inventory/stock-adjustments', loadComponent: InventoryPageComponent },
      { path: 'inventory/count', loadComponent: InventoryPageComponent },
      { path: 'inventory/history', loadComponent: InventoryPageComponent },
      { path: 'inventory', loadComponent: InventoryPageComponent },
      { path: 'production', loadComponent: ProductionPageComponent },
      { path: 'customers', loadComponent: CustomersPageComponent, data: { preload: true, preloadDelay: 1800 } },
      { path: 'customers/new', loadComponent: CustomerFormPageComponent },
      { path: 'customers/:id/edit', loadComponent: CustomerFormPageComponent },
      { path: 'customers/:id', loadComponent: CustomerDetailPageComponent },
      { path: 'shifts', loadComponent: ShiftsPageComponent },
      { path: 'reports', loadComponent: ReportsHubPageComponent, data: { preload: true, preloadDelay: 2400 } },
      { path: 'reports/sales-summary', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-summary' } },
      { path: 'reports/daily-sales', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-summary' } },
      { path: 'reports/sales-by-product', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-product' } },
      { path: 'reports/sales-by-customer', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-customer' } },
      { path: 'reports/customer-sales', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-sales' } },
      { path: 'reports/sales-by-category', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-category' } },
      { path: 'reports/sales-by-salesperson', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-salesperson' } },
      { path: 'reports/discount-report', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-discount' } },
      { path: 'reports/tax-vat-report', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-tax' } },
      { path: 'reports/sales-trends', loadComponent: BusinessReportPageComponent, data: { reportKind: 'sales-trends' } },
      { path: 'reports/customer-return', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-return' } },
      { path: 'reports/customer-activity', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-activity' } },
      { path: 'reports/customer-profitability', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-profitability' } },
      { path: 'reports/customer-credit-limit', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-credit-limit' } },
      { path: 'reports/customer-sales-trend', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-sales-trend' } },
      { path: 'reports/inactive-customers', loadComponent: BusinessReportPageComponent, data: { reportKind: 'inactive-customers' } },
      { path: 'reports/customer-geographic', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-geographic' } },
      { path: 'reports/customer-outstanding', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-outstanding' } },
      { path: 'reports/customer-aging', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-aging' } },
      { path: 'reports/customer-collection', loadComponent: BusinessReportPageComponent, data: { reportKind: 'customer-collection' } },
      { path: 'reports/customer-statement', loadComponent: CustomerStatementReportPageComponent },
      { path: 'reports/top-customers', loadComponent: BusinessReportPageComponent, data: { reportKind: 'top-customers' } },
      { path: 'reports/purchase-summary', loadComponent: BusinessReportPageComponent, data: { reportKind: 'purchase-summary' } },
      { path: 'reports/vendor-list', loadComponent: BusinessReportPageComponent, data: { reportKind: 'vendor-list' } },
      { path: 'reports/purchases-by-vendor', loadComponent: BusinessReportPageComponent, data: { reportKind: 'purchase-vendor' } },
      { path: 'reports/purchases-by-product', loadComponent: BusinessReportPageComponent, data: { reportKind: 'purchase-product' } },
      { path: 'reports/vendor-outstanding', loadComponent: BusinessReportPageComponent, data: { reportKind: 'vendor-outstanding' } },
      { path: 'reports/vendor-aging', loadComponent: BusinessReportPageComponent, data: { reportKind: 'vendor-aging' } },
      { path: 'reports/top-vendors', loadComponent: BusinessReportPageComponent, data: { reportKind: 'top-vendors' } },
      { path: 'reports/payment-in-out', loadComponent: PaymentInOutReportPageComponent },
      { path: 'reports/payment-report', loadComponent: BusinessReportPageComponent, data: { reportKind: 'payment' } },
      { path: 'reports/expense', loadComponent: ExpenseReportPageComponent },
      { path: 'reports/sales-detail', loadComponent: DetailSaleReportPageComponent },
      { path: 'reports/profit-loss', loadComponent: BusinessReportPageComponent, data: { reportKind: 'profit-loss' } },
      { path: 'reports/profit-loss-detail', loadComponent: ProfitLossReportPageComponent },
      { path: 'reports/audit-trail', loadComponent: BusinessReportPageComponent, data: { reportKind: 'audit-trail' } },
      { path: 'reports/activity-log', loadComponent: BusinessReportPageComponent, data: { reportKind: 'activity-log' } },
      { path: 'reports/stock-adjustment-report', loadComponent: BusinessReportPageComponent, data: { reportKind: 'stock-adjustment-report' } },
      { path: 'reports/stock-count-variance', loadComponent: BusinessReportPageComponent, data: { reportKind: 'stock-count-variance' } },
      { path: 'reports/price-change-audit', loadComponent: BusinessReportPageComponent, data: { reportKind: 'price-change-audit' } },
      { path: 'reports/user-permission-change', loadComponent: BusinessReportPageComponent, data: { reportKind: 'user-permission-change' } },
      { path: 'reports/deleted-transactions', loadComponent: BusinessReportPageComponent, data: { reportKind: 'deleted-transactions' } },
      { path: 'reports/login-history', loadComponent: BusinessReportPageComponent, data: { reportKind: 'login-history' } },
      { path: 'reports/cash-adjustment', loadComponent: BusinessReportPageComponent, data: { reportKind: 'cash-adjustment' } },
      { path: 'reports/financial-adjustment', loadComponent: BusinessReportPageComponent, data: { reportKind: 'financial-adjustment' } },
      { path: 'reports/approval-history', loadComponent: BusinessReportPageComponent, data: { reportKind: 'approval-history' } },
      { path: 'reports/device-session-log', loadComponent: BusinessReportPageComponent, data: { reportKind: 'device-session-log' } },
      { path: 'reports/api-integration-log', loadComponent: BusinessReportPageComponent, data: { reportKind: 'api-integration-log' } },
      { path: 'reports/error-log', loadComponent: BusinessReportPageComponent, data: { reportKind: 'error-log' } },
      { path: 'reports/data-change-history', loadComponent: BusinessReportPageComponent, data: { reportKind: 'data-change-history' } },
      { path: 'reports/employee-master', loadComponent: BusinessReportPageComponent, data: { reportKind: 'employee-master' } },
      { path: 'reports/headcount', loadComponent: BusinessReportPageComponent, data: { reportKind: 'headcount' } },
      { path: 'reports/department-salary-cost', loadComponent: BusinessReportPageComponent, data: { reportKind: 'department-salary-cost' } },
      { path: 'reports/employee-loan', loadComponent: BusinessReportPageComponent, data: { reportKind: 'employee-loan' } },
      { path: 'reports/employee-expense', loadComponent: BusinessReportPageComponent, data: { reportKind: 'employee-expense' } },
      { path: 'reports/employee-attendance', loadComponent: BusinessReportPageComponent, data: { reportKind: 'employee-attendance' } },
      { path: 'reports/employee-turnover', loadComponent: BusinessReportPageComponent, data: { reportKind: 'employee-turnover' } },
      { path: 'reports/late-early-leave', loadComponent: BusinessReportPageComponent, data: { reportKind: 'late-early-leave' } },
      { path: 'reports/leave-report', loadComponent: BusinessReportPageComponent, data: { reportKind: 'leave-report' } },
      { path: 'reports/day-end', loadComponent: DayEndPageComponent },
      { path: 'reports/inventory', loadComponent: InventoryReportsPageComponent },
      { path: 'reports/stock-summary', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'summary' } },
      { path: 'reports/inventory-valuation', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'valuation' } },
      { path: 'reports/stock-movement', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'movement' } },
      { path: 'reports/low-stock', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'low-stock' } },
      { path: 'reports/out-of-stock', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'out-of-stock' } },
      { path: 'reports/fast-slow-moving', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'fast-slow' } },
      { path: 'reports/inventory-variance', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'variance' } },
      { path: 'reports/warehouse-transfer', loadComponent: InventoryReportsPageComponent, data: { reportKind: 'transfer' } },
      { path: 'reports/shifts', loadComponent: ShiftReportsPageComponent },
      { path: 'reports/owner-eod', loadComponent: OwnerEodPageComponent },
      {
        path: 'settings',
        loadComponent: SettingsPageComponent,
        canActivate: [systemAdminGuard],
        children: [
          { path: '', redirectTo: 'general', pathMatch: 'full' },
          { path: 'general', loadComponent: SettingsGeneralPageComponent },
          { path: 'company-profile', loadComponent: SettingsCompanyProfilePageComponent },
          { path: 'tax', loadComponent: SettingsTaxPageComponent },
          { path: 'payment-methods', loadComponent: SettingsPaymentMethodsPageComponent },
          { path: 'payment-methods/new', loadComponent: SettingsPaymentMethodFormPageComponent },
          { path: 'payment-methods/:id/edit', loadComponent: SettingsPaymentMethodFormPageComponent },
          { path: 'units', loadComponent: SettingsUnitsPageComponent },
          { path: 'units/new', loadComponent: SettingsUnitFormPageComponent },
          { path: 'units/:id/edit', loadComponent: SettingsUnitFormPageComponent },
          { path: 'currencies', loadComponent: SettingsCurrenciesPageComponent },
          { path: 'currencies/new', loadComponent: SettingsCurrencyFormPageComponent },
          { path: 'currencies/:id/edit', loadComponent: SettingsCurrencyFormPageComponent },
          { path: 'printers', loadComponent: SettingsPrintersPageComponent },
          { path: 'pos-layout', loadComponent: SettingsPosLayoutPageComponent },
          { path: 'import-export', loadComponent: SettingsImportExportPageComponent },
        ]
      },
      { path: 'suppliers', loadComponent: SuppliersPageComponent, data: { preload: true, preloadDelay: 2200 } },
      { path: 'suppliers/:id', loadComponent: SupplierDetailPageComponent },
      { path: 'purchases/rfqs', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'RFQ' } },
      { path: 'purchases/orders/new', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'PO', purchaseEntry: true } },
      { path: 'purchases/orders/:id/edit', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'PO', purchaseEntry: true } },
      { path: 'purchases/orders', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'PO' } },
      { path: 'purchases/receipts', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'GRN' } },
      { path: 'purchases/bills/new', loadComponent: SupplierBillEntryPageComponent },
      { path: 'purchases/bills/:id/edit', loadComponent: SupplierBillEntryPageComponent },
      { path: 'purchases/bills', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'INVOICE' } },
      { path: 'purchases/payments/new', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'PAYMENT', purchaseEntry: true } },
      { path: 'purchases/payments/:id/edit', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'PAYMENT', purchaseEntry: true } },
      { path: 'purchases/payments', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'PAYMENT' } },
      { path: 'purchases/returns', loadComponent: PurchasesPageComponent, data: { purchaseTab: 'RETURN' } },
      { path: 'purchases', loadComponent: PurchasesPageComponent },
      { path: 'finance', loadComponent: FinancePageComponent },
      { path: 'employees', loadComponent: EmployeesPageComponent, data: { preload: true, preloadDelay: 2600 } },
      { path: 'employees/new', loadComponent: EmployeeFormPageComponent },
      { path: 'employees/:id/edit', loadComponent: EmployeeFormPageComponent },
      { path: 'employees/:id', loadComponent: EmployeeDetailPageComponent },
      { path: 'employee-expenses', loadComponent: EmployeeExpensesPageComponent },
      { path: 'employee-advances', loadComponent: EmployeeAdvancesPageComponent },
      { path: 'employee-advances/new', loadComponent: EmployeeAdvanceFormPageComponent },
      { path: 'employee-advances/:id/edit', loadComponent: EmployeeAdvanceFormPageComponent },
      { path: 'payroll', loadComponent: PayrollPageComponent },
      { path: 'payroll/new', loadComponent: PayrollFormPageComponent },
      { path: 'payroll/:id', loadComponent: PayrollDetailPageComponent },
      { path: 'transfers', loadComponent: TransfersPageComponent },
      { path: 'stores', loadComponent: StoresPageComponent, canActivate: [systemAdminGuard] },
      { path: 'users', loadComponent: UsersPageComponent, canActivate: [systemAdminGuard] },
      { path: 'tables', loadComponent: TablesPageComponent, canActivate: [systemAdminGuard] },
      { path: 'cashdrawer', loadComponent: CashdrawerPageComponent },
      { path: 'salehistory', loadComponent: TransactionsPageComponent },
      { path: 'delivery-notes', loadComponent: DeliveryNotesPageComponent },
      { path: 'expenses', loadComponent: ExpensesPageComponent },
      { path: 'other-income', loadComponent: OtherIncomePageComponent },
      { path: 'draftsale', loadComponent: BillsPageComponent },
      { path: 'recurring-invoices', loadComponent: RecurringInvoicesPageComponent },
      { path: 'estimates', loadComponent: SalesOrdersPageComponent, data: { listMode: 'ESTIMATES' } },
      { path: 'estimates/new', loadComponent: EstimateFormPageComponent, data: { formMode: 'estimate' } },
      { path: 'estimates/:id/edit', loadComponent: EstimateFormPageComponent, data: { formMode: 'estimate' } },
      { path: 'help', loadComponent: HelpPageComponent }
    ]
  },
  { path: 'invoice/:id', loadComponent: InvoicePageComponent, canActivate: [authGuard] },
  { path: 'estimates/:id/preview', loadComponent: InvoicePageComponent, canActivate: [authGuard] },
  { path: 'sales-receipts/:id', loadComponent: InvoicePageComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: 'dashboard' }
];
