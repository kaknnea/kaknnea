import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginPageComponent } from './features/auth/login-page.component';
import { PosPageComponent } from './features/pos/pos-page.component';
import { ProductsPageComponent } from './features/products/products-page.component';
import { InventoryPageComponent } from './features/inventory/inventory-page.component';
import { CustomersPageComponent } from './features/customers/customers-page.component';
import { CustomerDetailPageComponent } from './features/customers/customer-detail-page.component';
import { InvoicePageComponent } from './features/invoice/invoice-page.component';
import { ShiftsPageComponent } from './features/shifts/shifts-page.component';
import { ReportsPageComponent } from './features/reports/reports-page.component';
import { DayEndPageComponent } from './features/reports/day-end-page.component';
import { InventoryReportsPageComponent } from './features/reports/inventory-reports-page.component';
import { ShiftReportsPageComponent } from './features/reports/shift-reports-page.component';
import { OwnerEodPageComponent } from './features/reports/owner-eod-page.component';
import { SettingsPageComponent } from './features/settings/settings-page.component';
import { AppShellComponent } from './core/layout/app-shell.component';
import { SuppliersPageComponent } from './features/suppliers/suppliers-page.component';
import { PurchasesPageComponent } from './features/purchases/purchases-page.component';
import { TransfersPageComponent } from './features/transfers/transfers-page.component';
import { StoresPageComponent } from './features/stores/stores-page.component';
import { UsersPageComponent } from './features/users/users-page.component';
import { ModifiersPageComponent } from './features/modifiers/modifiers-page.component';
import { TablesPageComponent } from './features/tables/tables-page.component';
import { QrMenuPageComponent } from './pos/pages/qr-menu-page.component';
import { CashdrawerPageComponent } from './pos/pages/cashdrawer-page.component';
import { TransactionsPageComponent } from './pos/pages/transactions-page.component';
import { BillsPageComponent } from './pos/pages/bills-page.component';
import { CustomerDisplayPageComponent } from './pos/pages/customer-display-page.component';
import { DashboardPageComponent } from './features/dashboard/dashboard-page.component';

export const routes: Routes = [
  { path: 'login', component: LoginPageComponent },
  { path: 'qr-menu', component: QrMenuPageComponent },
  { path: 'customer-display', component: CustomerDisplayPageComponent },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardPageComponent },
      { path: 'pos', component: PosPageComponent },
      { path: 'products', component: ProductsPageComponent },
      { path: 'modifiers', component: ModifiersPageComponent },
      { path: 'inventory', component: InventoryPageComponent },
      { path: 'customers', component: CustomersPageComponent },
      { path: 'customers/:id', component: CustomerDetailPageComponent },
      { path: 'shifts', component: ShiftsPageComponent },
      { path: 'reports', component: ReportsPageComponent },
      { path: 'reports/day-end', component: DayEndPageComponent },
      { path: 'reports/inventory', component: InventoryReportsPageComponent },
      { path: 'reports/shifts', component: ShiftReportsPageComponent },
      { path: 'reports/owner-eod', component: OwnerEodPageComponent },
      { path: 'settings', component: SettingsPageComponent },
      { path: 'suppliers', component: SuppliersPageComponent },
      { path: 'purchases', component: PurchasesPageComponent },
      { path: 'transfers', component: TransfersPageComponent },
      { path: 'stores', component: StoresPageComponent },
      { path: 'users', component: UsersPageComponent },
      { path: 'tables', component: TablesPageComponent },
      { path: 'cashdrawer', component: CashdrawerPageComponent },
      { path: 'transactions', component: TransactionsPageComponent },
      { path: 'bills', component: BillsPageComponent },
      { path: 'invoice/:id', component: InvoicePageComponent }
    ]
  },
  { path: '**', redirectTo: 'pos' }
];
