import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type InventoryReportKind =
  | 'summary'
  | 'valuation'
  | 'movement'
  | 'low-stock'
  | 'out-of-stock'
  | 'fast-slow'
  | 'variance'
  | 'transfer';

type ReportColumn = {
  key: string;
  labelKey: string;
  align?: 'left' | 'right' | 'center';
};

type StockItem = {
  productId: number;
  productNameEn?: string;
  productNameKm?: string;
  productCode?: string;
  quantity?: number;
  lowStockThreshold?: number;
  unitCost?: number;
  totalValue?: number;
  storeName?: string;
  stockUnitCode?: string;
  updatedAt?: string;
};

type StockMovement = {
  id?: number;
  productId?: number;
  productNameEn?: string;
  movementType?: string;
  quantity?: number;
  storeName?: string;
  reason?: string;
  createdBy?: string;
  createdAt?: string;
};

@Component({
  selector: 'app-inventory-reports-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <div
      class="inventory-report-page report-wide-page animate-slideUp"
      data-testid="inventory-report-template"
      [attr.data-report-kind]="activeReport()"
    >
      <section class="report-hero">
        <div class="report-hero-copy">
          <div class="report-eyebrow">
            <app-icon name="inventory_2" ariaHidden="true"></app-icon>
            {{ t('reports.inventory.analytics') }}
          </div>
          <h1>{{ t(meta().titleKey) }}</h1>
          <p>{{ t(meta().subtitleKey) }}</p>
        </div>
        <div class="report-actions">
          <a class="pos-secondary-button" routerLink="/reports"
            ><app-icon name="arrow_back" ariaHidden="true"></app-icon>
            {{ t('reports.inventory.back_reports') }}</a
          >
          <button class="pos-secondary-button" type="button" (click)="loadReports()">
            <app-icon name="refresh" ariaHidden="true"></app-icon>
            {{ t('reports.inventory.refresh') }}
          </button>
          <button class="pos-button" type="button" (click)="exportCurrentReport()">
            <app-icon name="download" ariaHidden="true"></app-icon>
            {{ t('reports.inventory.export') }}
          </button>
        </div>
      </section>

      <nav class="report-tabs" aria-label="Inventory reports">
        @for (tab of reportTabs; track tab) {
          <a
            [routerLink]="['/reports/inventory']"
            [queryParams]="{ report: tab.kind }"
            [class.active]="activeReport() === tab.kind"
          >
            {{ t(tab.labelKey) }}
          </a>
        }
      </nav>

      <section class="summary-strip" data-testid="inventory-report-summary-cards">
        @for (card of summaryCards(); track card) {
          <div class="summary-card" [attr.data-tone]="card.tone">
            <span>{{ t(card.labelKey) }}</span>
            <strong>{{ card.value }}</strong>
            <small>{{ t(card.helpKey) }}</small>
          </div>
        }
      </section>

      <section class="filter-panel">
        <div class="filter-field">
          <label>{{ t('reports.inventory.report_period') }}</label>
          <div class="date-range">
            <input class="pos-input" type="date" [(ngModel)]="fromDate" />
            <span>{{ t('reports.business.to') }}</span>
            <input class="pos-input" type="date" [(ngModel)]="toDate" />
          </div>
        </div>
        <div class="filter-field">
          <label>{{ t('reports.inventory.warehouse') }}</label>
          <select class="pos-input" [(ngModel)]="warehouseFilter">
            <option value="">{{ t('reports.inventory.all_warehouses') }}</option>
            @for (warehouse of warehouses(); track warehouse) {
              <option [value]="warehouse">{{ warehouse }}</option>
            }
          </select>
        </div>
        <div class="filter-field">
          <label>{{ t('reports.inventory.status_type') }}</label>
          <select class="pos-input" [(ngModel)]="statusFilter">
            <option value="">{{ t('reports.inventory.all_statuses') }}</option>
            @for (option of statusOptions(); track option) {
              <option [value]="option">{{ option }}</option>
            }
          </select>
        </div>
        <div class="filter-field filter-search">
          <label>{{ t('reports.inventory.search_product') }}</label>
          <input
            class="pos-input"
            type="search"
            [(ngModel)]="searchTerm"
            [placeholder]="t('reports.inventory.search_placeholder')"
          />
        </div>
        <button class="pos-button filter-run" type="button" (click)="loadReports()">
          {{ t('reports.inventory.run_report') }}
        </button>
      </section>

      <section class="report-table-card">
        <div class="table-header">
          <div>
            <h2>{{ t(meta().tableTitleKey) }}</h2>
            <p>
              {{ t('reports.inventory.rows_count').replace('{count}', rows().length.toString()) }}
            </p>
          </div>
          <a class="pos-secondary-button" routerLink="/inventory"
            ><app-icon name="open_in_new" ariaHidden="true"></app-icon>
            {{ t('reports.inventory.open_inventory') }}</a
          >
        </div>

        <div class="report-table-scroll">
          <table data-testid="inventory-report-table">
            <thead>
              <tr>
                @for (col of columns(); track col) {
                  <th
                    [class.text-right]="col.align === 'right'"
                    [class.text-center]="col.align === 'center'"
                  >
                    {{ t(col.labelKey) }}
                  </th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row) {
                <tr>
                  @for (col of columns(); track col) {
                    <td
                      [class.text-right]="col.align === 'right'"
                      [class.text-center]="col.align === 'center'"
                    >
                      <span [ngClass]="cellClass(row, col.key)">{{ cell(row, col.key) }}</span>
                    </td>
                  }
                </tr>
              }
              @if (!rows().length) {
                <tr>
                  <td class="empty-state" [attr.colspan]="columns().length">
                    {{ t('reports.inventory.empty') }}
                  </td>
                </tr>
              }
            </tbody>
            @if (rows().length && (hasQuantityFooter() || hasValueFooter())) {
              <tfoot>
                <tr>
                  <td [attr.colspan]="Math.max(columns().length - 3, 1)">
                    {{ t('reports.inventory.table_totals') }}
                  </td>
                  @if (hasQuantityFooter()) {
                    <td class="text-right">{{ formatNumber(totalQuantity()) }}</td>
                  }
                  @if (hasValueFooter()) {
                    <td class="text-right">{{ formatMoney(totalValue()) }}</td>
                  }
                  <td></td>
                </tr>
              </tfoot>
            }
          </table>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .inventory-report-page {
        display: grid;
        gap: 1rem;
        width: 100%;
        padding: 0 1rem 5rem;
        color: #172033;
      }
      .report-hero,
      .filter-panel,
      .report-table-card {
        border: 1px solid #d9e2ea;
        border-radius: 0.5rem;
        background: #fff;
      }
      .report-hero {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.15rem 1.25rem;
      }
      .report-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        color: #4b635d;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }
      .report-hero h1 {
        margin: 0.35rem 0 0;
        font-size: clamp(1.45rem, 2.2vw, 2rem);
        line-height: 1.1;
        font-weight: 850;
        color: #10221e;
      }
      .report-hero p {
        margin: 0.35rem 0 0;
        color: #667085;
        font-weight: 600;
      }
      .report-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .report-tabs {
        display: flex;
        gap: 1rem;
        overflow-x: auto;
        border-bottom: 1px solid #d9e2ea;
        padding: 0 0.25rem;
      }
      .report-tabs a {
        flex: 0 0 auto;
        padding: 0.75rem 0.15rem;
        border-bottom: 3px solid transparent;
        color: #475569;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
      }
      .report-tabs a.active {
        border-color: #178a2f;
        color: #167a2b;
      }
      .summary-strip {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        border: 1px solid #d9e2ea;
        border-radius: 0.5rem;
        overflow: hidden;
        background: #fff;
      }
      .summary-card {
        min-width: 0;
        border-right: 1px solid #e2e8f0;
        border-bottom: 5px solid #94a3b8;
        padding: 1rem 1.15rem;
      }
      .summary-card:last-child {
        border-right: 0;
      }
      .summary-card[data-tone='green'] {
        border-bottom-color: #24a148;
      }
      .summary-card[data-tone='blue'] {
        border-bottom-color: #4299e1;
      }
      .summary-card[data-tone='orange'] {
        border-bottom-color: #ff8a3d;
      }
      .summary-card[data-tone='red'] {
        border-bottom-color: #dc2626;
      }
      .summary-card span,
      .filter-field label {
        display: block;
        color: #53675f;
        font-size: 0.72rem;
        font-weight: 850;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .summary-card strong {
        display: block;
        margin-top: 0.45rem;
        color: #1f2937;
        font-size: clamp(1.35rem, 2.2vw, 2rem);
        line-height: 1.1;
        font-weight: 850;
      }
      .summary-card small {
        display: block;
        margin-top: 0.45rem;
        color: #64748b;
        font-weight: 650;
      }
      .filter-panel {
        display: grid;
        grid-template-columns: minmax(17rem, 1.5fr) minmax(11rem, 1fr) minmax(11rem, 1fr) minmax(
            15rem,
            1.3fr
          ) auto;
        gap: 0.8rem;
        align-items: end;
        padding: 1rem;
      }
      .date-range {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        gap: 0.5rem;
        align-items: center;
      }
      .date-range span {
        color: #64748b;
        font-weight: 750;
      }
      .filter-run {
        min-height: 2.8rem;
      }
      .table-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        border-bottom: 1px solid #e2e8f0;
        padding: 1rem;
      }
      .table-header h2 {
        margin: 0;
        font-size: 1rem;
        font-weight: 850;
        color: #172033;
      }
      .table-header p {
        margin: 0.2rem 0 0;
        color: #64748b;
        font-size: 0.86rem;
        font-weight: 650;
      }
      .report-table-scroll {
        overflow-x: auto;
      }
      table {
        width: 100%;
        min-width: 980px;
        border-collapse: collapse;
      }
      th,
      td {
        border-bottom: 1px solid #e5e7eb;
        padding: 0.75rem 1rem;
        text-align: left;
        vertical-align: top;
      }
      th {
        background: #fff;
        color: #475569;
        font-size: 0.74rem;
        font-weight: 850;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      td {
        color: #172033;
        font-weight: 650;
      }
      tfoot td {
        background: #f8fafc;
        color: #0f172a;
        font-weight: 850;
      }
      .text-right {
        text-align: right;
      }
      .text-center {
        text-align: center;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 0.22rem 0.55rem;
        background: #e2e8f0;
        color: #334155;
        font-size: 0.76rem;
        font-weight: 850;
      }
      .badge.ok {
        background: #dcfce7;
        color: #166534;
      }
      .badge.warn {
        background: #fef3c7;
        color: #92400e;
      }
      .badge.danger {
        background: #fee2e2;
        color: #991b1b;
      }
      .empty-state {
        padding: 2.5rem 1rem;
        text-align: center;
        color: #64748b;
      }
      @media (max-width: 1100px) {
        .summary-strip,
        .filter-panel {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .filter-search,
        .filter-run {
          grid-column: span 2;
        }
      }
      @media (max-width: 720px) {
        .inventory-report-page {
          padding-inline: 0.75rem;
        }
        .report-hero,
        .table-header {
          display: grid;
        }
        .report-actions {
          justify-content: stretch;
        }
        .report-actions > *,
        .table-header > a {
          width: 100%;
          justify-content: center;
        }
        .summary-strip,
        .filter-panel {
          grid-template-columns: 1fr;
        }
        .filter-search,
        .filter-run {
          grid-column: auto;
        }
        .date-range {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class InventoryReportsPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private route = inject(ActivatedRoute);
  readonly Math = Math;

  readonly reportTabs: Array<{ kind: InventoryReportKind; labelKey: string }> = [
    { kind: 'summary', labelKey: 'reports.inventory.tab_summary' },
    { kind: 'valuation', labelKey: 'reports.inventory.tab_valuation' },
    { kind: 'movement', labelKey: 'reports.inventory.tab_movement' },
    { kind: 'low-stock', labelKey: 'reports.inventory.tab_low_stock' },
    { kind: 'out-of-stock', labelKey: 'reports.inventory.tab_out_stock' },
    { kind: 'fast-slow', labelKey: 'reports.inventory.tab_fast_slow' },
    { kind: 'variance', labelKey: 'reports.inventory.tab_variance' },
    { kind: 'transfer', labelKey: 'reports.inventory.tab_transfer' },
  ];

  fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10);
  toDate = new Date().toISOString().substring(0, 10);
  warehouseFilter = '';
  statusFilter = '';
  searchTerm = '';

  activeReport = signal<InventoryReportKind>('summary');
  valuation = signal<{ totalValue?: number; items?: StockItem[] } | null>(null);
  movements = signal<StockMovement[]>([]);
  transfers = signal<any[]>([]);
  variances = signal<any[]>([]);
  businessSettings = signal<any>({ currency: 'KHR' });

  constructor() {
    this.currency.load();
    this.route.queryParamMap.subscribe(params => {
      this.activeReport.set(
        this.normalizeReport(params.get('report') || this.route.snapshot.data['reportKind'])
      );
      this.statusFilter = '';
    });
    this.loadReports();
    this.loadBusinessSettings();
  }

  loadReports() {
    forkJoin({
      valuation: this.api
        .get<any>('/api/reports/inventory-valuation')
        .pipe(catchError(() => of(null))),
      movements: this.api
        .get<any[]>(`/api/reports/stock-movements?from=${this.fromDate}&to=${this.toDate}`)
        .pipe(catchError(() => of([]))),
      transfers: this.api.get<any[]>('/api/inventory/transfers').pipe(catchError(() => of([]))),
      variances: this.api
        .get<any[]>(`/api/reports/stock-count-variance?from=${this.fromDate}&to=${this.toDate}`)
        .pipe(catchError(() => of([]))),
    }).subscribe(res => {
      this.valuation.set(res.valuation);
      this.movements.set(res.movements || []);
      this.transfers.set(res.transfers || []);
      this.variances.set(res.variances || []);
    });
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => this.businessSettings.set(res || { currency: 'KHR' }),
      error: () => {},
    });
  }

  meta() {
    const metas: Record<
      InventoryReportKind,
      { titleKey: string; subtitleKey: string; tableTitleKey: string }
    > = {
      summary: {
        titleKey: 'reports.inventory.stock_summary_title',
        subtitleKey: 'reports.inventory.stock_summary_subtitle',
        tableTitleKey: 'reports.inventory.stock_items',
      },
      valuation: {
        titleKey: 'reports.inventory.valuation_title',
        subtitleKey: 'reports.inventory.valuation_subtitle',
        tableTitleKey: 'reports.inventory.valuation_list',
      },
      movement: {
        titleKey: 'reports.inventory.movement_title',
        subtitleKey: 'reports.inventory.movement_subtitle',
        tableTitleKey: 'reports.inventory.movement_list',
      },
      'low-stock': {
        titleKey: 'reports.inventory.low_stock_title',
        subtitleKey: 'reports.inventory.low_stock_subtitle',
        tableTitleKey: 'reports.inventory.low_stock_list',
      },
      'out-of-stock': {
        titleKey: 'reports.inventory.out_stock_title',
        subtitleKey: 'reports.inventory.out_stock_subtitle',
        tableTitleKey: 'reports.inventory.out_stock_list',
      },
      'fast-slow': {
        titleKey: 'reports.inventory.fast_slow_title',
        subtitleKey: 'reports.inventory.fast_slow_subtitle',
        tableTitleKey: 'reports.inventory.fast_slow_list',
      },
      variance: {
        titleKey: 'reports.inventory.variance_title',
        subtitleKey: 'reports.inventory.variance_subtitle',
        tableTitleKey: 'reports.inventory.variance_list',
      },
      transfer: {
        titleKey: 'reports.inventory.transfer_title',
        subtitleKey: 'reports.inventory.transfer_subtitle',
        tableTitleKey: 'reports.inventory.transfer_list',
      },
    };
    return metas[this.activeReport()];
  }

  summaryCards() {
    const rows = this.stockItems();
    const low = rows.filter(
      item => this.quantity(item) > 0 && this.quantity(item) <= this.threshold(item)
    ).length;
    const out = rows.filter(item => this.quantity(item) <= 0).length;
    const qty = rows.reduce((sum, item) => sum + this.quantity(item), 0);
    const value = rows.reduce((sum, item) => sum + this.itemValue(item), 0);
    const sold = this.movementRows().reduce((sum, row: any) => sum + Number(row.soldQty || 0), 0);
    const transfers = this.transferRows().reduce(
      (sum, row: any) => sum + Number(row.quantity || 0),
      0
    );
    const varianceQty = this.varianceRows().reduce(
      (sum, row: any) => sum + Math.abs(Number(row.difference || row.varianceQuantity || 0)),
      0
    );

    switch (this.activeReport()) {
      case 'low-stock':
        return [
          {
            labelKey: 'reports.inventory.card_low_items',
            value: low.toString(),
            helpKey: 'reports.inventory.help_low_items',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_out_items',
            value: out.toString(),
            helpKey: 'reports.inventory.help_out_items',
            tone: 'red',
          },
          {
            labelKey: 'reports.inventory.card_reorder_qty',
            value: this.formatNumber(this.reorderQty()),
            helpKey: 'reports.inventory.help_reorder_qty',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_reorder_cost',
            value: this.formatMoney(this.reorderCost()),
            helpKey: 'reports.inventory.help_reorder_cost',
            tone: 'green',
          },
        ];
      case 'out-of-stock':
        return [
          {
            labelKey: 'reports.inventory.card_out_items',
            value: out.toString(),
            helpKey: 'reports.inventory.help_out_items',
            tone: 'red',
          },
          {
            labelKey: 'reports.inventory.card_affected_value',
            value: this.formatMoney(this.outOfStockValue()),
            helpKey: 'reports.inventory.help_affected_value',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_total_products',
            value: rows.length.toString(),
            helpKey: 'reports.inventory.help_total_products',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_reorder_qty',
            value: this.formatNumber(this.reorderQty(true)),
            helpKey: 'reports.inventory.help_reorder_qty',
            tone: 'green',
          },
        ];
      case 'movement':
        return [
          {
            labelKey: 'reports.inventory.card_total_movements',
            value: this.movements().length.toString(),
            helpKey: 'reports.inventory.help_total_movements',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_stock_in',
            value: this.formatNumber(this.stockInQty()),
            helpKey: 'reports.inventory.help_stock_in',
            tone: 'green',
          },
          {
            labelKey: 'reports.inventory.card_stock_out',
            value: this.formatNumber(this.stockOutQty()),
            helpKey: 'reports.inventory.help_stock_out',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_adjustments',
            value: this.adjustmentCount().toString(),
            helpKey: 'reports.inventory.help_adjustments',
            tone: 'red',
          },
        ];
      case 'fast-slow':
        return [
          {
            labelKey: 'reports.inventory.card_fast_items',
            value: this.fastSlowRows()
              .filter((r: any) => r.movementType === 'Fast Moving')
              .length.toString(),
            helpKey: 'reports.inventory.help_fast_items',
            tone: 'green',
          },
          {
            labelKey: 'reports.inventory.card_slow_items',
            value: this.fastSlowRows()
              .filter((r: any) => r.movementType === 'Slow Moving')
              .length.toString(),
            helpKey: 'reports.inventory.help_slow_items',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_sold_qty',
            value: this.formatNumber(sold),
            helpKey: 'reports.inventory.help_sold_qty',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_dead_stock',
            value: this.formatMoney(this.deadStockValue()),
            helpKey: 'reports.inventory.help_dead_stock',
            tone: 'red',
          },
        ];
      case 'variance':
        return [
          {
            labelKey: 'reports.inventory.card_counted_items',
            value: this.varianceRows().length.toString(),
            helpKey: 'reports.inventory.help_counted_items',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_variance_items',
            value: this.varianceRows()
              .filter((r: any) => Number(r.difference || r.varianceQuantity || 0) !== 0)
              .length.toString(),
            helpKey: 'reports.inventory.help_variance_items',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_variance_qty',
            value: this.formatNumber(varianceQty),
            helpKey: 'reports.inventory.help_variance_qty',
            tone: 'red',
          },
          {
            labelKey: 'reports.inventory.card_variance_value',
            value: this.formatMoney(this.varianceValue()),
            helpKey: 'reports.inventory.help_variance_value',
            tone: 'green',
          },
        ];
      case 'transfer':
        return [
          {
            labelKey: 'reports.inventory.card_total_transfers',
            value: this.transfers().length.toString(),
            helpKey: 'reports.inventory.help_total_transfers',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_transfer_qty',
            value: this.formatNumber(transfers),
            helpKey: 'reports.inventory.help_transfer_qty',
            tone: 'green',
          },
          {
            labelKey: 'reports.inventory.card_pending_transfers',
            value: this.transfers()
              .filter(t => t.status !== 'COMPLETED')
              .length.toString(),
            helpKey: 'reports.inventory.help_pending_transfers',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_transfer_value',
            value: this.formatMoney(this.transferValue()),
            helpKey: 'reports.inventory.help_transfer_value',
            tone: 'green',
          },
        ];
      default:
        return [
          {
            labelKey: 'reports.inventory.card_total_products',
            value: rows.length.toString(),
            helpKey: 'reports.inventory.help_total_products',
            tone: 'blue',
          },
          {
            labelKey: 'reports.inventory.card_total_qty',
            value: this.formatNumber(qty),
            helpKey: 'reports.inventory.help_total_qty',
            tone: 'green',
          },
          {
            labelKey: 'reports.inventory.card_total_value',
            value: this.formatMoney(value || Number(this.valuation()?.totalValue || 0)),
            helpKey: 'reports.inventory.help_total_value',
            tone: 'orange',
          },
          {
            labelKey: 'reports.inventory.card_low_items',
            value: low.toString(),
            helpKey: 'reports.inventory.help_low_items',
            tone: 'red',
          },
        ];
    }
  }

  columns(): ReportColumn[] {
    const commonProduct: ReportColumn[] = [
      { key: 'product', labelKey: 'reports.inventory.col_product' },
      { key: 'warehouse', labelKey: 'reports.inventory.col_warehouse' },
    ];
    switch (this.activeReport()) {
      case 'valuation':
        return [
          ...commonProduct,
          { key: 'quantity', labelKey: 'reports.inventory.col_quantity', align: 'right' },
          { key: 'unitCost', labelKey: 'reports.inventory.col_unit_cost', align: 'right' },
          { key: 'totalValue', labelKey: 'reports.inventory.col_total_value', align: 'right' },
          { key: 'valueLevel', labelKey: 'reports.inventory.col_value_level', align: 'center' },
        ];
      case 'movement':
        return [
          { key: 'date', labelKey: 'reports.inventory.col_date' },
          { key: 'reference', labelKey: 'reports.inventory.col_reference' },
          { key: 'product', labelKey: 'reports.inventory.col_product' },
          { key: 'type', labelKey: 'reports.inventory.col_type', align: 'center' },
          { key: 'qtyIn', labelKey: 'reports.inventory.col_qty_in', align: 'right' },
          { key: 'qtyOut', labelKey: 'reports.inventory.col_qty_out', align: 'right' },
          { key: 'warehouse', labelKey: 'reports.inventory.col_warehouse' },
          { key: 'remarks', labelKey: 'reports.inventory.col_remarks' },
        ];
      case 'low-stock':
        return [
          ...commonProduct,
          { key: 'quantity', labelKey: 'reports.inventory.col_current_qty', align: 'right' },
          { key: 'threshold', labelKey: 'reports.inventory.col_reorder_level', align: 'right' },
          {
            key: 'suggestedOrder',
            labelKey: 'reports.inventory.col_suggested_order',
            align: 'right',
          },
          { key: 'status', labelKey: 'reports.inventory.col_status', align: 'center' },
          { key: 'action', labelKey: 'reports.inventory.col_action', align: 'center' },
        ];
      case 'out-of-stock':
        return [
          ...commonProduct,
          { key: 'quantity', labelKey: 'reports.inventory.col_current_qty', align: 'right' },
          { key: 'lastMovement', labelKey: 'reports.inventory.col_last_movement' },
          {
            key: 'avgDailySales',
            labelKey: 'reports.inventory.col_avg_daily_sales',
            align: 'right',
          },
          { key: 'status', labelKey: 'reports.inventory.col_status', align: 'center' },
          { key: 'action', labelKey: 'reports.inventory.col_action', align: 'center' },
        ];
      case 'fast-slow':
        return [
          { key: 'product', labelKey: 'reports.inventory.col_product' },
          { key: 'soldQty', labelKey: 'reports.inventory.col_sold_qty', align: 'right' },
          { key: 'quantity', labelKey: 'reports.inventory.col_current_stock', align: 'right' },
          {
            key: 'avgDailySales',
            labelKey: 'reports.inventory.col_avg_daily_sales',
            align: 'right',
          },
          { key: 'turnover', labelKey: 'reports.inventory.col_turnover', align: 'right' },
          { key: 'movementType', labelKey: 'reports.inventory.col_movement_type', align: 'center' },
          { key: 'recommendation', labelKey: 'reports.inventory.col_recommendation' },
        ];
      case 'variance':
        return [
          { key: 'product', labelKey: 'reports.inventory.col_product' },
          { key: 'warehouse', labelKey: 'reports.inventory.col_warehouse' },
          { key: 'systemQty', labelKey: 'reports.inventory.col_system_qty', align: 'right' },
          {
            key: 'expectedAtCount',
            labelKey: 'reports.inventory.col_expected_at_count',
            align: 'right',
          },
          { key: 'countedQty', labelKey: 'reports.inventory.col_counted_qty', align: 'right' },
          { key: 'difference', labelKey: 'reports.inventory.col_difference', align: 'right' },
          {
            key: 'appliedVariance',
            labelKey: 'reports.inventory.col_applied_variance',
            align: 'right',
          },
          {
            key: 'varianceValue',
            labelKey: 'reports.inventory.col_variance_value',
            align: 'right',
          },
          { key: 'status', labelKey: 'reports.inventory.col_status', align: 'center' },
        ];
      case 'transfer':
        return [
          { key: 'date', labelKey: 'reports.inventory.col_date' },
          { key: 'reference', labelKey: 'reports.inventory.col_reference' },
          { key: 'product', labelKey: 'reports.inventory.col_product' },
          { key: 'fromWarehouse', labelKey: 'reports.inventory.col_from' },
          { key: 'toWarehouse', labelKey: 'reports.inventory.col_to' },
          { key: 'quantity', labelKey: 'reports.inventory.col_quantity', align: 'right' },
          { key: 'status', labelKey: 'reports.inventory.col_status', align: 'center' },
        ];
      default:
        return [
          ...commonProduct,
          { key: 'quantity', labelKey: 'reports.inventory.col_qty_on_hand', align: 'right' },
          { key: 'unitCost', labelKey: 'reports.inventory.col_cost', align: 'right' },
          { key: 'totalValue', labelKey: 'reports.inventory.col_total_value', align: 'right' },
          { key: 'status', labelKey: 'reports.inventory.col_status', align: 'center' },
        ];
    }
  }

  rows(): any[] {
    const kind = this.activeReport();
    if (kind === 'movement') return this.applyFilters(this.movementRows());
    if (kind === 'low-stock')
      return this.applyFilters(
        this.stockItems().filter(
          item => this.quantity(item) > 0 && this.quantity(item) <= this.threshold(item)
        )
      );
    if (kind === 'out-of-stock')
      return this.applyFilters(this.stockItems().filter(item => this.quantity(item) <= 0));
    if (kind === 'fast-slow') return this.applyFilters(this.fastSlowRows());
    if (kind === 'variance') return this.applyFilters(this.varianceRows());
    if (kind === 'transfer') return this.applyFilters(this.transferRows());
    return this.applyFilters(this.stockItems());
  }

  warehouses() {
    return Array.from(
      new Set(
        [
          ...this.stockItems().map(i => i.storeName),
          ...this.movements().map(m => m.storeName),
          ...this.transferRows().flatMap((t: any) => [t.fromWarehouse, t.toWarehouse]),
        ].filter(Boolean) as string[]
      )
    ).sort();
  }

  statusOptions() {
    if (this.activeReport() === 'movement')
      return Array.from(
        new Set(
          this.movementRows()
            .map((m: any) => m.type)
            .filter(Boolean)
        )
      );
    if (this.activeReport() === 'fast-slow') return ['Fast Moving', 'Normal Moving', 'Slow Moving'];
    if (this.activeReport() === 'transfer')
      return Array.from(
        new Set(
          this.transferRows()
            .map((t: any) => t.status)
            .filter(Boolean)
        )
      );
    if (this.activeReport() === 'valuation') return ['High Value', 'Normal Value', 'Low Value'];
    return ['In Stock', 'Low Stock', 'Out of Stock'];
  }

  cell(row: any, key: string) {
    switch (key) {
      case 'product':
        return [
          row.productNameEn || row.product || '-',
          row.productCode ? `(${row.productCode})` : '',
        ]
          .filter(Boolean)
          .join(' ');
      case 'warehouse':
        return row.storeName || row.warehouse || '-';
      case 'quantity':
        return `${this.formatNumber(this.quantity(row))} ${row.stockUnitCode || ''}`.trim();
      case 'threshold':
        return this.formatNumber(this.threshold(row));
      case 'suggestedOrder':
        return this.formatNumber(Math.max(this.threshold(row) - this.quantity(row), 0));
      case 'unitCost':
        return this.formatMoney(Number(row.unitCost || 0));
      case 'totalValue':
        return this.formatMoney(this.itemValue(row));
      case 'valueLevel':
        return this.valueLevel(row);
      case 'status':
        return row.status || this.stockStatus(row);
      case 'action':
        return this.quantity(row) <= 0 || this.quantity(row) <= this.threshold(row)
          ? this.t('reports.inventory.action_reorder')
          : this.t('reports.inventory.action_monitor');
      case 'date':
        return this.formatDate(row.createdAt || row.date || row.completedAt);
      case 'reference':
        return row.reference || row.transferNumber || (row.id ? `MOV-${row.id}` : '-');
      case 'type':
        return row.type || row.movementType || '-';
      case 'qtyIn':
        return Number(row.qtyIn || 0) ? this.formatNumber(row.qtyIn) : '-';
      case 'qtyOut':
        return Number(row.qtyOut || 0) ? this.formatNumber(row.qtyOut) : '-';
      case 'remarks':
        return row.reason || row.remarks || '-';
      case 'avgDailySales':
        return this.formatNumber(Number(row.avgDailySales || 0));
      case 'soldQty':
        return this.formatNumber(Number(row.soldQty || 0));
      case 'turnover':
        return `${Number(row.turnover || 0).toFixed(2)}x`;
      case 'movementType':
        return row.movementType || '-';
      case 'recommendation':
        return row.recommendation || '-';
      case 'systemQty':
        return this.formatNumber(
          Number(row.systemQty ?? row.expectedQuantity ?? row.quantity ?? 0)
        );
      case 'countedQty':
        return this.formatNumber(Number(row.countedQty ?? row.countedQuantity ?? 0));
      case 'difference':
        return this.formatNumber(
          Number(row.difference ?? row.varianceQuantity ?? row.variance ?? 0)
        );
      case 'expectedAtCount':
        return row.expectedAtCount == null ? '-' : this.formatNumber(Number(row.expectedAtCount));
      case 'appliedVariance':
        return row.appliedVariance == null ? '-' : this.formatNumber(Number(row.appliedVariance));
      case 'varianceValue':
        return this.formatMoney(Number(row.varianceValue || row.value || 0));
      case 'fromWarehouse':
        return row.fromWarehouse || '-';
      case 'toWarehouse':
        return row.toWarehouse || '-';
      case 'lastMovement':
        return this.lastMovementDate(row.productId);
      default:
        return row[key] ?? '-';
    }
  }

  cellClass(row: any, key: string) {
    if (!['status', 'movementType', 'valueLevel'].includes(key)) return '';
    const value = String(this.cell(row, key)).toLowerCase();
    if (value.includes('out') || value.includes('slow') || value.includes('negative'))
      return 'badge danger';
    if (value.includes('low') || value.includes('pending') || value.includes('normal'))
      return 'badge warn';
    return 'badge ok';
  }

  exportCurrentReport() {
    const header = this.columns().map(col => this.t(col.labelKey));
    const footer =
      this.rows().length && (this.hasQuantityFooter() || this.hasValueFooter())
        ? [
            [
              this.t('reports.inventory.table_totals'),
              ...this.columns()
                .slice(1)
                .map(col => {
                  if (col.key === 'quantity' && this.hasQuantityFooter())
                    return this.formatNumber(this.totalQuantity());
                  if (
                    (col.key === 'value' ||
                      col.key === 'totalValue' ||
                      col.key === 'varianceValue') &&
                    this.hasValueFooter()
                  )
                    return this.formatMoney(this.totalValue());
                  return '';
                }),
            ],
          ]
        : [];
    exportStyledExcel({
      fileName: `inventory-${this.activeReport()}-${this.fromDate}-to-${this.toDate}.xls`,
      title: this.t(this.meta().titleKey),
      subtitle: `${this.fromDate} - ${this.toDate}`,
      sections: [
        {
          headers: header,
          rows: this.rows().map(row => this.columns().map(col => this.cell(row, col.key))),
          footerRows: footer,
        },
      ],
    });
  }

  hasQuantityFooter() {
    return ['summary', 'valuation', 'low-stock', 'out-of-stock', 'transfer'].includes(
      this.activeReport()
    );
  }

  hasValueFooter() {
    return ['summary', 'valuation', 'low-stock', 'out-of-stock', 'variance', 'transfer'].includes(
      this.activeReport()
    );
  }

  totalQuantity() {
    return this.rows().reduce((sum, row) => sum + this.quantity(row), 0);
  }

  totalValue() {
    if (this.activeReport() === 'variance') return this.varianceValue();
    if (this.activeReport() === 'transfer') return this.transferValue();
    return this.rows().reduce((sum, row) => sum + this.itemValue(row), 0);
  }

  formatMoney(value: number) {
    const numeric = Number(value || 0);
    const sym = this.currency.symbol();
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `${sym} ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `${sym} ${numeric.toFixed(2)}`;
  }

  formatNumber(value: number) {
    return Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  formatDate(value?: string) {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  private stockItems() {
    return this.valuation()?.items || [];
  }

  private movementRows() {
    return this.movements().map(movement => {
      const qty = Number(movement.quantity || 0);
      const type = movement.movementType || '-';
      return {
        ...movement,
        type,
        qtyIn: qty > 0 ? qty : 0,
        qtyOut: qty < 0 ? Math.abs(qty) : 0,
        reference: movement.id ? `MOV-${movement.id}` : '-',
      };
    });
  }

  private fastSlowRows() {
    const soldByProduct = new Map<number, number>();
    this.movements().forEach(movement => {
      const productId = Number(movement.productId || 0);
      const qty = Number(movement.quantity || 0);
      const isSale =
        String(movement.movementType || '')
          .toUpperCase()
          .includes('SALE') || qty < 0;
      if (!productId || !isSale) return;
      soldByProduct.set(productId, (soldByProduct.get(productId) || 0) + Math.abs(qty));
    });
    return this.stockItems().map(item => {
      const soldQty = soldByProduct.get(Number(item.productId)) || 0;
      const avgDailySales = soldQty / 30;
      const quantity = this.quantity(item);
      const turnover = quantity > 0 ? soldQty / quantity : soldQty;
      const movementType =
        soldQty >= 20 ? 'Fast Moving' : soldQty <= 1 ? 'Slow Moving' : 'Normal Moving';
      return {
        ...item,
        soldQty,
        avgDailySales,
        turnover,
        movementType,
        recommendation:
          movementType === 'Fast Moving'
            ? this.t('reports.inventory.recommend_restock')
            : movementType === 'Slow Moving'
              ? this.t('reports.inventory.recommend_discount')
              : this.t('reports.inventory.recommend_monitor'),
      };
    });
  }

  private varianceRows() {
    return this.variances().map(row => ({
      ...row,
      productNameEn: row.productName || row.productNameEn || row.product || '-',
      storeName: row.storeName || row.warehouse || '-',
      difference: Number(row.difference ?? row.varianceQuantity ?? 0),
      varianceValue: Number(row.varianceValue || row.value || 0),
      status:
        Number(row.difference ?? row.varianceQuantity ?? 0) === 0
          ? 'Matched'
          : Number(row.difference ?? row.varianceQuantity ?? 0) > 0
            ? 'Positive Variance'
            : 'Negative Variance',
    }));
  }

  private transferRows() {
    return this.transfers().flatMap(transfer =>
      (transfer.lines || []).map((line: any) => ({
        ...line,
        id: transfer.id,
        transferNumber: transfer.transferNumber || `TRF-${transfer.id}`,
        createdAt: transfer.createdAt || transfer.completedAt,
        completedAt: transfer.completedAt,
        productNameEn: line.productNameEn,
        fromWarehouse: transfer.fromStoreName,
        toWarehouse: transfer.toStoreName,
        quantity: Number(line.quantity || 0),
        status: transfer.status,
      }))
    );
  }

  private applyFilters(rows: any[]) {
    const search = this.searchTerm.trim().toLowerCase();
    return rows.filter(row => {
      const product = String(row.productNameEn || row.product || '').toLowerCase();
      const warehouse = String(
        row.storeName || row.warehouse || row.fromWarehouse || row.toWarehouse || ''
      );
      const status = String(
        row.status || row.type || row.movementType || this.stockStatus(row) || this.valueLevel(row)
      );
      const matchesSearch =
        !search ||
        product.includes(search) ||
        String(row.productCode || '')
          .toLowerCase()
          .includes(search);
      const matchesWarehouse = !this.warehouseFilter || warehouse.includes(this.warehouseFilter);
      const matchesStatus = !this.statusFilter || status === this.statusFilter;
      return matchesSearch && matchesWarehouse && matchesStatus;
    });
  }

  private normalizeReport(value: string | null): InventoryReportKind {
    const aliases: Record<string, InventoryReportKind> = {
      valuation: 'valuation',
      movement: 'movement',
      movements: 'movement',
      'low-stock': 'low-stock',
      low: 'low-stock',
      'out-of-stock': 'out-of-stock',
      out: 'out-of-stock',
      'fast-slow': 'fast-slow',
      'fast-moving': 'fast-slow',
      variance: 'variance',
      'stock-count-variance': 'variance',
      transfer: 'transfer',
      transfers: 'transfer',
      summary: 'summary',
      expiry: 'summary',
    };
    return aliases[String(value || 'summary')] || 'summary';
  }

  private quantity(row: any) {
    return Number(row.quantity ?? row.currentQty ?? row.qty ?? 0);
  }

  private threshold(row: any) {
    return Number(row.lowStockThreshold ?? row.minStock ?? row.reorderLevel ?? 0);
  }

  private itemValue(row: any) {
    return Number(row.totalValue ?? this.quantity(row) * Number(row.unitCost || 0));
  }

  private stockStatus(row: any) {
    const qty = this.quantity(row);
    if (qty <= 0) return 'Out of Stock';
    if (this.threshold(row) > 0 && qty <= this.threshold(row)) return 'Low Stock';
    return 'In Stock';
  }

  private valueLevel(row: any) {
    const value = this.itemValue(row);
    if (value >= 1000000) return 'High Value';
    if (value <= 0) return 'Low Value';
    return 'Normal Value';
  }

  private reorderQty(includeOutOnly = false) {
    return this.stockItems()
      .filter(item =>
        includeOutOnly ? this.quantity(item) <= 0 : this.quantity(item) <= this.threshold(item)
      )
      .reduce((sum, item) => sum + Math.max(this.threshold(item) - this.quantity(item), 0), 0);
  }

  private reorderCost() {
    return this.stockItems()
      .filter(item => this.quantity(item) <= this.threshold(item))
      .reduce(
        (sum, item) =>
          sum +
          Math.max(this.threshold(item) - this.quantity(item), 0) * Number(item.unitCost || 0),
        0
      );
  }

  private outOfStockValue() {
    return this.stockItems()
      .filter(item => this.quantity(item) <= 0)
      .reduce((sum, item) => sum + this.threshold(item) * Number(item.unitCost || 0), 0);
  }

  private stockInQty() {
    return this.movementRows().reduce((sum: number, row: any) => sum + Number(row.qtyIn || 0), 0);
  }

  private stockOutQty() {
    return this.movementRows().reduce((sum: number, row: any) => sum + Number(row.qtyOut || 0), 0);
  }

  private adjustmentCount() {
    return this.movements().filter(movement =>
      String(movement.movementType || '')
        .toUpperCase()
        .includes('ADJUST')
    ).length;
  }

  private deadStockValue() {
    return this.fastSlowRows()
      .filter((row: any) => row.movementType === 'Slow Moving')
      .reduce((sum: number, row: any) => sum + this.itemValue(row), 0);
  }

  private varianceValue() {
    return this.varianceRows().reduce(
      (sum: number, row: any) => sum + Math.abs(Number(row.varianceValue || row.value || 0)),
      0
    );
  }

  private transferValue() {
    const costByProduct = new Map(
      this.stockItems().map(item => [Number(item.productId), Number(item.unitCost || 0)])
    );
    return this.transferRows().reduce(
      (sum: number, row: any) =>
        sum + Number(row.quantity || 0) * (costByProduct.get(Number(row.productId)) || 0),
      0
    );
  }

  private lastMovementDate(productId?: number) {
    const movement = this.movements().find(row => Number(row.productId) === Number(productId));
    return this.formatDate(movement?.createdAt);
  }

  private downloadBlob(url: string, filename: string) {
    this.api.getBlob(url).subscribe({
      next: blob => {
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        a.click();
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      },
    });
  }
}
