import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SaleService } from '../../pos/services/sale.service';
import { ShiftService } from '../../pos/services/shift.service';
import { ProductService } from '../../pos/services/product.service';
import { ApiService } from '../../core/services/api.service';
import { authSignal, hasAuthPermission } from '../../core/auth/auth.store';
import { I18nService } from '../../core/services/i18n.service';
import { catchError, of } from 'rxjs';
import { APP_NAV_ITEMS } from '../../core/navigation/navigation.config';

interface DashboardAction {
  icon: string;
  label: string;
  description: string;
  route: string;
}

interface DashboardDomainShortcut {
  icon: string;
  label: string;
  description: string;
  route: string;
}

interface DashboardSale {
  id?: number;
  invoiceNumber?: string;
  createdAt?: string;
  cashierName?: string;
  customerName?: string;
  grandTotal?: number;
  paymentType?: string;
  paymentMethod?: string;
  status?: string;
  orderMode?: string;
}

interface DashboardProduct {
  id?: number;
  name?: string;
  soldCount?: number;
  sales?: number;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, MetricCardComponent, IconComponent],
  templateUrl: './dashboard-page.component.html',
  styleUrls: ['./dashboard-page.component.css'],
})
export class DashboardPageComponent implements OnInit {
  private readonly saleService = inject(SaleService);
  private readonly shiftService = inject(ShiftService);
  private readonly productService = inject(ProductService);
  private readonly apiService = inject(ApiService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  readonly todaysSales = signal(0);
  readonly todaysTransactions = signal(0);
  readonly totalCustomers = signal(0);
  readonly lowStockItems = signal(0);
  readonly recentSales = signal<DashboardSale[]>([]);
  readonly popularProducts = signal<DashboardProduct[]>([]);
  readonly currentShift = signal<any>(null);
  readonly currentDate = new Date();
  readonly permissionDeniedSections = signal<string[]>([]);
  readonly lang = this.i18n.lang;

  readonly salesChartBars = [42, 58, 36, 71, 64, 83, 55];

  get quickActions(): DashboardAction[] {
    return APP_NAV_ITEMS
      .filter((item) => item.status === 'live' && !!item.path && item.dashboardPriority && this.hasPermission(item.permission))
      .sort((a, b) => (a.dashboardPriority ?? 999) - (b.dashboardPriority ?? 999))
      .slice(0, 8)
      .map((item) => ({
        icon: item.icon,
        label: item.label,
        description: item.description,
        route: item.path!
      }));
  }

  get domainShortcuts(): DashboardDomainShortcut[] {
    return [
      { icon: 'point_of_sale', label: this.t('dashboard.domain.sales.label'), description: this.t('dashboard.domain.sales.description'), route: '/pos' },
      { icon: 'inventory_2', label: this.t('dashboard.domain.items.label'), description: this.t('dashboard.domain.items.description'), route: '/products' },
      { icon: 'warehouse', label: this.t('dashboard.domain.inventory.label'), description: this.t('dashboard.domain.inventory.description'), route: '/inventory' },
      { icon: 'shopping_cart', label: this.t('dashboard.domain.advanced_inventory.label'), description: this.t('dashboard.domain.advanced_inventory.description'), route: '/purchases' },
      { icon: 'groups', label: this.t('dashboard.domain.customers.label'), description: this.t('dashboard.domain.customers.description'), route: '/customers' },
      { icon: 'assessment', label: this.t('dashboard.domain.reports.label'), description: this.t('dashboard.domain.reports.description'), route: '/reports' }
    ].filter((item) => this.canNavigate(item.route));
  }

  ngOnInit(): void {
    this.loadDashboardData();
  }

  navigateTo(route: string): void {
    this.router.navigateByUrl(route);
  }

  private loadDashboardData(): void {
    if (this.hasPermission('CUSTOMER_MANAGE')) {
      this.apiService
        .get('/api/customers')
        .pipe(catchError((error) => this.handleDeniedRequest(error, 'customers', { totalElements: 0 })))
        .subscribe((customers: any) => {
          this.totalCustomers.set(customers?.totalElements ?? customers?.length ?? 0);
        });
    }

    if (this.hasPermission('REPORTS_VIEW')) {
      this.saleService
        .getTodaysSales()
        .pipe(catchError((error) => this.handleDeniedRequest(error, 'sales summary', { total: 0, count: 0 })))
        .subscribe((salesData: any) => {
          this.todaysSales.set(salesData?.total ?? salesData?.grandTotal ?? 0);
          this.todaysTransactions.set(salesData?.count ?? salesData?.transactions ?? 0);
        });
    }

    if (this.hasPermission('POS_SALE')) {
      this.saleService
        .getRecentSales(5)
        .pipe(catchError((error) => this.handleDeniedRequest(error, 'recent sales', { content: [] })))
        .subscribe((sales: any) => {
          this.recentSales.set(this.normalizeCollection<DashboardSale>(sales));
        });
    }

    if (this.hasPermission('PRODUCT_MANAGE')) {
      this.productService
        .getPopularProducts(5)
        .pipe(catchError((error) => this.handleDeniedRequest(error, 'popular products', [])))
        .subscribe((products: any) => {
          this.popularProducts.set(this.normalizeCollection<DashboardProduct>(products));
        });

      this.productService
        .getLowStockItems()
        .pipe(catchError((error) => this.handleDeniedRequest(error, 'stock insights', [])))
        .subscribe((items: any) => {
          this.lowStockItems.set(Array.isArray(items) ? items.length : 0);
        });
    }

    if (this.hasPermission('SHIFT_MANAGE')) {
      this.shiftService
        .getCurrentShift()
        .pipe(catchError((error) => this.handleDeniedRequest(error, 'shift status', null)))
        .subscribe((shift: any) => {
          this.currentShift.set(shift);
        });
    }
  }

  private handleDeniedRequest<T>(error: any, section: string, fallback: T) {
    if (error?.status === 403) {
      this.permissionDeniedSections.update((sections) =>
        sections.includes(section) ? sections : [...sections, section]
      );
    }
    return of(fallback);
  }

  private normalizeCollection<T>(response: any): T[] {
    if (Array.isArray(response)) {
      return response;
    }
    if (Array.isArray(response?.content)) {
      return response.content;
    }
    return [];
  }

  getCurrentUserName(): string {
    const user = authSignal();
    return user?.user?.fullName || user?.user?.email || this.t('dashboard.fallback_operator');
  }

  hasPermission(permission?: string): boolean {
    return hasAuthPermission(permission);
  }

  canNavigate(route: string): boolean {
    const item = APP_NAV_ITEMS.find((navItem) => navItem.path === route);
    return item ? this.hasPermission(item.permission) : true;
  }

  hasPermissionWarnings(): boolean {
    return this.permissionDeniedSections().length > 0;
  }

  getGreetingMessage(): string {
    const hour = new Date().getHours();
    if (hour < 12) return this.t('dashboard.greeting.morning');
    if (hour < 17) return this.t('dashboard.greeting.afternoon');
    return this.t('dashboard.greeting.evening');
  }

  getOrdersTrendValue(): string {
    return this.todaysTransactions() > 0 ? this.t('dashboard.trend.live_volume') : this.t('dashboard.trend.no_activity');
  }

  getCustomerTrendValue(): string {
    return this.totalCustomers() > 0 ? this.t('dashboard.trend.profiles_synced') : this.t('dashboard.trend.no_customers');
  }

  getSalesTrendValue(): string {
    return this.todaysSales() > 0 ? this.t('dashboard.trend.revenue_coming_in') : this.t('dashboard.trend.awaiting_first_sale');
  }

  getShiftStatusClass(): string {
    return this.currentShift()?.status === 'OPEN' ? 'status-active' : 'status-inactive';
  }

  getShiftStatusText(): string {
    const status = this.currentShift()?.status;
    if (status === 'OPEN') return this.t('dashboard.shift.active');
    if (status === 'CLOSED') return this.t('dashboard.shift.closed');
    if (status === 'PENDING_APPROVAL') return this.t('dashboard.shift.awaiting_approval');
    return this.t('dashboard.shift.no_open_shift');
  }

  getShiftDuration(): string {
    const openedAt = this.currentShift()?.openedAt;
    if (!openedAt) return '0h 0m';

    const opened = new Date(openedAt).getTime();
    const elapsedMs = Math.max(Date.now() - opened, 0);
    const hours = Math.floor(elapsedMs / (1000 * 60 * 60));
    const minutes = Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60));

