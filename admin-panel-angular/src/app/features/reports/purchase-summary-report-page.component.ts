import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type FilterOption = { value: string; label: string };
type PurchaseSummaryRow = {
  date: string;
  purchaseOrders: number;
  goodsReceipts: number;
  supplierBills: number;
  orderedValue: number;
  receivedValue: number;
  billedValue: number;
  paidValue: number;
  outstandingValue: number;
};

@Component({
  selector: 'app-purchase-summary-report-page',
  imports: [FormsModule, IconComponent, DatePipe, SearchSelectComponent],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section class="pos-section">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="shopping_cart" size="1.1rem" ariaHidden="true"></app-icon>
              {{ t('reports.purchase_summary.label') }}
            </div>
            <div class="pos-heading">{{ t('reports.purchase_summary.title') }}</div>
            <div class="pos-subtitle">{{ t('reports.purchase_summary.subtitle') }}</div>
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

        <div class="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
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
            <label class="pos-label">{{ t('common.supplier') }}</label>
            <app-search-select
              class="report-search-select"
              [(ngModel)]="filters.supplierId"
              [options]="supplierOptions()"
              [placeholder]="t('common.all')"
              [searchPlaceholder]="t('common.search')"
              density="compact"
            >
            </app-search-select>
          </div>
        </div>
      </section>

      <section class="grid gap-4 xl:grid-cols-5">
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.purchase_summary.total_billed') }}</div>
          <div class="mt-2 text-2xl font-bold text-slate-900">
            {{ formatMoney(totals().billedValue) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.purchase_summary.ordered_value') }}</div>
          <div class="mt-2 text-2xl font-bold text-slate-900">
            {{ formatMoney(totals().orderedValue) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.purchase_summary.received_value') }}</div>
          <div class="mt-2 text-2xl font-bold text-slate-900">
            {{ formatMoney(totals().receivedValue) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.purchase_summary.outstanding_amount') }}</div>
          <div class="mt-2 text-2xl font-bold text-amber-700">
            {{ formatMoney(totals().outstandingValue) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.purchase_summary.open_commitment') }}</div>
          <div class="mt-2 text-2xl font-bold text-sky-700">
            {{ formatMoney(totals().openCommitmentValue) }}
          </div>
        </div>
      </section>

      <section class="pos-section">
        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div
            class="grid grid-cols-[1fr_0.7fr_0.7fr_0.7fr_1fr_1fr_1fr_1fr_1fr] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            <div>{{ t('common.date') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.po_count') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.grn_count') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.bill_count') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.ordered_value') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.received_value') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.billed_value') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.paid_value') }}</div>
            <div class="text-right">{{ t('reports.purchase_summary.outstanding_amount') }}</div>
          </div>

          @for (row of rows(); track row) {
            <div
              class="grid grid-cols-[1fr_0.7fr_0.7fr_0.7fr_1fr_1fr_1fr_1fr_1fr] gap-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 last:border-b-0"
            >
              <div class="font-semibold text-slate-900">{{ row.date | date: 'dd MMM yyyy' }}</div>
              <div class="text-right">{{ row.purchaseOrders }}</div>
              <div class="text-right">{{ row.goodsReceipts }}</div>
              <div class="text-right">{{ row.supplierBills }}</div>
              <div class="text-right font-semibold">{{ formatMoney(row.orderedValue) }}</div>
              <div class="text-right">{{ formatMoney(row.receivedValue) }}</div>
              <div class="text-right">{{ formatMoney(row.billedValue) }}</div>
              <div class="text-right text-emerald-700">{{ formatMoney(row.paidValue) }}</div>
              <div class="text-right font-semibold text-amber-700">
                {{ formatMoney(row.outstandingValue) }}
              </div>
            </div>
          }

          @if (!rows().length && !loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.purchase_summary.empty') }}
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
          class="flex flex-col gap-4 rounded-3xl border border-sky-200 bg-gradient-to-r from-sky-50 to-white px-5 py-5 md:flex-row md:items-center md:justify-between"
        >
          <div>
            <div class="pos-label">{{ t('reports.purchase_summary.summary') }}</div>
            <div class="text-3xl font-bold text-sky-700">
              {{ formatMoney(totals().orderedValue) }}
            </div>
          </div>
          <div class="grid gap-3 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-6">
            <div>
              <strong>{{ t('reports.purchase_summary.po_count') }}:</strong>
              {{ totals().purchaseOrders }}
            </div>
            <div>
              <strong>{{ t('reports.purchase_summary.grn_count') }}:</strong>
              {{ totals().goodsReceipts }}
            </div>
            <div>
              <strong>{{ t('reports.purchase_summary.bill_count') }}:</strong>
              {{ totals().supplierBills }}
            </div>
            <div>
              <strong>{{ t('reports.purchase_summary.supplier_count') }}:</strong>
              {{ totals().suppliers }}
            </div>
            <div>
              <strong>{{ t('reports.purchase_summary.paid_value') }}:</strong>
              {{ formatMoney(totals().paidValue) }}
            </div>
            <div>
              <strong>{{ t('reports.purchase_summary.outstanding_amount') }}:</strong>
              {{ formatMoney(totals().outstandingValue) }}
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      :host ::ng-deep .report-search-select .search-select-trigger {
        min-height: 42px;
        border-radius: 8px;
        border-color: #cbd5e1;
        padding: 0 0.8rem !important;
        font-weight: 800;
        background: #fff;
      }
      :host ::ng-deep .report-search-select .search-select-trigger-label {
        font-size: 0.9rem;
      }
    `,
  ],
})
export class PurchaseSummaryReportPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;

  loading = signal(false);
  businessSettings = signal<any>({ currency: 'KHR' });
  report = signal<any>({
    rows: [],
    totals: {
      orderedValue: 0,
      receivedValue: 0,
      billedValue: 0,
      paidValue: 0,
      outstandingValue: 0,
      openCommitmentValue: 0,
      purchaseOrders: 0,
      goodsReceipts: 0,
      supplierBills: 0,
      suppliers: 0,
    },
    stores: [],
    suppliers: [],
  });

  filters = {
    from: this.formatDateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    to: this.formatDateInput(new Date()),
    storeId: '',
    supplierId: '',
  };

  rows = computed<PurchaseSummaryRow[]>(() => this.report().rows || []);
  totals = computed(
    () =>
      this.report().totals || {
        orderedValue: 0,
        receivedValue: 0,
        billedValue: 0,
        paidValue: 0,
        outstandingValue: 0,
        openCommitmentValue: 0,
        purchaseOrders: 0,
        goodsReceipts: 0,
        supplierBills: 0,
        suppliers: 0,
      }
  );
  storeOptions = computed<FilterOption[]>(() => this.report().stores || []);
  supplierOptions = computed<SearchSelectOption[]>(() => [
    { value: '', label: this.t('common.all') },
    ...((this.report().suppliers || []) as FilterOption[]).map(option => ({
      value: option.value,
      label: option.label,
      searchText: option.label,
    })),
  ]);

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
    if (this.filters.supplierId) params.set('supplierId', this.filters.supplierId);

    this.api.get<any>(`/api/reports/purchase-summary?${params.toString()}`).subscribe({
      next: res => this.report.set(res || this.report()),
      error: () =>
        this.report.set({
          rows: [],
          totals: {
            orderedValue: 0,
            receivedValue: 0,
            billedValue: 0,
            paidValue: 0,
            outstandingValue: 0,
            openCommitmentValue: 0,
            purchaseOrders: 0,
            goodsReceipts: 0,
            supplierBills: 0,
            suppliers: 0,
          },
          stores: [],
          suppliers: [],
        }),
      complete: () => this.loading.set(false),
    });
  }

  exportExcel() {
    const header = [
      this.t('common.date'),
      this.t('reports.purchase_summary.po_count'),
      this.t('reports.purchase_summary.grn_count'),
      this.t('reports.purchase_summary.bill_count'),
      this.t('reports.purchase_summary.ordered_value'),
      this.t('reports.purchase_summary.received_value'),
      this.t('reports.purchase_summary.billed_value'),
      this.t('reports.purchase_summary.paid_value'),
      this.t('reports.purchase_summary.outstanding_amount'),
    ];
    const lines = this.rows().map(row => [
      row.date,
      String(row.purchaseOrders ?? 0),
      String(row.goodsReceipts ?? 0),
      String(row.supplierBills ?? 0),
      String(row.orderedValue ?? 0),
      String(row.receivedValue ?? 0),
      String(row.billedValue ?? 0),
      String(row.paidValue ?? 0),
      String(row.outstandingValue ?? 0),
    ]);
    lines.push([
      this.t('reports.purchase_summary.total_row'),
      String(this.totals().purchaseOrders ?? 0),
      String(this.totals().goodsReceipts ?? 0),
      String(this.totals().supplierBills ?? 0),
      String(this.totals().orderedValue ?? 0),
      String(this.totals().receivedValue ?? 0),
      String(this.totals().billedValue ?? 0),
      String(this.totals().paidValue ?? 0),
      String(this.totals().outstandingValue ?? 0),
    ]);
    exportStyledExcel({
      fileName: `purchase-summary-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.t('reports.purchase_summary.title'),
      subtitle: `${this.filters.from} - ${this.filters.to}`,
      sections: [
        { headers: header, rows: lines.slice(0, -1), footerRows: [lines[lines.length - 1]] },
      ],
    });
  }

  printReport() {
    window.print();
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

  private loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {},
    });
  }

  private downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private formatDateInput(date: Date) {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  }
}
