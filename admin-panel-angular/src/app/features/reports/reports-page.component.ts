import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type FilterOption = { value: string; label: string };
type SalesSummaryRow = {
  date: string;
  orders: number;
  quantity: number;
  gross: number;
  discount: number;
  tax: number;
  net: number;
};

@Component({
  selector: 'app-reports-page',
  imports: [FormsModule, IconComponent, DatePipe],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section class="pos-section">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="analytics" size="1.1rem" ariaHidden="true"></app-icon>
              {{ t('reports.sales_summary.label') }}
            </div>
            <div class="pos-heading">{{ t('reports.sales_summary.title') }}</div>
            <div class="pos-subtitle">{{ t('reports.sales_summary.subtitle') }}</div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="pos-button" (click)="loadReport()">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.search') }}
            </button>
            <button class="pos-secondary-button" (click)="exportExcel()">
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.export_excel') }}
            </button>
            <button class="pos-secondary-button" (click)="printReport()">
              <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.print') }}
            </button>
          </div>
        </div>

        <div class="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label class="pos-label">{{ t('common.date_from') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="filters.from" />
          </div>
          <div>
            <label class="pos-label">{{ t('common.date_to') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="filters.to" />
          </div>
          <div>
            <label class="pos-label">{{ t('common.store') }}</label>
            <select class="pos-input" [(ngModel)]="filters.storeId">
              <option value="">{{ t('common.all') }}</option>
              @for (option of storeOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.cashier') }}</label>
            <select class="pos-input" [(ngModel)]="filters.cashierId">
              <option value="">{{ t('common.all') }}</option>
              @for (option of cashierOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.payment') }}</label>
            <select class="pos-input" [(ngModel)]="filters.payment">
              <option value="">{{ t('common.all') }}</option>
              @for (option of paymentOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>
        </div>
      </section>

      <section class="pos-section">
        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div
            class="grid grid-cols-[1fr_0.8fr_0.8fr_1fr_1fr_1fr_1fr] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            <div>{{ t('common.date') }}</div>
            <div class="text-right">{{ t('reports.sales_summary.orders') }}</div>
            <div class="text-right">{{ t('reports.sales_summary.qty') }}</div>
            <div class="text-right">{{ t('reports.sales_summary.gross') }}</div>
            <div class="text-right">{{ t('reports.sales_summary.discount') }}</div>
            <div class="text-right">{{ t('reports.sales_summary.tax') }}</div>
            <div class="text-right">{{ t('reports.sales_summary.net') }}</div>
          </div>

          @for (row of rows(); track row) {
            <button
              type="button"
              class="grid w-full grid-cols-[1fr_0.8fr_0.8fr_1fr_1fr_1fr_1fr] gap-3 border-b border-slate-100 px-4 py-3 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 last:border-b-0"
              (click)="openSalesDetail(row)"
            >
              <div class="font-semibold text-slate-900">{{ row.date | date: 'dd MMM yyyy' }}</div>
              <div class="text-right">{{ row.orders }}</div>
              <div class="text-right">{{ formatQty(row.quantity) }}</div>
              <div class="text-right font-semibold">{{ formatMoney(row.gross) }}</div>
              <div class="text-right">{{ formatMoney(row.discount) }}</div>
              <div class="text-right">{{ formatMoney(row.tax) }}</div>
              <div class="text-right font-semibold text-emerald-700">
                {{ formatMoney(row.net) }}
              </div>
            </button>
          }

          @if (!rows().length && !loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.sales_summary.empty') }}
            </div>
          }

          @if (loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('common.loading') }}
            </div>
          }
        </div>
      </section>

      <section class="pos-section">
        <div
          class="flex flex-col gap-4 rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white px-5 py-5 md:flex-row md:items-center md:justify-between"
        >
          <div>
            <div class="pos-label">{{ t('reports.sales_summary.total_sales') }}</div>
            <div class="text-3xl font-bold text-emerald-700">
              {{ formatMoney(totals().totalSales) }}
            </div>
          </div>
          <div class="grid gap-3 text-sm text-slate-600 sm:grid-cols-3 xl:grid-cols-6">
            <div>
              <strong>{{ t('reports.sales_summary.orders') }}:</strong> {{ totals().orders }}
            </div>
            <div>
              <strong>{{ t('reports.sales_summary.qty') }}:</strong>
              {{ formatQty(totals().quantity) }}
            </div>
            <div>
              <strong>{{ t('reports.sales_summary.gross') }}:</strong>
              {{ formatMoney(totals().gross) }}
            </div>
            <div>
              <strong>{{ t('reports.sales_summary.discount') }}:</strong>
              {{ formatMoney(totals().discount) }}
            </div>
            <div>
              <strong>{{ t('reports.sales_summary.tax') }}:</strong> {{ formatMoney(totals().tax) }}
            </div>
            <div>
              <strong>{{ t('reports.sales_summary.net') }}:</strong> {{ formatMoney(totals().net) }}
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class ReportsPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  private router = inject(Router);
  readonly currencySymbol = this.currency.symbol;

  loading = signal(false);
  businessSettings = signal<any>({ currency: 'KHR' });
  report = signal<any>({
    rows: [],
    totals: { totalSales: 0, gross: 0, discount: 0, tax: 0, net: 0, quantity: 0, orders: 0 },
    stores: [],
    cashiers: [],
    payments: [],
  });

  filters = {
    from: this.formatDateInput(new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)),
    to: this.formatDateInput(new Date()),
    storeId: '',
    cashierId: '',
    payment: '',
  };

  rows = computed<SalesSummaryRow[]>(() => this.report().rows || []);
  totals = computed(
    () =>
      this.report().totals || {
        totalSales: 0,
        gross: 0,
        discount: 0,
        tax: 0,
        net: 0,
        quantity: 0,
        orders: 0,
      }
  );
  storeOptions = computed<FilterOption[]>(() => this.report().stores || []);
  cashierOptions = computed<FilterOption[]>(() => this.report().cashiers || []);
  paymentOptions = computed<FilterOption[]>(() => this.report().payments || []);
  lang = this.i18n.lang;

  constructor() {
    this.currency.load();
    this.loadBusinessSettings();
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    const params = new URLSearchParams({
      from: this.filters.from,
      to: this.filters.to,
    });
    if (this.filters.storeId) params.set('storeId', this.filters.storeId);
    if (this.filters.cashierId) params.set('cashierId', this.filters.cashierId);
    if (this.filters.payment) params.set('payment', this.filters.payment);

    this.api.get<any>(`/api/reports/sales-summary?${params.toString()}`).subscribe({
      next: res => this.report.set(res || this.report()),
      error: () =>
        this.report.set({
          rows: [],
          totals: { totalSales: 0, gross: 0, discount: 0, tax: 0, net: 0, quantity: 0, orders: 0 },
          stores: [],
          cashiers: [],
          payments: [],
        }),
      complete: () => this.loading.set(false),
    });
  }

  exportExcel() {
    const header = [
      this.t('common.date'),
      this.t('reports.sales_summary.orders'),
      this.t('reports.sales_summary.qty'),
      this.t('reports.sales_summary.gross'),
      this.t('reports.sales_summary.discount'),
      this.t('reports.sales_summary.tax'),
      this.t('reports.sales_summary.net'),
    ];
    const lines = this.rows().map(row => [
      row.date,
      String(row.orders),
      String(row.quantity ?? 0),
      String(row.gross ?? 0),
      String(row.discount ?? 0),
      String(row.tax ?? 0),
      String(row.net ?? 0),
    ]);
    lines.push([
      this.t('reports.sales_summary.total_row'),
      String(this.totals().orders ?? 0),
      String(this.totals().quantity ?? 0),
      String(this.totals().gross ?? 0),
      String(this.totals().discount ?? 0),
      String(this.totals().tax ?? 0),
      String(this.totals().net ?? 0),
    ]);
    exportStyledExcel({
      fileName: `sales-summary-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.t('reports.sales_summary.title'),
      subtitle: `${this.filters.from} - ${this.filters.to}`,
      sections: [
        { headers: header, rows: lines.slice(0, -1), footerRows: [lines[lines.length - 1]] },
      ],
    });
  }

  printReport() {
    window.print();
  }

  openSalesDetail(row: SalesSummaryRow) {
    const date = this.formatRouteDate(row.date);
    const queryParams: Record<string, string> = {
      from: date,
      to: date,
    };
    if (this.filters.storeId) queryParams['storeId'] = this.filters.storeId;
    if (this.filters.cashierId) queryParams['cashierId'] = this.filters.cashierId;
    if (this.filters.payment) queryParams['payment'] = this.filters.payment;

    this.router.navigate(['/reports/sales-detail'], {
      queryParams,
    });
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  formatMoney(value: number) {
    const numeric = Number(value || 0);
    const sym = this.currencySymbol();
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `${sym} ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `${sym} ${numeric.toFixed(2)}`;
  }

  formatQty(value: number) {
    const numeric = Number(value || 0);
    return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2);
  }

  private loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {},
    });
  }

  private downloadBlob(blob: Blob, filename: string) {
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.click();
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
  }

  private formatDateInput(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private formatRouteDate(value: string) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }
    return parsed.toISOString().slice(0, 10);
  }
}
