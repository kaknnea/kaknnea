import { Component, OnInit, WritableSignal, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SaleService } from '../../pos/services/sale.service';
import { ShiftService } from '../../pos/services/shift.service';
import { ProductService } from '../../pos/services/product.service';
import { ApiService } from '../../core/services/api.service';
import { authSignal, hasAuthPermission } from '../../core/auth/auth.store';
import { I18nService } from '../../core/services/i18n.service';
import { CurrencyService } from '../../core/services/currency.service';
import { formatCurrency } from '../../core/utils/currency.util';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, MetricCardComponent, IconComponent],
  templateUrl: './dashboard-page.component.html',
  styleUrls: ['./dashboard-page.component.css'],
})
export class DashboardPageComponent implements OnInit {
  private readonly saleService    = inject(SaleService);
  private readonly shiftService   = inject(ShiftService);
  private readonly productService = inject(ProductService);
  private readonly apiService     = inject(ApiService);
  private readonly router         = inject(Router);
  private readonly i18n           = inject(I18nService);
  private readonly currency       = inject(CurrencyService);

  // ── Metrics ──────────────────────────────────────────────────────────
  readonly todaysSales         = signal(0);
  readonly todaysTransactions  = signal(0);
  readonly totalCustomers      = signal(0);
  readonly lowStockItems       = signal(0);
  readonly currentShift        = signal<any>(null);
  readonly currentDate         = new Date();
  readonly permissionDeniedSections = signal<string[]>([]);
  readonly lang                = this.i18n.lang;

  // ── Date range ───────────────────────────────────────────────────────
  dateFrom = signal(this.firstOfMonth());
  dateTo   = signal(this.today());

  // ── Table data ───────────────────────────────────────────────────────
  summarySales       = signal<any[]>([]);
  summaryPurchases   = signal<any[]>([]);
  summaryExpenses    = signal<any[]>([]);
  summaryCollections = signal<any[]>([]);
  summaryToPay       = signal<any[]>([]);
  summaryStockAlerts = signal<any[]>([]);

  loadingSales       = signal(false);
  loadingPurchases   = signal(false);
  loadingExpenses    = signal(false);
  loadingCollections = signal(false);
  loadingToPay       = signal(false);
  loadingStock       = signal(false);

  errorSales       = signal('');
  errorPurchases   = signal('');
  errorExpenses    = signal('');
  errorCollections = signal('');
  errorToPay       = signal('');
  errorStock       = signal('');

  // ── Pagination ───────────────────────────────────────────────────────
  readonly PAGE_SIZE = 5;

  pageSales       = signal(0);
  pagePurchases   = signal(0);
  pageExpenses    = signal(0);
  pageCollections = signal(0);
  pageToPay       = signal(0);
  pageStock       = signal(0);

  pagedSales = computed(() =>
    this.summarySales().slice(
      this.pageSales() * this.PAGE_SIZE,
      (this.pageSales() + 1) * this.PAGE_SIZE
    )
  );
  pagedPurchases = computed(() =>
    this.summaryPurchases().slice(
      this.pagePurchases() * this.PAGE_SIZE,
      (this.pagePurchases() + 1) * this.PAGE_SIZE
    )
  );
  pagedExpenses = computed(() =>
    this.summaryExpenses().slice(
      this.pageExpenses() * this.PAGE_SIZE,
      (this.pageExpenses() + 1) * this.PAGE_SIZE
    )
  );
  pagedCollections = computed(() =>
    this.summaryCollections().slice(
      this.pageCollections() * this.PAGE_SIZE,
      (this.pageCollections() + 1) * this.PAGE_SIZE
    )
  );
  pagedToPay = computed(() =>
    this.summaryToPay().slice(
      this.pageToPay() * this.PAGE_SIZE,
      (this.pageToPay() + 1) * this.PAGE_SIZE
    )
  );
  pagedStock = computed(() =>
    this.summaryStockAlerts().slice(
      this.pageStock() * this.PAGE_SIZE,
      (this.pageStock() + 1) * this.PAGE_SIZE
    )
  );

