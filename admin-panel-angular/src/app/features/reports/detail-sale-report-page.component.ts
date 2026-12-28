import { DecimalPipe, NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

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
  imports: [FormsModule, NgClass, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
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
            <input
              class="pos-input"
              type="date"
              [(ngModel)]="filters.from"
              (change)="onFilterChange()"
            />
          </div>
          <div>
            <label class="pos-label">{{ t('common.date_to') }}</label>
            <input
              class="pos-input"
              type="date"
              [(ngModel)]="filters.to"
              (change)="onFilterChange()"
            />
          </div>
          <div>
            <label class="pos-label">{{ t('common.customer') }}</label>
            <select class="pos-input" [(ngModel)]="filters.customerId" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              @for (o of customerOptions(); track o) {
                <option [value]="o.value">{{ o.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.store') }}</label>
            <select class="pos-input" [(ngModel)]="filters.storeId" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              @for (o of storeOptions(); track o) {
                <option [value]="o.value">{{ o.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.cashier') }}</label>
            <select class="pos-input" [(ngModel)]="filters.cashierId" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              @for (o of cashierOptions(); track o) {
                <option [value]="o.value">{{ o.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.payment') }}</label>
            <select class="pos-input" [(ngModel)]="filters.payment" (change)="onFilterChange()">
              <option value="">{{ t('common.all') }}</option>
              @for (o of paymentOptions(); track o) {
                <option [value]="o.value">{{ o.label }}</option>
              }
            </select>
          </div>
        </div>
        <div class="mt-2 flex gap-2">
          <button class="pos-secondary-button" (click)="clearFilters()">
            {{ t('common.clear_filters') }}
          </button>
        </div>
      </section>

      @if (summary(); as s) {
        <section class="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div class="pos-section !p-4">
            <div class="pos-label">{{ t('reports.sales_detail.table.orders') }}</div>
            <div class="mt-2 text-3xl font-bold text-slate-900">
              {{ s.totalSalesCount | number: '1.0-0' }}
            </div>
            <div class="mt-1 text-sm font-semibold text-slate-500">{{ t('common.invoice') }}</div>
          </div>
          <div class="pos-section !p-4">
            <div class="pos-label">{{ t('reports.sales_detail.table.items') }}</div>
            <div class="mt-2 text-3xl font-bold text-slate-900">
              {{ s.totalItemsSold | number: '1.0-2' }}
            </div>
            <div class="mt-1 text-sm font-semibold text-slate-500">{{ t('common.qty') }}</div>
          </div>
          <div class="pos-section !p-4">
            <div class="pos-label">{{ t('reports.sales_detail.kpi.net_sales') }}</div>
            <div class="mt-2 text-3xl font-bold text-emerald-700">
              {{ formatMoney(s.totalNetSales) }}
            </div>
            <div class="mt-1 text-sm font-semibold text-slate-500">
              {{ t('reports.sales_detail.footer.avg') }} {{ formatMoney(s.averageSaleAmount) }}
            </div>
          </div>
          <div class="pos-section !p-4">
            <div class="pos-label">{{ t('reports.sales_detail.footer.paid') }}</div>
            <div class="mt-2 text-3xl font-bold text-slate-900">
              {{ formatMoney(s.totalPaidAmount) }}
            </div>
            <div class="mt-1 text-sm font-semibold text-slate-500">
              {{ t('reports.sales_detail.footer.discount') }} {{ formatMoney(s.totalDiscount) }}
            </div>
          </div>
          <div class="pos-section !p-4">
            <div class="pos-label">{{ t('reports.sales_detail.footer.balance') }}</div>
            <div
              class="mt-2 text-3xl font-bold"
              [ngClass]="s.totalBalance > 0 ? 'text-amber-700' : 'text-emerald-700'"
            >
              {{ formatMoney(s.totalBalance) }}
            </div>
            <div class="mt-1 text-sm font-semibold text-slate-500">
              {{ t('reports.sales_detail.kpi.tax_collected') }} {{ formatMoney(s.totalTax) }}
            </div>
          </div>
        </section>
      }

      <!-- ── Detail Table ─────────────────────────────────────────────── -->
      <section class="pos-section">
        <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <!-- Table header -->
          <div
            class="hidden grid-cols-[90px_100px_minmax(150px,1.4fr)_120px_100px_54px_repeat(6,minmax(92px,1fr))] gap-2 border-b border-slate-200 bg-white px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 lg:grid"
          >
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
          @if (loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('common.loading') }}
            </div>
          }

          <!-- Empty -->
          @if (!loading() && !rows().length) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.sales_detail.empty') }}
            </div>
          }

          <!-- Rows -->
          @for (row of rows(); track row) {
            <!-- Main row -->
            <div
              class="grid cursor-pointer grid-cols-[1fr_auto] gap-2 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 last:border-b-0 lg:grid-cols-[90px_100px_minmax(150px,1.4fr)_120px_100px_54px_repeat(6,minmax(92px,1fr))]"
              [class.bg-blue-50]="isExpanded(row.saleId)"
              (click)="toggleRow(row.saleId)"
            >
              <!-- Mobile: summary block -->
              <div class="lg:contents">
                <div class="text-xs text-slate-500 lg:text-sm">{{ formatDate(row.saleDate) }}</div>
                <div class="font-mono text-xs font-semibold lg:text-sm">
                  <button
                    type="button"
                    class="transition-colors text-slate-700 hover:text-emerald-700 hover:underline"
                    (click)="openInvoice($event, row.saleId)"
                  >
                    #{{ row.saleNumber }}
                  </button>
                </div>
                <div class="text-sm font-semibold">
                  @if (row.customerId) {
                    <button
                      type="button"
                      class="text-left text-slate-800 transition-colors hover:text-emerald-700 hover:underline"
                      (click)="openCustomer($event, row.customerId)"
                    >
                      {{ customerLabel(row.customerName) }}
                    </button>
                  } @else {
                    <span class="text-slate-800">{{ customerLabel(row.customerName) }}</span>
                  }
                </div>
                <div class="text-xs text-slate-500 lg:text-sm">{{ row.cashierName }}</div>
                <div class="flex items-center">
                  <span
                    class="rounded-full px-2 py-0.5 text-xs font-medium"
                    [ngClass]="paymentClass(row.paymentMethod)"
                  >
                    {{ paymentLabel(row.paymentMethod) }}
                  </span>
                </div>
                <!-- Items count toggle -->
                <div class="flex items-center justify-center">
                  <button
                    class="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-blue-600 hover:bg-blue-100"
                  >
                    {{ row.items.length }}
                    <app-icon
                      [name]="isExpanded(row.saleId) ? 'expand_less' : 'expand_more'"
                      size="0.9rem"
                      ariaHidden="true"
                    ></app-icon>
                  </button>
                </div>
                <div class="text-right text-sm text-slate-600">
                  {{ formatMoney(row.grossAmount) }}
                </div>
                <div class="text-right text-sm text-slate-500">
                  @if (row.discountAmount > 0) {
                    <span class="text-rose-500"> -{{ formatMoney(row.discountAmount) }} </span>
                  }
                  @if (!row.discountAmount) {
                    <span>—</span>
                  }
                </div>
                <div class="text-right text-sm text-slate-500">
                  @if (row.taxAmount > 0) {
                    <span>{{ formatMoney(row.taxAmount) }}</span>
                  }
                  @if (!row.taxAmount) {
                    <span>—</span>
                  }
                </div>
                <div class="text-right text-sm font-bold text-emerald-700">
                  {{ formatMoney(row.netAmount) }}
                </div>
                <div class="text-right text-sm text-slate-700">
                  {{ formatMoney(row.paidAmount) }}
                </div>
                <div
                  class="text-right text-sm font-semibold"
                  [ngClass]="row.balance > 0 ? 'text-amber-700' : 'text-emerald-700'"
                >
                  {{ formatMoney(row.balance) }}
                </div>
              </div>
            </div>
            <!-- Expanded product lines -->
            @if (isExpanded(row.saleId)) {
              <div
                class="border-b border-dashed border-slate-200 bg-slate-50 px-4 pb-3 pt-1 last:border-b-0"
              >
                <div class="overflow-x-auto">
                  <table class="w-full text-xs">
                    <thead>
                      <tr
                        class="text-left text-xs font-semibold uppercase tracking-wide text-slate-400"
                      >
                        <th class="pb-1.5 pr-4">{{ t('common.product') }}</th>
                        <th class="pb-1.5 pr-4 text-right">SKU</th>
                        <th class="pb-1.5 pr-4 text-right">{{ t('common.qty') }}</th>
                        <th class="pb-1.5 pr-4 text-right">
                          {{ t('reports.sales_detail.table.unit_price') }}
                        </th>
                        <th class="pb-1.5 pr-4 text-right">
                          {{ t('reports.sales_detail.table.discount') }}
                        </th>
                        <th class="pb-1.5 text-right">
                          {{ t('reports.sales_detail.table.line_total') }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (item of row.items; track item) {
                        <tr class="border-t border-slate-100">
                          <td class="py-1.5 pr-4 font-medium text-slate-700">
                            {{ itemLabel(item) }}
                          </td>
                          <td class="py-1.5 pr-4 text-right font-mono text-slate-400">
                            {{ item.sku || '—' }}
                          </td>
                          <td class="py-1.5 pr-4 text-right text-slate-600">
                            {{ formatQty(item.quantity) }}
                          </td>
                          <td class="py-1.5 pr-4 text-right text-slate-600">
                            {{ formatMoney(item.unitPrice) }}
                          </td>
                          <td class="py-1.5 pr-4 text-right">
                            @if (item.discount > 0) {
                              <span class="text-rose-500">-{{ formatMoney(item.discount) }}</span>
                            }
                            @if (!item.discount) {
                              <span class="text-slate-400">—</span>
                            }
                          </td>
                          <td class="py-1.5 text-right font-semibold text-slate-800">
                            {{ formatMoney(item.totalPrice) }}
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }
          }

          @if (summary(); as s) {
            <div class="border-t border-slate-200 bg-slate-50 px-4 py-4">
              <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div class="text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {{ t('reports.sales_detail.footer.total_net_sales') }}
                </div>
                <div class="grid gap-2 text-sm text-slate-700 sm:grid-cols-2 xl:grid-cols-5">
                  <div>
                    <strong>{{ t('reports.sales_detail.footer.gross') }}:</strong>
                    {{ formatMoney(s.totalGrossSales) }}
                  </div>
                  <div>
                    <strong>{{ t('reports.sales_detail.footer.discount') }}:</strong>
                    {{ formatMoney(s.totalDiscount) }}
                  </div>
                  <div>
                    <strong>{{ t('reports.sales_detail.footer.tax') }}:</strong>
                    {{ formatMoney(s.totalTax) }}
                  </div>
                  <div>
                    <strong>{{ t('reports.sales_detail.footer.paid') }}:</strong>
                    {{ formatMoney(s.totalPaidAmount) }}
                  </div>
                  <div>
                    <strong>{{ t('reports.sales_detail.footer.balance') }}:</strong>
                    {{ formatMoney(s.totalBalance) }}
                  </div>
                </div>
              </div>
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class DetailSaleReportPageComponent {
  private i18n = inject(I18nService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  onFilterChange() {
    this.loadReport();
  }

  clearFilters() {
    this.filters = {
      from: this.today(-7),
      to: this.today(0),
      customerId: '',
      storeId: '',
      cashierId: '',
      payment: '',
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
    storeId: '',
    cashierId: '',
    payment: '',
  };

  private expandedRows = new Set<number>();

  rows = computed<SaleRow[]>(() => this.report()?.sales || []);
  summary = computed<ReportSummary | null>(() => this.report()?.summary ?? null);
  paymentBreakdown = computed<PaymentBreakdown[]>(() => this.report()?.paymentBreakdown || []);
  customerOptions = computed<FilterOption[]>(() => this.report()?.customers || []);
  storeOptions = computed<FilterOption[]>(() => this.report()?.stores || []);
  cashierOptions = computed<FilterOption[]>(() => this.report()?.cashiers || []);
  paymentOptions = computed<FilterOption[]>(() => this.report()?.paymentOptions || []);

  constructor() {
    this.currency.load();
    this.loadBusinessSettings();
    this.applyRouteFilters();
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    this.expandedRows.clear();
    const params = new URLSearchParams({ from: this.filters.from, to: this.filters.to });
    if (this.filters.customerId) params.set('customerId', this.filters.customerId);
    if (this.filters.storeId) params.set('storeId', this.filters.storeId);
    if (this.filters.cashierId) params.set('cashierId', this.filters.cashierId);
    if (this.filters.payment) params.set('payment', this.filters.payment);

    this.api.get<any>(`/api/reports/sales?${params.toString()}`).subscribe({
      next: res => this.report.set(this.normalizeReportResponse(res)),
      error: () => this.report.set(null),
      complete: () => this.loading.set(false),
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

  openInvoice(event: Event, saleId: number) {
    event.stopPropagation();
    void this.router.navigate(['/invoice', saleId]);
  }

  openCustomer(event: Event, customerId?: number) {
    event.stopPropagation();
    if (!customerId) {
      return;
    }
    void this.router.navigate(['/customers', customerId]);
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
      this.t('reports.sales_detail.table.balance'),
    ]);

    for (const row of this.rows()) {
      if (row.items.length === 0) {
        lines.push([
          row.saleDate,
          row.saleNumber,
          this.customerLabel(row.customerName),
          row.cashierName,
          this.paymentLabel(row.paymentMethod),
          '',
          '',
          '',
          '',
          '',
          '',
          String(row.grossAmount),
          String(row.discountAmount),
          String(row.taxAmount),
          String(row.netAmount),
          String(row.paidAmount),
          String(row.balance),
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
            idx === 0 ? String(row.balance) : '',
          ]);
        });
      }
    }

    const s = this.summary();
    if (s) {
      lines.push([]);
      lines.push([
        this.t('reports.sales_detail.csv.total'),
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        String(s.totalGrossSales),
        String(s.totalDiscount),
        String(s.totalTax),
        String(s.totalNetSales),
        String(s.totalPaidAmount),
        String(s.totalBalance),
      ]);
    }

    const header = lines[0];
    const totalStart = lines.findIndex(
      line => line[0] === this.t('reports.sales_detail.csv.total')
    );
    exportStyledExcel({
      fileName: `sales-detail-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.t('reports.sales_detail.title'),
      subtitle: `${this.filters.from} - ${this.filters.to}`,
      sections: [
        {
          headers: header,
          rows: totalStart > 0 ? lines.slice(1, totalStart - 1) : lines.slice(1),
          footerRows: totalStart > 0 ? [lines[totalStart]] : [],
        },
      ],
    });
  }

  printReport() {
    window.print();
  }

  paymentClass(method: string): string {
    switch ((method || '').toUpperCase()) {
      case 'CASH':
        return 'bg-emerald-100 text-emerald-700';
      case 'CARD':
        return 'bg-blue-100 text-blue-700';
      case 'CREDIT':
        return 'bg-amber-100 text-amber-700';
      case 'KHQR':
      case 'QR':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-slate-100 text-slate-600';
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
      'N/A': 'reports.sales_detail.payment.na',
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
    return d.toLocaleDateString(this.i18n.lang() === 'km' ? 'km-KH' : 'en-GB', {
      day: '2-digit',
      month: 'short',
    });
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
      next: res => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {},
    });
  }

  private normalizeReportResponse(report: any) {
    const sales = Array.isArray(report?.sales) ? report.sales : [];
    const normalizedSales = sales.map((row: any) => {
      const netAmount = this.toNumber(row?.netAmount);
      const paidAmount = this.toNumber(row?.paidAmount);
      const taxAmount = this.toNumber(row?.taxAmount);
      const discountAmount = this.toNumber(row?.discountAmount);
      const calculatedGross = Math.max(
        0,
        Number((netAmount + discountAmount - taxAmount).toFixed(2))
      );
      const balance = Math.max(0, Number((netAmount - paidAmount).toFixed(2)));
      const items = Array.isArray(row?.items)
        ? row.items.map((item: any) => ({
            ...item,
            quantity: this.toNumber(item?.quantity),
            unitPrice: this.toNumber(item?.unitPrice),
            totalPrice: this.toNumber(item?.totalPrice),
            discount: this.toNumber(item?.discount),
          }))
        : [];
      const itemTotal = items.reduce(
        (sum: number, item: SaleItem) => sum + this.toNumber(item.totalPrice),
        0
      );
      const invoiceAdjustment = Number((calculatedGross - itemTotal).toFixed(2));
      if (Math.abs(invoiceAdjustment) >= 0.01) {
        items.push({
          productNameEn: this.t('reports.sales_detail.adjustment'),
          productNameKm: this.t('reports.sales_detail.adjustment'),
          sku: '',
          quantity: 1,
          unitPrice: invoiceAdjustment,
          totalPrice: invoiceAdjustment,
          discount: 0,
          isAdjustment: true,
        });
      }
      return {
        ...row,
        grossAmount: Math.max(this.toNumber(row?.grossAmount), calculatedGross),
        netAmount,
        paidAmount,
        balance,
        taxAmount,
        discountAmount,
        items,
      };
    });

    const summary = report?.summary
      ? {
          ...report.summary,
          totalGrossSales: normalizedSales.reduce(
            (sum: number, row: any) => sum + this.toNumber(row.grossAmount),
            0
          ),
          totalNetSales: normalizedSales.reduce(
            (sum: number, row: any) => sum + this.toNumber(row.netAmount),
            0
          ),
          totalPaidAmount: normalizedSales.reduce(
            (sum: number, row: any) => sum + this.toNumber(row.paidAmount),
            0
          ),
          totalBalance: normalizedSales.reduce(
            (sum: number, row: any) => sum + this.toNumber(row.balance),
            0
          ),
          totalTax: normalizedSales.reduce(
            (sum: number, row: any) => sum + this.toNumber(row.taxAmount),
            0
          ),
          totalDiscount: normalizedSales.reduce(
            (sum: number, row: any) => sum + this.toNumber(row.discountAmount),
            0
          ),
          totalSalesCount: normalizedSales.length,
          totalItemsSold: normalizedSales.reduce(
            (sum: number, row: any) =>
              sum +
              row.items.reduce(
                (itemSum: number, item: SaleItem) =>
                  itemSum + ((item as any).isAdjustment ? 0 : this.toNumber(item.quantity)),
                0
              ),
            0
          ),
          averageSaleAmount: normalizedSales.length
            ? normalizedSales.reduce(
                (sum: number, row: any) => sum + this.toNumber(row.netAmount),
                0
              ) / normalizedSales.length
            : 0,
        }
      : null;

    return {
      ...report,
      sales: normalizedSales,
      summary,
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

  private applyRouteFilters() {
    const params = this.route.snapshot.queryParamMap;
    this.filters = {
      from: params.get('from') || this.filters.from,
      to: params.get('to') || this.filters.to,
      customerId: params.get('customerId') || this.filters.customerId,
      storeId: params.get('storeId') || this.filters.storeId,
      cashierId: params.get('cashierId') || this.filters.cashierId,
      payment: params.get('payment') || this.filters.payment,
    };

    this.route.queryParamMap.subscribe(queryParams => {
      const nextFilters = {
        from: queryParams.get('from') || this.today(-7),
        to: queryParams.get('to') || this.today(0),
        customerId: queryParams.get('customerId') || '',
        storeId: queryParams.get('storeId') || '',
        cashierId: queryParams.get('cashierId') || '',
        payment: queryParams.get('payment') || '',
      };

      const changed =
        nextFilters.from !== this.filters.from ||
        nextFilters.to !== this.filters.to ||
        nextFilters.customerId !== this.filters.customerId ||
        nextFilters.storeId !== this.filters.storeId ||
        nextFilters.cashierId !== this.filters.cashierId ||
        nextFilters.payment !== this.filters.payment;

      if (!changed) return;
      this.filters = nextFilters;
      this.loadReport();
    });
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
