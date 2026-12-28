import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type FilterOption = { value: string; label: string };
type ExpenseRow = {
  date: string;
  expenseNumber: string | null;
  categoryId: number | null;
  categoryNameEn: string | null;
  categoryNameKm: string | null;
  description: string | null;
  status: string | null;
  paymentMethod: string | null;
  reference: string | null;
  approvedByName: string | null;
  amount: number;
};

type CategorySummary = {
  categoryId: number | null;
  categoryNameEn: string | null;
  categoryNameKm: string | null;
  color: string | null;
  totalAmount: number;
  count: number;
};

@Component({
  selector: 'app-expense-report-page',
  imports: [FormsModule, IconComponent, DatePipe],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section class="pos-section">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="receipt_long" size="1.1rem" ariaHidden="true"></app-icon>
              {{ t('reports.expense.label') }}
            </div>
            <div class="pos-heading">{{ t('reports.expense.title') }}</div>
            <div class="pos-subtitle">{{ t('reports.expense.subtitle') }}</div>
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
            <label class="pos-label">{{ t('reports.expense.category') }}</label>
            <select class="pos-input" [(ngModel)]="filters.categoryId">
              <option value="">{{ t('common.all') }}</option>
              @for (option of categoryOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('reports.expense.status') }}</label>
            <select class="pos-input" [(ngModel)]="filters.status">
              <option value="ALL">{{ t('common.all') }}</option>
              <option value="APPROVED">{{ t('expenses.status_approved') }}</option>
              <option value="DRAFT">{{ t('expenses.status_draft') }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.payment_method') }}</label>
            <select class="pos-input" [(ngModel)]="filters.method">
              <option value="ALL">{{ t('common.all') }}</option>
              @for (option of methodOptions(); track option) {
                <option [value]="option.value">{{ methodLabel(option.value) }}</option>
              }
            </select>
          </div>
        </div>
      </section>

      <section class="grid gap-4 xl:grid-cols-4">
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.expense.total_amount') }}</div>
          <div class="mt-2 text-2xl font-bold text-slate-900">
            {{ formatMoney(totals().totalAmount) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.expense.approved_amount') }}</div>
          <div class="mt-2 text-2xl font-bold text-emerald-700">
            {{ formatMoney(totals().approvedAmount) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.expense.draft_amount') }}</div>
          <div class="mt-2 text-2xl font-bold text-amber-700">
            {{ formatMoney(totals().draftAmount) }}
          </div>
        </div>
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.expense.entries') }}</div>
          <div class="mt-2 text-2xl font-bold text-slate-900">{{ totals().totalCount || 0 }}</div>
        </div>
      </section>

      <section class="pos-section">
        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div
            class="grid grid-cols-[0.9fr_0.9fr_0.9fr_1.5fr_0.8fr_0.9fr_0.9fr_0.8fr] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            <div>{{ t('common.date') }}</div>
            <div>{{ t('reports.expense.expense_no') }}</div>
            <div>{{ t('reports.expense.category') }}</div>
            <div>{{ t('reports.expense.description') }}</div>
            <div>{{ t('reports.expense.status') }}</div>
            <div>{{ t('common.payment_method') }}</div>
            <div>{{ t('common.reference') }}</div>
            <div class="text-right">{{ t('common.amount') }}</div>
          </div>

          @for (row of rows(); track row) {
            <div
              class="grid grid-cols-[0.9fr_0.9fr_0.9fr_1.5fr_0.8fr_0.9fr_0.9fr_0.8fr] gap-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 last:border-b-0"
            >
              <div class="font-semibold text-slate-900">{{ row.date | date: 'dd MMM yyyy' }}</div>
              <div>{{ row.expenseNumber || '-' }}</div>
              <div>{{ categoryLabel(row) }}</div>
              <div>
                <div class="font-semibold text-slate-900">{{ row.description || '-' }}</div>
                @if (row.approvedByName) {
                  <div class="text-xs text-slate-500">
                    {{ t('reports.expense.approved_by') }}: {{ row.approvedByName }}
                  </div>
                }
              </div>
              <div>
                <span
                  class="status-badge"
                  [class.is-approved]="row.status === 'APPROVED'"
                  [class.is-draft]="row.status === 'DRAFT'"
                  >{{ statusLabel(row.status) }}</span
                >
              </div>
              <div>{{ methodLabel(row.paymentMethod) }}</div>
              <div>{{ row.reference || '-' }}</div>
              <div class="text-right font-semibold">{{ formatMoney(row.amount) }}</div>
            </div>
          }

          @if (!rows().length && !loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.expense.empty') }}
            </div>
          }

          @if (loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('common.loading') }}
            </div>
          }
        </div>
      </section>

      <section class="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <div class="rounded-3xl border border-slate-200 bg-white p-5">
          <div class="pos-label">{{ t('reports.expense.summary') }}</div>
          <div class="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <strong>{{ t('reports.expense.total_amount') }}:</strong>
              {{ formatMoney(totals().totalAmount) }}
            </div>
            <div>
              <strong>{{ t('reports.expense.approved') }}:</strong> {{ totals().approvedCount }}
            </div>
            <div>
              <strong>{{ t('reports.expense.draft') }}:</strong> {{ totals().draftCount }}
            </div>
            <div>
              <strong>{{ t('reports.expense.categories_count') }}:</strong>
              {{ totals().categories }}
            </div>
          </div>
        </div>

        <div class="rounded-3xl border border-slate-200 bg-white p-5">
          <div class="pos-label">{{ t('reports.expense.by_category') }}</div>
          <div class="mt-4 space-y-3">
            @for (summary of byCategory(); track summary) {
              <div
                class="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 px-4 py-3"
              >
                <div class="min-w-0">
                  <div class="font-semibold text-slate-900">
                    {{ categorySummaryLabel(summary) }}
                  </div>
                  <div class="text-xs text-slate-500">
                    {{ summary.count }} {{ t('reports.expense.entries').toLowerCase() }}
                  </div>
                </div>
                <div class="text-right font-semibold text-slate-900">
                  {{ formatMoney(summary.totalAmount) }}
                </div>
              </div>
            }
            @if (!byCategory().length) {
              <div class="text-sm text-slate-500">{{ t('reports.expense.empty_category') }}</div>
            }
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .status-badge {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 0.22rem 0.55rem;
        font-size: 0.74rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        background: #e2e8f0;
        color: #475569;
      }
      .status-badge.is-approved {
        background: #dcfce7;
        color: #166534;
      }
      .status-badge.is-draft {
        background: #fef3c7;
        color: #92400e;
      }
    `,
  ],
})
export class ExpenseReportPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);

  loading = signal(false);
  report = signal<any>({
    rows: [],
    byCategory: [],
    totals: {
      totalAmount: 0,
      approvedAmount: 0,
      draftAmount: 0,
      totalCount: 0,
      approvedCount: 0,
      draftCount: 0,
      categories: 0,
    },
    categories: [],
    methods: [],
  });

  filters = {
    from: this.formatDateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    to: this.formatDateInput(new Date()),
    categoryId: '',
    status: 'ALL',
    method: 'ALL',
  };

  rows = computed<ExpenseRow[]>(() => this.report().rows || []);
  byCategory = computed<CategorySummary[]>(() => this.report().byCategory || []);
  categoryOptions = computed<FilterOption[]>(() => this.report().categories || []);
  methodOptions = computed<FilterOption[]>(() => this.report().methods || []);
  totals = computed(
    () =>
      this.report().totals || {
        totalAmount: 0,
        approvedAmount: 0,
        draftAmount: 0,
        totalCount: 0,
        approvedCount: 0,
        draftCount: 0,
        categories: 0,
      }
  );

  constructor() {
    this.currency.load();
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    const params = new URLSearchParams({
      from: this.filters.from,
      to: this.filters.to,
    });
    if (this.filters.categoryId) params.set('categoryId', this.filters.categoryId);
    if (this.filters.status && this.filters.status !== 'ALL')
      params.set('status', this.filters.status);
    if (this.filters.method && this.filters.method !== 'ALL')
      params.set('method', this.filters.method);

    this.api.get<any>(`/api/reports/expense?${params.toString()}`).subscribe({
      next: res => this.report.set(res || this.report()),
      error: () =>
        this.report.set({
          rows: [],
          byCategory: [],
          totals: {
            totalAmount: 0,
            approvedAmount: 0,
            draftAmount: 0,
            totalCount: 0,
            approvedCount: 0,
            draftCount: 0,
            categories: 0,
          },
          categories: [],
          methods: [],
        }),
      complete: () => this.loading.set(false),
    });
  }

  exportExcel() {
    const header = [
      this.t('common.date'),
      this.t('reports.expense.expense_no'),
      this.t('reports.expense.category'),
      this.t('reports.expense.description'),
      this.t('reports.expense.status'),
      this.t('common.payment_method'),
      this.t('common.reference'),
      this.t('common.amount'),
    ];
    const lines = this.rows().map(row => [
      row.date,
      row.expenseNumber || '',
      this.categoryLabel(row),
      row.description || '',
      this.statusLabel(row.status),
      this.methodLabel(row.paymentMethod),
      row.reference || '',
      String(row.amount ?? 0),
    ]);
    lines.push([
      this.t('reports.expense.total_row'),
      '',
      '',
      '',
      '',
      '',
      '',
      String(this.totals().totalAmount ?? 0),
    ]);
    exportStyledExcel({
      fileName: `expense-report-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.t('reports.expense.title'),
      subtitle: `${this.filters.from} - ${this.filters.to}`,
      sections: [
        { headers: header, rows: lines.slice(0, -1), footerRows: [lines[lines.length - 1]] },
      ],
    });
  }

  printReport() {
    window.print();
  }

  categoryLabel(row: ExpenseRow) {
    const lang = this.i18n.lang();
    return (
      (lang === 'km' ? row.categoryNameKm : row.categoryNameEn) ||
      row.categoryNameEn ||
      row.categoryNameKm ||
      '-'
    );
  }

  categorySummaryLabel(summary: CategorySummary) {
    const lang = this.i18n.lang();
    return (
      (lang === 'km' ? summary.categoryNameKm : summary.categoryNameEn) ||
      summary.categoryNameEn ||
      summary.categoryNameKm ||
      '-'
    );
  }

  statusLabel(status: string | null) {
    if (status === 'APPROVED') return this.t('expenses.status_approved');
    if (status === 'DRAFT') return this.t('expenses.status_draft');
    return status || '-';
  }

  methodLabel(method: string | null) {
    const key = `expenses.method_${(method || '').toLowerCase()}`;
    const label = this.t(key);
    return label !== key ? label : method || '-';
  }

  formatMoney(value: number | null | undefined) {
    return `${this.currency.symbol()} ${Number(value ?? 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  private formatDateInput(date: Date) {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
}
