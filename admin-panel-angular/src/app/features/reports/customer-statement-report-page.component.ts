import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type CustomerOption = {
  id: number;
  nameEn?: string;
  nameKm?: string;
  displayName?: string;
  code?: string;
  creditBalance?: number;
  balance?: number;
};

type LedgerEntry = {
  entryType?: string;
  targetType?: string;
  saleId?: number;
  invoiceNumber?: string;
  openingBalanceId?: number;
  paymentId?: number;
  amount?: number;
  note?: string;
  createdAt?: string;
};

@Component({
  selector: 'app-customer-statement-report-page',
  imports: [DatePipe, FormsModule, RouterLink, IconComponent, SearchSelectComponent],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section class="statement-page">
        <div class="statement-toolbar no-print">
          <div>
            <a class="back-link" routerLink="/reports">{{
              t('reports.customer_statement.back')
            }}</a>
            <h1>{{ companyName() }}</h1>
            <p>{{ t('reports.customer_statement.title') }}</p>
          </div>
          <div class="toolbar-actions">
            <app-search-select
              class="statement-search-select"
              [(ngModel)]="selectedCustomerId"
              [options]="customerOptions()"
              [placeholder]="t('reports.customer_statement.select_customer')"
              [searchPlaceholder]="t('common.search')"
              density="compact"
              (ngModelChange)="loadLedger()"
            >
            </app-search-select>
            <input class="date-input" type="date" [(ngModel)]="filters.from" />
            <span>{{ t('reports.business.to') }}</span>
            <input class="date-input" type="date" [(ngModel)]="filters.to" />
            <button class="action-button" type="button" (click)="loadLedger()">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              {{ t('reports.business.search') }}
            </button>
            <button
              class="action-button secondary"
              type="button"
              (click)="exportCsv()"
              [disabled]="!rows().length"
            >
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
              {{ t('reports.business.export') }}
            </button>
            <button
              class="action-button secondary"
              type="button"
              (click)="printReport()"
              [disabled]="!rows().length"
            >
              <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
              {{ t('reports.business.print') }}
            </button>
          </div>
        </div>

        <div class="statement-header">
          <div>
            <h2>{{ companyName() }}</h2>
            <div class="report-name">{{ t('reports.customer_statement.title') }}</div>
            <div class="period">
              {{ t('reports.business.period') }}: {{ filters.from | date: 'dd-MMM-y' }}
              {{ t('reports.business.to') }} {{ filters.to | date: 'dd-MMM-y' }}
            </div>
            @if (ledger()?.customerName) {
              <div class="customer-name">{{ ledger().customerName }}</div>
            }
          </div>
          <div class="report-stamp">{{ t('reports.customer_statement.stamp') }}</div>
        </div>

        <div class="summary-cards">
          <div class="summary-card">
            <span>{{ t('reports.customer_statement.summary.opening') }}</span>
            <strong>{{ money(openingBalance()) }}</strong>
          </div>
          <div class="summary-card">
            <span>{{ t('reports.customer_statement.summary.debit') }}</span>
            <strong>{{ money(totalDebit()) }}</strong>
          </div>
          <div class="summary-card">
            <span>{{ t('reports.customer_statement.summary.credit') }}</span>
            <strong>{{ money(totalCredit()) }}</strong>
          </div>
          <div class="summary-card">
            <span>{{ t('reports.customer_statement.summary.balance') }}</span>
            <strong>{{ money(closingBalance()) }}</strong>
          </div>
        </div>

        <section class="statement-body">
          <div class="section-title">{{ t('reports.customer_statement.section') }}</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{{ t('reports.customer_statement.column.date') }}</th>
                  <th>{{ t('reports.customer_statement.column.reference') }}</th>
                  <th>{{ t('reports.customer_statement.column.type') }}</th>
                  <th class="amount">{{ t('reports.customer_statement.column.debit') }}</th>
                  <th class="amount">{{ t('reports.customer_statement.column.credit') }}</th>
                  <th class="amount">{{ t('reports.customer_statement.column.balance') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (selectedCustomerId && rows().length) {
                  <tr>
                    <td>{{ filters.from | date: 'dd MMM y' }}</td>
                    <td>{{ t('reports.customer_statement.opening_ref') }}</td>
                    <td>{{ t('reports.customer_statement.opening_balance') }}</td>
                    <td class="amount">-</td>
                    <td class="amount">-</td>
                    <td class="amount">{{ money(openingBalance()) }}</td>
                  </tr>
                }
                @for (row of rows(); track row) {
                  <tr>
                    <td>{{ row.date | date: 'dd MMM y' }}</td>
                    <td>{{ row.reference }}</td>
                    <td>{{ row.type }}</td>
                    <td class="amount debit">{{ row.debit ? money(row.debit) : '-' }}</td>
                    <td class="amount credit">{{ row.credit ? money(row.credit) : '-' }}</td>
                    <td class="amount">{{ money(row.runningBalance) }}</td>
                  </tr>
                }
                @if (!loading() && selectedCustomerId && !rows().length) {
                  <tr>
                    <td colspan="6" class="empty-cell">
                      {{ t('reports.customer_statement.empty') }}
                    </td>
                  </tr>
                }
                @if (!selectedCustomerId) {
                  <tr>
                    <td colspan="6" class="empty-cell">
                      {{ t('reports.customer_statement.choose_customer') }}
                    </td>
                  </tr>
                }
                @if (rows().length) {
                  <tr class="total-row">
                    <td colspan="3">{{ t('reports.business.meta.customer_collection.total') }}</td>
                    <td class="amount">{{ money(totalDebit()) }}</td>
                    <td class="amount">{{ money(totalCredit()) }}</td>
                    <td class="amount">{{ money(closingBalance()) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <div class="footer-note">
          <strong>{{ t('reports.business.meaning') }}:</strong>
          {{ t('reports.customer_statement.note') }}
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .statement-page {
        width: 100%;
        max-width: none;
        margin: 0;
        color: #1f2937;
      }
      .statement-toolbar {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-end;
        margin-bottom: 1rem;
        border: 1px solid #d8e1ea;
        border-radius: 12px;
        background: #fff;
        padding: 1rem;
      }
      .statement-toolbar h1 {
        margin: 0;
        font-size: 1.35rem;
        font-weight: 800;
        color: #111827;
      }
      .statement-toolbar p {
        margin: 0.2rem 0 0;
        color: #64748b;
        font-weight: 700;
      }
      .back-link {
        display: inline-flex;
        margin-bottom: 0.25rem;
        color: #0f766e;
        font-weight: 800;
        font-size: 0.82rem;
        text-decoration: none;
      }
      .toolbar-actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
        color: #64748b;
        font-weight: 700;
      }
      .statement-search-select {
        display: block;
        width: min(420px, 100%);
        min-width: 240px;
      }
      :host ::ng-deep .statement-search-select .search-select-trigger {
        min-height: 42px;
        border-radius: 8px;
        border-color: #cbd5e1;
        padding: 0 0.8rem !important;
        font-weight: 800;
        background: #fff;
      }
      :host ::ng-deep .statement-search-select .search-select-trigger-label {
        font-size: 0.9rem;
      }
      .date-input,
      .action-button {
        min-height: 42px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 0 0.8rem;
        background: #fff;
        font-weight: 800;
        color: #111827;
      }
      .action-button {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        cursor: pointer;
        background: #15803d;
        border-color: #15803d;
        color: #fff;
      }
      .action-button.secondary {
        background: #fff;
        color: #334155;
        border-color: #cbd5e1;
      }
      .action-button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .statement-header {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.25rem 1.5rem;
        background: #f8fafc;
        border: 1px solid #dbe4ee;
        border-bottom: 0;
        border-radius: 12px 12px 0 0;
      }
      .statement-header h2 {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 900;
        color: #0f172a;
      }
      .report-name {
        margin-top: 0.25rem;
        font-size: 1.35rem;
        font-weight: 900;
        color: #111827;
      }
      .period,
      .customer-name {
        margin-top: 0.25rem;
        color: #64748b;
        font-weight: 700;
      }
      .report-stamp {
        align-self: flex-start;
        border-radius: 999px;
        background: #dcfce7;
        color: #166534;
        padding: 0.45rem 0.8rem;
        font-size: 0.78rem;
        font-weight: 900;
        text-transform: uppercase;
      }
      .summary-cards {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        border: 1px solid #dbe4ee;
        border-bottom: 0;
      }
      .summary-card {
        min-height: 86px;
        padding: 1rem;
        background: #fff;
        border-right: 1px solid #e2e8f0;
      }
      .summary-card:last-child {
        border-right: 0;
      }
      .summary-card span {
        display: block;
        color: #64748b;
        font-size: 0.76rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.12em;
      }
      .summary-card strong {
        display: block;
        margin-top: 0.5rem;
        font-size: 1.35rem;
        font-weight: 900;
        color: #0f172a;
      }
      .statement-body {
        border: 1px solid #dbe4ee;
        background: #fff;
      }
      .section-title {
        padding: 0.9rem 1rem;
        border-bottom: 1px solid #e2e8f0;
        font-weight: 900;
        color: #334155;
      }
      .table-wrap {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        min-width: 760px;
      }
      th,
      td {
        padding: 0.8rem 1rem;
        border-bottom: 1px solid #e2e8f0;
        text-align: left;
        vertical-align: top;
      }
      th {
        background: #fff;
        color: #475569;
        font-size: 0.74rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .amount {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .debit {
        color: #92400e;
        font-weight: 800;
      }
      .credit {
        color: #047857;
        font-weight: 800;
      }
      .empty-cell {
        padding: 2rem;
        text-align: center;
        color: #94a3b8;
        font-weight: 800;
      }
      .total-row td {
        background: #f8fafc;
        font-weight: 900;
        border-top: 2px solid #cbd5e1;
      }
      .footer-note {
        border: 1px solid #dbe4ee;
        border-top: 0;
        border-radius: 0 0 12px 12px;
        background: #f8fafc;
        padding: 1rem;
        color: #475569;
      }
      @media (max-width: 900px) {
        .statement-toolbar,
        .statement-header {
          flex-direction: column;
          align-items: stretch;
        }
        .toolbar-actions {
          align-items: stretch;
        }
        .summary-cards {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .statement-search-select {
          width: 100%;
          min-width: 0;
        }
        .date-input {
          flex: 1 1 140px;
          min-width: 0;
        }
      }
      @media print {
        .no-print {
          display: none !important;
        }
        .statement-page {
          max-width: none;
        }
      }
    `,
  ],
})
export class CustomerStatementReportPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private route = inject(ActivatedRoute);

  customers = signal<CustomerOption[]>([]);
  ledger = signal<any>(null);
  loading = signal(false);
  selectedCustomerId = '';
  filters = {
    from: this.dateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    to: this.dateInput(new Date()),
  };

  readonly moneySymbol = this.currency.symbol;
  customerOptions = computed<SearchSelectOption[]>(() =>
    this.customers().map(customer => ({
      value: String(customer.id),
      label: this.customerLabel(customer),
      meta: customer.code || '',
      searchText: `${this.customerLabel(customer)} ${customer.code || ''}`.trim(),
    }))
  );

  rows = computed(() => {
    const from = new Date(`${this.filters.from}T00:00:00`).getTime();
    const to = new Date(`${this.filters.to}T23:59:59`).getTime();
    const entries = [...(this.ledger()?.entries || [])].sort((a: LedgerEntry, b: LedgerEntry) => {
      const diff = Date.parse(a.createdAt || '') - Date.parse(b.createdAt || '');
      if (diff !== 0) return diff;
      return (
        Number(a.paymentId || a.saleId || a.openingBalanceId || 0) -
        Number(b.paymentId || b.saleId || b.openingBalanceId || 0)
      );
    });

    let running = 0;
    return entries
      .map((entry: LedgerEntry) => {
        const amount = Number(entry.amount || 0);
        running += amount;
        return {
          date: entry.createdAt,
          reference: this.ledgerRef(entry),
          type: this.ledgerTypeLabel(entry),
          debit: amount > 0 ? amount : 0,
          credit: amount < 0 ? Math.abs(amount) : 0,
          runningBalance: running,
          timestamp: entry.createdAt ? new Date(entry.createdAt).getTime() : 0,
        };
      })
      .filter(row => row.timestamp >= from && row.timestamp <= to);
  });

  openingBalance = computed(() => {
    const from = new Date(`${this.filters.from}T00:00:00`).getTime();
    const entries = [...(this.ledger()?.entries || [])].sort(
      (a: LedgerEntry, b: LedgerEntry) =>
        Date.parse(a.createdAt || '') - Date.parse(b.createdAt || '')
    );
    return entries.reduce((balance, entry) => {
      const timestamp = entry.createdAt ? new Date(entry.createdAt).getTime() : 0;
      return timestamp < from ? balance + Number(entry.amount || 0) : balance;
    }, 0);
  });

  totalDebit = computed(() =>
    this.rows().reduce((total, row) => total + Number(row.debit || 0), 0)
  );
  totalCredit = computed(() =>
    this.rows().reduce((total, row) => total + Number(row.credit || 0), 0)
  );
  closingBalance = computed(() => this.openingBalance() + this.totalDebit() - this.totalCredit());

  constructor() {
    this.currency.load();
    this.applyRouteFilters();
    this.loadCustomers();
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  companyName() {
    return 'Kaknnea POS';
  }

  loadCustomers() {
    this.api.get<CustomerOption[]>('/api/customers').subscribe({
      next: customers => {
        this.customers.set(customers || []);
        if (!this.selectedCustomerId && customers?.length) {
          const requestedCustomerId = this.route.snapshot.queryParamMap.get('customerId');
          const customer = requestedCustomerId
            ? customers.find(item => String(item.id) === requestedCustomerId)
            : this.defaultStatementCustomer(customers);
          this.selectedCustomerId = String((customer || customers[0]).id);
          this.loadLedger();
        }
      },
      error: () => this.customers.set([]),
    });
  }

  loadLedger() {
    if (!this.selectedCustomerId) {
      this.ledger.set(null);
      return;
    }
    this.loading.set(true);
    this.api.get<any>(`/api/customers/${this.selectedCustomerId}/credit-ledger`).subscribe({
      next: ledger => this.ledger.set(ledger),
      error: () => this.ledger.set(null),
      complete: () => this.loading.set(false),
    });
  }

  customerLabel(customer: CustomerOption) {
    return (
      customer.displayName ||
      customer.nameEn ||
      customer.nameKm ||
      customer.code ||
      `#${customer.id}`
    );
  }

  private defaultStatementCustomer(customers: CustomerOption[]) {
    return (
      customers.find(customer => Number(customer.creditBalance || customer.balance || 0) !== 0) ||
      customers.find(customer => Number(customer.creditBalance || customer.balance || 0) > 0) ||
      customers[0]
    );
  }

  private applyRouteFilters() {
    const params = this.route.snapshot.queryParamMap;
    this.selectedCustomerId = params.get('customerId') || '';
    this.filters = {
      from: params.get('from') || this.filters.from,
      to: params.get('to') || this.filters.to,
    };
  }

  money(value: any) {
    const amount = Number(value || 0);
    return `${this.moneySymbol()} ${Math.round(amount).toLocaleString('en-US')}`;
  }

  exportCsv() {
    const header = [
      this.t('reports.customer_statement.column.date'),
      this.t('reports.customer_statement.column.reference'),
      this.t('reports.customer_statement.column.type'),
      this.t('reports.customer_statement.column.debit'),
      this.t('reports.customer_statement.column.credit'),
      this.t('reports.customer_statement.column.balance'),
    ];
    const body = this.rows().map(row => [
      row.date,
      row.reference,
      row.type,
      row.debit || '',
      row.credit || '',
      row.runningBalance,
    ]);
    exportStyledExcel({
      fileName: `customer-statement-${this.selectedCustomerId}-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.t('reports.customer_statement.title'),
      subtitle:
        `${this.ledger()?.customerName || ''} ${this.filters.from} - ${this.filters.to}`.trim(),
      sections: [
        {
          headers: header,
          rows: body,
          footerRows: [
            [
              this.t('reports.business.meta.customer_collection.total'),
              '',
              '',
              this.totalDebit(),
              this.totalCredit(),
              this.closingBalance(),
            ],
          ],
        },
      ],
    });
  }

  printReport() {
    window.print();
  }

  private ledgerRef(entry: LedgerEntry) {
    if (entry.invoiceNumber) return entry.invoiceNumber;
    if (entry.paymentId) return `RCPT-${String(entry.paymentId).padStart(5, '0')}`;
    if (entry.openingBalanceId) return `OPEN-${String(entry.openingBalanceId).padStart(5, '0')}`;
    return '-';
  }

  private ledgerTypeLabel(entry: LedgerEntry) {
    switch (String(entry.entryType || '').toUpperCase()) {
      case 'OPENING_BALANCE':
        return this.t('customers.detail.ledger.table.type_opening');
      case 'CREDIT_SALE':
        return this.t('customers.detail.ledger.table.type_credit_sale');
      case 'COLLECTION':
        return this.t('customers.detail.ledger.table.type_collection');
      case 'SALE_RETURN':
        return this.t('customers.detail.ledger.table.type_sale_return');
      case 'CREDIT_NOTE':
        return this.t('customers.detail.ledger.table.type_credit_note');
      case 'DEBIT_NOTE':
        return this.t('customers.detail.ledger.table.type_debit_note');
      default:
        return this.t('reports.customer_statement.entry');
    }
  }

  private dateInput(date: Date) {
    return date.toISOString().slice(0, 10);
  }
}
