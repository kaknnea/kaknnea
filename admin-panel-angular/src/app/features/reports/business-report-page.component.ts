import { DatePipe, NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type ReportKind =
  | 'sales-summary'
  | 'sales-product'
  | 'sales-customer'
  | 'sales-category'
  | 'sales-salesperson'
  | 'sales-discount'
  | 'sales-tax'
  | 'sales-trends'
  | 'customer-return'
  | 'customer-activity'
  | 'customer-profitability'
  | 'customer-credit-limit'
  | 'customer-sales-trend'
  | 'inactive-customers'
  | 'customer-geographic'
  | 'customer-sales'
  | 'customer-outstanding'
  | 'customer-aging'
  | 'customer-collection'
  | 'top-customers'
  | 'purchase-summary'
  | 'vendor-list'
  | 'purchase-vendor'
  | 'purchase-product'
  | 'vendor-outstanding'
  | 'vendor-aging'
  | 'top-vendors'
  | 'payment'
  | 'profit-loss'
  | 'audit-trail'
  | 'activity-log'
  | 'stock-adjustment-report'
  | 'stock-count-variance'
  | 'price-change-audit'
  | 'user-permission-change'
  | 'deleted-transactions'
  | 'login-history'
  | 'cash-adjustment'
  | 'financial-adjustment'
  | 'approval-history'
  | 'device-session-log'
  | 'api-integration-log'
  | 'error-log'
  | 'data-change-history'
  | 'employee-master'
  | 'headcount'
  | 'department-salary-cost'
  | 'employee-loan'
  | 'employee-expense'
  | 'employee-attendance'
  | 'employee-turnover'
  | 'late-early-leave'
  | 'leave-report';

type ReportRow = Record<string, any>;

@Component({
  selector: 'app-business-report-page',
  imports: [FormsModule, NgClass, DatePipe, RouterLink, IconComponent, SearchSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section
        class="report-template"
        data-testid="business-report-template"
        [attr.data-report-kind]="kind()"
      >
        <div class="report-toolbar no-print">
          <div>
            <a class="back-link" routerLink="/reports">{{
              t('reports.business.back_to_reports')
            }}</a>
            <h1>{{ companyName() }}</h1>
            <p>{{ meta().title }}</p>
          </div>
          <div class="toolbar-actions">
            <label class="filter-control">
              <span>{{ t('reports.business.from_date') }}</span>
              <input class="date-input" type="date" [(ngModel)]="filters.from" />
            </label>
            <label class="filter-control">
              <span>{{ t('reports.business.to_date') }}</span>
              <input class="date-input" type="date" [(ngModel)]="filters.to" />
            </label>
            @if (isCustomerReport()) {
              <label class="filter-control customer-filter-control">
                <span>{{ t('common.customer') }}</span>
                <app-search-select
                  class="report-search-select"
                  [(ngModel)]="filters.customerId"
                  [options]="customerFilterOptions()"
                  [placeholder]="t('common.all')"
                  [searchPlaceholder]="t('common.search')"
                  density="compact"
                >
                </app-search-select>
              </label>
            }
            @if (isVendorReport()) {
              <label class="filter-control vendor-filter-control">
                <span>{{ t('common.supplier') }}</span>
                <app-search-select
                  class="report-search-select"
                  [(ngModel)]="filters.supplierId"
                  [options]="supplierFilterOptions()"
                  [placeholder]="t('common.all')"
                  [searchPlaceholder]="t('common.search')"
                  density="compact"
                >
                </app-search-select>
              </label>
            }
            @if (isEmployeeReport()) {
              <label class="filter-control employee-filter-control">
                <span>{{ t('common.employee') }}</span>
                <app-search-select
                  class="report-search-select"
                  [(ngModel)]="filters.employeeId"
                  [options]="employeeFilterOptions()"
                  [placeholder]="t('common.all')"
                  [searchPlaceholder]="t('common.search')"
                  density="compact"
                >
                </app-search-select>
              </label>
            }
            @if (kind() === 'sales-summary') {
              <label class="filter-control">
                <span>{{ t('reports.business.store') }}</span>
                <select class="date-input" [(ngModel)]="filters.storeId">
                  <option value="">{{ t('reports.business.all_stores') }}</option>
                  @for (option of salesSummaryOptions('stores'); track option) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </label>
            }
            @if (kind() === 'sales-summary') {
              <label class="filter-control">
                <span>{{ t('reports.business.cashier') }}</span>
                <select class="date-input" [(ngModel)]="filters.cashierId">
                  <option value="">{{ t('reports.business.all_cashiers') }}</option>
                  @for (option of salesSummaryOptions('cashiers'); track option) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </label>
            }
            @if (kind() === 'sales-summary') {
              <label class="filter-control">
                <span>{{ t('reports.business.payment') }}</span>
                <select class="date-input" [(ngModel)]="filters.payment">
                  <option value="">{{ t('reports.business.all_payments') }}</option>
                  @for (option of salesSummaryOptions('payments'); track option) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </label>
            }
            <button
              class="action-button"
              type="button"
              (click)="loadReport()"
              [disabled]="loading()"
            >
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              {{ loading() ? t('reports.business.loading') : t('reports.business.search') }}
            </button>
            <button
              class="action-button secondary"
              type="button"
              (click)="exportCsv()"
              [disabled]="loading()"
            >
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
              {{ t('reports.business.export') }}
            </button>
            <button class="action-button secondary" type="button" (click)="printReport()">
              <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
              {{ t('reports.business.print') }}
            </button>
          </div>
        </div>

        <div class="report-header">
          <div>
            <h2>{{ companyName() }}</h2>
            <div class="report-name">{{ meta().title }}</div>
            <div class="period">
              {{ t('reports.business.period') }}: {{ filters.from | date: 'dd-MMM-y' }}
              {{ t('reports.business.to') }} {{ filters.to | date: 'dd-MMM-y' }}
            </div>
          </div>
          <div class="report-stamp">{{ meta().stamp }}</div>
        </div>

        <div class="summary-cards" data-testid="business-report-summary-cards">
          @for (card of summaryCards(); track card) {
            <div class="summary-card">
              <span>{{ card.label }}</span>
              <strong>{{ summaryValue(card) }}</strong>
            </div>
          }
        </div>

        @if (loading()) {
          <div class="report-loading no-print" role="status" aria-live="polite">
            <span class="loading-spinner" aria-hidden="true"></span>
            <div>
              <strong>{{ t('reports.business.loading') }}</strong>
              <span>{{ t('reports.business.loading_hint') }}</span>
            </div>
          </div>
        }

        @switch (kind()) {
          @case ('profit-loss') {
            <section class="report-body" [attr.aria-busy]="loading()">
              <div class="section-title">{{ t('reports.business.profit.income_revenue') }}</div>
              <div class="table-wrap">
                <table>
                  <tbody>
                    <tr>
                      <td>{{ t('reports.business.profit.sales_income') }}</td>
                      <td class="amount">{{ money(profitTotals().totalNetSales) }}</td>
                    </tr>
                    <tr>
                      <td>{{ t('reports.business.profit.other_income') }}</td>
                      <td class="amount">{{ money(profitTotals().totalOtherIncome) }}</td>
                    </tr>
                    @for (income of otherIncomeRows(); track trackProfitIncome($index, income)) {
                      <tr>
                        <td class="sub-line">
                          {{
                            income.description ||
                              income.categoryNameEn ||
                              t('reports.business.profit.other_income')
                          }}
                        </td>
                        <td class="amount">{{ money(income.amount) }}</td>
                      </tr>
                    }
                    @if (!loading() && !otherIncomeRows().length) {
                      <tr>
                        <td class="empty-line" colspan="2">
                          {{ t('reports.business.profit.no_other_income') }}
                        </td>
                      </tr>
                    }
                    <tr class="total-row">
                      <td>{{ t('reports.business.profit.total_income') }}</td>
                      <td class="amount">
                        {{ money(profitTotals().totalIncome || profitTotals().totalNetSales) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="section-title">{{ t('reports.business.profit.cost_direct_cost') }}</div>
              <div class="table-wrap">
                <table>
                  <tbody>
                    <tr>
                      <td>{{ t('reports.business.profit.tracked_supplier_bill_cost') }}</td>
                      <td class="amount">{{ money(totalDirectCost()) }}</td>
                    </tr>
                    <tr class="total-row">
                      <td>{{ t('reports.business.profit.total_direct_cost') }}</td>
                      <td class="amount">{{ money(totalDirectCost()) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="section-title">
                {{ t('reports.business.profit.gross_profit_section') }}
              </div>
              <div class="table-wrap">
                <table>
                  <tbody>
                    <tr class="profit-row">
                      <td>{{ t('reports.business.profit.gross_profit') }}</td>
                      <td class="amount">{{ money(grossProfit()) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="section-title">{{ t('reports.business.profit.operating_expenses') }}</div>
              <div class="table-wrap">
                <table>
                  <tbody>
                    @for (
                      expense of operatingExpenseRows();
                      track trackProfitExpense($index, expense)
                    ) {
                      <tr>
                        <td>
                          <div>{{ expense.label }}</div>
                          @if (expense.count > 1) {
                            <div class="row-hint">
                              {{ expense.count }} {{ t('reports.business.profit.entries') }}
                            </div>
                          }
                        </td>
                        <td class="amount">{{ money(expense.amount) }}</td>
                      </tr>
                    }
                    @if (!loading() && !operatingExpenseRows().length) {
                      <tr>
                        <td class="empty-line" colspan="2">
                          {{ t('reports.business.profit.no_operating_expenses') }}
                        </td>
                      </tr>
                    }
                    <tr class="total-row">
                      <td>{{ t('reports.business.profit.total_operating_expenses') }}</td>
                      <td class="amount">{{ money(profitTotals().totalExpenses) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="section-title">{{ t('reports.business.profit.net_profit_section') }}</div>
              <div class="table-wrap">
                <table>
                  <tbody>
                    <tr class="profit-row">
                      <td>{{ t('reports.business.profit.net_profit') }}</td>
                      <td class="amount">{{ money(netProfit()) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          }
          @default {
            <section class="report-body">
              <div class="section-title">{{ meta().sectionTitle }}</div>
              <div class="table-wrap">
                <table data-testid="business-report-table">
                  <thead>
                    <tr>
                      @for (column of columns(); track column) {
                        <th [class.amount]="column.align === 'right'">{{ column.label }}</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of rows(); track row) {
                      <tr
                        data-testid="business-report-data-row"
                        [class.drill-row]="canDrillRow(row)"
                        [attr.tabindex]="canDrillRow(row) ? 0 : null"
                        [attr.role]="canDrillRow(row) ? 'button' : null"
                        (click)="drillDownRow(row)"
                        (keydown.enter)="drillDownRow(row)"
                      >
                        @for (column of columns(); track column) {
                          <td [class.amount]="column.align === 'right'">
                            @if (column.badge) {
                              <span class="badge" [ngClass]="badgeClass(value(row, column.key))">{{
                                value(row, column.key)
                              }}</span>
                            } @else {
                              {{ formatCell(row, column) }}
                            }
                          </td>
                        }
                      </tr>
                    }
                    @if (!loading() && !rows().length) {
                      <tr>
                        <td [attr.colspan]="columns().length" class="empty-cell">
                          {{ t('reports.business.empty') }}
                        </td>
                      </tr>
                    }
                    @if (rows().length) {
                      <tr class="total-row" data-testid="business-report-total-row">
                        <td>{{ meta().totalLabel }}</td>
                        @for (column of columns().slice(1); track column) {
                          <td class="amount">{{ totalCell(column) }}</td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>
          }
        }

        <div class="footer-note" data-testid="business-report-footer-note">
          <strong>{{ t('reports.business.meaning') }}:</strong>
          {{ meta().note }}
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .report-template {
        width: 100%;
        max-width: none;
        margin: 0;
        color: #1f2937;
      }
      .report-toolbar {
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
      .report-toolbar h1 {
        margin: 0;
        font-size: 1.35rem;
        font-weight: 800;
        color: #111827;
      }
      .report-toolbar p {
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
      .filter-control {
        display: grid;
        gap: 0.25rem;
        min-width: 10.25rem;
      }
      .customer-filter-control,
      .vendor-filter-control,
      .employee-filter-control {
        min-width: 16rem;
      }
      .filter-control span {
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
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
      :host ::ng-deep .report-search-select .search-select-trigger {
        min-height: 42px;
        border-radius: 8px;
        padding: 0 0.8rem !important;
        font-weight: 800;
      }
      :host ::ng-deep .report-search-select .search-select-trigger-label {
        font-size: 0.9rem;
      }
      .action-button {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background: #1f9d1b;
        color: #fff;
        border-color: #188915;
      }
      .action-button.secondary {
        background: #fff;
        color: #344054;
        border-color: #cbd5e1;
      }
      .action-button:disabled {
        opacity: 0.62;
        cursor: progress;
      }
      .report-header {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
        padding: 1.4rem 1.6rem;
        background: #eaf2f6;
        border: 1px solid #d7e3ea;
        border-radius: 12px 12px 0 0;
      }
      .report-header h2 {
        margin: 0;
        font-size: 1.45rem;
        color: #0f172a;
        font-weight: 900;
      }
      .report-name {
        margin-top: 0.35rem;
        font-size: 1.1rem;
        font-weight: 900;
        color: #0f766e;
      }
      .period {
        margin-top: 0.25rem;
        color: #64748b;
        font-size: 0.9rem;
      }
      .report-stamp {
        border: 1px solid #bfd1db;
        border-radius: 999px;
        padding: 0.35rem 0.8rem;
        font-size: 0.75rem;
        font-weight: 900;
        color: #607888;
        background: #fff;
        text-transform: uppercase;
        letter-spacing: 0.12em;
      }
      .summary-cards {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 1rem;
        padding: 1rem 0;
      }
      .summary-card {
        border: 1px solid #d8e1ea;
        border-radius: 10px;
        background: #fff;
        padding: 1rem;
      }
      .summary-card span {
        display: block;
        font-size: 0.78rem;
        font-weight: 900;
        color: #657789;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .summary-card strong {
        display: block;
        margin-top: 0.45rem;
        font-size: 1.55rem;
        color: #102033;
      }
      .report-loading {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 1rem;
        border: 1px solid #bfdbfe;
        border-radius: 10px;
        background: #eff6ff;
        padding: 0.9rem 1rem;
        color: #1e3a8a;
      }
      .report-loading strong {
        display: block;
        font-size: 0.9rem;
        font-weight: 900;
      }
      .report-loading span:not(.loading-spinner) {
        display: block;
        margin-top: 0.12rem;
        font-size: 0.8rem;
        color: #47638f;
      }
      .loading-spinner {
        width: 22px;
        height: 22px;
        border: 3px solid #bfdbfe;
        border-top-color: #2563eb;
        border-radius: 999px;
        animation: reportSpin 0.8s linear infinite;
        flex-shrink: 0;
      }
      @keyframes reportSpin {
        to {
          transform: rotate(360deg);
        }
      }
      .report-body {
        border: 1px solid #d8e1ea;
        border-radius: 10px;
        background: #fff;
        overflow: hidden;
        margin-bottom: 1rem;
      }
      .section-title {
        padding: 0.82rem 1rem;
        background: #dfeef5;
        font-weight: 900;
        color: #526f80;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .table-wrap {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        min-width: 760px;
      }
      th,
      td {
        border-bottom: 1px solid #e4ecf1;
        padding: 0.78rem 1rem;
        text-align: left;
        vertical-align: middle;
      }
      th {
        background: #f7fafc;
        color: #66788a;
        font-size: 0.78rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .amount {
        text-align: right;
        font-variant-numeric: tabular-nums;
        font-weight: 800;
      }
      .total-row td {
        background: #f5f8fb;
        font-weight: 900;
        color: #0f172a;
      }
      .sub-line {
        padding-left: 1.8rem;
        color: #64748b;
        font-size: 0.82rem;
      }
      .row-hint {
        margin-top: 0.2rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 700;
      }
      .profit-row td {
        background: #ecfdf3;
        color: #067647;
        font-weight: 900;
        font-size: 1.05rem;
      }
      .badge {
        display: inline-flex;
        border-radius: 999px;
        padding: 0.24rem 0.58rem;
        font-size: 0.72rem;
        font-weight: 900;
        text-transform: uppercase;
        background: #e2e8f0;
        color: #475569;
      }
      .badge.good {
        background: #dcfce7;
        color: #166534;
      }
      .badge.warn {
        background: #fef3c7;
        color: #92400e;
      }
      .badge.bad {
        background: #fee2e2;
        color: #991b1b;
      }
      .drill-row {
        cursor: pointer;
        transition:
          background-color 0.15s ease,
          box-shadow 0.15s ease;
      }
      .drill-row:hover,
      .drill-row:focus {
        background: #f0fdf4;
        box-shadow: inset 3px 0 0 #22c55e;
        outline: none;
      }
      .empty-cell {
        text-align: center;
        color: #94a3b8;
        padding: 2rem;
      }
      .empty-line {
        text-align: center;
        color: #94a3b8;
        font-weight: 700;
        padding: 1.1rem 1rem;
      }
      .footer-note {
        border: 1px solid #d8e1ea;
        border-radius: 10px;
        background: #f8fafc;
        padding: 1rem;
        color: #52616f;
        font-size: 0.9rem;
      }
      @media print {
        .no-print,
        app-icon {
          display: none !important;
        }
        .pos-page {
          padding: 0 !important;
          background: #fff !important;
        }
        .report-template {
          max-width: none;
        }
        .summary-cards {
          grid-template-columns: repeat(4, 1fr);
        }
        body {
          background: #fff !important;
        }
      }
      @media (max-width: 900px) {
        .report-toolbar,
        .report-header {
          flex-direction: column;
        }
        .summary-cards {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .customer-filter-control,
        .vendor-filter-control,
        .employee-filter-control {
          min-width: min(100%, 18rem);
        }
      }
    `,
  ],
})
export class BusinessReportPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);

  loading = signal(false);
  kind = signal<ReportKind>('sales-summary');
  businessSettings = signal<any>({
    businessName: 'Kaknnea POS',
    storeName: 'Kaknnea POS',
    currency: 'KHR',
  });
  salesReport = signal<any>({ summary: {}, sales: [], topProducts: [], paymentBreakdown: [] });
  salesSummary = signal<any>({ rows: [], totals: {} });
  purchaseSummary = signal<any>({ rows: [], totals: {} });
  paymentsReport = signal<any>({ rows: [], totals: {} });
  profitLoss = signal<any>({ invoices: [], expenses: [], totals: {} });
  supplierInvoices = signal<any[]>([]);
  supplierPayments = signal<any[]>([]);
  suppliers = signal<any[]>([]);
  customers = signal<any[]>([]);
  auditTrail = signal<any[]>([]);
  loginHistory = signal<any[]>([]);
  stockAdjustments = signal<any[]>([]);
  stockCountVariance = signal<any[]>([]);
  cashAdjustments = signal<any[]>([]);
  auditCategories = signal<Record<string, any[]>>({});
  employees = signal<any[]>([]);
  employeeExpenses = signal<any[]>([]);
  employeeAdvances = signal<any[]>([]);
  payrollRuns = signal<any[]>([]);

  filters = {
    from: this.dateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    to: this.dateInput(new Date()),
    storeId: '',
    cashierId: '',
    payment: '',
    customerId: '',
    supplierId: '',
    employeeId: '',
  };

  readonly moneySymbol = this.currency.symbol;

  readonly profitTotalsView = computed(() => this.profitLoss().totals || {});
  readonly profitExpensesView = computed(() => this.profitLoss().expenses || []);
  readonly profitOtherIncomesView = computed(() => this.profitLoss().otherIncomes || []);
  readonly profitOperatingExpensesView = computed(() => {
    const lang = this.i18n.lang();
    const grouped = new Map<string, { label: string; amount: number; count: number }>();
    for (const expense of this.profitExpensesView()) {
      const label = this.expenseLabelForLang(expense, lang);
      const key = label.trim().toLowerCase();
      const row = grouped.get(key) || { label, amount: 0, count: 0 };
      row.amount += Number(expense.amount || 0);
      row.count += 1;
      grouped.set(key, row);
    }
    return Array.from(grouped.values()).sort(
      (a, b) => b.amount - a.amount || a.label.localeCompare(b.label)
    );
  });

  t(key: string) {
    return this.i18n.t(key);
  }

  salesSummaryOptions(key: 'stores' | 'cashiers' | 'payments') {
    return this.salesSummary()?.[key] || [];
  }

  customerFilterOptions(): SearchSelectOption[] {
    return [
      { value: '', label: this.t('common.all') },
      ...(this.customers() || []).map((customer: any) => ({
        value: String(customer.id),
        label: this.customerName(customer),
        meta: customer.code || customer.phone || null,
        searchText: [
          customer.displayName,
          customer.nameEn,
          customer.nameKm,
          customer.code,
          customer.phone,
        ]
          .filter(Boolean)
          .join(' '),
      })),
    ];
  }

  supplierFilterOptions(): SearchSelectOption[] {
    return [
      { value: '', label: this.t('common.all') },
      ...(this.suppliers() || []).map((supplier: any) => ({
        value: String(supplier.id),
        label: this.supplierName(supplier),
        meta: supplier.code || supplier.vendorCode || supplier.phone || supplier.email || null,
        searchText: [
          supplier.name,
          supplier.displayName,
          supplier.companyName,
          supplier.code,
          supplier.vendorCode,
          supplier.phone,
          supplier.email,
        ]
          .filter(Boolean)
          .join(' '),
      })),
    ];
  }

  employeeFilterOptions(): SearchSelectOption[] {
    return [
      { value: '', label: this.t('common.all') },
      ...(this.employees() || []).map((employee: any) => ({
        value: String(employee.id),
        label: this.employeeName(employee),
        meta: employee.employeeCode || employee.phone || employee.department || null,
        searchText: [
          employee.fullName,
          employee.employeeCode,
          employee.phone,
          employee.department,
          employee.position,
        ]
          .filter(Boolean)
          .join(' '),
      })),
    ];
  }

  isCustomerReport() {
    return this.customerReportKinds().includes(this.kind());
  }

  isVendorReport() {
    return this.vendorReportKinds().includes(this.kind());
  }

  isEmployeeReport() {
    return this.employeeReportKinds().includes(this.kind());
  }

  private salesOnlyKinds(): ReportKind[] {
    return [
      'sales-product',
      'sales-customer',
      'customer-sales',
      'top-customers',
      'sales-category',
      'sales-salesperson',
      'sales-discount',
      'sales-tax',
      'customer-outstanding',
      'customer-aging',
      'customer-collection',
      'customer-return',
      'customer-profitability',
      'customer-sales-trend',
    ];
  }

  private customerReportKinds(): ReportKind[] {
    return [
      'sales-customer',
      'customer-sales',
      'customer-outstanding',
      'customer-aging',
      'customer-collection',
      'customer-return',
      'customer-activity',
      'customer-profitability',
      'customer-credit-limit',
      'customer-sales-trend',
      'inactive-customers',
      'customer-geographic',
      'top-customers',
    ];
  }

  private vendorReportKinds(): ReportKind[] {
    return [
      'purchase-summary',
      'vendor-list',
      'purchase-vendor',
      'purchase-product',
      'vendor-outstanding',
      'vendor-aging',
      'top-vendors',
      'payment',
    ];
  }

  private employeeReportKinds(): ReportKind[] {
    return [
      'employee-master',
      'headcount',
      'department-salary-cost',
      'employee-loan',
      'employee-expense',
      'employee-attendance',
      'employee-turnover',
      'late-early-leave',
      'leave-report',
    ];
  }

  meta = computed(() => {
    switch (this.kind()) {
      case 'sales-product':
        return this.reportMeta('sales_product');
      case 'sales-customer':
        return this.reportMeta('sales_customer');
      case 'sales-category':
        return this.reportMeta('sales_category');
      case 'sales-salesperson':
        return this.reportMeta('sales_salesperson');
      case 'sales-discount':
        return this.reportMeta('sales_discount');
      case 'sales-tax':
        return this.reportMeta('sales_tax');
      case 'sales-trends':
        return this.reportMeta('sales_trends');
      case 'customer-return':
        return this.reportMeta('customer_return');
      case 'customer-activity':
        return this.reportMeta('customer_activity');
      case 'customer-profitability':
        return this.reportMeta('customer_profitability');
      case 'customer-credit-limit':
        return this.reportMeta('customer_credit_limit');
      case 'customer-sales-trend':
        return this.reportMeta('customer_sales_trend');
      case 'inactive-customers':
        return this.reportMeta('inactive_customers');
      case 'customer-geographic':
        return this.reportMeta('customer_geographic');
      case 'customer-sales':
        return this.reportMeta('customer_sales');
      case 'customer-outstanding':
        return this.reportMeta('customer_outstanding');
      case 'customer-aging':
        return this.reportMeta('customer_aging');
      case 'customer-collection':
        return this.reportMeta('customer_collection');
      case 'top-customers':
        return this.reportMeta('top_customers');
      case 'purchase-summary':
        return this.reportMeta('purchase_summary');
      case 'vendor-list':
        return this.reportMeta('vendor_list');
      case 'purchase-vendor':
        return this.reportMeta('purchase_vendor');
      case 'purchase-product':
        return this.reportMeta('purchase_product');
      case 'vendor-outstanding':
        return this.reportMeta('vendor_outstanding');
      case 'vendor-aging':
        return this.reportMeta('vendor_aging');
      case 'top-vendors':
        return this.reportMeta('top_vendors');
      case 'payment':
        return this.reportMeta('payment');
      case 'profit-loss':
        return this.reportMeta('profit_loss');
      case 'audit-trail':
        return this.reportMeta('audit_trail');
      case 'activity-log':
        return this.reportMeta('activity_log');
      case 'stock-adjustment-report':
        return this.reportMeta('stock_adjustment_report');
      case 'stock-count-variance':
        return this.reportMeta('stock_count_variance');
      case 'price-change-audit':
        return this.reportMeta('price_change_audit');
      case 'user-permission-change':
        return this.reportMeta('user_permission_change');
      case 'deleted-transactions':
        return this.reportMeta('deleted_transactions');
      case 'login-history':
        return this.reportMeta('login_history');
      case 'cash-adjustment':
        return this.reportMeta('cash_adjustment');
      case 'financial-adjustment':
        return this.reportMeta('financial_adjustment');
      case 'approval-history':
        return this.reportMeta('approval_history');
      case 'device-session-log':
        return this.reportMeta('device_session_log');
      case 'api-integration-log':
        return this.reportMeta('api_integration_log');
      case 'error-log':
        return this.reportMeta('error_log');
      case 'data-change-history':
        return this.reportMeta('data_change_history');
      case 'employee-master':
        return this.reportMeta('employee_master');
      case 'headcount':
        return this.reportMeta('headcount');
      case 'department-salary-cost':
        return this.reportMeta('department_salary_cost');
      case 'employee-loan':
        return this.reportMeta('employee_loan');
      case 'employee-expense':
        return this.reportMeta('employee_expense');
      case 'employee-attendance':
        return this.reportMeta('employee_attendance');
      case 'employee-turnover':
        return this.reportMeta('employee_turnover');
      case 'late-early-leave':
        return this.reportMeta('late_early_leave');
      case 'leave-report':
        return this.reportMeta('leave_report');
      default:
        return this.reportMeta('sales_summary');
    }
  });

  columns = computed(() => {
    switch (this.kind()) {
      case 'sales-product':
        return [
          { key: 'product', label: this.t('reports.business.column.product') },
          {
            key: 'quantity',
            label: this.t('reports.business.column.qty_sold'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'amount',
            label: this.t('reports.business.column.sales_amount'),
            align: 'right',
            type: 'money',
          },
          { key: 'orders', label: this.t('reports.business.column.orders'), align: 'right' },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'sales-customer':
      case 'customer-sales':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'invoiceTotal',
            label: this.t('reports.business.column.total_invoice'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'payments',
            label: this.t('reports.business.column.payments'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'balance',
            label: this.t('reports.business.column.balance'),
            align: 'right',
            type: 'money',
          },
          { key: 'orders', label: this.t('reports.business.column.total_orders'), align: 'right' },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'top-customers':
        return [
          { key: 'rank', label: this.t('reports.business.column.rank'), type: 'rank' },
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'salesAmount',
            label: this.t('reports.business.column.sales_amount'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'customer-aging':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'current',
            label: this.t('reports.business.column.current'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'days30',
            label: this.t('reports.business.column.days_30'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'days60',
            label: this.t('reports.business.column.days_60'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'days90Plus',
            label: this.t('reports.business.column.days_90_plus'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'balance',
            label: this.t('reports.business.column.total_outstanding'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'customer-collection':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'invoices',
            label: this.t('reports.business.column.invoice_count'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'dueAmount',
            label: this.t('reports.business.column.due_amount'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'collected',
            label: this.t('reports.business.column.collected'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'remaining',
            label: this.t('reports.business.column.remaining'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'collectionRate',
            label: this.t('reports.business.column.collection_rate'),
            align: 'right',
            type: 'percent',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'customer-return':
        return [
          { key: 'returnNo', label: this.t('reports.business.column.return_no') },
          { key: 'customer', label: this.t('reports.business.column.customer') },
          { key: 'product', label: this.t('reports.business.column.product') },
          {
            key: 'quantity',
            label: this.t('reports.business.column.quantity'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'amount',
            label: this.t('reports.business.column.amount'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'customer-activity':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'lastPurchase',
            label: this.t('reports.business.column.last_purchase'),
            type: 'date',
          },
          {
            key: 'lastPayment',
            label: this.t('reports.business.column.last_payment'),
            type: 'date',
          },
          {
            key: 'lastContact',
            label: this.t('reports.business.column.last_contact'),
            type: 'date',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'customer-profitability':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'revenue',
            label: this.t('reports.business.column.revenue'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'cost',
            label: this.t('reports.business.column.cost'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'profit',
            label: this.t('reports.business.column.profit'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'margin',
            label: this.t('reports.business.column.margin'),
            align: 'right',
            type: 'percent',
          },
        ];
      case 'customer-credit-limit':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'creditLimit',
            label: this.t('reports.business.column.credit_limit'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'used',
            label: this.t('reports.business.column.used'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'available',
            label: this.t('reports.business.column.available'),
            align: 'right',
            type: 'moneyOrDash',
          },
        ];
      case 'customer-sales-trend':
        return [
          { key: 'month', label: this.t('reports.business.column.month') },
          {
            key: 'sales',
            label: this.t('reports.business.column.sales'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'inactive-customers':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'lastPurchase',
            label: this.t('reports.business.column.last_purchase_date'),
            type: 'date',
          },
        ];
      case 'customer-geographic':
        return [
          { key: 'province', label: this.t('reports.business.column.province') },
          {
            key: 'customers',
            label: this.t('reports.business.column.customers'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'sales',
            label: this.t('reports.business.column.sales'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'sales-category':
        return [
          { key: 'category', label: this.t('reports.business.column.category') },
          {
            key: 'quantity',
            label: this.t('reports.business.column.qty_sold'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'amount',
            label: this.t('reports.business.column.sales_amount'),
            align: 'right',
            type: 'money',
          },
          { key: 'orders', label: this.t('reports.business.column.orders'), align: 'right' },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'sales-salesperson':
        return [
          { key: 'salesperson', label: this.t('reports.business.column.salesperson') },
          { key: 'orders', label: this.t('reports.business.column.orders'), align: 'right' },
          {
            key: 'gross',
            label: this.t('reports.business.column.gross'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'discount',
            label: this.t('reports.business.column.discount'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'net',
            label: this.t('reports.business.column.net'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'sales-discount':
        return [
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'invoice', label: this.t('reports.business.column.invoice_no') },
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'gross',
            label: this.t('reports.business.column.gross'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'discount',
            label: this.t('reports.business.column.discount'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'net',
            label: this.t('reports.business.column.net'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'sales-tax':
        return [
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'invoice', label: this.t('reports.business.column.invoice_no') },
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'taxableSales',
            label: this.t('reports.business.column.taxable_sales'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'tax',
            label: this.t('reports.business.column.tax'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'net',
            label: this.t('reports.business.column.net'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'sales-trends':
        return [
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'orders', label: this.t('reports.business.column.orders'), align: 'right' },
          {
            key: 'quantity',
            label: this.t('reports.business.column.quantity'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'net',
            label: this.t('reports.business.column.net'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'averageOrder',
            label: this.t('reports.business.column.average_order'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'customer-outstanding':
        return [
          { key: 'customer', label: this.t('reports.business.column.customer') },
          {
            key: 'invoiceCount',
            label: this.t('reports.business.column.invoice_count'),
            align: 'right',
          },
          {
            key: 'oldestInvoice',
            label: this.t('reports.business.column.oldest_invoice'),
            type: 'date',
          },
          {
            key: 'outstanding',
            label: this.t('reports.business.column.outstanding'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'vendor-list':
        return [
          { key: 'vendorCode', label: this.t('reports.business.column.vendor_code') },
          { key: 'vendorName', label: this.t('reports.business.column.vendor_name') },
          { key: 'phone', label: this.t('reports.business.column.phone') },
          { key: 'type', label: this.t('reports.business.column.type') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'purchase-vendor':
      case 'top-vendors':
        return [
          { key: 'vendor', label: this.t('reports.business.column.vendor') },
          { key: 'bills', label: this.t('reports.business.column.total_bills'), align: 'right' },
          {
            key: 'purchases',
            label: this.t('reports.business.column.total_purchases'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'payments',
            label: this.t('reports.business.column.payments'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'outstanding',
            label: this.t('reports.business.column.outstanding'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'lastPurchase',
            label: this.t('reports.business.column.last_purchase'),
            type: 'date',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'vendor-outstanding':
        return [
          { key: 'vendor', label: this.t('reports.business.column.vendor') },
          { key: 'bill', label: this.t('reports.business.column.bill_no') },
          { key: 'billDate', label: this.t('reports.business.column.bill_date'), type: 'date' },
          { key: 'dueDate', label: this.t('reports.business.column.due_date'), type: 'date' },
          {
            key: 'billTotal',
            label: this.t('reports.business.column.total_bills'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'payments',
            label: this.t('reports.business.column.payments'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'outstanding',
            label: this.t('reports.business.column.outstanding'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'vendor-aging':
        return [
          { key: 'vendor', label: this.t('reports.business.column.vendor') },
          {
            key: 'current',
            label: this.t('reports.business.column.current'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'days1To15',
            label: this.t('reports.business.column.days_1_15'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'days16To30',
            label: this.t('reports.business.column.days_16_30'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'daysOver30',
            label: this.t('reports.business.column.days_over_30'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'outstanding',
            label: this.t('reports.business.column.total_outstanding'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'purchase-product':
        return [
          { key: 'product', label: this.t('reports.business.column.product') },
          {
            key: 'quantity',
            label: this.t('reports.business.column.qty_purchased'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'cost',
            label: this.t('reports.business.column.purchase_cost'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'avgCost',
            label: this.t('reports.business.column.avg_cost'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'lastPurchase',
            label: this.t('reports.business.column.last_purchase'),
            type: 'date',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'audit-trail':
        return [
          { key: 'dateTime', label: this.t('reports.business.column.date_time'), type: 'datetime' },
          { key: 'user', label: this.t('reports.business.column.user') },
          { key: 'module', label: this.t('reports.business.column.module') },
          { key: 'action', label: this.t('reports.business.column.action') },
          { key: 'reference', label: this.t('reports.business.column.reference') },
        ];
      case 'activity-log':
        return [
          { key: 'user', label: this.t('reports.business.column.user') },
          { key: 'activity', label: this.t('reports.business.column.activity') },
          { key: 'ipAddress', label: this.t('reports.business.column.ip_address') },
          { key: 'device', label: this.t('reports.business.column.device') },
          { key: 'time', label: this.t('reports.business.column.time'), type: 'datetime' },
        ];
      case 'stock-adjustment-report':
        return [
          { key: 'adjustmentNo', label: this.t('reports.business.column.adjustment_no') },
          { key: 'product', label: this.t('reports.business.column.product') },
          {
            key: 'oldQty',
            label: this.t('reports.business.column.old_qty'),
            align: 'right',
            type: 'qtyOrDash',
          },
          {
            key: 'newQty',
            label: this.t('reports.business.column.new_qty'),
            align: 'right',
            type: 'qtyOrDash',
          },
          {
            key: 'difference',
            label: this.t('reports.business.column.difference'),
            align: 'right',
            type: 'qty',
          },
          { key: 'reason', label: this.t('reports.business.column.reason') },
        ];
      case 'stock-count-variance':
        return [
          { key: 'product', label: this.t('reports.business.column.product') },
          {
            key: 'systemQty',
            label: this.t('reports.business.column.system_qty'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'countedQty',
            label: this.t('reports.business.column.counted_qty'),
            align: 'right',
            type: 'qtyOrDash',
          },
          {
            key: 'variance',
            label: this.t('reports.business.column.variance'),
            align: 'right',
            type: 'qtyOrDash',
          },
          { key: 'store', label: this.t('reports.business.column.store') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'price-change-audit':
        return [
          { key: 'product', label: this.t('reports.business.column.product') },
          {
            key: 'oldPrice',
            label: this.t('reports.business.column.old_price'),
            align: 'right',
            type: 'moneyOrDash',
          },
          {
            key: 'newPrice',
            label: this.t('reports.business.column.new_price'),
            align: 'right',
            type: 'moneyOrDash',
          },
          { key: 'changedBy', label: this.t('reports.business.column.changed_by') },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'datetime' },
        ];
      case 'user-permission-change':
        return [
          { key: 'user', label: this.t('reports.business.column.user') },
          { key: 'oldRole', label: this.t('reports.business.column.old_role') },
          { key: 'newRole', label: this.t('reports.business.column.new_role') },
          { key: 'changedBy', label: this.t('reports.business.column.changed_by') },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'datetime' },
        ];
      case 'deleted-transactions':
        return [
          { key: 'user', label: this.t('reports.business.column.user') },
          { key: 'module', label: this.t('reports.business.column.module') },
          { key: 'deletedRef', label: this.t('reports.business.column.deleted_ref') },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'datetime' },
        ];
      case 'login-history':
        return [
          { key: 'user', label: this.t('reports.business.column.user') },
          {
            key: 'loginTime',
            label: this.t('reports.business.column.login_time'),
            type: 'datetime',
          },
          {
            key: 'logoutTime',
            label: this.t('reports.business.column.logout_time'),
            type: 'datetime',
          },
          { key: 'ipAddress', label: this.t('reports.business.column.ip_address') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'cash-adjustment':
        return [
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'cashier', label: this.t('reports.business.column.cashier') },
          {
            key: 'expectedCash',
            label: this.t('reports.business.column.expected_cash'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'actualCash',
            label: this.t('reports.business.column.actual_cash'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'difference',
            label: this.t('reports.business.column.difference'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'financial-adjustment':
        return [
          { key: 'refNo', label: this.t('reports.business.column.ref_no') },
          { key: 'account', label: this.t('reports.business.column.account') },
          {
            key: 'debit',
            label: this.t('reports.business.column.debit'),
            align: 'right',
            type: 'moneyOrDash',
          },
          {
            key: 'credit',
            label: this.t('reports.business.column.credit'),
            align: 'right',
            type: 'moneyOrDash',
          },
          { key: 'reason', label: this.t('reports.business.column.reason') },
        ];
      case 'approval-history':
        return [
          { key: 'module', label: this.t('reports.business.column.module') },
          { key: 'refNo', label: this.t('reports.business.column.ref_no') },
          { key: 'approvedBy', label: this.t('reports.business.column.approved_by') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'datetime' },
        ];
      case 'device-session-log':
        return [
          { key: 'user', label: this.t('reports.business.column.user') },
          { key: 'device', label: this.t('reports.business.column.device') },
          { key: 'browser', label: this.t('reports.business.column.browser') },
          { key: 'ipAddress', label: this.t('reports.business.column.ip_address') },
          {
            key: 'lastActivity',
            label: this.t('reports.business.column.last_activity'),
            type: 'datetime',
          },
        ];
      case 'api-integration-log':
        return [
          { key: 'api', label: this.t('reports.business.column.api') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
          { key: 'responseTime', label: this.t('reports.business.column.response_time') },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'datetime' },
        ];
      case 'error-log':
        return [
          { key: 'module', label: this.t('reports.business.column.module') },
          { key: 'error', label: this.t('reports.business.column.error') },
          { key: 'user', label: this.t('reports.business.column.user') },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'datetime' },
        ];
      case 'data-change-history':
        return [
          { key: 'table', label: this.t('reports.business.column.table') },
          { key: 'field', label: this.t('reports.business.column.field') },
          { key: 'oldValue', label: this.t('reports.business.column.old_value') },
          { key: 'newValue', label: this.t('reports.business.column.new_value') },
          { key: 'changedBy', label: this.t('reports.business.column.changed_by') },
        ];
      case 'payment':
        return [
          { key: 'ref', label: this.t('reports.business.column.payment_no') },
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'type', label: this.t('reports.business.column.type') },
          { key: 'party', label: this.t('reports.business.column.party') },
          { key: 'method', label: this.t('reports.business.column.payment_method'), badge: true },
          {
            key: 'amount',
            label: this.t('reports.business.column.amount'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'employee-master':
        return [
          { key: 'employeeCode', label: this.t('reports.business.column.employee_code') },
          { key: 'employee', label: this.t('reports.business.column.employee') },
          { key: 'department', label: this.t('reports.business.column.department') },
          { key: 'position', label: this.t('reports.business.column.position') },
          { key: 'phone', label: this.t('reports.business.column.phone') },
          { key: 'hireDate', label: this.t('reports.business.column.hire_date'), type: 'date' },
          {
            key: 'baseSalary',
            label: this.t('reports.business.column.base_salary'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'headcount':
        return [
          { key: 'department', label: this.t('reports.business.column.department') },
          {
            key: 'active',
            label: this.t('reports.business.column.active'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'inactive',
            label: this.t('reports.business.column.inactive'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'total',
            label: this.t('reports.business.column.total'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'monthlySalary',
            label: this.t('reports.business.column.monthly_salary'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'department-salary-cost':
        return [
          { key: 'department', label: this.t('reports.business.column.department') },
          {
            key: 'employees',
            label: this.t('reports.business.column.employees'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'basePay',
            label: this.t('reports.business.column.base_pay'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'bonus',
            label: this.t('reports.business.column.bonus'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'deductions',
            label: this.t('reports.business.column.deductions'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'loanDeduction',
            label: this.t('reports.business.column.loan_deduction'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'netPay',
            label: this.t('reports.business.column.net_pay'),
            align: 'right',
            type: 'money',
          },
        ];
      case 'employee-loan':
        return [
          { key: 'employee', label: this.t('reports.business.column.employee') },
          { key: 'type', label: this.t('reports.business.column.type') },
          { key: 'advanceDate', label: this.t('reports.business.column.date'), type: 'date' },
          {
            key: 'amount',
            label: this.t('reports.business.column.amount'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'installmentCount',
            label: this.t('reports.business.column.installments'),
            align: 'right',
            type: 'qtyOrDash',
          },
          {
            key: 'installmentAmount',
            label: this.t('reports.business.column.per_payroll'),
            align: 'right',
            type: 'moneyOrDash',
          },
          {
            key: 'remainingBalance',
            label: this.t('reports.business.column.remaining'),
            align: 'right',
            type: 'money',
          },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'employee-expense':
        return [
          { key: 'employee', label: this.t('reports.business.column.employee') },
          { key: 'expenseDate', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'description', label: this.t('reports.business.column.description') },
          {
            key: 'paymentMethod',
            label: this.t('reports.business.column.payment_method'),
            badge: true,
          },
          {
            key: 'amount',
            label: this.t('reports.business.column.amount'),
            align: 'right',
            type: 'money',
          },
          { key: 'reference', label: this.t('reports.business.column.reference') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'employee-attendance':
        return [
          { key: 'employee', label: this.t('reports.business.column.employee') },
          { key: 'department', label: this.t('reports.business.column.department') },
          { key: 'period', label: this.t('reports.business.column.period') },
          {
            key: 'scheduledDays',
            label: this.t('reports.business.column.scheduled_days'),
            align: 'right',
            type: 'qty',
          },
          { key: 'presentDays', label: this.t('reports.business.column.present_days') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'employee-turnover':
        return [
          { key: 'department', label: this.t('reports.business.column.department') },
          {
            key: 'startingHeadcount',
            label: this.t('reports.business.column.starting_headcount'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'newHires',
            label: this.t('reports.business.column.new_hires'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'inactive',
            label: this.t('reports.business.column.inactive'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'endingHeadcount',
            label: this.t('reports.business.column.ending_headcount'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'turnoverRate',
            label: this.t('reports.business.column.turnover_rate'),
            align: 'right',
            type: 'percent',
          },
        ];
      case 'late-early-leave':
        return [
          { key: 'employee', label: this.t('reports.business.column.employee') },
          { key: 'department', label: this.t('reports.business.column.department') },
          { key: 'lateCount', label: this.t('reports.business.column.late_count') },
          { key: 'earlyLeaveCount', label: this.t('reports.business.column.early_leave_count') },
          { key: 'source', label: this.t('reports.business.column.source') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'leave-report':
        return [
          { key: 'employee', label: this.t('reports.business.column.employee') },
          { key: 'department', label: this.t('reports.business.column.department') },
          { key: 'leaveType', label: this.t('reports.business.column.leave_type') },
          { key: 'days', label: this.t('reports.business.column.days') },
          { key: 'source', label: this.t('reports.business.column.source') },
          { key: 'status', label: this.t('reports.business.column.status'), badge: true },
        ];
      case 'purchase-summary':
        return [
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'supplierBills', label: this.t('reports.business.column.bills'), align: 'right' },
          {
            key: 'billedValue',
            label: this.t('reports.business.column.total_purchases'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'paidValue',
            label: this.t('reports.business.column.payments'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'outstandingValue',
            label: this.t('reports.business.column.outstanding'),
            align: 'right',
            type: 'money',
          },
        ];
      default:
        return [
          { key: 'date', label: this.t('reports.business.column.date'), type: 'date' },
          { key: 'orders', label: this.t('reports.business.column.invoices'), align: 'right' },
          {
            key: 'quantity',
            label: this.t('reports.business.column.quantity'),
            align: 'right',
            type: 'qty',
          },
          {
            key: 'gross',
            label: this.t('reports.business.column.gross'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'discount',
            label: this.t('reports.business.column.discount'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'tax',
            label: this.t('reports.business.column.tax'),
            align: 'right',
            type: 'money',
          },
          {
            key: 'net',
            label: this.t('reports.business.column.net'),
            align: 'right',
            type: 'money',
          },
        ];
    }
  });

  rows = computed<ReportRow[]>(() => {
    switch (this.kind()) {
      case 'sales-product':
        return this.salesByProductRows();
      case 'sales-customer':
        return this.salesByCustomerRows();
      case 'customer-sales':
        return this.salesByCustomerRows();
      case 'top-customers':
        return this.topCustomerRows();
      case 'sales-category':
        return this.salesByCategoryRows();
      case 'sales-salesperson':
        return this.salesBySalespersonRows();
      case 'sales-discount':
        return this.salesDiscountRows();
      case 'sales-tax':
        return this.salesTaxRows();
      case 'sales-trends':
        return this.salesTrendRows();
      case 'customer-outstanding':
        return this.customerOutstandingRows();
      case 'customer-aging':
        return this.customerAgingRows();
      case 'customer-collection':
        return this.customerCollectionRows();
      case 'customer-return':
        return this.customerReturnRows();
      case 'customer-activity':
        return this.customerActivityRows();
      case 'customer-profitability':
        return this.customerProfitabilityRows();
      case 'customer-credit-limit':
        return this.customerCreditLimitRows();
      case 'customer-sales-trend':
        return this.customerSalesTrendRows();
      case 'inactive-customers':
        return this.inactiveCustomerRows();
      case 'customer-geographic':
        return this.customerGeographicRows();
      case 'vendor-list':
        return this.vendorListRows();
      case 'purchase-summary':
        return this.purchaseSummary().rows || [];
      case 'purchase-vendor':
        return this.purchaseVendorRows();
      case 'purchase-product':
        return this.purchaseProductRows();
      case 'vendor-outstanding':
        return this.vendorOutstandingRows();
      case 'vendor-aging':
        return this.vendorAgingRows();
      case 'top-vendors':
        return this.purchaseVendorRows().slice(0, 20);
      case 'payment':
        return this.paymentRows();
      case 'employee-master':
        return this.employeeMasterRows();
      case 'headcount':
        return this.headcountRows();
      case 'department-salary-cost':
        return this.departmentSalaryCostRows();
      case 'employee-loan':
        return this.employeeLoanRows();
      case 'employee-expense':
        return this.employeeExpenseRows();
      case 'employee-attendance':
        return this.employeeAttendanceRows();
      case 'employee-turnover':
        return this.employeeTurnoverRows();
      case 'late-early-leave':
        return this.lateEarlyLeaveRows();
      case 'leave-report':
        return this.leaveReportRows();
      case 'audit-trail':
        return this.auditTrailRows();
      case 'activity-log':
        return this.activityLogRows();
      case 'stock-adjustment-report':
        return this.stockAdjustments();
      case 'stock-count-variance':
        return this.stockCountVariance();
      case 'price-change-audit':
        return this.priceChangeAuditRows();
      case 'user-permission-change':
        return this.userPermissionChangeRows();
      case 'deleted-transactions':
        return this.deletedTransactionRows();
      case 'login-history':
        return this.loginHistory();
      case 'cash-adjustment':
        return this.cashAdjustments();
      case 'financial-adjustment':
        return this.financialAdjustmentRows();
      case 'approval-history':
        return this.approvalHistoryRows();
      case 'device-session-log':
        return this.deviceSessionRows();
      case 'api-integration-log':
        return this.apiIntegrationRows();
      case 'error-log':
        return this.errorLogRows();
      case 'data-change-history':
        return this.dataChangeHistoryRows();
      default:
        return this.salesSummary().rows || [];
    }
  });

  summaryCards = computed(() => {
    switch (this.kind()) {
      case 'sales-product':
        return [
          {
            label: this.t('reports.business.summary.total_products_sold'),
            value: this.sum(this.rows(), 'quantity'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'amount'),
          },
          {
            label: this.t('reports.business.summary.top_product'),
            value: this.rows()[0]?.product || '-',
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.lines'),
            value: this.rows().length,
            type: 'count',
          },
        ];
      case 'sales-customer':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'invoiceTotal'),
          },
          {
            label: this.t('reports.business.summary.total_paid'),
            value: this.sum(this.rows(), 'payments'),
          },
          {
            label: this.t('reports.business.summary.outstanding'),
            value: this.sum(this.rows(), 'balance'),
          },
        ];
      case 'customer-sales':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'invoiceTotal'),
          },
          {
            label: this.t('reports.business.summary.total_paid'),
            value: this.sum(this.rows(), 'payments'),
          },
          {
            label: this.t('reports.business.summary.outstanding'),
            value: this.sum(this.rows(), 'balance'),
          },
        ];
      case 'top-customers':
        return [
          {
            label: this.t('reports.business.summary.top_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'salesAmount'),
          },
          {
            label: this.t('reports.business.summary.top_customer'),
            value: this.rows()[0]?.customer || '-',
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.average_customer_sales'),
            value: this.average(this.rows(), 'salesAmount'),
          },
        ];
      case 'sales-category':
        return [
          {
            label: this.t('reports.business.summary.total_categories'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'amount'),
          },
          {
            label: this.t('reports.business.summary.total_quantity'),
            value: this.sum(this.rows(), 'quantity'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.top_category'),
            value: this.rows()[0]?.category || '-',
            type: 'count',
          },
        ];
      case 'sales-salesperson':
        return [
          {
            label: this.t('reports.business.summary.total_salespeople'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'net'),
          },
          {
            label: this.t('reports.business.summary.total_invoices'),
            value: this.sum(this.rows(), 'orders'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.top_salesperson'),
            value: this.rows()[0]?.salesperson || '-',
            type: 'count',
          },
        ];
      case 'sales-discount':
        return [
          {
            label: this.t('reports.business.summary.discounted_invoices'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_discount'),
            value: this.sum(this.rows(), 'discount'),
          },
          {
            label: this.t('reports.business.summary.gross_sales'),
            value: this.sum(this.rows(), 'gross'),
          },
          { label: this.t('reports.business.summary.net'), value: this.sum(this.rows(), 'net') },
        ];
      case 'sales-tax':
        return [
          {
            label: this.t('reports.business.summary.taxable_sales'),
            value: this.sum(this.rows(), 'taxableSales'),
          },
          {
            label: this.t('reports.business.summary.tax_collected'),
            value: this.sum(this.rows(), 'tax'),
          },
          {
            label: this.t('reports.business.summary.total_invoices'),
            value: this.rows().length,
            type: 'count',
          },
          { label: this.t('reports.business.summary.net'), value: this.sum(this.rows(), 'net') },
        ];
      case 'sales-trends':
        return [
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'net'),
          },
          {
            label: this.t('reports.business.summary.total_invoices'),
            value: this.sum(this.rows(), 'orders'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.average_order'),
            value: this.average(this.rows(), 'averageOrder'),
          },
          {
            label: this.t('reports.business.summary.active_days'),
            value: this.rows().length,
            type: 'count',
          },
        ];
      case 'customer-outstanding':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_invoices'),
            value: this.sum(this.rows(), 'invoiceCount'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_outstanding'),
            value: this.sum(this.rows(), 'outstanding'),
          },
          {
            label: this.t('reports.business.summary.overdue'),
            value: this.rows().filter(
              row => row.status === this.t('reports.business.status.overdue')
            ).length,
            type: 'count',
          },
        ];
      case 'customer-aging':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.current'),
            value: this.sum(this.rows(), 'current'),
          },
          {
            label: this.t('reports.business.summary.overdue'),
            value:
              this.sum(this.rows(), 'days30') +
              this.sum(this.rows(), 'days60') +
              this.sum(this.rows(), 'days90Plus'),
          },
          {
            label: this.t('reports.business.summary.total_outstanding'),
            value: this.sum(this.rows(), 'balance'),
          },
        ];
      case 'customer-collection':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.due_amount'),
            value: this.sum(this.rows(), 'dueAmount'),
          },
          {
            label: this.t('reports.business.summary.total_collected'),
            value: this.sum(this.rows(), 'collected'),
          },
          {
            label: this.t('reports.business.summary.remaining'),
            value: this.sum(this.rows(), 'remaining'),
          },
        ];
      case 'customer-return':
        return [
          {
            label: this.t('reports.business.summary.total_returns'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.return_amount'),
            value: this.sum(this.rows(), 'amount'),
          },
          {
            label: this.t('reports.business.summary.total_quantity'),
            value: this.sum(this.rows(), 'quantity'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_customers'),
            value: new Set(this.rows().map(row => row.customer)).size,
            type: 'count',
          },
        ];
      case 'customer-activity':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.active_customers'),
            value: this.rows().filter(
              row => row.status === this.t('reports.business.status.active')
            ).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.needs_follow_up'),
            value: this.rows().filter(
              row => row.status === this.t('reports.business.status.follow_up')
            ).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.no_activity'),
            value: this.rows().filter(
              row => row.status === this.t('reports.business.status.no_activity')
            ).length,
            type: 'count',
          },
        ];
      case 'customer-profitability':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_revenue'),
            value: this.sum(this.rows(), 'revenue'),
          },
          {
            label: this.t('reports.business.summary.total_cost'),
            value: this.sum(this.rows(), 'cost'),
          },
          {
            label: this.t('reports.business.summary.gross_profit'),
            value: this.sum(this.rows(), 'profit'),
          },
        ];
      case 'customer-credit-limit':
        return [
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_credit_limit'),
            value: this.sum(this.rows(), 'creditLimit'),
          },
          {
            label: this.t('reports.business.summary.total_used'),
            value: this.sum(this.rows(), 'used'),
          },
          {
            label: this.t('reports.business.summary.total_available'),
            value: this.sum(this.rows(), 'available'),
          },
        ];
      case 'customer-sales-trend':
        return [
          {
            label: this.t('reports.business.summary.months'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'sales'),
          },
          {
            label: this.t('reports.business.summary.average_monthly_sales'),
            value: this.average(this.rows(), 'sales'),
          },
          {
            label: this.t('reports.business.summary.best_month'),
            value: this.bestSalesMonth(),
            type: 'count',
          },
        ];
      case 'inactive-customers':
        return [
          {
            label: this.t('reports.business.summary.inactive_customers'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.no_purchase_history'),
            value: this.rows().filter(row => !row['lastPurchase']).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.cutoff_date'),
            value: this.filters.from,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.oldest_last_purchase'),
            value: this.oldestInactivePurchaseDate(),
            type: 'count',
          },
        ];
      case 'customer-geographic':
        return [
          {
            label: this.t('reports.business.summary.provinces'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_customers'),
            value: this.sum(this.rows(), 'customers'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.sum(this.rows(), 'sales'),
          },
          {
            label: this.t('reports.business.summary.top_province'),
            value: this.rows()[0]?.province || '-',
            type: 'count',
          },
        ];
      case 'vendor-list':
        return [
          {
            label: this.t('reports.business.summary.total_vendors'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.active_vendors'),
            value: this.rows().filter(
              row => row['status'] === this.t('reports.business.status.active')
            ).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.inactive_vendors'),
            value: this.rows().filter(
              row => row['status'] === this.t('reports.business.status.inactive')
            ).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.product_vendors'),
            value: this.rows().filter(
              row => row['type'] === this.t('reports.business.status.product')
            ).length,
            type: 'count',
          },
        ];
      case 'purchase-vendor':
        return [
          {
            label: this.t('reports.business.summary.total_vendors'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_purchases'),
            value: this.sum(this.rows(), 'purchases'),
          },
          {
            label: this.t('reports.business.summary.total_paid'),
            value: this.sum(this.rows(), 'payments'),
          },
          {
            label: this.t('reports.business.summary.outstanding'),
            value: this.sum(this.rows(), 'outstanding'),
          },
        ];
      case 'top-vendors':
        return [
          {
            label: this.t('reports.business.summary.top_vendors'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_purchases'),
            value: this.sum(this.rows(), 'purchases'),
          },
          {
            label: this.t('reports.business.summary.total_paid'),
            value: this.sum(this.rows(), 'payments'),
          },
          {
            label: this.t('reports.business.summary.outstanding'),
            value: this.sum(this.rows(), 'outstanding'),
          },
        ];
      case 'vendor-outstanding':
        return [
          {
            label: this.t('reports.business.summary.total_vendors'),
            value: new Set(this.rows().map(r => r.vendor)).size,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_bills'),
            value: this.sum(this.rows(), 'billTotal'),
          },
          {
            label: this.t('reports.business.summary.total_paid'),
            value: this.sum(this.rows(), 'payments'),
          },
          {
            label: this.t('reports.business.summary.total_outstanding'),
            value: this.sum(this.rows(), 'outstanding'),
          },
        ];
      case 'vendor-aging':
        return [
          {
            label: this.t('reports.business.summary.total_vendors'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.current'),
            value: this.sum(this.rows(), 'current'),
          },
          {
            label: this.t('reports.business.summary.overdue'),
            value:
              this.sum(this.rows(), 'days1To15') +
              this.sum(this.rows(), 'days16To30') +
              this.sum(this.rows(), 'daysOver30'),
          },
          {
            label: this.t('reports.business.summary.total_outstanding'),
            value: this.sum(this.rows(), 'outstanding'),
          },
        ];
      case 'purchase-product':
        return [
          {
            label: this.t('reports.business.summary.total_products'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_purchases'),
            value: this.sum(this.rows(), 'cost'),
          },
          {
            label: this.t('reports.business.summary.total_quantity'),
            value: this.sum(this.rows(), 'quantity'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.top_product'),
            value: this.rows()[0]?.product || '-',
            type: 'count',
          },
        ];
      case 'payment':
        return [
          {
            label: this.t('reports.business.summary.total_payments'),
            value: this.sum(this.rows(), 'amount'),
          },
          {
            label: this.t('reports.business.summary.transactions'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.cash_payments'),
            value: this.rows()
              .filter(r => String(r.method).toLowerCase().includes('cash'))
              .reduce((s, r) => s + Number(r.amount || 0), 0),
          },
          {
            label: this.t('reports.business.summary.other_methods'),
            value: this.rows()
              .filter(r => !String(r.method).toLowerCase().includes('cash'))
              .reduce((s, r) => s + Number(r.amount || 0), 0),
          },
        ];
      case 'purchase-summary':
        return [
          {
            label: this.t('reports.business.summary.total_purchases'),
            value: this.purchaseTotals().billedValue,
          },
          {
            label: this.t('reports.business.summary.total_vendors'),
            value: this.purchaseTotals().suppliers,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_payments'),
            value: this.purchaseTotals().paidValue,
          },
          {
            label: this.t('reports.business.summary.outstanding'),
            value: this.purchaseTotals().outstandingValue,
          },
        ];
      case 'employee-master':
        return [
          {
            label: this.t('reports.business.summary.total_employees'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.active_employees'),
            value: this.rows().filter(
              row => row['status'] === this.t('reports.business.status.active')
            ).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.inactive_employees'),
            value: this.rows().filter(
              row => row['status'] === this.t('reports.business.status.inactive')
            ).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.monthly_salary_cost'),
            value: this.sum(this.rows(), 'baseSalary'),
          },
        ];
      case 'headcount':
        return [
          {
            label: this.t('reports.business.summary.departments'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.active_employees'),
            value: this.sum(this.rows(), 'active'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.inactive_employees'),
            value: this.sum(this.rows(), 'inactive'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.monthly_salary_cost'),
            value: this.sum(this.rows(), 'monthlySalary'),
          },
        ];
      case 'department-salary-cost':
        return [
          {
            label: this.t('reports.business.summary.departments'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.salary_cost'),
            value: this.sum(this.rows(), 'basePay') + this.sum(this.rows(), 'bonus'),
          },
          {
            label: this.t('reports.business.summary.loan_deductions'),
            value: this.sum(this.rows(), 'loanDeduction'),
          },
          {
            label: this.t('reports.business.summary.net_pay'),
            value: this.sum(this.rows(), 'netPay'),
          },
        ];
      case 'employee-loan':
        return [
          {
            label: this.t('reports.business.summary.open_loans'),
            value: this.rows().filter(row => Number(row['remainingBalance'] || 0) > 0).length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_issued'),
            value: this.sum(this.rows(), 'amount'),
          },
          {
            label: this.t('reports.business.summary.remaining_balance'),
            value: this.sum(this.rows(), 'remainingBalance'),
          },
          {
            label: this.t('reports.business.summary.payroll_deduction_loans'),
            value: this.rows().filter(row =>
              String(row['repaymentMethod'] || '')
                .toUpperCase()
                .includes('PAYROLL')
            ).length,
            type: 'count',
          },
        ];
      case 'employee-expense':
        return [
          {
            label: this.t('reports.business.summary.expense_records'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_expenses'),
            value: this.sum(this.rows(), 'amount'),
          },
          {
            label: this.t('reports.business.summary.unpaid_expenses'),
            value: this.rows()
              .filter(row =>
                String(row['status'] || '')
                  .toLowerCase()
                  .includes('unpaid')
              )
              .reduce((total, row) => total + Number(row['amount'] || 0), 0),
          },
          {
            label: this.t('reports.business.summary.employees'),
            value: new Set(
              this.rows()
                .map(row => row['employeeId'])
                .filter(Boolean)
            ).size,
            type: 'count',
          },
        ];
      case 'employee-attendance':
        return [
          {
            label: this.t('reports.business.summary.total_employees'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.scheduled_days'),
            value: this.businessDaysBetween(this.filters.from, this.filters.to),
            type: 'count',
          },
          { label: this.t('reports.business.summary.attendance_records'), value: 0, type: 'count' },
          {
            label: this.t('reports.business.summary.tracking_status'),
            value: this.t('reports.business.status.not_configured'),
            type: 'count',
          },
        ];
      case 'employee-turnover':
        return [
          {
            label: this.t('reports.business.summary.departments'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.new_hires'),
            value: this.sum(this.rows(), 'newHires'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.inactive_employees'),
            value: this.sum(this.rows(), 'inactive'),
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.turnover_rate'),
            value: `${this.qty(this.average(this.rows(), 'turnoverRate'))}%`,
            type: 'count',
          },
        ];
      case 'late-early-leave':
      case 'leave-report':
        return [
          {
            label: this.t('reports.business.summary.total_employees'),
            value: this.rows().length,
            type: 'count',
          },
          { label: this.t('reports.business.summary.leave_records'), value: 0, type: 'count' },
          {
            label: this.t('reports.business.summary.not_configured_records'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.tracking_status'),
            value: this.t('reports.business.status.not_configured'),
            type: 'count',
          },
        ];
      case 'audit-trail':
      case 'activity-log':
      case 'stock-adjustment-report':
      case 'price-change-audit':
      case 'user-permission-change':
      case 'deleted-transactions':
      case 'login-history':
      case 'cash-adjustment':
      case 'financial-adjustment':
      case 'approval-history':
      case 'device-session-log':
      case 'api-integration-log':
      case 'error-log':
      case 'data-change-history':
        return [
          {
            label: this.t('reports.business.summary.total_records'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.users'),
            value: new Set(
              this.rows()
                .map(row => row.user || row.cashier || row.changedBy || row.approvedBy)
                .filter(Boolean)
            ).size,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.modules'),
            value: new Set(
              this.rows()
                .map(row => row.module || row.table || row.api || row.product)
                .filter(Boolean)
            ).size,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.date_range'),
            value: `${this.filters.from} - ${this.filters.to}`,
            type: 'count',
          },
        ];
      case 'stock-count-variance':
        return [
          {
            label: this.t('reports.business.summary.total_records'),
            value: this.rows().length,
            type: 'count',
          },
          {
            label: this.t('reports.inventory.card_counted_items'),
            value: this.rows().filter(row => row.countedQty != null).length,
            type: 'count',
          },
          {
            label: this.t('reports.inventory.card_variance_items'),
            value: this.rows().filter(row => Number(row.variance || 0) !== 0).length,
            type: 'count',
          },
          {
            label: this.t('reports.inventory.card_variance_qty'),
            value: this.rows().reduce((sum, row) => sum + Math.abs(Number(row.variance || 0)), 0),
            type: 'qty',
          },
        ];
      case 'profit-loss':
        return [
          {
            label: this.t('reports.business.summary.total_revenue'),
            value: this.profitTotals().totalIncome || this.profitTotals().totalNetSales,
          },
          {
            label: this.t('reports.business.summary.other_income'),
            value: this.profitTotals().totalOtherIncome,
          },
          {
            label: this.t('reports.business.summary.payroll_expense'),
            value: this.profitTotals().totalPayrollExpense,
          },
          { label: this.t('reports.business.summary.direct_cost'), value: this.totalDirectCost() },
          { label: this.t('reports.business.summary.net_profit'), value: this.netProfit() },
        ];
      default:
        return [
          {
            label: this.t('reports.business.summary.total_sales'),
            value: this.salesSummary().totals?.totalSales || this.salesSummary().totals?.net || 0,
          },
          {
            label: this.t('reports.business.summary.total_invoices'),
            value: this.salesSummary().totals?.orders || 0,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.total_quantity'),
            value: this.salesSummary().totals?.quantity || 0,
            type: 'count',
          },
          {
            label: this.t('reports.business.summary.net'),
            value: this.salesSummary().totals?.net || 0,
          },
        ];
    }
  });

  constructor() {
    this.currency.load();
    this.kind.set(
      this.normalizeKind(
        this.route.snapshot.data?.['reportKind'] || this.route.snapshot.paramMap.get('kind')
      )
    );
    this.applyRouteFilters();
    this.loadBusinessSettings();
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    const params = new URLSearchParams({ from: this.filters.from, to: this.filters.to });
    if (this.filters.storeId) params.set('storeId', this.filters.storeId);
    if (this.filters.cashierId) params.set('cashierId', this.filters.cashierId);
    if (this.filters.payment) params.set('payment', this.filters.payment);
    if (this.filters.customerId) params.set('customerId', this.filters.customerId);
    if (this.filters.supplierId) params.set('supplierId', this.filters.supplierId);
    if (this.filters.employeeId) params.set('employeeId', this.filters.employeeId);
    const kind = this.kind();

    if (kind === 'sales-summary' || kind === 'sales-trends') {
      this.api
        .get<any>(`/api/reports/sales-summary?${params}`)
        .pipe(
          catchError(() => of({ rows: [], totals: {}, stores: [], cashiers: [], payments: [] })),
          finalize(() => this.loading.set(false))
        )
        .subscribe(res =>
          this.salesSummary.set(
            res || { rows: [], totals: {}, stores: [], cashiers: [], payments: [] }
          )
        );
      return;
    }

    if (this.salesOnlyKinds().includes(kind)) {
      forkJoin({
        sales: this.api
          .get<any>(`/api/reports/sales?${params}`)
          .pipe(
            catchError(() => of({ summary: {}, sales: [], topProducts: [], paymentBreakdown: [] }))
          ),
        customers: this.api.get<any[]>('/api/customers').pipe(catchError(() => of([]))),
      })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe(res => {
          this.salesReport.set(
            res.sales || { summary: {}, sales: [], topProducts: [], paymentBreakdown: [] }
          );
          this.customers.set(res.customers || []);
        });
      return;
    }

    if (['customer-activity', 'customer-credit-limit', 'inactive-customers'].includes(kind)) {
      this.api
        .get<any[]>('/api/customers')
        .pipe(
          catchError(() => of([])),
          finalize(() => this.loading.set(false))
        )
        .subscribe(res => this.customers.set(res || []));
      return;
    }

    if (kind === 'customer-geographic') {
      forkJoin({
        sales: this.api
          .get<any>(`/api/reports/sales?${params}`)
          .pipe(
            catchError(() => of({ summary: {}, sales: [], topProducts: [], paymentBreakdown: [] }))
          ),
        customers: this.api.get<any[]>('/api/customers').pipe(catchError(() => of([]))),
      })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe(res => {
          this.salesReport.set(res.sales || {});
          this.customers.set(res.customers || []);
        });
      return;
    }

    if (kind === 'stock-count-variance') {
      forkJoin({
        variances: this.api
          .get<any[]>(`/api/reports/stock-count-variance?${params}`)
          .pipe(catchError(() => of([]))),
        valuation: this.api
          .get<any>('/api/reports/inventory-valuation')
          .pipe(catchError(() => of({ items: [] }))),
      })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe(res => {
          const variances = res.variances || [];
          this.stockCountVariance.set(
            variances.length ? variances : this.stockCountFallbackRows(res.valuation?.items || [])
          );
        });
      return;
    }

    if (kind === 'profit-loss') {
      forkJoin({
        profitLoss: this.api
          .get<any>(`/api/reports/profit-loss?${params}`)
          .pipe(catchError(() => of({ invoices: [], expenses: [], otherIncomes: [], totals: {} }))),
        purchases: this.api
          .get<any>(`/api/reports/purchase-summary?${params}`)
          .pipe(catchError(() => of({ rows: [], totals: {} }))),
      })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe(res => {
          this.profitLoss.set(
            res.profitLoss || { invoices: [], expenses: [], otherIncomes: [], totals: {} }
          );
          this.purchaseSummary.set(res.purchases || { rows: [], totals: {} });
        });
      return;
    }

    if (this.isEmployeeReport()) {
      forkJoin({
        employees: this.api.get<any[]>('/api/employees').pipe(catchError(() => of([]))),
        advances: this.api.get<any[]>('/api/employee-advances').pipe(catchError(() => of([]))),
        expenses: this.api.get<any[]>('/api/employee-expenses').pipe(catchError(() => of([]))),
        payrollRuns: this.api.get<any[]>('/api/payroll-runs').pipe(catchError(() => of([]))),
      })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe(res => {
          this.employees.set(res.employees || []);
          this.employeeAdvances.set(
            this.filterEmployeeRows(this.filterByDate(res.advances || [], 'advanceDate'))
          );
          this.employeeExpenses.set(
            this.filterEmployeeRows(this.filterByDate(res.expenses || [], 'expenseDate'))
          );
          this.payrollRuns.set(this.filterPayrollRunsByDate(res.payrollRuns || []));
        });
      return;
    }

    forkJoin({
      sales: this.api
        .get<any>(`/api/reports/sales?${params}`)
        .pipe(
          catchError(() => of({ summary: {}, sales: [], topProducts: [], paymentBreakdown: [] }))
        ),
      salesSummary: this.api
        .get<any>(`/api/reports/sales-summary?${params}`)
        .pipe(catchError(() => of({ rows: [], totals: {} }))),
      purchases: this.api
        .get<any>(`/api/reports/purchase-summary?${params}`)
        .pipe(catchError(() => of({ rows: [], totals: {} }))),
      payments: this.api
        .get<any>(`/api/reports/payment-in-out?${params}`)
        .pipe(catchError(() => of({ rows: [], totals: {} }))),
      profitLoss: this.api
        .get<any>(`/api/reports/profit-loss?${params}`)
        .pipe(catchError(() => of({ invoices: [], expenses: [], totals: {} }))),
      supplierInvoices: this.api
        .get<any[]>('/api/supplier-invoices')
        .pipe(catchError(() => of([]))),
      supplierPayments: this.api
        .get<any[]>('/api/supplier-payments')
        .pipe(catchError(() => of([]))),
      suppliers: this.api.get<any[]>('/api/suppliers').pipe(catchError(() => of([]))),
      customers: this.api.get<any[]>('/api/customers').pipe(catchError(() => of([]))),
      auditTrail: this.api
        .get<any[]>(`/api/reports/audit-trail?${params}`)
        .pipe(catchError(() => of([]))),
      loginHistory: this.api
        .get<any[]>(`/api/reports/login-history?${params}`)
        .pipe(catchError(() => of([]))),
      stockAdjustments: this.api
        .get<any[]>(`/api/reports/stock-adjustments-audit?${params}`)
        .pipe(catchError(() => of([]))),
      stockCountVariance: this.api
        .get<any[]>(`/api/reports/stock-count-variance?${params}`)
        .pipe(catchError(() => of([]))),
      cashAdjustments: this.api
        .get<any[]>(`/api/reports/cash-adjustments?${params}`)
        .pipe(catchError(() => of([]))),
      priceChangeAudit: this.api
        .get<any[]>(`/api/reports/audit-category?category=price-change&${params}`)
        .pipe(catchError(() => of([]))),
      permissionChange: this.api
        .get<any[]>(`/api/reports/audit-category?category=permission-change&${params}`)
        .pipe(catchError(() => of([]))),
      deletedTransactions: this.api
        .get<any[]>(`/api/reports/audit-category?category=deleted-transactions&${params}`)
        .pipe(catchError(() => of([]))),
      financialAdjustment: this.api
        .get<any[]>(`/api/reports/audit-category?category=financial-adjustment&${params}`)
        .pipe(catchError(() => of([]))),
      approvalHistory: this.api
        .get<any[]>(`/api/reports/audit-category?category=approval-history&${params}`)
        .pipe(catchError(() => of([]))),
      apiIntegration: this.api
        .get<any[]>(`/api/reports/audit-category?category=api-integration&${params}`)
        .pipe(catchError(() => of([]))),
      errorLog: this.api
        .get<any[]>(`/api/reports/audit-category?category=error-log&${params}`)
        .pipe(catchError(() => of([]))),
      dataChange: this.api
        .get<any[]>(`/api/reports/audit-category?category=data-change&${params}`)
        .pipe(catchError(() => of([]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(res => {
        this.salesReport.set(res.sales || {});
        this.salesSummary.set(res.salesSummary || {});
        this.purchaseSummary.set(res.purchases || {});
        this.paymentsReport.set(res.payments || {});
        this.profitLoss.set(res.profitLoss || {});
        this.supplierInvoices.set(
          this.filterBySupplier(this.filterByDate(res.supplierInvoices || [], 'invoiceDate'))
        );
        this.supplierPayments.set(
          this.filterBySupplierPayment(this.filterByDate(res.supplierPayments || [], 'paidAt'))
        );
        this.suppliers.set(res.suppliers || []);
        this.customers.set(res.customers || []);
        this.auditTrail.set(res.auditTrail || []);
        this.loginHistory.set(res.loginHistory || []);
        this.stockAdjustments.set(res.stockAdjustments || []);
        this.stockCountVariance.set(res.stockCountVariance || []);
        this.cashAdjustments.set(res.cashAdjustments || []);
        this.auditCategories.set({
          priceChangeAudit: res.priceChangeAudit || [],
          permissionChange: res.permissionChange || [],
          deletedTransactions: res.deletedTransactions || [],
          financialAdjustment: res.financialAdjustment || [],
          approvalHistory: res.approvalHistory || [],
          apiIntegration: res.apiIntegration || [],
          errorLog: res.errorLog || [],
          dataChange: res.dataChange || [],
        });
      });
  }

  companyName() {
    return (
      this.businessSettings()?.businessName || this.businessSettings()?.storeName || 'Kaknnea POS'
    );
  }

  profitTotals() {
    return this.profitTotalsView();
  }

  purchaseTotals() {
    return this.purchaseSummary().totals || {};
  }

  expenseRows() {
    return this.profitExpensesView();
  }

  operatingExpenseRows() {
    return this.profitOperatingExpensesView();
  }

  otherIncomeRows() {
    return this.profitOtherIncomesView();
  }

  trackProfitIncome(index: number, income: any) {
    return (
      income?.id ||
      income?.incomeId ||
      income?.reference ||
      `${income?.description || 'income'}-${index}`
    );
  }

  trackProfitExpense(index: number, expense: any) {
    return expense?.label || `${expense?.amount || 0}-${index}`;
  }

  grossProfit() {
    if (this.profitTotals().grossProfit != null)
      return Number(this.profitTotals().grossProfit || 0);
    return (
      Number(this.profitTotals().totalIncome || this.profitTotals().totalNetSales || 0) -
      Number(this.totalDirectCost() || 0)
    );
  }

  netProfit() {
    if (this.profitTotals().netProfit != null) return Number(this.profitTotals().netProfit || 0);
    return this.grossProfit() - Number(this.profitTotals().totalExpenses || 0);
  }

  totalDirectCost() {
    return Number(this.profitTotals().totalDirectCost ?? this.purchaseTotals().billedValue ?? 0);
  }

  value(row: ReportRow, key: string) {
    return row[key];
  }

  formatCell(row: ReportRow, column: any) {
    const cell = this.value(row, column.key);
    if (column.type === 'money') return this.money(cell);
    if (column.type === 'moneyOrDash') return cell == null ? '-' : this.money(cell);
    if (column.type === 'qty') return this.qty(cell);
    if (column.type === 'qtyOrDash') return cell == null ? '-' : this.qty(cell);
    if (column.type === 'date') return this.displayDate(cell);
    if (column.type === 'datetime') return this.displayDateTime(cell);
    if (column.type === 'percent') return `${this.qty(cell)}%`;
    return cell ?? '-';
  }

  totalCell(column: any) {
    if (
      column.badge ||
      column.type === 'date' ||
      column.type === 'datetime' ||
      column.type === 'rank'
    )
      return '';
    const total = this.sum(this.rows(), column.key);
    if (!total && column.type !== 'money' && column.type !== 'qty') return '';
    if (column.type === 'money' || column.type === 'moneyOrDash') return this.money(total);
    if (column.type === 'qty' || column.type === 'qtyOrDash') return this.qty(total);
    if (column.type === 'percent') return '';
    return total ? String(total) : '';
  }

  summaryValue(card: any) {
    if (card.type === 'count') return String(card.value ?? 0);
    if (card.type === 'qty') return this.qty(card.value);
    return this.money(card.value);
  }

  money(value: any) {
    const amount = Number(value || 0);
    return `${this.moneySymbol()} ${Math.round(amount).toLocaleString('en-US')}`;
  }

  qty(value: any) {
    const amount = Number(value || 0);
    return Number.isInteger(amount)
      ? amount.toLocaleString('en-US')
      : amount.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  displayDate(value: any) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  displayDateTime(value: any) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private reportMeta(key: string) {
    const base = `reports.business.meta.${key}`;
    return {
      title: this.t(`${base}.title`),
      stamp: this.t(`${base}.stamp`),
      sectionTitle: this.t(`${base}.section`),
      totalLabel: this.t(`${base}.total`),
      note: this.t(`${base}.note`),
    };
  }

  badgeClass(value: any) {
    const text = String(value || '').toLowerCase();
    if (
      text.includes('overdue') ||
      text.includes('risk') ||
      text.includes('unpaid') ||
      text.includes('slow') ||
      text.includes('inactive') ||
      text.includes('អសកម្ម')
    )
      return 'bad';
    if (
      text.includes('paid') ||
      text.includes('best') ||
      text.includes('top') ||
      text.includes('current') ||
      text.includes('cash') ||
      text.includes('collected') ||
      text.includes('active') ||
      text.includes('សកម្ម')
    )
      return 'good';
    if (
      text.includes('partial') ||
      text.includes('normal') ||
      text.includes('bank') ||
      text.includes('aba')
    )
      return 'warn';
    return '';
  }

  exportCsv() {
    if (this.kind() === 'profit-loss') {
      this.exportProfitLoss();
      return;
    }
    const columns = this.columns();
    exportStyledExcel({
      fileName: `${this.kind()}-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.meta().title,
      subtitle: `${this.t('reports.business.period')}: ${this.filters.from} ${this.t('reports.business.to')} ${this.filters.to}`,
      sections: [
        {
          title: this.meta().sectionTitle,
          headers: columns.map(column => column.label),
          rows: this.rows().map(row => columns.map(column => this.formatCell(row, column))),
          footerRows: this.rows().length
            ? [[this.meta().totalLabel, ...columns.slice(1).map(column => this.totalCell(column))]]
            : [],
        },
      ],
    });
  }

  private exportProfitLoss() {
    exportStyledExcel({
      fileName: `profit-loss-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.meta().title,
      subtitle: `${this.t('reports.business.period')}: ${this.filters.from} ${this.t('reports.business.to')} ${this.filters.to}`,
      sections: [
        {
          title: this.t('reports.business.profit.income_revenue'),
          headers: [this.t('reports.business.column.description'), this.t('common.amount')],
          rows: [
            [
              this.t('reports.business.profit.sales_income'),
              this.money(profitTotalsValue(this.profitTotals(), 'totalNetSales')),
            ],
            [
              this.t('reports.business.profit.other_income'),
              this.money(profitTotalsValue(this.profitTotals(), 'totalOtherIncome')),
            ],
            ...this.otherIncomeRows().map((income: any) => [
              income.description ||
                income.categoryNameEn ||
                this.t('reports.business.profit.other_income'),
              this.money(income.amount),
            ]),
          ],
          footerRows: [
            [
              this.t('reports.business.profit.total_income'),
              this.money(this.profitTotals().totalIncome || this.profitTotals().totalNetSales),
            ],
          ],
        },
        {
          title: this.t('reports.business.profit.operating_expenses'),
          headers: [
            this.t('reports.business.column.description'),
            this.t('reports.business.profit.entries'),
            this.t('common.amount'),
          ],
          rows: this.operatingExpenseRows().map(expense => [
            expense.label,
            expense.count,
            this.money(expense.amount),
          ]),
          footerRows: [
            [
              this.t('reports.business.profit.total_operating_expenses'),
              '',
              this.money(this.profitTotals().totalExpenses),
            ],
          ],
        },
        {
          title: this.t('reports.business.profit.net_profit_section'),
          headers: [this.t('reports.business.column.description'), this.t('common.amount')],
          rows: [
            [
              this.t('reports.business.profit.total_income'),
              this.money(this.profitTotals().totalIncome || this.profitTotals().totalNetSales),
            ],
            [
              this.t('reports.business.profit.total_direct_cost'),
              this.money(this.totalDirectCost()),
            ],
            [this.t('reports.business.profit.gross_profit'), this.money(this.grossProfit())],
            [
              this.t('reports.business.profit.total_operating_expenses'),
              this.money(this.profitTotals().totalExpenses),
            ],
            [this.t('reports.business.profit.net_profit'), this.money(this.netProfit())],
          ],
        },
      ],
    });

    function profitTotalsValue(totals: any, key: string) {
      return totals?.[key] ?? 0;
    }
  }

  printReport() {
    window.print();
  }

  canDrillRow(row: ReportRow) {
    if (this.kind() === 'sales-summary') return !!row?.['date'];
    if (this.isEmployeeReport()) return !!this.rowEmployeeId(row);
    if (!this.isCustomerReport()) return false;
    if (this.kind() === 'customer-sales-trend') return !!row?.['monthStart'];
    return !!this.rowCustomerId(row);
  }

  drillDownRow(row: ReportRow) {
    if (!this.canDrillRow(row)) {
      return;
    }

    if (this.isEmployeeReport()) {
      this.drillEmployeeReportRow(row);
      return;
    }

    if (this.kind() !== 'sales-summary') {
      this.drillCustomerReportRow(row);
      return;
    }

    const date = this.routeDate(row['date']);
    const queryParams: Record<string, string> = {
      from: date,
      to: date,
    };
    if (this.filters.storeId) queryParams['storeId'] = this.filters.storeId;
    if (this.filters.cashierId) queryParams['cashierId'] = this.filters.cashierId;
    if (this.filters.payment) queryParams['payment'] = this.filters.payment;
    if (this.filters.customerId) queryParams['customerId'] = this.filters.customerId;

    void this.router.navigate(['/reports/sales-detail'], { queryParams });
  }

  private drillCustomerReportRow(row: ReportRow) {
    const customerId = this.rowCustomerId(row);
    if (this.kind() === 'customer-sales-trend') {
      const monthStart = row['monthStart'] || this.filters.from;
      const from = this.routeDate(monthStart);
      const toDate = new Date(`${from}T00:00:00`);
      toDate.setMonth(toDate.getMonth() + 1);
      toDate.setDate(0);
      const queryParams: Record<string, string> = { from, to: this.dateInput(toDate) };
      if (this.filters.customerId) queryParams['customerId'] = this.filters.customerId;
      void this.router.navigate(['/reports/sales-detail'], { queryParams });
      return;
    }

    if (!customerId) return;
    const queryParams: Record<string, string> = {
      from: this.filters.from,
      to: this.filters.to,
      customerId: String(customerId),
    };

    if (
      [
        'sales-customer',
        'customer-sales',
        'top-customers',
        'customer-profitability',
        'customer-return',
      ].includes(this.kind())
    ) {
      void this.router.navigate(['/reports/sales-detail'], { queryParams });
      return;
    }

    if (this.kind() === 'customer-collection') {
      void this.router.navigate(['/customers', customerId], { queryParams: { tab: 'ledger' } });
      return;
    }

    if (
      this.kind() === 'customer-outstanding' ||
      this.kind() === 'customer-aging' ||
      this.kind() === 'customer-credit-limit'
    ) {
      void this.router.navigate(['/customers', customerId], { queryParams: { tab: 'credit' } });
      return;
    }

    void this.router.navigate(['/customers', customerId]);
  }

  private drillEmployeeReportRow(row: ReportRow) {
    const employeeId = this.rowEmployeeId(row);
    if (!employeeId) return;
    const queryParams: Record<string, string> = {
      from: this.filters.from,
      to: this.filters.to,
    };
    if (this.kind() === 'employee-loan') queryParams['tab'] = 'advances';
    if (this.kind() === 'employee-expense') queryParams['tab'] = 'expenses';
    if (
      this.kind() === 'employee-attendance' ||
      this.kind() === 'late-early-leave' ||
      this.kind() === 'leave-report'
    )
      queryParams['tab'] = 'overview';
    void this.router.navigate(['/employees', employeeId], { queryParams });
  }

  private salesByProductRows() {
    const rows = (this.salesReport().topProducts || []).map((item: any) => ({
      product: item.nameEn || item.nameKm || `Product #${item.productId}`,
      quantity: Number(item.quantity || 0),
      amount: Number(item.total || 0),
      orders: this.salesForProduct(item.productId),
      status:
        Number(item.total || 0) > 0
          ? this.t('reports.business.status.best_seller')
          : this.t('reports.business.status.normal'),
    }));
    return rows.sort((a: any, b: any) => b.amount - a.amount);
  }

  private salesByCustomerRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      const key = sale.customerId
        ? String(sale.customerId)
        : sale.customerName || this.t('reports.business.status.walk_in');
      const row = map.get(key) || {
        customerId: sale.customerId || null,
        customer: sale.customerName || this.t('reports.business.status.walk_in'),
        invoiceTotal: 0,
        payments: 0,
        balance: 0,
        orders: 0,
        status: this.t('reports.business.status.normal'),
      };
      row.invoiceTotal += Number(sale.netAmount || 0);
      row.payments += Number(sale.paidAmount || 0);
      row.balance += Number(sale.balance || 0);
      row.orders += 1;
      map.set(key, row);
    }
    return Array.from(map.values())
      .map(row => ({
        ...row,
        status:
          row.balance > 0
            ? this.t('reports.business.status.credit_risk')
            : row.invoiceTotal > 0
              ? this.t('reports.business.status.vip')
              : this.t('reports.business.status.normal'),
      }))
      .sort((a, b) => b.invoiceTotal - a.invoiceTotal);
  }

  private topCustomerRows() {
    return this.salesByCustomerRows()
      .slice(0, 20)
      .map((row, index) => ({
        rank: index + 1,
        customerId: row.customerId,
        customer: row.customer,
        salesAmount: row.invoiceTotal,
      }));
  }

  private salesByCategoryRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      for (const item of sale.items || []) {
        const category =
          item.categoryNameEn ||
          item.categoryNameKm ||
          item.categoryName ||
          this.t('reports.business.status.uncategorized');
        const quantity = Number(item.quantity || 0);
        const amount = Number(
          item.totalPrice ?? item.lineTotal ?? item.total ?? quantity * Number(item.unitPrice || 0)
        );
        const row = map.get(category) || {
          category,
          quantity: 0,
          amount: 0,
          orders: 0,
          status: this.t('reports.business.status.normal'),
          saleIds: new Set<any>(),
        };
        row.quantity += quantity;
        row.amount += amount;
        row.saleIds.add(sale.saleId || sale.id || sale.saleNumber);
        row.orders = row.saleIds.size;
        map.set(category, row);
      }
    }
    return Array.from(map.values())
      .map(row => {
        const { saleIds, ...rest } = row;
        return {
          ...rest,
          status:
            rest.amount > 0
              ? this.t('reports.business.status.top_category')
              : this.t('reports.business.status.normal'),
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }

  private salesBySalespersonRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      const salesperson =
        sale.salespersonName ||
        sale.cashierName ||
        sale.createdByName ||
        this.t('reports.business.status.unknown');
      const row = map.get(salesperson) || {
        salesperson,
        orders: 0,
        gross: 0,
        discount: 0,
        net: 0,
        status: this.t('reports.business.status.normal'),
      };
      row.orders += 1;
      row.gross += this.saleGross(sale);
      row.discount += Number(sale.discountAmount || sale.discount || 0);
      row.net += this.saleNet(sale);
      map.set(salesperson, row);
    }
    return Array.from(map.values())
      .map(row => ({
        ...row,
        status:
          row.net > 0
            ? this.t('reports.business.status.top_salesperson')
            : this.t('reports.business.status.normal'),
      }))
      .sort((a, b) => b.net - a.net);
  }

  private salesDiscountRows() {
    return (this.salesReport().sales || [])
      .filter((sale: any) => Number(sale.discountAmount || sale.discount || 0) > 0)
      .map((sale: any) => ({
        date: sale.saleDate || sale.createdAt,
        invoice: sale.saleNumber || sale.invoiceNumber || `INV-${sale.saleId || sale.id}`,
        customer: sale.customerName || this.t('reports.business.status.walk_in'),
        gross: this.saleGross(sale),
        discount: Number(sale.discountAmount || sale.discount || 0),
        net: this.saleNet(sale),
      }))
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  private salesTaxRows() {
    return (this.salesReport().sales || [])
      .filter((sale: any) => Number(sale.taxAmount || sale.tax || 0) > 0)
      .map((sale: any) => ({
        date: sale.saleDate || sale.createdAt,
        invoice: sale.saleNumber || sale.invoiceNumber || `INV-${sale.saleId || sale.id}`,
        customer: sale.customerName || this.t('reports.business.status.walk_in'),
        taxableSales: Math.max(
          0,
          this.saleGross(sale) - Number(sale.discountAmount || sale.discount || 0)
        ),
        tax: Number(sale.taxAmount || sale.tax || 0),
        net: this.saleNet(sale),
      }))
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  private salesTrendRows() {
    return (this.salesSummary().rows || []).map((row: any) => {
      const orders = Number(row.orders || row.invoices || 0);
      const net = Number(row.net || row.totalSales || 0);
      return {
        ...row,
        orders,
        net,
        averageOrder: orders ? net / orders : 0,
        status:
          net > 0
            ? this.t('reports.business.status.active')
            : this.t('reports.business.status.quiet'),
      };
    });
  }

  private customerOutstandingRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      const outstanding = Number(sale.balance || 0);
      if (outstanding <= 0) continue;

      const customer = sale.customerName || this.t('reports.business.status.walk_in');
      const key = sale.customerId ? String(sale.customerId) : customer;
      const invoiceDate = sale.saleDate || sale.createdAt;
      const row = map.get(key) || {
        customerId: sale.customerId || null,
        customer,
        invoiceCount: 0,
        oldestInvoice: invoiceDate,
        outstanding: 0,
        status: this.t('reports.business.status.current'),
      };
      row.invoiceCount += 1;
      row.outstanding += outstanding;
      row.oldestInvoice = this.minDate(row.oldestInvoice, invoiceDate);
      row.status = this.outstandingStatus(row.oldestInvoice, row.outstanding);
      map.set(key, row);
    }

    return Array.from(map.values()).sort((a, b) => b.outstanding - a.outstanding);
  }

  private customerAgingRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      const balance = Number(sale.balance || 0);
      if (balance <= 0) continue;
      const customer = sale.customerName || this.t('reports.business.status.walk_in');
      const key = sale.customerId ? String(sale.customerId) : customer;
      const row = map.get(key) || {
        customerId: sale.customerId || null,
        customer,
        current: 0,
        days30: 0,
        days60: 0,
        days90Plus: 0,
        balance: 0,
        status: this.t('reports.business.status.current'),
      };
      const age = this.ageInDays(sale.saleDate || sale.createdAt);
      if (age <= 0) row.current += balance;
      else if (age <= 30) row.days30 += balance;
      else if (age <= 60) row.days60 += balance;
      else row.days90Plus += balance;
      row.balance += balance;
      row.status =
        row.days90Plus > 0
          ? this.t('reports.business.status.overdue')
          : row.days60 > 0 || row.days30 > 0
            ? this.t('reports.business.status.partial')
            : this.t('reports.business.status.current');
      map.set(key, row);
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        b.days90Plus - a.days90Plus ||
        b.days60 - a.days60 ||
        b.days30 - a.days30 ||
        b.balance - a.balance
    );
  }

  private customerCollectionRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      const dueAmount = Number(sale.netAmount || 0);
      const collected = Number(sale.paidAmount || 0);
      const remaining = Number(sale.balance || Math.max(0, dueAmount - collected));
      const isReceivableSale =
        sale.creditSale === true ||
        String(sale.status || '').toUpperCase() === 'CREDIT' ||
        String(sale.paymentMethod || '').toUpperCase() === 'CREDIT' ||
        remaining > 0;
      if (!isReceivableSale || dueAmount <= 0) continue;
      const customer = sale.customerName || this.t('reports.business.status.walk_in');
      const key = sale.customerId ? String(sale.customerId) : customer;
      const row = map.get(key) || {
        customerId: sale.customerId || null,
        customer,
        dueAmount: 0,
        collected: 0,
        remaining: 0,
        invoices: 0,
        collectionRate: 0,
        status: this.t('reports.business.status.normal'),
      };
      row.dueAmount += dueAmount;
      row.collected += collected;
      row.remaining += remaining;
      row.invoices += 1;
      row.collectionRate = row.dueAmount > 0 ? (row.collected / row.dueAmount) * 100 : 0;
      row.status =
        row.remaining <= 0
          ? this.t('reports.business.status.collected')
          : row.collected > 0
            ? this.t('reports.business.status.partial')
            : this.t('reports.business.status.unpaid');
      map.set(key, row);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.remaining - a.remaining || b.dueAmount - a.dueAmount
    );
  }

  private stockCountFallbackRows(items: any[]) {
    return items.slice(0, 500).map(item => ({
      product: item.productNameEn || item.productNameKm || item.productCode || '-',
      store: item.storeName || '-',
      date: item.updatedAt || new Date().toISOString(),
      systemQty: Number(item.quantity || 0),
      countedQty: null,
      variance: null,
      status: this.t('reports.business.status.not_counted'),
    }));
  }

  private customerReturnRows() {
    const rows: any[] = [];
    for (const sale of this.salesReport().sales || []) {
      for (const item of sale.items || []) {
        const returnedQty = Number(item.refundedQuantity || item.returnedQuantity || 0);
        if (returnedQty <= 0) continue;
        const soldQty = Number(item.quantity || 0);
        const lineTotal = Number(item.totalPrice || 0);
        const unitAmount = soldQty > 0 ? lineTotal / soldQty : Number(item.unitPrice || 0);
        const saleId = sale.saleId || sale.id || sale.saleNumber || '';
        rows.push({
          customerId: sale.customerId || null,
          saleId: sale.saleId || sale.id || null,
          returnNo: `SR-${String(saleId).padStart(5, '0')}`,
          customer: sale.customerName || this.t('reports.business.status.walk_in'),
          product: item.productNameEn || item.productNameKm || item.sku || '-',
          quantity: returnedQty,
          amount: returnedQty * unitAmount,
          status: this.t('reports.business.status.returned'),
        });
      }
    }
    return rows.sort(
      (a, b) => b.amount - a.amount || String(a.product).localeCompare(String(b.product))
    );
  }

  private customerActivityRows() {
    return (this.customers() || [])
      .filter((customer: any) => this.selectedCustomerMatchesCustomer(customer))
      .map((customer: any) => {
        const lastPurchase =
          customer.lastPurchaseDate || customer.lastPurchaseAt || customer.lastPurchase;
        const lastPayment =
          customer.lastPaymentDate ||
          customer.lastPaymentAt ||
          customer.lastPaidAt ||
          customer.lastPayment;
        const lastContact =
          customer.lastContactDate ||
          customer.lastContactAt ||
          customer.updatedAt ||
          customer.createdAt ||
          lastPayment ||
          lastPurchase;
        return {
          customerId: customer.id || null,
          customer: this.customerName(customer),
          lastPurchase,
          lastPayment,
          lastContact,
          status: this.customerActivityStatus(lastPurchase, lastPayment, lastContact),
        };
      })
      .sort(
        (a: any, b: any) =>
          this.latestTime(b.lastPurchase, b.lastPayment, b.lastContact) -
          this.latestTime(a.lastPurchase, a.lastPayment, a.lastContact)
      );
  }

  private customerProfitabilityRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      const customer = sale.customerName || this.t('reports.business.status.walk_in');
      const key = sale.customerId ? String(sale.customerId) : customer;
      const row = map.get(key) || {
        customerId: sale.customerId || null,
        customer,
        revenue: 0,
        cost: 0,
        profit: 0,
        margin: 0,
      };
      for (const item of sale.items || []) {
        const quantity = Number(item.quantity || 0);
        const revenue = Number(
          item.totalPrice ?? item.lineTotal ?? item.total ?? quantity * Number(item.unitPrice || 0)
        );
        const cost = Number(
          item.totalCost ?? quantity * Number(item.unitCost || item.cost || item.costPrice || 0)
        );
        row.revenue += revenue;
        row.cost += cost;
      }
      row.profit = row.revenue - row.cost;
      row.margin = row.revenue > 0 ? (row.profit / row.revenue) * 100 : 0;
      map.set(key, row);
    }
    return Array.from(map.values()).sort((a, b) => b.profit - a.profit || b.revenue - a.revenue);
  }

  private customerCreditLimitRows() {
    return (this.customers() || [])
      .filter((customer: any) => this.selectedCustomerMatchesCustomer(customer))
      .map((customer: any) => {
        const creditLimit = Number(customer.creditLimit || 0);
        const used = Math.max(0, Number(customer.creditBalance || customer.usedCredit || 0));
        return {
          customerId: customer.id || null,
          customer: this.customerName(customer),
          creditLimit,
          used,
          available: creditLimit > 0 ? Math.max(0, creditLimit - used) : null,
        };
      })
      .sort(
        (a: any, b: any) =>
          b.used - a.used ||
          b.creditLimit - a.creditLimit ||
          String(a.customer).localeCompare(String(b.customer))
      );
  }

  private customerSalesTrendRows() {
    const map = new Map<string, any>();
    for (const sale of this.salesReport().sales || []) {
      if (!sale.customerId && !sale.customerName) continue;
      const rawDate = sale.saleDate || sale.createdAt;
      const date = rawDate ? new Date(rawDate) : null;
      if (!date || Number.isNaN(date.getTime())) continue;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const row = map.get(key) || {
        month: date.toLocaleString('en-US', { month: 'short' }),
        monthStart: `${key}-01`,
        sortKey: key,
        sales: 0,
      };
      row.sales += this.saleNet(sale);
      map.set(key, row);
    }
    return Array.from(map.values())
      .sort((a, b) => String(a.sortKey).localeCompare(String(b.sortKey)))
      .map(({ sortKey, ...row }) => row);
  }

  private inactiveCustomerRows() {
    const cutoff = new Date(`${this.filters.from}T23:59:59`).getTime();
    return (this.customers() || [])
      .filter((customer: any) => this.selectedCustomerMatchesCustomer(customer))
      .map((customer: any) => {
        const lastPurchase =
          customer.lastPurchaseDate || customer.lastPurchaseAt || customer.lastPurchase;
        return {
          customerId: customer.id || null,
          customer: this.customerName(customer),
          lastPurchase,
        };
      })
      .filter((row: any) => {
        if (!row.lastPurchase) return true;
        const lastPurchaseTime = new Date(row.lastPurchase).getTime();
        return Number.isNaN(lastPurchaseTime) || lastPurchaseTime < cutoff;
      })
      .sort((a: any, b: any) => {
        const aTime = a.lastPurchase ? new Date(a.lastPurchase).getTime() : 0;
        const bTime = b.lastPurchase ? new Date(b.lastPurchase).getTime() : 0;
        return aTime - bTime || String(a.customer).localeCompare(String(b.customer));
      });
  }

  private customerGeographicRows() {
    const map = new Map<string, any>();
    const customerAreaById = new Map<string, string>();
    const customerAreaByName = new Map<string, string>();

    for (const customer of (this.customers() || []).filter((item: any) =>
      this.selectedCustomerMatchesCustomer(item)
    )) {
      const area = this.customerArea(customer);
      const customerName = this.customerName(customer);
      const row = map.get(area) || { province: area, customers: 0, sales: 0 };
      row.customers += 1;
      map.set(area, row);
      if (customer.id != null) customerAreaById.set(String(customer.id), area);
      customerAreaByName.set(String(customerName).toLowerCase(), area);
    }

    for (const sale of this.salesReport().sales || []) {
      const area = this.saleCustomerArea(sale, customerAreaById, customerAreaByName);
      const row = map.get(area) || { province: area, customers: 0, sales: 0 };
      row.sales += this.saleNet(sale);
      map.set(area, row);
    }

    return Array.from(map.values())
      .filter(row => row.customers > 0 || row.sales > 0)
      .sort(
        (a, b) =>
          b.sales - a.sales ||
          b.customers - a.customers ||
          String(a.province).localeCompare(String(b.province))
      );
  }

  private customerActivityStatus(lastPurchase: any, lastPayment: any, lastContact: any) {
    const latest = this.latestTime(lastPurchase, lastPayment, lastContact);
    if (!latest) return this.t('reports.business.status.no_activity');
    const age = Math.floor((Date.now() - latest) / 86400000);
    if (age <= 30) return this.t('reports.business.status.active');
    return this.t('reports.business.status.follow_up');
  }

  private purchaseVendorRows() {
    const map = new Map<string, any>();
    for (const invoice of this.supplierInvoices()) {
      const key =
        invoice.supplierId || invoice.supplierName || this.t('reports.business.status.unknown');
      const row = map.get(String(key)) || {
        supplierId: invoice.supplierId || null,
        vendor: invoice.supplierName || this.t('reports.business.status.unknown'),
        bills: 0,
        purchases: 0,
        payments: 0,
        outstanding: 0,
        lastPurchase: invoice.invoiceDate,
        status: this.t('reports.business.status.normal'),
      };
      row.bills += 1;
      row.purchases += Number(invoice.totalAmount || 0);
      row.payments += Number(invoice.paidAmount || 0);
      row.outstanding += Number(invoice.outstandingAmount || 0);
      row.lastPurchase = this.maxDate(row.lastPurchase, invoice.invoiceDate);
      map.set(String(key), row);
    }
    return Array.from(map.values())
      .map(row => ({
        ...row,
        status:
          row.outstanding > 0
            ? this.t('reports.business.status.outstanding_high')
            : row.purchases > 0
              ? this.t('reports.business.status.top_vendor')
              : this.t('reports.business.status.normal'),
      }))
      .sort((a, b) => b.purchases - a.purchases);
  }

  private vendorListRows() {
    return (this.suppliers() || [])
      .filter((supplier: any) => this.selectedSupplierMatchesSupplier(supplier))
      .map((supplier: any) => {
        const type =
          supplier.type ||
          supplier.vendorType ||
          supplier.supplierType ||
          supplier.category ||
          supplier.businessType ||
          this.t('reports.business.status.product');
        return {
          supplierId: supplier.id || null,
          vendorCode:
            supplier.code ||
            supplier.vendorCode ||
            supplier.supplierCode ||
            `VEN${String(supplier.id || '').padStart(3, '0')}`,
          vendorName: supplier.name || supplier.displayName || supplier.companyName || '-',
          phone: supplier.phone || supplier.mobile || supplier.contactPhone || '-',
          type: this.vendorTypeLabel(type),
          status:
            supplier.active === false
              ? this.t('reports.business.status.inactive')
              : this.t('reports.business.status.active'),
        };
      })
      .sort(
        (a: any, b: any) =>
          String(a.vendorCode).localeCompare(String(b.vendorCode)) ||
          String(a.vendorName).localeCompare(String(b.vendorName))
      );
  }

  private vendorOutstandingRows() {
    return this.supplierInvoices()
      .filter((invoice: any) => Number(invoice.outstandingAmount ?? invoice.balance ?? 0) > 0)
      .map((invoice: any) => ({
        supplierId: invoice.supplierId || null,
        vendor: invoice.supplierName || this.t('reports.business.status.unknown'),
        bill:
          invoice.invoiceNumber ||
          invoice.billNumber ||
          invoice.referenceNumber ||
          `BILL-${invoice.id || invoice.invoiceId || ''}`,
        billDate: invoice.invoiceDate || invoice.billDate || invoice.createdAt,
        dueDate: invoice.dueDate || invoice.invoiceDate || invoice.billDate || invoice.createdAt,
        billTotal: Number(invoice.totalAmount || 0),
        payments: Number(invoice.paidAmount || 0),
        outstanding: Number(invoice.outstandingAmount ?? invoice.balance ?? 0),
        status: this.outstandingStatus(
          invoice.dueDate || invoice.invoiceDate || invoice.billDate || invoice.createdAt,
          invoice.outstandingAmount ?? invoice.balance
        ),
      }))
      .sort((a: any, b: any) => b.outstanding - a.outstanding);
  }

  private vendorAgingRows() {
    const map = new Map<string, any>();
    for (const invoice of this.supplierInvoices()) {
      const outstanding = Number(invoice.outstandingAmount ?? invoice.balance ?? 0);
      if (outstanding <= 0) continue;
      const vendor = invoice.supplierName || this.t('reports.business.status.unknown');
      const key = invoice.supplierId ? String(invoice.supplierId) : vendor;
      const row = map.get(key) || {
        supplierId: invoice.supplierId || null,
        vendor,
        current: 0,
        days1To15: 0,
        days16To30: 0,
        daysOver30: 0,
        outstanding: 0,
        status: this.t('reports.business.status.current'),
      };
      const age = this.ageInDays(
        invoice.dueDate || invoice.invoiceDate || invoice.billDate || invoice.createdAt
      );
      if (age <= 0) row.current += outstanding;
      else if (age <= 15) row.days1To15 += outstanding;
      else if (age <= 30) row.days16To30 += outstanding;
      else row.daysOver30 += outstanding;
      row.outstanding += outstanding;
      row.status =
        row.daysOver30 > 0
          ? this.t('reports.business.status.overdue')
          : row.days16To30 > 0 || row.days1To15 > 0
            ? this.t('reports.business.status.partial')
            : this.t('reports.business.status.current');
      map.set(key, row);
    }
    return Array.from(map.values()).sort((a, b) => b.outstanding - a.outstanding);
  }

  private purchaseProductRows() {
    const map = new Map<string, any>();
    for (const invoice of this.supplierInvoices()) {
      for (const line of invoice.lines || []) {
        const key =
          line.productId ||
          line.productNameEn ||
          line.productNameKm ||
          this.t('reports.business.status.unknown');
        const quantity = Number(line.quantity || 0);
        const cost = Number(
          line.lineTotal || line.totalAmount || quantity * Number(line.unitCost || 0)
        );
        const row = map.get(String(key)) || {
          product: line.productNameEn || line.productNameKm || `Product #${key}`,
          quantity: 0,
          cost: 0,
          lastPurchase: invoice.invoiceDate,
          status: this.t('reports.business.status.normal'),
        };
        row.quantity += quantity;
        row.cost += cost;
        row.lastPurchase = this.maxDate(row.lastPurchase, invoice.invoiceDate);
        map.set(String(key), row);
      }
    }
    return Array.from(map.values())
      .map(row => ({
        ...row,
        avgCost: row.quantity ? row.cost / row.quantity : 0,
        status:
          row.cost > 0
            ? this.t('reports.business.status.high_purchase')
            : this.t('reports.business.status.normal'),
      }))
      .sort((a, b) => b.cost - a.cost);
  }

  private paymentRows() {
    const rows = (this.paymentsReport().rows || []).map((row: any) => ({
      supplierId: row.supplierId || null,
      ref: row.referenceNumber || row.documentNumber || '-',
      date: row.date,
      type:
        row.direction === 'OUT'
          ? this.t('reports.business.status.vendor_payment')
          : this.t('reports.business.status.customer_payment'),
      party: row.counterpartyName || '-',
      method: row.paymentMethod || '-',
      amount: Number(row.amount || 0),
    }));
    return rows.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  private employeeMasterRows() {
    return this.filteredEmployees()
      .map((employee: any) => ({
        employeeId: employee.id || null,
        employeeCode: employee.employeeCode || `EMP-${String(employee.id || '').padStart(4, '0')}`,
        employee: this.employeeName(employee),
        department: this.employeeDepartment(employee),
        position: employee.position || '-',
        phone: employee.phone || '-',
        hireDate: employee.hireDate,
        baseSalary: Number(employee.baseSalary || 0),
        status: this.employeeStatusLabel(employee.status),
      }))
      .sort(
        (a: any, b: any) =>
          String(a.employeeCode).localeCompare(String(b.employeeCode)) ||
          String(a.employee).localeCompare(String(b.employee))
      );
  }

  private headcountRows() {
    const map = new Map<string, any>();
    for (const employee of this.filteredEmployees()) {
      const department = this.employeeDepartment(employee);
      const row = map.get(department) || {
        department,
        active: 0,
        inactive: 0,
        total: 0,
        monthlySalary: 0,
        status: this.t('reports.business.status.active'),
      };
      if (this.isActiveEmployee(employee)) {
        row.active += 1;
        row.monthlySalary += Number(employee.baseSalary || 0);
      } else {
        row.inactive += 1;
      }
      row.total += 1;
      row.status =
        row.active > 0
          ? this.t('reports.business.status.active')
          : this.t('reports.business.status.inactive');
      map.set(department, row);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.total - a.total || String(a.department).localeCompare(String(b.department))
    );
  }

  private departmentSalaryCostRows() {
    const employeesById = this.employeeByIdMap();
    const payrollLines = this.payrollLinesInPeriod();
    const map = new Map<string, any>();

    if (payrollLines.length) {
      for (const line of payrollLines) {
        const employee = employeesById.get(String(line.employeeId || ''));
        const department = this.employeeDepartment(employee || {});
        const row = map.get(department) || {
          department,
          employeeIds: new Set<string>(),
          employees: 0,
          basePay: 0,
          bonus: 0,
          deductions: 0,
          loanDeduction: 0,
          netPay: 0,
        };
        row.employeeIds.add(String(line.employeeId || line.employeeName || ''));
        row.employees = row.employeeIds.size;
        row.basePay += Number(line.basePay || 0);
        row.bonus += Number(line.bonus || 0);
        row.deductions += Number(line.deductions || 0);
        row.loanDeduction += Number(line.advanceDeduction || 0);
        row.netPay += Number(line.netPay || 0);
        map.set(department, row);
      }
    } else {
      for (const employee of this.filteredEmployees().filter((item: any) =>
        this.isActiveEmployee(item)
      )) {
        const department = this.employeeDepartment(employee);
        const row = map.get(department) || {
          department,
          employees: 0,
          basePay: 0,
          bonus: 0,
          deductions: 0,
          loanDeduction: 0,
          netPay: 0,
        };
        const baseSalary = Number(employee.baseSalary || 0);
        row.employees += 1;
        row.basePay += baseSalary;
        row.netPay += baseSalary;
        map.set(department, row);
      }
    }

    return Array.from(map.values())
      .map(({ employeeIds, ...row }) => row)
      .sort(
        (a, b) => b.netPay - a.netPay || String(a.department).localeCompare(String(b.department))
      );
  }

  private employeeLoanRows() {
    return (this.employeeAdvances() || [])
      .map((advance: any) => ({
        employeeId: advance.employeeId || null,
        employee:
          advance.employeeName ||
          this.employeeName(this.employeeByIdMap().get(String(advance.employeeId || ''))),
        type: advance.type || '-',
        advanceDate: advance.advanceDate,
        amount: Number(advance.amount || 0),
        remainingBalance: Number(advance.remainingBalance || 0),
        repaymentMethod: advance.repaymentMethod || '-',
        installmentCount: advance.installmentCount ?? null,
        installmentAmount: advance.installmentAmount ?? null,
        status: this.employeeLoanStatus(advance),
      }))
      .sort(
        (a: any, b: any) =>
          b.remainingBalance - a.remainingBalance ||
          new Date(b.advanceDate).getTime() - new Date(a.advanceDate).getTime()
      );
  }

  private employeeExpenseRows() {
    return (this.employeeExpenses() || [])
      .map((expense: any) => ({
        employeeId: expense.employeeId || null,
        employee:
          expense.employeeName ||
          this.employeeName(this.employeeByIdMap().get(String(expense.employeeId || ''))),
        expenseDate: expense.expenseDate,
        description: expense.description || '-',
        amount: Number(expense.amount || 0),
        paymentMethod: expense.paymentMethod || '-',
        reference: expense.reference || '-',
        status: this.employeeExpenseStatus(expense.status),
      }))
      .sort(
        (a: any, b: any) =>
          new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime() ||
          b.amount - a.amount
      );
  }

  private employeeAttendanceRows() {
    const scheduledDays = this.businessDaysBetween(this.filters.from, this.filters.to);
    const period = `${this.filters.from} - ${this.filters.to}`;
    return this.filteredEmployees()
      .filter((employee: any) => this.isActiveEmployee(employee))
      .map((employee: any) => ({
        employeeId: employee.id || null,
        employee: this.employeeName(employee),
        department: this.employeeDepartment(employee),
        period,
        scheduledDays,
        presentDays: '-',
        status: this.t('reports.business.status.not_configured'),
      }))
      .sort((a: any, b: any) => String(a.employee).localeCompare(String(b.employee)));
  }

  private employeeTurnoverRows() {
    const fromTime = new Date(`${this.filters.from}T00:00:00`).getTime();
    const toTime = new Date(`${this.filters.to}T23:59:59`).getTime();
    const map = new Map<string, any>();
    for (const employee of this.filteredEmployees()) {
      const department = this.employeeDepartment(employee);
      const hireTime = employee.hireDate ? new Date(employee.hireDate).getTime() : 0;
      const active = this.isActiveEmployee(employee);
      const row = map.get(department) || {
        department,
        startingHeadcount: 0,
        newHires: 0,
        inactive: 0,
        endingHeadcount: 0,
        turnoverRate: 0,
      };
      if (hireTime && hireTime < fromTime && active) row.startingHeadcount += 1;
      if (hireTime && hireTime >= fromTime && hireTime <= toTime) row.newHires += 1;
      if (!active) row.inactive += 1;
      if (active) row.endingHeadcount += 1;
      const averageHeadcount = (row.startingHeadcount + row.endingHeadcount) / 2;
      row.turnoverRate = averageHeadcount > 0 ? (row.inactive / averageHeadcount) * 100 : 0;
      map.set(department, row);
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        b.turnoverRate - a.turnoverRate || String(a.department).localeCompare(String(b.department))
    );
  }

  private lateEarlyLeaveRows() {
    return this.filteredEmployees()
      .filter((employee: any) => this.isActiveEmployee(employee))
      .map((employee: any) => ({
        employeeId: employee.id || null,
        employee: this.employeeName(employee),
        department: this.employeeDepartment(employee),
        lateCount: '-',
        earlyLeaveCount: '-',
        source: this.t('reports.business.status.attendance_not_configured'),
        status: this.t('reports.business.status.not_configured'),
      }))
      .sort((a: any, b: any) => String(a.employee).localeCompare(String(b.employee)));
  }

  private leaveReportRows() {
    return this.filteredEmployees()
      .filter((employee: any) => this.isActiveEmployee(employee))
      .map((employee: any) => ({
        employeeId: employee.id || null,
        employee: this.employeeName(employee),
        department: this.employeeDepartment(employee),
        leaveType: '-',
        days: '-',
        source: this.t('reports.business.status.leave_not_configured'),
        status: this.t('reports.business.status.not_configured'),
      }))
      .sort((a: any, b: any) => String(a.employee).localeCompare(String(b.employee)));
  }

  private auditTrailRows() {
    return this.auditTrail();
  }

  private activityLogRows() {
    const fromAudit = this.auditTrail().map((row: any) => ({
      user: row.user,
      activity: `${row.action || '-'} ${row.reference || ''}`.trim(),
      ipAddress: '-',
      device: '-',
      time: row.dateTime,
    }));
    const fromLogin = this.loginHistory().map((row: any) => ({
      user: row.user || row.email,
      activity: row.status === 'Success' ? 'Login' : 'Failed Login',
      ipAddress: row.ipAddress || '-',
      device: row.device || '-',
      time: row.loginTime,
    }));
    return [...fromAudit, ...fromLogin].sort(
      (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
    );
  }

  private priceChangeAuditRows() {
    return (this.auditCategories().priceChangeAudit || []).map((row: any) => ({
      product: row.reference || row.entityId || '-',
      oldPrice: this.extractJsonNumber(row.beforeJson, [
        'price',
        'unitPrice',
        'sellPrice',
        'costPrice',
      ]),
      newPrice: this.extractJsonNumber(row.afterJson, [
        'price',
        'unitPrice',
        'sellPrice',
        'costPrice',
      ]),
      changedBy: row.user,
      date: row.dateTime,
    }));
  }

  private userPermissionChangeRows() {
    return (this.auditCategories().permissionChange || []).map((row: any) => ({
      user: row.reference || row.entityId || '-',
      oldRole: this.extractJsonText(row.beforeJson, ['role', 'roles', 'permission', 'permissions']),
      newRole: this.extractJsonText(row.afterJson, ['role', 'roles', 'permission', 'permissions']),
      changedBy: row.user,
      date: row.dateTime,
    }));
  }

  private deletedTransactionRows() {
    return (this.auditCategories().deletedTransactions || []).map((row: any) => ({
      user: row.user,
      module: row.module,
      deletedRef: row.reference || row.entityId || '-',
      date: row.dateTime,
    }));
  }

  private financialAdjustmentRows() {
    return (this.auditCategories().financialAdjustment || []).map((row: any) => ({
      refNo: row.reference || '-',
      account: row.module || '-',
      debit: this.extractJsonNumber(row.afterJson, ['debit', 'debitAmount']),
      credit: this.extractJsonNumber(row.afterJson, ['credit', 'creditAmount']),
      reason: row.action || '-',
    }));
  }

  private approvalHistoryRows() {
    return (this.auditCategories().approvalHistory || []).map((row: any) => ({
      module: row.module,
      refNo: row.reference || '-',
      approvedBy: row.user,
      status: row.action || '-',
      date: row.dateTime,
    }));
  }

  private deviceSessionRows() {
    return this.loginHistory().map((row: any) => ({
      user: row.user || row.email,
      device: row.device || '-',
      browser: row.browser || '-',
      ipAddress: row.ipAddress || '-',
      lastActivity: row.loginTime,
    }));
  }

  private apiIntegrationRows() {
    return (this.auditCategories().apiIntegration || []).map((row: any) => ({
      api: row.module || row.reference || '-',
      status: row.action || '-',
      responseTime: this.extractJsonText(row.afterJson, ['responseTime', 'durationMs']) || '-',
      date: row.dateTime,
    }));
  }

  private errorLogRows() {
    return (this.auditCategories().errorLog || []).map((row: any) => ({
      module: row.module || '-',
      error: row.action || row.reference || '-',
      user: row.user || '-',
      date: row.dateTime,
    }));
  }

  private dataChangeHistoryRows() {
    return (this.auditCategories().dataChange || []).map((row: any) => ({
      table: row.entity || row.module || '-',
      field: this.changedField(row.beforeJson, row.afterJson),
      oldValue: this.extractChangedValue(row.beforeJson, row.afterJson, 'old'),
      newValue: this.extractChangedValue(row.beforeJson, row.afterJson, 'new'),
      changedBy: row.user || '-',
    }));
  }

  private extractJsonNumber(json: any, keys: string[]) {
    const value = this.extractJsonValue(json, keys);
    if (value == null || value === '') return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : null;
  }

  private extractJsonText(json: any, keys: string[]) {
    const value = this.extractJsonValue(json, keys);
    if (value == null || value === '') return '-';
    return Array.isArray(value) ? value.join(', ') : String(value);
  }

  private extractJsonValue(json: any, keys: string[]) {
    if (!json) return null;
    try {
      const parsed = typeof json === 'string' ? JSON.parse(json) : json;
      for (const key of keys) {
        if (parsed?.[key] != null) return parsed[key];
      }
    } catch {
      return null;
    }
    return null;
  }

  private changedField(beforeJson: any, afterJson: any) {
    const before = this.parseObject(beforeJson);
    const after = this.parseObject(afterJson);
    const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    return keys.find(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])) || '-';
  }

  private extractChangedValue(beforeJson: any, afterJson: any, side: 'old' | 'new') {
    const before = this.parseObject(beforeJson);
    const after = this.parseObject(afterJson);
    const key = this.changedField(beforeJson, afterJson);
    if (key === '-') return '-';
    const value = side === 'old' ? before[key] : after[key];
    if (value == null || value === '') return '-';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }

  private parseObject(json: any) {
    if (!json) return {};
    if (typeof json === 'object') return json;
    try {
      const parsed = JSON.parse(json);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private salesForProduct(productId: any) {
    return (this.salesReport().sales || []).filter((sale: any) =>
      (sale.items || []).some((item: any) => item.productId === productId)
    ).length;
  }

  private outstandingStatus(dateValue: any, balance: any) {
    if (Number(balance || 0) <= 0) return this.t('reports.business.status.paid');
    if (!dateValue) return this.t('reports.business.status.current');
    const age = this.ageInDays(dateValue);
    return age > 30
      ? this.t('reports.business.status.overdue')
      : this.t('reports.business.status.unpaid');
  }

  private ageInDays(dateValue: any) {
    if (!dateValue) return 0;
    const time = new Date(dateValue).getTime();
    if (Number.isNaN(time)) return 0;
    return Math.max(0, Math.floor((Date.now() - time) / 86400000));
  }

  private sum(rows: ReportRow[], key: string) {
    return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
  }

  private average(rows: ReportRow[], key: string) {
    const values = rows.map(row => Number(row[key] || 0)).filter(value => value > 0);
    return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
  }

  private bestSalesMonth() {
    const best = this.rows().reduce<ReportRow | null>((current, row) => {
      if (!current) return row;
      return Number(row['sales'] || 0) > Number(current['sales'] || 0) ? row : current;
    }, null);
    return best?.['month'] || '-';
  }

  private oldestInactivePurchaseDate() {
    const datedRows = this.rows().filter(row => row['lastPurchase']);
    if (!datedRows.length) return '-';
    const oldest = datedRows.reduce<ReportRow | null>((current, row) => {
      if (!current) return row;
      return new Date(row['lastPurchase']).getTime() < new Date(current['lastPurchase']).getTime()
        ? row
        : current;
    }, null);
    return this.displayDate(oldest?.['lastPurchase']);
  }

  private vendorTypeLabel(value: any) {
    const text = String(value || '')
      .trim()
      .toLowerCase();
    if (!text) return this.t('reports.business.status.product');
    if (['service', 'services', 'svc'].includes(text))
      return this.t('reports.business.status.service');
    if (['both', 'product_service', 'product-service', 'goods_services'].includes(text))
      return this.t('reports.business.status.product_service');
    if (['product', 'products', 'goods', 'inventory'].includes(text))
      return this.t('reports.business.status.product');
    return String(value);
  }

  private customerArea(customer: any) {
    const direct =
      customer.province ||
      customer.provinceName ||
      customer.city ||
      customer.area ||
      customer.location ||
      customer.district;
    if (direct) return String(direct).trim();
    return this.areaFromAddress(customer.address);
  }

  private saleCustomerArea(
    sale: any,
    customerAreaById: Map<string, string>,
    customerAreaByName: Map<string, string>
  ) {
    const direct =
      sale.customerProvince ||
      sale.province ||
      sale.customerCity ||
      sale.city ||
      sale.customerArea ||
      sale.area;
    if (direct) return String(direct).trim();
    if (sale.customerId != null && customerAreaById.has(String(sale.customerId)))
      return (
        customerAreaById.get(String(sale.customerId)) || this.t('reports.business.status.unknown')
      );
    const customerName = String(sale.customerName || '').toLowerCase();
    if (customerName && customerAreaByName.has(customerName))
      return customerAreaByName.get(customerName) || this.t('reports.business.status.unknown');
    return this.t('reports.business.status.unknown');
  }

  private customerName(customer: any) {
    return (
      customer?.displayName ||
      customer?.nameEn ||
      customer?.nameKm ||
      customer?.code ||
      `Customer #${customer?.id || ''}`
    );
  }

  private supplierName(supplier: any) {
    return (
      supplier?.name ||
      supplier?.displayName ||
      supplier?.companyName ||
      supplier?.code ||
      `Supplier #${supplier?.id || ''}`
    );
  }

  private employeeName(employee: any) {
    return (
      employee?.fullName ||
      employee?.name ||
      employee?.employeeName ||
      employee?.employeeCode ||
      (employee?.id ? `Employee #${employee.id}` : '-')
    );
  }

  private employeeDepartment(employee: any) {
    return employee?.department || this.t('reports.business.status.unassigned');
  }

  private selectedCustomerIdNumber() {
    return Number(this.filters.customerId || 0);
  }

  private selectedSupplierIdNumber() {
    return Number(this.filters.supplierId || 0);
  }

  private selectedEmployeeIdNumber() {
    return Number(this.filters.employeeId || 0);
  }

  private selectedCustomerMatchesCustomer(customer: any) {
    const selectedId = this.selectedCustomerIdNumber();
    return !selectedId || Number(customer?.id || 0) === selectedId;
  }

  private selectedSupplierMatchesSupplier(supplier: any) {
    const selectedId = this.selectedSupplierIdNumber();
    return !selectedId || Number(supplier?.id || 0) === selectedId;
  }

  private selectedEmployeeMatchesEmployee(employee: any) {
    const selectedId = this.selectedEmployeeIdNumber();
    return !selectedId || Number(employee?.id || 0) === selectedId;
  }

  private filteredEmployees() {
    return (this.employees() || []).filter((employee: any) =>
      this.selectedEmployeeMatchesEmployee(employee)
    );
  }

  private filterEmployeeRows(rows: any[]) {
    const selectedId = this.selectedEmployeeIdNumber();
    if (!selectedId) return rows;
    return rows.filter(row => Number(row?.employeeId || row?.employee?.id || 0) === selectedId);
  }

  private filterPayrollRunsByDate(runs: any[]) {
    const from = new Date(`${this.filters.from}T00:00:00`).getTime();
    const to = new Date(`${this.filters.to}T23:59:59`).getTime();
    const selectedId = this.selectedEmployeeIdNumber();
    return runs.filter(run => {
      const raw = run.payDate || run.periodEnd || run.periodStart || run.createdAt;
      const time = raw ? new Date(raw).getTime() : 0;
      const inDate = time >= from && time <= to;
      const hasEmployee =
        !selectedId ||
        (run.lines || []).some((line: any) => Number(line.employeeId || 0) === selectedId);
      return inDate && hasEmployee;
    });
  }

  private payrollLinesInPeriod() {
    const selectedId = this.selectedEmployeeIdNumber();
    return (this.payrollRuns() || [])
      .flatMap((run: any) =>
        (run.lines || []).map((line: any) => ({
          ...line,
          payrollRunId: run.id,
          payDate: run.payDate,
          periodStart: run.periodStart,
          periodEnd: run.periodEnd,
        }))
      )
      .filter((line: any) => !selectedId || Number(line.employeeId || 0) === selectedId);
  }

  private employeeByIdMap() {
    const map = new Map<string, any>();
    for (const employee of this.employees() || []) {
      if (employee?.id != null) map.set(String(employee.id), employee);
    }
    return map;
  }

  private isActiveEmployee(employee: any) {
    return String(employee?.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
  }

  private employeeStatusLabel(status: any) {
    return String(status || 'ACTIVE').toUpperCase() === 'ACTIVE'
      ? this.t('reports.business.status.active')
      : this.t('reports.business.status.inactive');
  }

  private employeeLoanStatus(advance: any) {
    const status = String(advance?.status || '').toUpperCase();
    if (Number(advance?.remainingBalance || 0) <= 0 || status === 'PAID' || status === 'CLOSED')
      return this.t('reports.business.status.paid');
    if (status === 'CANCELLED' || status === 'CANCELED')
      return this.t('reports.business.status.inactive');
    return this.t('reports.business.status.active');
  }

  private employeeExpenseStatus(status: any) {
    const text = String(status || '').toUpperCase();
    if (text === 'PAID' || text === 'APPROVED') return this.t('reports.business.status.paid');
    if (text === 'REJECTED' || text === 'CANCELLED' || text === 'CANCELED')
      return this.t('reports.business.status.inactive');
    if (text === 'UNPAID' || text === 'PENDING') return this.t('reports.business.status.unpaid');
    return text || '-';
  }

  private businessDaysBetween(fromValue: string, toValue: string) {
    const from = new Date(`${fromValue}T00:00:00`);
    const to = new Date(`${toValue}T00:00:00`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) return 0;
    let count = 0;
    for (const date = new Date(from); date <= to; date.setDate(date.getDate() + 1)) {
      const day = date.getDay();
      if (day !== 0 && day !== 6) count += 1;
    }
    return count;
  }

  private rowCustomerId(row: ReportRow) {
    const direct = Number(row?.['customerId'] || 0);
    if (direct > 0) return direct;
    const selected = this.selectedCustomerIdNumber();
    return selected > 0 ? selected : 0;
  }

  private rowEmployeeId(row: ReportRow) {
    const direct = Number(row?.['employeeId'] || 0);
    if (direct > 0) return direct;
    const selected = this.selectedEmployeeIdNumber();
    return selected > 0 ? selected : 0;
  }

  private areaFromAddress(address: any) {
    const value = String(address || '').trim();
    if (!value) return this.t('reports.business.status.unknown');
    const parts = value
      .split(',')
      .map(part => part.trim())
      .filter(Boolean);
    return parts.length ? parts[parts.length - 1] : value;
  }

  private saleGross(sale: any) {
    return Number(
      sale.grossAmount ??
        sale.gross ??
        sale.subtotal ??
        sale.totalAmount ??
        sale.netAmount ??
        sale.grandTotal ??
        0
    );
  }

  private saleNet(sale: any) {
    return Number(sale.netAmount ?? sale.net ?? sale.grandTotal ?? sale.totalAmount ?? 0);
  }

  private expenseLabel(expense: any) {
    return this.expenseLabelForLang(expense, this.i18n.lang());
  }

  private expenseLabelForLang(expense: any, lang: 'en' | 'km') {
    const localizedName =
      lang === 'km'
        ? expense.categoryNameKm || expense.categoryNameEn
        : expense.categoryNameEn || expense.categoryNameKm;
    return (
      localizedName ||
      expense.categoryName ||
      expense.category ||
      expense.description ||
      this.t('reports.business.status.expense')
    );
  }

  private maxDate(left: any, right: any) {
    if (!left) return right;
    if (!right) return left;
    return new Date(right).getTime() > new Date(left).getTime() ? right : left;
  }

  private minDate(left: any, right: any) {
    if (!left) return right;
    if (!right) return left;
    return new Date(right).getTime() < new Date(left).getTime() ? right : left;
  }

  private latestTime(...values: any[]) {
    return values
      .map(value => (value ? new Date(value).getTime() : 0))
      .filter(time => !Number.isNaN(time))
      .reduce((latest, time) => Math.max(latest, time), 0);
  }

  private filterByDate(rows: any[], key: string) {
    const from = new Date(`${this.filters.from}T00:00:00`).getTime();
    const to = new Date(`${this.filters.to}T23:59:59`).getTime();
    return rows.filter(row => {
      const raw = row[key] || row.createdAt;
      const time = raw ? new Date(raw).getTime() : 0;
      return time >= from && time <= to;
    });
  }

  private filterBySupplier(rows: any[]) {
    const selectedId = this.selectedSupplierIdNumber();
    if (!selectedId) return rows;
    return rows.filter(row => Number(row?.supplierId || row?.supplier?.id || 0) === selectedId);
  }

  private filterBySupplierPayment(rows: any[]) {
    const selectedId = this.selectedSupplierIdNumber();
    if (!selectedId) return rows;
    return rows.filter(
      row =>
        Number(
          row?.supplierId ||
            row?.supplierInvoice?.supplierId ||
            row?.supplierInvoice?.supplier?.id ||
            0
        ) === selectedId
    );
  }

  private loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {},
    });
  }

  private applyRouteFilters() {
    const params = this.route.snapshot.queryParamMap;
    this.filters = {
      from: params.get('from') || this.filters.from,
      to: params.get('to') || this.filters.to,
      storeId: params.get('storeId') || '',
      cashierId: params.get('cashierId') || '',
      payment: params.get('payment') || '',
      customerId: params.get('customerId') || '',
      supplierId: params.get('supplierId') || '',
      employeeId: params.get('employeeId') || '',
    };
  }

  private normalizeKind(value: any): ReportKind {
    const kind = String(value || 'sales-summary');
    const valid = [
      'sales-summary',
      'sales-product',
      'sales-customer',
      'sales-category',
      'sales-salesperson',
      'sales-discount',
      'sales-tax',
      'sales-trends',
      'customer-return',
      'customer-activity',
      'customer-profitability',
      'customer-credit-limit',
      'customer-sales-trend',
      'inactive-customers',
      'customer-geographic',
      'customer-sales',
      'customer-outstanding',
      'customer-aging',
      'customer-collection',
      'top-customers',
      'purchase-summary',
      'vendor-list',
      'purchase-vendor',
      'purchase-product',
      'vendor-outstanding',
      'vendor-aging',
      'top-vendors',
      'payment',
      'profit-loss',
      'audit-trail',
      'activity-log',
      'stock-adjustment-report',
      'stock-count-variance',
      'price-change-audit',
      'user-permission-change',
      'deleted-transactions',
      'login-history',
      'cash-adjustment',
      'financial-adjustment',
      'approval-history',
      'device-session-log',
      'api-integration-log',
      'error-log',
      'data-change-history',
      'employee-master',
      'headcount',
      'department-salary-cost',
      'employee-loan',
      'employee-expense',
      'employee-attendance',
      'employee-turnover',
      'late-early-leave',
      'leave-report',
    ];
    return (valid.includes(kind) ? kind : 'sales-summary') as ReportKind;
  }

  private dateInput(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private routeDate(value: any) {
    if (!value) {
      return this.filters.from;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }
    return parsed.toISOString().slice(0, 10);
  }
}
