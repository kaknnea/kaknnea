import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type ProfitLossInvoiceRow = {
  saleId: number;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  status: string;
  paymentMethod: string;
  grossAmount: number;
  discountAmount: number;
  taxAmount: number;
  netAmount: number;
  paidAmount: number;
  balance: number;
};

type ProfitLossExpenseRow = {
  expenseId: number;
  expenseDate: string;
  expenseNumber: string;
  categoryNameEn?: string | null;
  categoryNameKm?: string | null;
  description?: string | null;
  paymentMethod?: string | null;
  reference?: string | null;
  amount: number;
};

type ProfitLossTotals = {
  invoiceCount: number;
  totalGrossSales: number;
  totalDiscount: number;
  totalTax: number;
  totalNetSales: number;
  totalPaidAmount: number;
  totalBalance: number;
  totalExpenses: number;
  netProfit: number;
};

@Component({
  selector: 'app-profit-loss-report-page',
  imports: [FormsModule, IconComponent, DatePipe],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section class="pos-section">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="trending_up" size="1.1rem" ariaHidden="true"></app-icon>
              {{ t('reports.profit_loss.label') }}
            </div>
            <div class="pos-heading">{{ t('reports.profit_loss.title') }}</div>
            <div class="pos-subtitle">{{ t('reports.profit_loss.subtitle') }}</div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="pos-button" (click)="loadReport()">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.search') }}
            </button>
            <button class="pos-secondary-button" (click)="exportCsv()">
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
          <div
            class="xl:col-span-2 rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
          >
            {{ t('reports.profit_loss.helper') }}
          </div>
        </div>
      </section>

      <section class="grid gap-4 xl:grid-cols-3">
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
          <div class="pos-label">{{ t('reports.profit_loss.invoices') }}</div>
          <div class="mt-2 text-2xl font-bold text-slate-900">{{ totals().invoiceCount }}</div>
          <div class="mt-1 text-xs text-slate-500">{{ t('reports.profit_loss.invoice_hint') }}</div>
        </div>
        <div
          class="rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white px-5 py-4"
        >
          <div class="pos-label">{{ t('reports.profit_loss.sales_total') }}</div>
          <div class="mt-2 text-2xl font-bold text-blue-700">
            {{ formatMoney(totals().totalGrossSales) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ t('reports.profit_loss.net') }} {{ formatMoney(totals().totalNetSales) }}
          </div>
        </div>
        <div
          class="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50 to-white px-5 py-4"
        >
          <div class="pos-label">{{ t('reports.profit_loss.expenses_total') }}</div>
          <div class="mt-2 text-2xl font-bold text-rose-700">
            {{ formatMoney(totals().totalExpenses) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ expenses().length }} {{ t('reports.profit_loss.approved_expense_entries') }}
          </div>
        </div>
        <div
          class="rounded-3xl border px-5 py-4"
          [class.border-emerald-200]="totals().netProfit >= 0"
          [class.bg-gradient-to-br]="true"
          [class.from-emerald-50]="totals().netProfit >= 0"
          [class.to-white]="true"
          [class.border-amber-200]="totals().netProfit < 0"
          [class.from-amber-50]="totals().netProfit < 0"
        >
          <div class="pos-label">{{ t('reports.profit_loss.net_profit') }}</div>
          <div
            class="mt-2 text-2xl font-bold"
            [class.text-emerald-700]="totals().netProfit >= 0"
            [class.text-amber-700]="totals().netProfit < 0"
          >
            {{ formatMoney(totals().netProfit) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ t('reports.profit_loss.net_profit_hint') }}
          </div>
        </div>
      </section>

      <section class="grid gap-4 xl:grid-cols-2">
        <div
          class="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white px-5 py-4"
        >
          <div class="pos-label">{{ t('reports.profit_loss.paid_collection') }}</div>
          <div class="mt-2 text-2xl font-bold text-emerald-700">
            {{ formatMoney(totals().totalPaidAmount) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ t('reports.profit_loss.paid_collection_hint') }}
          </div>
        </div>
        <div
          class="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white px-5 py-4"
        >
          <div class="pos-label">{{ t('reports.profit_loss.unpaid_balance') }}</div>
          <div class="mt-2 text-2xl font-bold text-amber-700">
            {{ formatMoney(totals().totalBalance) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ t('reports.profit_loss.unpaid_balance_hint') }}
          </div>
        </div>
      </section>

      <section class="grid gap-4 xl:grid-cols-2">
        <div class="rounded-3xl border border-slate-200 bg-white">
          <div class="border-b border-slate-200 px-5 py-4">
            <div class="pos-label">{{ t('reports.profit_loss.sales_by_invoice') }}</div>
            <div class="text-sm text-slate-500">
              {{ t('reports.profit_loss.sales_by_invoice_hint') }}
            </div>
          </div>

          <div
            class="grid grid-cols-[0.9fr_1fr_1.2fr_0.8fr_0.8fr_0.8fr_0.8fr] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            <div>{{ t('common.date') }}</div>
            <div>{{ t('reports.profit_loss.invoice') }}</div>
            <div>{{ t('common.customer') }}</div>
            <div class="text-right">{{ t('reports.profit_loss.total') }}</div>
            <div class="text-right">{{ t('reports.profit_loss.net') }}</div>
            <div class="text-right">{{ t('reports.profit_loss.paid') }}</div>
            <div class="text-right">{{ t('common.balance') }}</div>
          </div>

          @for (row of invoices(); track row) {
            <div
              class="grid grid-cols-[0.9fr_1fr_1.2fr_0.8fr_0.8fr_0.8fr_0.8fr] gap-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 last:border-b-0"
            >
              <div>{{ row.invoiceDate | date: 'dd MMM yyyy' }}</div>
              <div>
                <div class="font-mono font-semibold text-slate-900">{{ row.invoiceNumber }}</div>
                <div class="text-xs text-slate-500">{{ row.status }}</div>
              </div>
              <div>{{ row.customerName || t('reports.profit_loss.walk_in') }}</div>
              <div class="text-right">{{ formatMoney(row.grossAmount) }}</div>
              <div class="text-right font-semibold">{{ formatMoney(row.netAmount) }}</div>
              <div class="text-right">{{ formatMoney(row.paidAmount) }}</div>
              <div class="text-right" [class.text-amber-700]="row.balance > 0">
                {{ formatMoney(row.balance) }}
              </div>
            </div>
          }

          @if (invoices().length) {
            <div
              class="grid grid-cols-[0.9fr_1fr_1.2fr_0.8fr_0.8fr_0.8fr_0.8fr] gap-3 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900"
            >
              <div>{{ t('reports.profit_loss.total') }}</div>
              <div>
                {{ totals().invoiceCount }} {{ t('reports.profit_loss.invoices').toLowerCase() }}
              </div>
              <div></div>
              <div class="text-right">{{ formatMoney(totals().totalGrossSales) }}</div>
              <div class="text-right text-emerald-700">
                {{ formatMoney(totals().totalNetSales) }}
              </div>
              <div class="text-right">{{ formatMoney(totals().totalPaidAmount) }}</div>
              <div class="text-right" [class.text-amber-700]="totals().totalBalance > 0">
                {{ formatMoney(totals().totalBalance) }}
              </div>
            </div>
          }

          @if (!loading() && !invoices().length) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.profit_loss.empty_invoices') }}
            </div>
          }
        </div>

        <div class="rounded-3xl border border-slate-200 bg-white">
          <div class="border-b border-slate-200 px-5 py-4">
            <div class="pos-label">{{ t('reports.profit_loss.expense_entries') }}</div>
            <div class="text-sm text-slate-500">
              {{ t('reports.profit_loss.expense_entries_hint') }}
            </div>
          </div>

          <div
            class="grid grid-cols-[0.9fr_1fr_1fr_1.4fr_0.8fr] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            <div>{{ t('common.date') }}</div>
            <div>{{ t('reports.profit_loss.expense_no') }}</div>
            <div>{{ t('reports.expense.category') }}</div>
            <div>{{ t('reports.expense.description') }}</div>
            <div class="text-right">{{ t('common.amount') }}</div>
          </div>

          @for (row of expenses(); track row) {
            <div
              class="grid grid-cols-[0.9fr_1fr_1fr_1.4fr_0.8fr] gap-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 last:border-b-0"
            >
              <div>{{ row.expenseDate | date: 'dd MMM yyyy' }}</div>
              <div class="font-mono font-semibold text-slate-900">
                {{ row.expenseNumber || '-' }}
              </div>
              <div>{{ expenseCategoryLabel(row) }}</div>
              <div>{{ row.description || '-' }}</div>
              <div class="text-right font-semibold">{{ formatMoney(row.amount) }}</div>
            </div>
          }

          @if (expenses().length) {
            <div
              class="grid grid-cols-[0.9fr_1fr_1fr_1.4fr_0.8fr] gap-3 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900"
            >
              <div>{{ t('reports.profit_loss.total') }}</div>
              <div>{{ expenses().length }} entries</div>
              <div></div>
              <div></div>
              <div class="text-right text-rose-700">{{ formatMoney(totals().totalExpenses) }}</div>
            </div>
          }

          @if (!loading() && !expenses().length) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.profit_loss.empty_expenses') }}
            </div>
          }
        </div>
      </section>

      <section class="pos-section">
        <div class="rounded-3xl border border-slate-200 bg-white px-5 py-5">
          <div class="grid gap-4 md:grid-cols-5">
            <div>
              <div class="pos-label">{{ t('reports.profit_loss.sales_net') }}</div>
              <div class="mt-2 text-2xl font-bold text-slate-900">
                {{ formatMoney(totals().totalNetSales) }}
              </div>
            </div>
            <div>
              <div class="pos-label">{{ t('reports.profit_loss.expense_total') }}</div>
              <div class="mt-2 text-2xl font-bold text-rose-700">
                {{ formatMoney(totals().totalExpenses) }}
              </div>
            </div>
            <div>
              <div class="pos-label">{{ t('reports.profit_loss.paid_collection') }}</div>
              <div class="mt-2 text-2xl font-bold text-emerald-700">
                {{ formatMoney(totals().totalPaidAmount) }}
              </div>
            </div>
            <div>
              <div class="pos-label">{{ t('reports.profit_loss.unpaid_balance') }}</div>
              <div class="mt-2 text-2xl font-bold text-amber-700">
                {{ formatMoney(totals().totalBalance) }}
              </div>
            </div>
            <div>
              <div class="pos-label">{{ t('reports.profit_loss.final_net') }}</div>
              <div
                class="mt-2 text-2xl font-bold"
                [class.text-emerald-700]="totals().netProfit >= 0"
                [class.text-amber-700]="totals().netProfit < 0"
              >
                {{ formatMoney(totals().netProfit) }}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [``],
})
export class ProfitLossReportPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);

  loading = signal(false);
  report = signal<{
    invoices: ProfitLossInvoiceRow[];
    expenses: ProfitLossExpenseRow[];
    totals: ProfitLossTotals;
  }>({
    invoices: [],
    expenses: [],
    totals: {
      invoiceCount: 0,
      totalGrossSales: 0,
      totalDiscount: 0,
      totalTax: 0,
      totalNetSales: 0,
      totalPaidAmount: 0,
      totalBalance: 0,
      totalExpenses: 0,
      netProfit: 0,
    },
  });

  filters = {
    from: this.formatDateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    to: this.formatDateInput(new Date()),
  };

  invoices = computed(() => this.report().invoices || []);
  expenses = computed(() => this.report().expenses || []);
  totals = computed(() => this.report().totals);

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

    this.api.get<any>(`/api/reports/profit-loss?${params.toString()}`).subscribe({
      next: res => this.report.set(res || this.report()),
      error: () =>
        this.report.set({
          invoices: [],
          expenses: [],
          totals: {
            invoiceCount: 0,
            totalGrossSales: 0,
            totalDiscount: 0,
            totalTax: 0,
            totalNetSales: 0,
            totalPaidAmount: 0,
            totalBalance: 0,
            totalExpenses: 0,
            netProfit: 0,
          },
        }),
      complete: () => this.loading.set(false),
    });
  }

  exportCsv() {
    const invoiceHeaders = [
      'Date',
      'Invoice',
      'Customer',
      'Status',
      'Payment',
      'Gross',
      'Discount',
      'Tax',
      'Net',
      'Paid',
      'Balance',
    ];
    const invoiceRows = this.invoices().map(row => [
      row.invoiceDate,
      row.invoiceNumber,
      row.customerName,
      row.status,
      row.paymentMethod,
      row.grossAmount,
      row.discountAmount,
      row.taxAmount,
      row.netAmount,
      row.paidAmount,
      row.balance,
    ]);
    const expenseHeaders = [
      'Date',
      'Expense No',
      'Category',
      'Description',
      'Payment Method',
      'Reference',
      'Amount',
    ];
    const expenseRows = this.expenses().map(row => [
      row.expenseDate,
      row.expenseNumber || '',
      this.expenseCategoryLabel(row),
      row.description || '',
      row.paymentMethod || '',
      row.reference || '',
      row.amount,
    ]);
    exportStyledExcel({
      fileName: `profit-loss-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.t('reports.profit_loss.title'),
      subtitle: `${this.filters.from} - ${this.filters.to}`,
      sections: [
        { title: 'Sales By Invoice', headers: invoiceHeaders, rows: invoiceRows },
        { title: 'Expense Entries', headers: expenseHeaders, rows: expenseRows },
        {
          title: 'Totals',
          headers: ['Invoices', 'Net Sales', 'Expenses', 'Net Profit', 'Paid', 'Balance'],
          rows: [
            [
              this.totals().invoiceCount,
              this.totals().totalNetSales,
              this.totals().totalExpenses,
              this.totals().netProfit,
              this.totals().totalPaidAmount,
              this.totals().totalBalance,
            ],
          ],
        },
      ],
    });
  }

  printReport() {
    window.print();
  }

  expenseCategoryLabel(row: ProfitLossExpenseRow) {
    const lang = this.i18n.lang();
    return (
      (lang === 'km' ? row.categoryNameKm : row.categoryNameEn) ||
      row.categoryNameEn ||
      row.categoryNameKm ||
      '-'
    );
  }

  formatMoney(value: number) {
    const numeric = Number(value || 0);
    const symbol = this.currency.symbol();
    const code = this.currency.code();
    if (code === 'KHR') {
      return `${symbol} ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `${symbol} ${numeric.toFixed(2)}`;
  }

  t(key: string) {
    return this.i18n.t(key);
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
}
