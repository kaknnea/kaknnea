import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { pendingChangesGuard } from './core/guards/pending-changes.guard';
import { LoginPageComponent } from './features/auth/login-page.component';
import { PosPageComponent } from './features/pos/pos-page.component';
import { ProductsPageComponent } from './features/products/products-page.component';
import { ProductFormPageComponent } from './features/products/product-form-page.component';
import { InventoryPageComponent } from './features/inventory/inventory-page.component';
import { CustomersPageComponent } from './features/customers/customers-page.component';
import { CustomerFormPageComponent } from './features/customers/customer-form-page.component';
import { CustomerDetailPageComponent } from './features/customers/customer-detail-page.component';
import { InvoicePageComponent } from './features/invoice/invoice-page.component';
import { ShiftsPageComponent } from './features/shifts/shifts-page.component';
import { ReportsPageComponent } from './features/reports/reports-page.component';
import { DetailSaleReportPageComponent } from './features/reports/detail-sale-report-page.component';
import { DayEndPageComponent } from './features/reports/day-end-page.component';
import { InventoryReportsPageComponent } from './features/reports/inventory-reports-page.component';
import { ShiftReportsPageComponent } from './features/reports/shift-reports-page.component';
import { OwnerEodPageComponent } from './features/reports/owner-eod-page.component';
import { SettingsGeneralPageComponent } from './features/settings/settings-general-page.component';
import { SettingsCompanyProfilePageComponent } from './features/settings/settings-company-profile-page.component';
import { SettingsTaxPageComponent } from './features/settings/settings-tax-page.component';
import { SettingsPaymentMethodsPageComponent } from './features/settings/settings-payment-methods-page.component';
import { SettingsPaymentMethodFormPageComponent } from './features/settings/settings-payment-method-form-page.component';
import { SettingsUnitsPageComponent } from './features/settings/settings-units-page.component';
import { SettingsUnitFormPageComponent } from './features/settings/settings-unit-form-page.component';
import { SettingsCurrenciesPageComponent } from './features/settings/settings-currencies-page.component';
import { SettingsCurrencyFormPageComponent } from './features/settings/settings-currency-form-page.component';
import { SettingsPrintersPageComponent } from './features/settings/settings-printers-page.component';
import { SettingsImportExportPageComponent } from './features/settings/settings-import-export-page.component';
import { SettingsPosLayoutPageComponent } from './features/settings/settings-pos-layout-page.component';
import { AppShellComponent } from './core/layout/app-shell.component';
import { SuppliersPageComponent } from './features/suppliers/suppliers-page.component';
import { SupplierDetailPageComponent } from './features/suppliers/supplier-detail-page.component';
import { PurchasesPageComponent } from './features/purchases/purchases-page.component';
import { FinancePageComponent } from './features/finance/finance-page.component';
import { TransfersPageComponent } from './features/transfers/transfers-page.component';
import { StoresPageComponent } from './features/stores/stores-page.component';
import { UsersPageComponent } from './features/users/users-page.component';
import { ModifiersPageComponent } from './features/modifiers/modifiers-page.component';
import { TablesPageComponent } from './features/tables/tables-page.component';
import { ProductionPageComponent } from './features/production/production-page.component';
import { DeliveryNotesPageComponent } from './features/delivery-notes/delivery-notes-page.component';
import { QrMenuPageComponent } from './pos/pages/qr-menu-page.component';
import { CashdrawerPageComponent } from './pos/pages/cashdrawer-page.component';
import { TransactionsPageComponent } from './pos/pages/transactions-page.component';
import { BillsPageComponent } from './pos/pages/bills-page.component';
import { CustomerDisplayPageComponent } from './pos/pages/customer-display-page.component';
import { DashboardPageComponent } from './features/dashboard/dashboard-page.component';
import { HelpPageComponent } from './features/help/help-page.component';
import { SalesOrdersPageComponent } from './features/sales-orders/sales-orders-page.component';
import { SalesOrderFormPageComponent } from './features/sales-orders/sales-order-form-page.component';
import { CompositesPageComponent } from './features/composites/composites-page.component';
import { CategoriesPageComponent } from './features/categories/categories-page.component';
import { PriceListsPageComponent } from './features/price-lists/price-lists-page.component';