  // ── Lifecycle ────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.currency.load();
    this.loadDashboardData();
    this.loadSummaryTables();
  }

  // ── Date helpers ─────────────────────────────────────────────────────
  private firstOfMonth(): string {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().substring(0, 10);
  }

  private today(): string {
    return new Date().toISOString().substring(0, 10);
  }

  onDateRangeChange(): void {
    this.resetPages();
    this.loadSummaryTables();
  }

  private resetPages(): void {
    this.pageSales.set(0);
    this.pagePurchases.set(0);
    this.pageExpenses.set(0);
    this.pageCollections.set(0);
    this.pageToPay.set(0);
    this.pageStock.set(0);
  }

  // ── Pagination helpers ───────────────────────────────────────────────
  totalPages(data: any[]): number {
    return Math.max(1, Math.ceil(data.length / this.PAGE_SIZE));
  }

  pageRangeStart(page: number): number {
    return page * this.PAGE_SIZE + 1;
  }

  pageRangeEnd(page: number, total: number): number {
    return Math.min((page + 1) * this.PAGE_SIZE, total);
  }

  prevPage(pg: WritableSignal<number>): void {
    pg.update(p => Math.max(0, p - 1));
  }

  nextPage(pg: WritableSignal<number>, data: any[]): void {
    pg.update(p => Math.min(this.totalPages(data) - 1, p + 1));
  }

  // ── Load summary tables ──────────────────────────────────────────────
  loadSummaryTables(): void {
    const from = this.dateFrom();
    const to   = this.dateTo();
    // Backend sales endpoint expects Instant — append time zone offset
    const fromInstant = `${from}T00:00:00Z`;
    const toInstant   = `${to}T23:59:59Z`;

    const normalize = (r: any): any[] =>
      Array.isArray(r?.content) ? r.content : (Array.isArray(r) ? r : []);

    this.loadingSales.set(true); this.errorSales.set('');
    this.saleService.searchSales({ dateFrom: fromInstant, dateTo: toInstant }).subscribe({
      next: (r: any) => { this.summarySales.set(normalize(r)); this.pageSales.set(0); },
      error: () => this.errorSales.set('Failed to load sales'),
      complete: () => this.loadingSales.set(false),
    });

    // Legacy purchases endpoint does not support date filtering
    this.loadingPurchases.set(true); this.errorPurchases.set('');
    this.apiService.get(`/api/purchases`).subscribe({
      next: (r: any) => { this.summaryPurchases.set(normalize(r)); this.pagePurchases.set(0); },
      error: () => this.errorPurchases.set('Failed to load purchases'),
      complete: () => this.loadingPurchases.set(false),
    });

    this.loadingExpenses.set(true); this.errorExpenses.set('');
    this.apiService.get(`/api/expenses?from=${from}&to=${to}`).subscribe({
      next: (r: any) => { this.summaryExpenses.set(normalize(r)); this.pageExpenses.set(0); },
      error: () => this.errorExpenses.set('Failed to load expenses'),
      complete: () => this.loadingExpenses.set(false),
    });

    // AR summary — response wraps list under .invoices
    this.loadingCollections.set(true); this.errorCollections.set('');
    this.apiService.get(`/api/finance/ar-summary`).subscribe({
      next: (r: any) => {
        const rows = Array.isArray(r?.invoices) ? r.invoices : [];
        this.summaryCollections.set(rows);
        this.pageCollections.set(0);
      },
      error: () => this.errorCollections.set('Failed to load collections'),
      complete: () => this.loadingCollections.set(false),
    });

    // AP summary — response wraps list under .invoices
    this.loadingToPay.set(true); this.errorToPay.set('');
    this.apiService.get(`/api/finance/ap-summary`).subscribe({
      next: (r: any) => {
        const rows = Array.isArray(r?.invoices) ? r.invoices : [];
        this.summaryToPay.set(rows);
        this.pageToPay.set(0);
      },
      error: () => this.errorToPay.set('Failed to load payables'),
      complete: () => this.loadingToPay.set(false),
    });

    this.loadingStock.set(true); this.errorStock.set('');
    this.productService.getLowStockItems().subscribe({
      next: (r: any) => { this.summaryStockAlerts.set(normalize(r)); this.pageStock.set(0); },
      error: () => this.errorStock.set('Failed to load stock alerts'),
      complete: () => this.loadingStock.set(false),
    });
  }

  // ── Metric data ──────────────────────────────────────────────────────
  private loadDashboardData(): void {
    if (this.hasPermission('CUSTOMER_MANAGE')) {
      this.apiService
        .get('/api/customers')
        .pipe(catchError(err => this.handleDenied(err, 'customers', { totalElements: 0 })))
        .subscribe((r: any) => this.totalCustomers.set(r?.totalElements ?? r?.length ?? 0));
    }

    if (this.hasPermission('REPORTS_VIEW')) {
      this.saleService
        .getTodaysSales()
        .pipe(catchError(err => this.handleDenied(err, 'sales summary', { total: 0, count: 0 })))
        .subscribe((r: any) => {
          this.todaysSales.set(r?.total ?? r?.grandTotal ?? 0);
          this.todaysTransactions.set(r?.count ?? r?.transactions ?? 0);
        });
    }

    if (this.hasPermission('PRODUCT_MANAGE')) {
      this.productService
        .getLowStockItems()
        .pipe(catchError(err => this.handleDenied(err, 'stock', [])))
        .subscribe((r: any) => this.lowStockItems.set(Array.isArray(r) ? r.length : 0));
    }

    if (this.hasPermission('SHIFT_MANAGE')) {
      this.shiftService
        .getCurrentShift()
        .pipe(catchError(err => this.handleDenied(err, 'shift', null)))
        .subscribe((r: any) => this.currentShift.set(r));
    }
  }

  private handleDenied<T>(error: any, section: string, fallback: T) {
    if (error?.status === 403) {
      this.permissionDeniedSections.update(s =>
        s.includes(section) ? s : [...s, section]
      );
    }
    return of(fallback);
  }

  // ── Navigation ───────────────────────────────────────────────────────
  navigateTo(route: string): void {
    this.router.navigateByUrl(route);
  }

  // ── UI helpers ───────────────────────────────────────────────────────
  getCurrentUserName(): string {
    const user = authSignal();
    return user?.user?.fullName || user?.user?.email || this.t('dashboard.fallback_operator');
  }

  hasPermission(permission?: string): boolean {
    return hasAuthPermission(permission);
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
    const ms = Math.max(Date.now() - new Date(openedAt).getTime(), 0);
    const h  = Math.floor(ms / 3_600_000);
    const m  = Math.floor((ms % 3_600_000) / 60_000);
    return `${h}h ${m}m`;
  }

  getOrdersTrendValue(): string {
    return this.todaysTransactions() > 0
      ? this.t('dashboard.trend.live_volume')
      : '';
  }

  getCustomerTrendValue(): string {
    return this.totalCustomers() > 0
      ? this.t('dashboard.trend.profiles_synced')
      : '';
  }

  getSalesTrendValue(): string {
    return this.todaysSales() > 0
      ? this.t('dashboard.trend.revenue_coming_in')
      : '';
  }

  getSaleStatusClass(status?: string): string {
    switch ((status ?? '').toLowerCase()) {
      case 'completed': case 'paid':    return 'completed';
      case 'pending':   case 'draft':   return 'pending';
      case 'cancelled': case 'voided':  return 'cancelled';
      case 'approved':                  return 'completed';
      default:                          return 'default';
    }
  }

  formatCurrency(value: number | null | undefined): string {
    return formatCurrency(value ?? 0, this.currency.code());
  }

  formatDate(value?: string): string {
    if (!value) return '—';
    try {
      return new Intl.DateTimeFormat(this.lang() === 'km' ? 'km-KH' : 'en-GB', {
        day: '2-digit', month: 'short', year: 'numeric',
      }).format(new Date(value));
    } catch {
      return value;
    }
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
