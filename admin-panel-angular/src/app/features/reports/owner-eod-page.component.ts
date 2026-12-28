import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

interface EodSummary {
  eodDate: string;
  status: string;
  source: string;
  snapshotBacked: boolean;
  netSalesToday: number;
  cashCollectedToday: number;
  newCreditToday: number;
  totalArBalance: number;
  overdueGt30Days: number;
  totalSalesCount: number;
  totalPaymentsCount: number;
  processedAt: string;
}

interface EodInvoiceRow {
  saleId: number;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  totalSale: number;
  paidAmount: number;
  balance: number;
  daysOutstanding: number;
  agingBucket: string;
  paymentStatus: string;
}

interface EodCollectionSummary {
  paymentMethod: string;
  totalAmount: number;
  transactionCount: number;
}

interface EodAgingSummary {
  agingBucket: string;
  totalBalance: number;
  invoiceCount: number;
}

interface EodCustomerCredit {
  customerId: number;
  customerName: string;
  creditLimit: number;
  currentBalance: number;
  status: string;
}

interface EodReportResponse {
  summary: EodSummary;
  invoices: EodInvoiceRow[];
  collectionSummary: EodCollectionSummary[];
  agingSummary: EodAgingSummary[];
  customerCredits: EodCustomerCredit[];
}