export const routes: Routes = [
  { path: 'login', component: LoginPageComponent },
  { path: 'qr-menu', component: QrMenuPageComponent },
  { path: 'customer-display', component: CustomerDisplayPageComponent },
  { path: 'invoice/:id', component: InvoicePageComponent, canActivate: [authGuard] },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardPageComponent },
      { path: 'pos', component: PosPageComponent },
      { path: 'sales-orders', component: SalesOrdersPageComponent },
      { path: 'sales-orders/new', component: SalesOrderFormPageComponent, canDeactivate: [pendingChangesGuard] },
      { path: 'sales-orders/:id/edit', component: SalesOrderFormPageComponent, canDeactivate: [pendingChangesGuard] },
      { path: 'products', component: ProductsPageComponent },
      { path: 'products/new', component: ProductFormPageComponent },
      { path: 'price-lists', component: PriceListsPageComponent },
      { path: 'categories', component: CategoriesPageComponent },
      { path: 'modifiers', component: ModifiersPageComponent },
      { path: 'composites', component: CompositesPageComponent },
      { path: 'inventory', component: InventoryPageComponent },
      { path: 'production', component: ProductionPageComponent },
      { path: 'customers', component: CustomersPageComponent },
      { path: 'customers/new', component: CustomerFormPageComponent },
      { path: 'customers/:id', component: CustomerDetailPageComponent },
      { path: 'shifts', component: ShiftsPageComponent },
      { path: 'reports', component: ReportsPageComponent },
      { path: 'reports/sales-detail', component: DetailSaleReportPageComponent },
      { path: 'reports/day-end', component: DayEndPageComponent },
      { path: 'reports/inventory', component: InventoryReportsPageComponent },
      { path: 'reports/shifts', component: ShiftReportsPageComponent },
      { path: 'reports/owner-eod', component: OwnerEodPageComponent },
      { path: 'settings', redirectTo: 'settings/general', pathMatch: 'full' },
      { path: 'settings/general', component: SettingsGeneralPageComponent },
      { path: 'settings/company-profile', component: SettingsCompanyProfilePageComponent },
      { path: 'settings/tax', component: SettingsTaxPageComponent },
      { path: 'settings/payment-methods', component: SettingsPaymentMethodsPageComponent },
      { path: 'settings/payment-methods/new', component: SettingsPaymentMethodFormPageComponent },
      { path: 'settings/payment-methods/:id/edit', component: SettingsPaymentMethodFormPageComponent },
      { path: 'settings/units', component: SettingsUnitsPageComponent },
      { path: 'settings/units/new', component: SettingsUnitFormPageComponent },
      { path: 'settings/units/:id/edit', component: SettingsUnitFormPageComponent },
      { path: 'settings/currencies', component: SettingsCurrenciesPageComponent },
      { path: 'settings/currencies/new', component: SettingsCurrencyFormPageComponent },
      { path: 'settings/currencies/:id/edit', component: SettingsCurrencyFormPageComponent },
      { path: 'settings/printers', component: SettingsPrintersPageComponent },
      { path: 'settings/pos-layout', component: SettingsPosLayoutPageComponent },
      { path: 'settings/import-export', component: SettingsImportExportPageComponent },
      { path: 'suppliers', component: SuppliersPageComponent },
      { path: 'suppliers/:id', component: SupplierDetailPageComponent },
      { path: 'purchases', component: PurchasesPageComponent },
      { path: 'finance', component: FinancePageComponent },
      { path: 'transfers', component: TransfersPageComponent },
      { path: 'stores', component: StoresPageComponent },
      { path: 'users', component: UsersPageComponent },
      { path: 'tables', component: TablesPageComponent },
      { path: 'cashdrawer', component: CashdrawerPageComponent },
      { path: 'transactions', component: TransactionsPageComponent },
      { path: 'delivery-notes', component: DeliveryNotesPageComponent },
      { path: 'bills', component: BillsPageComponent },
      { path: 'help', component: HelpPageComponent }
    ]
  },
  { path: '**', redirectTo: 'pos' }
];
