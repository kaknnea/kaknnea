import { DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type FilterOption = { value: string; label: string };

type SaleItem = {
  productNameEn: string;
  productNameKm?: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  discount: number;
};

type SaleRow = {
  saleId: number;
  saleNumber: string;
  saleDate: string;
  customerId?: number;
  customerName: string;
  cashierId?: number;
  cashierName: string;
  grossAmount: number;
  netAmount: number;
  paidAmount: number;
  balance: number;
  taxAmount: number;
  discountAmount: number;
  paymentMethod: string;
  items: SaleItem[];
};

type ReportSummary = {
  fromDate: string;
  toDate: string;
  totalGrossSales: number;
  totalNetSales: number;
  totalPaidAmount: number;
  totalBalance: number;
  totalTax: number;
  totalDiscount: number;
  totalSalesCount: number;
  totalItemsSold: number;
  averageSaleAmount: number;
};

type PaymentBreakdown = { method: string; total: number; count: number };

@Component({
  selector: 'app-detail-sale-report-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, NgClass, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">

      <!-- ── Header ──────────────────────────────────────────────────── -->
      <section class="pos-section">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="receipt_long" size="1.1rem" ariaHidden="true"></app-icon>
              {{ t('reports.sales_detail.label') }}
            </div>
            <div class="pos-heading">{{ t('reports.sales_detail.title') }}</div>
            <div class="pos-subtitle">{{ t('reports.sales_detail.subtitle') }}</div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="pos-button" (click)="loadReport()">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.search') }}
            </button>
            <button class="pos-secondary-button" (click)="exportCsv()">
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
              {{ t('reports.sales_detail.export_csv') }}
            </button>
            <button class="pos-secondary-button" (click)="printReport()">
              <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.print') }}
            </button>
          </div>
        </div>

        <!-- Filters -->
        <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <div>
            <label class="pos-label">{{ t('common.date_from') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="filters.from" (change)="onFilterChange()" />
          </div>
          <div>
            <label class="pos-label">{{ t('common.date_to') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="filters.to" (change)="onFilterChange()" />
          </div>
          <div>
            <label class="pos-label">{{ t('common.customer') }}</label>
            <select class="pos-input" [(ngModel)]="filters.customerId" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              <option *ngFor="let o of customerOptions()" [value]="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.cashier') }}</label>
            <select class="pos-input" [(ngModel)]="filters.cashierId" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              <option *ngFor="let o of cashierOptions()" [value]="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.payment') }}</label>
            <select class="pos-input" [(ngModel)]="filters.payment" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              <option *ngFor="let o of paymentOptions()" [value]="o.value">{{ o.label }}</option>
            </select>
          </div>
        </div>
        <div class="mt-2 flex gap-2">
          <button class="pos-secondary-button" (click)="clearFilters()">
            {{ t('common.clear_filters') }}
          </button>
        </div>
      </section>

      <!-- ── KPI Cards ────────────────────────────────────────────────── -->
      <section class="pos-section" *ngIf="summary() as s">
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div class="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white px-5 py-4">
            <div class="pos-label mb-1">{{ t('reports.sales_detail.kpi.net_sales') }}</div>
            <div class="text-2xl font-bold text-emerald-700">{{ formatMoney(s.totalNetSales) }}</div>
            <div class="mt-1 text-xs text-slate-500">{{ t('reports.sales_detail.table.gross') }} {{ formatMoney(s.totalGrossSales) }}</div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label mb-1">{{ t('reports.sales_detail.table.orders') }}</div>
            <div class="text-2xl font-bold text-slate-800">{{ s.totalSalesCount }}</div>
            <div class="mt-1 text-xs text-slate-500">{{ t('reports.sales_detail.footer.avg') }} {{ formatMoney(s.averageSaleAmount) }}</div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label mb-1">{{ t('reports.sales_detail.table.paid') }}</div>
            <div class="text-2xl font-bold text-slate-800">{{ formatMoney(s.totalPaidAmount) }}</div>
            <div class="mt-1 text-xs text-slate-500">{{ t('reports.sales_detail.table.balance') }} {{ formatMoney(s.totalBalance) }}</div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label mb-1">{{ t('reports.sales_detail.kpi.tax_collected') }}</div>
            <div class="text-2xl font-bold text-slate-800">{{ formatMoney(s.totalTax) }}</div>
            <div class="mt-1 text-xs text-slate-500">{{ t('reports.sales_detail.table.items') }} {{ s.totalItemsSold }} · {{ t('reports.sales_detail.table.discount') }} {{ formatMoney(s.totalDiscount) }}</div>
          </div>
        </div>
      </section>

      <!-- ── Payment Breakdown Pills ──────────────────────────────────── -->
      <section class="pos-section" *ngIf="paymentBreakdown().length">
        <div class="flex flex-wrap gap-2">
          <div
            *ngFor="let pb of paymentBreakdown()"
            class="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm">
            <span class="font-semibold text-slate-700">{{ paymentLabel(pb.method) }}</span>
            <span class="text-slate-400">·</span>
            <span class="font-mono text-slate-600">{{ formatMoney(pb.total) }}</span>
            <span class="text-xs text-slate-400">({{ pb.count }})</span>
          </div>
        </div>
      </section>

      <!-- ── Detail Table ─────────────────────────────────────────────── -->
      <section class="pos-section">
        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white">

          <!-- Table header -->
          <div class="hidden grid-cols-[90px_90px_150px_120px_100px_48px_1fr_1fr_1fr_1fr_1fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-slate-500 lg:grid">
            <div>{{ t('common.date') }}</div>
            <div>{{ t('common.invoice') }}</div>
            <div>{{ t('common.customer') }}</div>
            <div>{{ t('common.cashier') }}</div>
            <div>{{ t('common.payment') }}</div>
            <div class="text-center">{{ t('reports.sales_detail.table.lines') }}</div>
            <div class="text-right">{{ t('reports.sales_detail.table.gross') }}</div>
            <div class="text-right">{{ t('reports.sales_detail.table.discount') }}</div>
            <div class="text-right">{{ t('reports.sales_detail.table.tax') }}</div>
            <div class="text-right">{{ t('reports.sales_detail.table.net') }}</div>
            <div class="text-right">{{ t('reports.sales_detail.table.paid') }}</div>
            <div class="text-right">{{ t('reports.sales_detail.table.balance') }}</div>
          </div>

          <!-- Loading -->
          <div *ngIf="loading()" class="px-6 py-12 text-center text-sm text-slate-500">
            {{ t('common.loading') }}
          </div>

          <!-- Empty -->
          <div *ngIf="!loading() && !rows().length" class="px-6 py-12 text-center text-sm text-slate-500">
            {{ t('reports.sales_detail.empty') }}
          </div>

          <!-- Rows -->
          <ng-container *ngFor="let row of rows()">
            <!-- Main row -->
            <div
              class="grid cursor-pointer grid-cols-[1fr_auto] gap-2 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 last:border-b-0 lg:grid-cols-[90px_90px_150px_120px_100px_48px_1fr_1fr_1fr_1fr_1fr_1fr]"
              [class.bg-blue-50]="isExpanded(row.saleId)"
              (click)="toggleRow(row.saleId)">

              <!-- Mobile: summary block -->
              <div class="lg:contents">
                <div class="text-xs text-slate-500 lg:text-sm">{{ formatDate(row.saleDate) }}</div>
                <div class="font-mono text-xs font-semibold text-slate-700 lg:text-sm">#{{ row.saleNumber }}</div>
                <div class="text-sm font-semibold text-slate-800">{{ customerLabel(row.customerName) }}</div>
                <div class="text-xs text-slate-500 lg:text-sm">{{ row.cashierName }}</div>
                <div class="flex items-center">
                  <span class="rounded-full px-2 py-0.5 text-xs font-medium" [ngClass]="paymentClass(row.paymentMethod)">
                    {{ paymentLabel(row.paymentMethod) }}
                  </span>
                </div>
                <!-- Items count toggle -->
                <div class="flex items-center justify-center">
                  <button class="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-blue-600 hover:bg-blue-100">
                    {{ row.items.length }}
                    <app-icon [name]="isExpanded(row.saleId) ? 'expand_less' : 'expand_more'" size="0.9rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
                <div class="text-right text-sm text-slate-600">{{ formatMoney(row.grossAmount) }}</div>
                <div class="text-right text-sm text-slate-500">
                  <span *ngIf="row.discountAmount > 0" class="text-rose-500">
                    -{{ formatMoney(row.discountAmount) }}
                  </span>
                  <span *ngIf="!row.discountAmount">—</span>
                </div>
                <div class="text-right text-sm text-slate-500">
                  <span *ngIf="row.taxAmount > 0">{{ formatMoney(row.taxAmount) }}</span>
                  <span *ngIf="!row.taxAmount">—</span>
                </div>
                <div class="text-right text-sm font-bold text-emerald-700">{{ formatMoney(row.netAmount) }}</div>
                <div class="text-right text-sm text-slate-700">{{ formatMoney(row.paidAmount) }}</div>
                <div class="text-right text-sm font-semibold" [ngClass]="row.balance > 0 ? 'text-amber-700' : 'text-emerald-700'">
                  {{ formatMoney(row.balance) }}
                </div>
              </div>
            </div>

            <!-- Expanded product lines -->
            <div *ngIf="isExpanded(row.saleId)"
              class="border-b border-dashed border-slate-200 bg-slate-50 px-4 pb-3 pt-1 last:border-b-0">
              <div class="overflow-x-auto">
                <table class="w-full text-xs">
                  <thead>
                    <tr class="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                      <th class="pb-1.5 pr-4">{{ t('common.product') }}</th>
                      <th class="pb-1.5 pr-4 text-right">SKU</th>
                      <th class="pb-1.5 pr-4 text-right">{{ t('common.qty') }}</th>
                      <th class="pb-1.5 pr-4 text-right">{{ t('reports.sales_detail.table.unit_price') }}</th>
                      <th class="pb-1.5 pr-4 text-right">{{ t('reports.sales_detail.table.discount') }}</th>
                      <th class="pb-1.5 text-right">{{ t('reports.sales_detail.table.line_total') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let item of row.items" class="border-t border-slate-100">
                      <td class="py-1.5 pr-4 font-medium text-slate-700">{{ itemLabel(item) }}</td>
                      <td class="py-1.5 pr-4 text-right font-mono text-slate-400">{{ item.sku || '—' }}</td>
                      <td class="py-1.5 pr-4 text-right text-slate-600">{{ formatQty(item.quantity) }}</td>
                      <td class="py-1.5 pr-4 text-right text-slate-600">{{ formatMoney(item.unitPrice) }}</td>
                      <td class="py-1.5 pr-4 text-right">
                        <span *ngIf="item.discount > 0" class="text-rose-500">-{{ formatMoney(item.discount) }}</span>
                        <span *ngIf="!item.discount" class="text-slate-400">—</span>
                      </td>
                      <td class="py-1.5 text-right font-semibold text-slate-800">{{ formatMoney(item.totalPrice) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </ng-container>
        </div>
      </section>

      <!-- ── Summary Footer ───────────────────────────────────────────── -->
      <section class="pos-section" *ngIf="summary() as s">
        <div class="flex flex-col gap-4 rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white px-5 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div class="pos-label">{{ t('reports.sales_detail.footer.total_net_sales') }}</div>
            <div class="text-3xl font-bold text-emerald-700">{{ formatMoney(s.totalNetSales) }}</div>
          </div>
          <div class="grid gap-3 text-sm text-slate-600 sm:grid-cols-3 xl:grid-cols-8">
            <div><strong>{{ t('reports.sales_detail.footer.orders') }}:</strong> {{ s.totalSalesCount }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.items') }}:</strong> {{ s.totalItemsSold }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.gross') }}:</strong> {{ formatMoney(s.totalGrossSales) }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.discount') }}:</strong> {{ formatMoney(s.totalDiscount) }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.tax') }}:</strong> {{ formatMoney(s.totalTax) }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.paid') }}:</strong> {{ formatMoney(s.totalPaidAmount) }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.balance') }}:</strong> {{ formatMoney(s.totalBalance) }}</div>
            <div><strong>{{ t('reports.sales_detail.footer.avg') }}:</strong> {{ formatMoney(s.averageSaleAmount) }}</div>
          </div>
        </div>
      </section>

    </div>
  `
})
export class DetailSaleReportPageComponent {
  private i18n = inject(I18nService);
    onFilterChange() {
      this.loadReport();
    }

    clearFilters() {
      this.filters = {
        from: this.today(-7),
        to: this.today(0),
        customerId: '',
        cashierId: '',
        payment: ''
      };
      this.loadReport();
    }
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;

  loading = signal(false);
  businessSettings = signal<any>({ currency: 'KHR' });
  report = signal<any>(null);

  filters = {
    from: this.today(-7),
    to: this.today(0),
    customerId: '',
    cashierId: '',
    payment: ''
  };

  private expandedRows = new Set<number>();

  rows = computed<SaleRow[]>(() => this.report()?.sales || []);
  summary = computed<ReportSummary | null>(() => this.report()?.summary ?? null);
  paymentBreakdown = computed<PaymentBreakdown[]>(() => this.report()?.paymentBreakdown || []);
  customerOptions = computed<FilterOption[]>(() => this.report()?.customers || []);
  cashierOptions = computed<FilterOption[]>(() => this.report()?.cashiers || []);
  paymentOptions = computed<FilterOption[]>(() => this.report()?.paymentOptions || []);

  constructor() {
    this.currency.load();
    this.loadBusinessSettings();
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    this.expandedRows.clear();
    const params = new URLSearchParams({ from: this.filters.from, to: this.filters.to });
    if (this.filters.customerId) params.set('customerId', this.filters.customerId);
    if (this.filters.cashierId) params.set('cashierId', this.filters.cashierId);
    if (this.filters.payment) params.set('payment', this.filters.payment);

    this.api.get<any>(`/api/reports/sales?${params.toString()}`).subscribe({
      next: res => this.report.set(this.normalizeReportResponse(res)),
      error: () => this.report.set(null),
      complete: () => this.loading.set(false)
    });
  }

  toggleRow(saleId: number) {
    if (this.expandedRows.has(saleId)) {
      this.expandedRows.delete(saleId);
    } else {
      this.expandedRows.add(saleId);
    }
  }

  isExpanded(saleId: number): boolean {
    return this.expandedRows.has(saleId);
  }

  exportCsv() {
    const lines: string[][] = [];
    lines.push([
      this.t('common.date'),
      this.t('common.invoice'),
      this.t('common.customer'),
      this.t('common.cashier'),
      this.t('common.payment'),
      this.t('common.product'),
      'SKU',
      this.t('common.qty'),
      this.t('reports.sales_detail.table.unit_price'),
      this.t('reports.sales_detail.table.discount'),
      this.t('reports.sales_detail.table.line_total'),
      this.t('reports.sales_detail.table.gross'),
      this.t('reports.sales_detail.csv.disc_total'),
      this.t('reports.sales_detail.table.tax'),
      this.t('reports.sales_detail.table.net'),
      this.t('reports.sales_detail.table.paid'),
      this.t('reports.sales_detail.table.balance')
    ]);

    for (const row of this.rows()) {
      if (row.items.length === 0) {
        lines.push([
          row.saleDate, row.saleNumber, this.customerLabel(row.customerName), row.cashierName, this.paymentLabel(row.paymentMethod),
          '', '', '', '', '', '',
          String(row.grossAmount), String(row.discountAmount), String(row.taxAmount), String(row.netAmount), String(row.paidAmount), String(row.balance)
        ]);
      } else {
        row.items.forEach((item, idx) => {
          lines.push([
            idx === 0 ? row.saleDate : '',
            idx === 0 ? row.saleNumber : '',
            idx === 0 ? this.customerLabel(row.customerName) : '',
            idx === 0 ? row.cashierName : '',
            idx === 0 ? this.paymentLabel(row.paymentMethod) : '',
            this.itemLabel(item),
            item.sku || '',
            String(item.quantity),
            String(item.unitPrice),
            String(item.discount),
            String(item.totalPrice),
            idx === 0 ? String(row.grossAmount) : '',
            idx === 0 ? String(row.discountAmount) : '',
            idx === 0 ? String(row.taxAmount) : '',
            idx === 0 ? String(row.netAmount) : '',
            idx === 0 ? String(row.paidAmount) : '',
            idx === 0 ? String(row.balance) : ''
          ]);
        });
      }
    }

    const s = this.summary();
    if (s) {
      lines.push([]);
      lines.push([this.t('reports.sales_detail.csv.total'), '', '', '', '', '', '', '', '', '', '',
        String(s.totalGrossSales), String(s.totalDiscount), String(s.totalTax), String(s.totalNetSales), String(s.totalPaidAmount), String(s.totalBalance)]);
    }

    const csv = lines.map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    this.downloadBlob(blob, `sales-detail-${this.filters.from}-to-${this.filters.to}.csv`);
  }

  printReport() {
    window.print();
  }

  paymentClass(method: string): string {
    switch ((method || '').toUpperCase()) {
      case 'CASH': return 'bg-emerald-100 text-emerald-700';
      case 'CARD': return 'bg-blue-100 text-blue-700';
      case 'CREDIT': return 'bg-amber-100 text-amber-700';
      case 'KHQR':
      case 'QR': return 'bg-purple-100 text-purple-700';
      default: return 'bg-slate-100 text-slate-600';
    }
  }

  paymentLabel(method: string): string {
    const normalized = (method || 'N/A').trim().toUpperCase();
    const map: Record<string, string> = {
      CASH: 'reports.sales_detail.payment.cash',
      CARD: 'reports.sales_detail.payment.card',
      CREDIT: 'reports.sales_detail.payment.credit',
      KHQR: 'reports.sales_detail.payment.khqr',
      QR: 'reports.sales_detail.payment.khqr',
      ABA: 'reports.sales_detail.payment.aba',
      WING: 'reports.sales_detail.payment.wing',
      BANK_TRANSFER: 'reports.sales_detail.payment.bank_transfer',
      N_A: 'reports.sales_detail.payment.na',
      'N/A': 'reports.sales_detail.payment.na'
    };
    return this.t(map[normalized] || map[normalized.replace(/\s+/g, '_')] || '') || method || 'N/A';
  }

  customerLabel(name: string): string {
    return (name || '').trim().toLowerCase() === 'walk-in'
      ? this.t('reports.sales_detail.walk_in')
      : name;
  }

  itemLabel(item: SaleItem): string {
    if (this.i18n.lang() === 'km') {
      return item.productNameKm || item.productNameEn;
    }
    return item.productNameEn || item.productNameKm || '';
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString(this.i18n.lang() === 'km' ? 'km-KH' : 'en-GB', { day: '2-digit', month: 'short' });
  }

  formatMoney(value: number): string {
    const n = Number(value || 0);
    const sym = this.currencySymbol();
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `${sym} ${Math.round(n).toLocaleString('en-US')}`;
    }
    return `${sym} ${n.toFixed(2)}`;
  }

  formatQty(value: number): string {
    const n = Number(value || 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  }

  private loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => { if (res) this.businessSettings.set(res); },
      error: () => {}
    });
  }

  private normalizeReportResponse(report: any) {
    const sales = Array.isArray(report?.sales) ? report.sales : [];
    const normalizedSales = sales.map((row: any) => {
      const netAmount = this.toNumber(row?.netAmount);
      const paidAmount = this.toNumber(row?.paidAmount);
      const balance = Math.max(0, Number((netAmount - paidAmount).toFixed(2)));
      return {
        ...row,
        grossAmount: this.toNumber(row?.grossAmount),
        netAmount,
        paidAmount,
        balance,
        taxAmount: this.toNumber(row?.taxAmount),
        discountAmount: this.toNumber(row?.discountAmount),
        items: Array.isArray(row?.items) ? row.items.map((item: any) => ({
          ...item,
          quantity: this.toNumber(item?.quantity),
          unitPrice: this.toNumber(item?.unitPrice),
          totalPrice: this.toNumber(item?.totalPrice),
          discount: this.toNumber(item?.discount)
        })) : []
      };
    });

    const summary = report?.summary
      ? {
          ...report.summary,
          totalGrossSales: this.toNumber(report.summary.totalGrossSales),
          totalNetSales: this.toNumber(report.summary.totalNetSales),
          totalPaidAmount: normalizedSales.reduce((sum: number, row: any) => sum + this.toNumber(row.paidAmount), 0),
          totalBalance: normalizedSales.reduce((sum: number, row: any) => sum + this.toNumber(row.balance), 0),
          totalTax: this.toNumber(report.summary.totalTax),
          totalDiscount: this.toNumber(report.summary.totalDiscount),
          averageSaleAmount: this.toNumber(report.summary.averageSaleAmount)
        }
      : null;

    return {
      ...report,
      sales: normalizedSales,
      summary
    };
  }

  private toNumber(value: any): number {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
  }

  t(key: string): string {
    return key ? this.i18n.t(key) : '';
  }

  private today(offsetDays = 0): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private downloadBlob(blob: Blob, filename: string) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => window.URL.revokeObjectURL(url), 10000);
  }
}