@Component({
  selector: 'app-owner-eod-page',
  imports: [FormsModule, NgClass, IconComponent],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <!-- Header -->
      <div class="pos-section bg-gradient-to-br from-blue-50/50 to-white/50">
        <div>
          <div class="pos-label">
            <app-icon name="security" size="1.25rem" ariaHidden="true"></app-icon> Owner Dashboard
          </div>
          <div class="pos-heading">Daily Sales, Collection, and Credit Report</div>
          <div class="pos-subtitle">
            Works without a formal EOD close. Run EOD only when you want to lock a snapshot for the
            day.
          </div>
        </div>

        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">Report Date</label>
            <input class="pos-input" type="date" [(ngModel)]="reportDate" (change)="loadReport()" />
          </div>
          <button class="pos-button min-h-[48px]" (click)="loadReport()">
            <app-icon name="refresh" size="1.25rem" ariaHidden="true"></app-icon> Load Daily Report
          </button>
          <button class="pos-button min-h-[48px]" (click)="runEodReport()">
            <app-icon name="bolt" size="1.25rem" ariaHidden="true"></app-icon> Save EOD Snapshot
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportPdf()">
            <app-icon name="picture_as_pdf" size="1.25rem" ariaHidden="true"></app-icon> Export PDF
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportExcel()">
            <app-icon name="table_chart" size="1.25rem" ariaHidden="true"></app-icon> Export Excel
          </button>
        </div>
      </div>

      @if (report()?.summary; as summary) {
        <div
          class="pos-section"
          [ngClass]="
            summary.snapshotBacked
              ? 'border border-emerald-200 bg-emerald-50/40'
              : 'border border-amber-200 bg-amber-50/50'
          "
        >
          <div class="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <div class="pos-label">
                {{ summary.snapshotBacked ? 'Saved Snapshot' : 'Live Report' }}
              </div>
              <div class="text-sm text-slate-700">
                {{
                  summary.snapshotBacked
                    ? 'This report is locked from a saved EOD snapshot.'
                    : 'This report is calculated directly from sales, payments, and receivables because no EOD snapshot exists for the selected date.'
                }}
              </div>
            </div>
            @if (!summary.snapshotBacked) {
              <button class="pos-secondary-button min-h-[44px]" (click)="runEodReport()">
                <app-icon name="save" size="1.1rem" ariaHidden="true"></app-icon>
                Save Snapshot
              </button>
            }
          </div>
        </div>
      }

      <!-- EOD Summary Cards -->
      @if (report()) {
        <div class="pos-section">
          <div class="pos-label">
            <app-icon name="insights" size="1.25rem" ariaHidden="true"></app-icon> Daily Summary
          </div>
          <div class="grid gap-3 md:grid-cols-4">
            <div
              class="rounded-2xl bg-gradient-to-br from-green-50 to-white border-2 border-green-200 p-4"
            >
              <div class="text-xs font-semibold text-green-600 uppercase tracking-wider">
                Net Sales Today
              </div>
              <div class="mt-2 text-2xl font-bold text-green-700">
                {{ formatMoney(report()?.summary?.netSalesToday) }}
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-blue-50 to-white border-2 border-blue-200 p-4"
            >
              <div class="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                Cash Collected
              </div>
              <div class="mt-2 text-2xl font-bold text-blue-700">
                {{ formatMoney(report()?.summary?.cashCollectedToday) }}
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-orange-50 to-white border-2 border-orange-200 p-4"
            >
              <div class="text-xs font-semibold text-orange-600 uppercase tracking-wider">
                New Credit
              </div>
              <div class="mt-2 text-2xl font-bold text-orange-700">
                {{ formatMoney(report()?.summary?.newCreditToday) }}
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-red-50 to-white border-2 border-red-200 p-4"
            >
              <div class="text-xs font-semibold text-red-600 uppercase tracking-wider">
                Total AR Balance
              </div>
              <div class="mt-2 text-2xl font-bold text-red-700">
                {{ formatMoney(report()?.summary?.totalArBalance) }}
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Core Invoice Table -->
      @if (report()) {
        <div class="pos-section">
          <div class="pos-label">
            <app-icon name="receipt_long" size="1.25rem" ariaHidden="true"></app-icon> Invoice
            Details
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead class="bg-slate-50">
                <tr>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Invoice No
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Date
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Customer
                  </th>
                  <th
                    class="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Total Sale
                  </th>
                  <th
                    class="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Paid
                  </th>
                  <th
                    class="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Balance
                  </th>
                  <th
                    class="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Days Out
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Aging
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Status
                  </th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-slate-200">
                @for (invoice of report()?.invoices; track invoice) {
                  <tr [ngClass]="getRowClass(invoice)">
                    <td class="px-4 py-3 text-sm font-medium text-slate-900">
                      {{ invoice.invoiceNo || 'N/A' }}
                    </td>
                    <td class="px-4 py-3 text-sm text-slate-500">
                      {{ formatDate(invoice.invoiceDate) }}
                    </td>
                    <td class="px-4 py-3 text-sm text-slate-900">{{ invoice.customerName }}</td>
                    <td class="px-4 py-3 text-sm text-right font-medium">
                      {{ formatMoney(invoice.totalSale) }}
                    </td>
                    <td class="px-4 py-3 text-sm text-right">
                      {{ formatMoney(invoice.paidAmount) }}
                    </td>
                    <td class="px-4 py-3 text-sm text-right font-semibold">
                      {{ formatMoney(invoice.balance) }}
                    </td>
                    <td class="px-4 py-3 text-sm text-right">{{ invoice.daysOutstanding }}</td>
                    <td class="px-4 py-3 text-sm">
                      <span
                        [ngClass]="getAgingClass(invoice.agingBucket)"
                        class="px-2 py-1 text-xs font-medium rounded-full"
                      >
                        {{ invoice.agingBucket }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-sm">
                      <span
                        [ngClass]="getStatusClass(invoice.paymentStatus)"
                        class="px-2 py-1 text-xs font-medium rounded-full"
                      >
                        {{ invoice.paymentStatus }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Collection Summary -->
      @if (report()) {
        <div class="pos-section">
          <div class="pos-label">
            <app-icon name="payments" size="1.25rem" ariaHidden="true"></app-icon> Collection
            Summary
          </div>
          <div class="grid gap-3 md:grid-cols-3">
            @for (collection of report()?.collectionSummary; track collection) {
              <div class="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div class="text-sm font-medium text-slate-900">{{ collection.paymentMethod }}</div>
                <div class="mt-1 text-2xl font-bold text-slate-700">
                  {{ formatMoney(collection.totalAmount) }}
                </div>
                <div class="text-xs text-slate-500">
                  {{ collection.transactionCount }} transactions
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Aging Summary -->
      @if (report()) {
        <div class="pos-section">
          <div class="pos-label">
            <app-icon name="schedule" size="1.25rem" ariaHidden="true"></app-icon> Aging Summary
          </div>
          <div class="grid gap-3 md:grid-cols-4">
            @for (aging of report()?.agingSummary; track aging) {
              <div class="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div class="text-sm font-medium text-slate-900">{{ aging.agingBucket }} Days</div>
                <div class="mt-1 text-xl font-bold text-slate-700">
                  {{ formatMoney(aging.totalBalance) }}
                </div>
                <div class="text-xs text-slate-500">{{ aging.invoiceCount }} invoices</div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Customer Credit Health -->
      @if (report()) {
        <div class="pos-section">
          <div class="pos-label">👥 Customer Credit Health</div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead class="bg-slate-50">
                <tr>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Customer
                  </th>
                  <th
                    class="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Credit Limit
                  </th>
                  <th
                    class="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Current Balance
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    Status
                  </th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-slate-200">
                @for (credit of report()?.customerCredits; track credit) {
                  <tr [ngClass]="getCreditRowClass(credit)">
                    <td class="px-4 py-3 text-sm font-medium text-slate-900">
                      {{ credit.customerName }}
                    </td>
                    <td class="px-4 py-3 text-sm text-right">
                      {{ formatMoney(credit.creditLimit) }}
                    </td>
                    <td class="px-4 py-3 text-sm text-right font-semibold">
                      {{ formatMoney(credit.currentBalance) }}
                    </td>
                    <td class="px-4 py-3 text-sm">
                      <span
                        [ngClass]="getCreditStatusClass(credit.status)"
                        class="px-2 py-1 text-xs font-medium rounded-full"
                      >
                        {{ credit.status }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Loading/Error States -->
      @if (!report() && !loading()) {
        <div class="pos-section text-center py-12">
          <div class="text-slate-400 text-lg">Select a date and load the daily report</div>
        </div>
      }

      @if (loading()) {
        <div class="pos-section text-center py-12">
          <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <div class="mt-4 text-slate-600">Loading daily report...</div>
        </div>
      }

      @if (error()) {
        <div class="pos-section">
          <div class="bg-red-50 border border-red-200 rounded-lg p-4">
            <div class="text-red-800 font-medium">Error loading report</div>
            <div class="text-red-600 text-sm mt-1">{{ error() }}</div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .aging-critical {
        @apply bg-red-100 text-red-800;
      }
      .aging-warning {
        @apply bg-yellow-100 text-yellow-800;
      }
      .aging-normal {
        @apply bg-green-100 text-green-800;
      }
      .status-paid {
        @apply bg-green-100 text-green-800;
      }
      .status-partial {
        @apply bg-yellow-100 text-yellow-800;
      }
      .status-credit {
        @apply bg-red-100 text-red-800;
      }
      .credit-ok {
        @apply bg-green-100 text-green-800;
      }
      .credit-warning {
        @apply bg-yellow-100 text-yellow-800;
      }
      .credit-over {
        @apply bg-red-100 text-red-800;
      }
    `,
  ],
})
export class OwnerEodPageComponent {
  private api = inject(ApiService);

  reportDate = signal(new Date().toISOString().split('T')[0]);
  report = signal<EodReportResponse | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);

  ngOnInit() {
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    this.error.set(null);

    this.api.get<EodReportResponse>(`/api/owner/eod?date=${this.reportDate()}`).subscribe({
      next: data => {
        this.report.set(data);
        this.loading.set(false);
      },
      error: err => {
        this.error.set(err.error?.message || 'Failed to load EOD report');
        this.loading.set(false);
      },
    });
  }

  runEodReport() {
    this.loading.set(true);
    this.error.set(null);

    this.api.post(`/api/owner/eod/run?date=${this.reportDate()}`, {}).subscribe({
      next: () => {
        // Reload the report after running EOD
        this.loadReport();
      },
      error: err => {
        this.error.set(err.error?.message || 'Failed to run EOD report');
        this.loading.set(false);
      },
    });
  }

  exportPdf() {
    // TODO: Implement PDF export
    alert('PDF export not yet implemented');
  }

  exportExcel() {
    const report = this.report();
    if (!report) return;
    exportStyledExcel({
      fileName: `owner-eod-${this.reportDate()}.xls`,
      title: 'Daily Sales, Collection, and Credit Report',
      subtitle: this.reportDate(),
      sections: [
        {
          title: 'Daily Summary',
          headers: [
            'Net Sales',
            'Cash Collected',
            'New Credit',
            'AR Balance',
            'Overdue >30 Days',
            'Sales Count',
            'Payments Count',
            'Status',
          ],
          rows: [
            [
              report.summary.netSalesToday,
              report.summary.cashCollectedToday,
              report.summary.newCreditToday,
              report.summary.totalArBalance,
              report.summary.overdueGt30Days,
              report.summary.totalSalesCount,
              report.summary.totalPaymentsCount,
              report.summary.status,
            ],
          ],
        },
        {
          title: 'Invoices',
          headers: [
            'Invoice No',
            'Date',
            'Customer',
            'Total Sale',
            'Paid',
            'Balance',
            'Days Outstanding',
            'Aging',
            'Status',
          ],
          rows: report.invoices.map(row => [
            row.invoiceNo,
            row.invoiceDate,
            row.customerName,
            row.totalSale,
            row.paidAmount,
            row.balance,
            row.daysOutstanding,
            row.agingBucket,
            row.paymentStatus,
          ]),
        },
        {
          title: 'Collections',
          headers: ['Payment Method', 'Amount', 'Transactions'],
          rows: report.collectionSummary.map(row => [
            row.paymentMethod,
            row.totalAmount,
            row.transactionCount,
          ]),
        },
        {
          title: 'Aging',
          headers: ['Bucket', 'Balance', 'Invoices'],
          rows: report.agingSummary.map(row => [
            row.agingBucket,
            row.totalBalance,
            row.invoiceCount,
          ]),
        },
        {
          title: 'Customer Credit',
          headers: ['Customer', 'Credit Limit', 'Current Balance', 'Status'],
          rows: report.customerCredits.map(row => [
            row.customerName,
            row.creditLimit,
            row.currentBalance,
            row.status,
          ]),
        },
      ],
    });
  }

  formatMoney(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount || 0);
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString();
  }

  getRowClass(invoice: EodInvoiceRow): string {
    if (invoice.balance > 0) {
      return 'bg-red-50';
    }
    return '';
  }

  getAgingClass(bucket: string): string {
    switch (bucket) {
      case '>30':
        return 'aging-critical';
      case '16-30':
        return 'aging-warning';
      default:
        return 'aging-normal';
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'PAID':
        return 'status-paid';
      case 'PARTIAL':
        return 'status-partial';
      case 'CREDIT':
        return 'status-credit';
      default:
        return 'status-paid';
    }
  }

  getCreditRowClass(credit: EodCustomerCredit): string {
    if (credit.status === 'OVER_LIMIT') {
      return 'bg-red-50';
    }
    return '';
  }

  getCreditStatusClass(status: string): string {
    switch (status) {
      case 'OK':
        return 'credit-ok';
      case 'WARNING':
        return 'credit-warning';
      case 'OVER_LIMIT':
        return 'credit-over';
      default:
        return 'credit-ok';
    }
  }
}
