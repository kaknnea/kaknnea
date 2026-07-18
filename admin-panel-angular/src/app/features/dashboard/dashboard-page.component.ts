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
import { catchError, forkJoin, of } from 'rxjs';

type DashboardMenu = 'overview' | 'insights';

interface ChartPoint {
  label: string;
  value: number;
  meta?: string;
}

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
  readonly activeDashboardMenu = signal<DashboardMenu>('overview');

  // ── Date range ───────────────────────────────────────────────────────
  dateFrom = signal(this.firstOfMonth());
  dateTo   = signal(this.today());

  // ── Insights data ────────────────────────────────────────────────────
  readonly insightLoading       = signal(false);
  readonly insightError         = signal('');
  readonly salesTrendPoints     = signal<ChartPoint[]>([]);
  readonly categoryRevenuePoints = signal<ChartPoint[]>([]);
  readonly topProductPoints     = signal<ChartPoint[]>([]);
  readonly paymentMixPoints     = signal<ChartPoint[]>([]);
  private insightsLoaded = false;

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

  actionCollection = signal<any | null>(null);

  sortedCollections = computed(() =>
    [...this.summaryCollections()]
      .filter(collection => this.collectionBalance(collection) > 0)
      .sort((left, right) => this.compareCollections(left, right))
  );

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
    this.sortedCollections().slice(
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

  private startOfWeek(): string {
    const d = new Date();
    const day = d.getDay(); // 0=Sun, 1=Mon...
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
    return new Date(d.getFullYear(), d.getMonth(), diff).toISOString().substring(0, 10);
  }

  private firstOfYear(): string {
    return new Date(new Date().getFullYear(), 0, 1).toISOString().substring(0, 10);
  }

  readonly activeDatePreset = signal<string>('month');

  setDatePreset(preset: string): void {
    this.activeDatePreset.set(preset);
    switch (preset) {
      case 'today':
        this.dateFrom.set(this.today());
        this.dateTo.set(this.today());
        break;
      case 'week':
        this.dateFrom.set(this.startOfWeek());
        this.dateTo.set(this.today());
        break;
      case 'month':
        this.dateFrom.set(this.firstOfMonth());
        this.dateTo.set(this.today());
        break;
      case 'year':
        this.dateFrom.set(this.firstOfYear());
        this.dateTo.set(this.today());
        break;
    }
    this.onDateRangeChange();
  }

  onDateRangeChange(): void {
    this.activeDatePreset.set('');
    this.resetPages();
    this.loadSummaryTables();
    if (this.insightsLoaded) {
      this.loadInsightsData();
    }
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

  selectDashboardMenu(menu: DashboardMenu): void {
    this.activeDashboardMenu.set(menu);
    if (menu === 'insights' && !this.insightsLoaded) {
      this.loadInsightsData();
    }
  }

  refreshInsightsData(): void {
    this.loadInsightsData();
  }

  private loadInsightsData(): void {
    const from = this.dateFrom();
    const to = this.dateTo();
    this.insightsLoaded = true;
    this.insightLoading.set(true);
    this.insightError.set('');

    const safeGet = <T>(url: string, fallback: T, section: string) =>
      this.apiService.get<T>(url).pipe(
        catchError(err => {
          this.noteInsightError(err, section);
          return of(fallback);
        })
      );

    forkJoin({
      salesSummary: safeGet<any>(`/api/reports/sales-summary?from=${from}&to=${to}`, { rows: [], totals: { net: 0 } }, 'insight sales trend'),
      categoryPerformance: safeGet<any[]>(`/api/reports/category-performance?from=${from}&to=${to}`, [], 'insight categories'),
      topProducts: safeGet<any[]>(`/api/reports/top-products?from=${from}&to=${to}`, [], 'insight top products'),
      paymentMix: safeGet<any[]>(`/api/reports/payment-mix?from=${from}&to=${to}`, [], 'insight payment mix'),
    }).subscribe({
      next: ({ salesSummary, categoryPerformance, topProducts, paymentMix }) => {
        this.salesTrendPoints.set(this.mapSalesTrend(salesSummary?.rows || []));
        this.categoryRevenuePoints.set(this.mapCategoryRevenue(categoryPerformance || []));
        this.topProductPoints.set(this.mapTopProducts(topProducts || []));
        this.paymentMixPoints.set(this.mapPaymentMix(paymentMix || []));
      },
      complete: () => this.insightLoading.set(false),
    });
  }

  private noteInsightError(error: any, section: string): void {
    if (error?.status === 403) {
      this.permissionDeniedSections.update(s =>
        s.includes(section) ? s : [...s, section]
      );
    }
    this.insightError.set(this.t('dashboard.insights.partial_error'));
  }

  private mapSalesTrend(rows: any[]): ChartPoint[] {
    return rows.map(row => ({
      label: this.formatDate(row.date),
      value: this.toNumber(row.net ?? row.totalSales ?? row.total ?? 0),
      meta: `${row.orders ?? 0} ${this.t('dashboard.insights.orders')}`,
    }));
  }

  private mapCategoryRevenue(rows: any[]): ChartPoint[] {
    return rows.slice(0, 6).map(row => ({
      label: this.lang() === 'km'
        ? (row.categoryNameKm || row.categoryNameEn || this.t('dashboard.insights.uncategorized'))
        : (row.categoryNameEn || row.categoryNameKm || this.t('dashboard.insights.uncategorized')),
      value: this.toNumber(row.total),
      meta: `${this.toNumber(row.quantity)} ${this.t('dashboard.insights.items')}`,
    }));
  }

  private mapTopProducts(rows: any[]): ChartPoint[] {
    return rows.slice(0, 6).map(row => ({
      label: this.lang() === 'km'
        ? (row.nameKm || row.nameEn || this.t('dashboard.insights.unknown_product'))
        : (row.nameEn || row.nameKm || this.t('dashboard.insights.unknown_product')),
      value: this.toNumber(row.total),
      meta: `${this.toNumber(row.quantity)} ${this.t('dashboard.insights.sold')}`,
    }));
  }

  private mapPaymentMix(rows: any[]): ChartPoint[] {
    return rows.map(row => ({
      label: row.method || this.t('dashboard.insights.unknown_payment'),
      value: this.toNumber(row.total),
      meta: `${row.count ?? 0} ${this.t('dashboard.insights.payments')}`,
    }));
  }

  private toNumber(value: unknown): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  chartTotal(points: ChartPoint[]): number {
    return points.reduce((sum, point) => sum + point.value, 0);
  }

  chartMax(points: ChartPoint[]): number {
    return Math.max(1, ...points.map(point => point.value));
  }

  barWidth(point: ChartPoint, points: ChartPoint[]): string {
    return `${Math.max(4, (point.value / this.chartMax(points)) * 100)}%`;
  }

  chartPercent(point: ChartPoint, points: ChartPoint[]): number {
    const total = this.chartTotal(points);
    return total > 0 ? Math.round((point.value / total) * 100) : 0;
  }

  // SVG viewBox constants for the line chart
  private readonly CHART_W = 500;
  private readonly CHART_H = 200;
  private readonly CHART_PAD_TOP = 10;
  private readonly CHART_PAD_BOT = 15;

  private chartX(index: number, total: number): number {
    return total === 1 ? this.CHART_W / 2 : (index / (total - 1)) * this.CHART_W;
  }

  private chartY(value: number, max: number): number {
    const range = this.CHART_H - this.CHART_PAD_TOP - this.CHART_PAD_BOT;
    return this.CHART_H - this.CHART_PAD_BOT - (value / max) * range;
  }

  salesTrendPolyline(): string {
    const points = this.salesTrendPoints();
    if (!points.length) return '';
    const max = this.chartMax(points);
    return points.map((p, i) => {
      const x = this.chartX(i, points.length);
      const y = Math.max(this.CHART_PAD_TOP, this.chartY(p.value, max));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  }

  salesTrendAreaPath(): string {
    const line = this.salesTrendPolyline();
    const points = this.salesTrendPoints();
    if (!line || !points.length) return '';
    const startX = this.chartX(0, points.length);
    const endX = this.chartX(points.length - 1, points.length);
    return `M ${line} L ${endX} ${this.CHART_H - this.CHART_PAD_BOT} L ${startX} ${this.CHART_H - this.CHART_PAD_BOT} Z`;
  }

  salesTrendDots(): { cx: number; cy: number; label: string; value: string }[] {
    const points = this.salesTrendPoints();
    if (!points.length) return [];
    const max = this.chartMax(points);
    return points.map((p, i) => ({
      cx: this.chartX(i, points.length),
      cy: Math.max(this.CHART_PAD_TOP, this.chartY(p.value, max)),
      label: p.label,
      value: this.formatCurrency(p.value),
    }));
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

  openSalesList(): void {
    this.router.navigateByUrl('/salehistory');
  }

  openPurchasesList(): void {
    this.router.navigateByUrl('/purchases');
  }

  openExpensesList(): void {
    this.router.navigateByUrl('/expenses');
  }

  openCollectionList(): void {
    this.router.navigate(['/sales-invoices'], { queryParams: { view: 'balance' } });
  }

  openToPayList(): void {
    this.router.navigateByUrl('/purchases');
  }

  openStockList(): void {
    this.router.navigateByUrl('/inventory');
  }

  openSaleDetail(sale: any): void {
    if (!sale?.id) return;
    this.router.navigate(['/invoice', sale.id]);
  }

  openPurchaseDetail(purchase: any): void {
    const id = purchase?.id ?? purchase?.purchaseId;
    if (!id) {
      this.openPurchasesList();
      return;
    }
    this.router.navigate(['/purchases'], { queryParams: { focus: id } });
  }

  openExpenseDetail(expense: any): void {
    const id = expense?.id;
    if (!id) {
      this.openExpensesList();
      return;
    }
    this.router.navigate(['/expenses'], { queryParams: { focus: id } });
  }

  openToPayDetail(invoice: any): void {
    const id = invoice?.supplierInvoiceId ?? invoice?.id;
    if (!id) {
      this.openToPayList();
      return;
    }
    this.router.navigate(['/purchases'], { queryParams: { payInvoice: id } });
  }

  openStockDetail(item: any): void {
    const productId = item?.productId ?? item?.id;
    if (!productId) {
      this.openStockList();
      return;
    }
    this.router.navigate(['/inventory'], { queryParams: { productId } });
  }

  openCustomer(customerId: number | null | undefined): void {
    if (!customerId) return;
    this.router.navigate(['/customers', customerId]);
  }

  openCollectionActions(collection: any): void {
    if (!collection?.saleId) return;
    this.actionCollection.set(collection);
  }

  closeCollectionActions(): void {
    this.actionCollection.set(null);
  }

  runCollectionAction(action: 'collect' | 'invoice' | 'sales'): void {
    const collection = this.actionCollection();
    if (!collection?.saleId) return;
    this.closeCollectionActions();

    switch (action) {
      case 'collect':
        if (this.canCollectCollection(collection)) {
          this.router.navigate(['/customers', collection.customerId], {
            queryParams: { collect: 1, saleId: collection.saleId }
          });
        }
        return;
      case 'invoice':
        this.router.navigate(['/invoice', collection.saleId]);
        return;
      case 'sales':
        this.router.navigate(['/sales-invoices', collection.saleId, 'edit']);
        return;
    }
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
      case 'credit': case 'partial':
      case 'pending':   case 'draft':   return 'pending';
      case 'cancelled': case 'voided':  return 'cancelled';
      case 'approved':                  return 'completed';
      default:                          return 'default';
    }
  }

  collectionInvoiceLabel(collection: any): string {
    return collection?.invoiceNumber || (collection?.saleId ? `#${collection.saleId}` : '—');
  }

  collectionBalance(collection: any): number {
    const outstanding = Number(collection?.outstandingAmount);
    if (Number.isFinite(outstanding) && outstanding > 0) {
      return outstanding;
    }
    const grandTotal = Number(collection?.grandTotal || 0);
    const paidAmount = Number(collection?.paidAmount || 0);
    return Math.max(0, grandTotal - paidAmount);
  }

  collectionDueDateValue(collection: any): string | undefined {
    return collection?.dueAt || collection?.createdAt;
  }

  collectionDueLabel(collection: any): string {
    const ageDays = Number(collection?.ageDays || 0);
    if (ageDays > 0) {
      return this.t('dashboard.summary.collection.overdue');
    }
    if (ageDays === 0) {
      return this.t('dashboard.summary.collection.due_today');
    }
    return '';
  }

  collectionDueClass(collection: any): string {
    const ageDays = Number(collection?.ageDays || 0);
    if (ageDays > 0) {
      return 'tbl-due-chip-overdue';
    }
    if (ageDays === 0) {
      return 'tbl-due-chip-today';
    }
    return 'tbl-due-chip-upcoming';
  }

  canCollectCollection(collection: any): boolean {
    return Number(collection?.customerId || 0) > 0
      && Number(collection?.saleId || 0) > 0
      && this.collectionBalance(collection) > 0;
  }

  collectionStatusLabel(status?: string): string {
    const keyMap: Record<string, string> = {
      CREDIT: 'transactions.status_credit',
      PARTIAL: 'transactions.status_partial',
      UNPAID: 'transactions.status_unpaid',
      PAID: 'transactions.status_paid',
      VOID: 'transactions.status_void',
      DRAFT: 'transactions.status_draft',
      HOLD: 'transactions.status_hold',
    };
    const key = keyMap[String(status || '').toUpperCase()];
    return key ? this.t(key) : (status || '—');
  }

  private compareCollections(left: any, right: any): number {
    const ageDiff = Number(right?.ageDays || 0) - Number(left?.ageDays || 0);
    if (ageDiff !== 0) {
      return ageDiff;
    }

    const leftDue = this.collectionDueDateValue(left) ? new Date(this.collectionDueDateValue(left)!).getTime() : Number.MAX_SAFE_INTEGER;
    const rightDue = this.collectionDueDateValue(right) ? new Date(this.collectionDueDateValue(right)!).getTime() : Number.MAX_SAFE_INTEGER;
    if (leftDue !== rightDue) {
      return leftDue - rightDue;
    }

    return this.collectionBalance(right) - this.collectionBalance(left);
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