    return `${hours}h ${minutes}m`;
  }

  getExpectedCash(): number {
    const shift = this.currentShift();
    if (!shift) return 0;
    return (shift.expectedCash ?? shift.openingCash ?? 0) + (shift.salesTotal ?? 0);
  }

  getSaleTypeIcon(sale: DashboardSale): string {
    switch (sale.orderMode) {
      case 'DINE_IN':
        return 'restaurant';
      case 'TAKEAWAY':
        return 'shopping_bag';
      case 'DELIVERY':
        return 'local_shipping';
      default:
        return 'receipt_long';
    }
  }

  getOrderModeText(mode?: string): string {
    switch (mode) {
      case 'DINE_IN':
        return this.t('dashboard.order_mode.dine_in');
      case 'TAKEAWAY':
        return this.t('dashboard.order_mode.takeaway');
      case 'DELIVERY':
        return this.t('dashboard.order_mode.delivery');
      default:
        return this.t('dashboard.order_mode.counter_sale');
    }
  }

  getSaleReference(sale: DashboardSale): string {
    return sale.invoiceNumber || `#${sale.id ?? this.t('dashboard.draft')}`;
  }

  getSaleStatusClass(status?: string): string {
    switch ((status || '').toLowerCase()) {
      case 'completed':
      case 'paid':
        return 'completed';
      case 'pending':
        return 'pending';
      case 'cancelled':
      case 'voided':
        return 'cancelled';
      default:
        return 'default';
    }
  }

  getProductInitial(product: DashboardProduct): string {
    return (product.name || '?').trim().charAt(0).toUpperCase();
  }

  getProductSales(product: DashboardProduct): number {
    return product.soldCount ?? product.sales ?? 0;
  }

  isTrending(product: DashboardProduct): boolean {
    return this.getProductSales(product) >= 10;
  }

  formatCurrency(value: number | null | undefined): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value ?? 0);
  }

  formatDate(value?: string): string {
    if (!value) return this.t('dashboard.today');
    return new Intl.DateTimeFormat(this.lang() === 'km' ? 'km-KH' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(value));
  }

  t(key: string): string {
    return this.i18n.t(key);
  }

  trackByProductId(_: number, product: DashboardProduct): number | string {
    return product.id ?? product.name ?? _;
  }

  trackBySaleId(_: number, sale: DashboardSale): number | string {
    return sale.id ?? sale.invoiceNumber ?? _;
  }
}
