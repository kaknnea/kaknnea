import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { buildSalesOrderPayload, toSalesOrderForm } from './sales-orders.shared';

type InvoiceFilter = 'ALL' | 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'VOID' | 'REFUNDED';
type SourceFilter = 'ALL' | 'POS' | 'INVOICE';

@Component({
  selector: 'app-sales-orders-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp invoice-list-page">
      <section class="pos-section invoice-hero">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="receipt_long" size="1.15rem" ariaHidden="true"></app-icon>
              {{ t('sales_orders.hero.label') }}
            </div>
            <div class="pos-heading">{{ t('sales_orders.heading') }}</div>
            <div class="pos-subtitle">{{ t('sales_orders.hero.subtitle') }}</div>
          </div>
          <div class="flex flex-wrap gap-2">
            <a class="pos-button invoice-primary-button" [routerLink]="['/sales-orders/new']" [queryParams]="newOrderQueryParams()">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              {{ t('sales_orders.toolbar.new_invoice') }}
            </a>
            <button class="pos-secondary-button" (click)="loadAll()" [disabled]="loading()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
              {{ t('sales_orders.toolbar.refresh') }}
            </button>
          </div>
        </div>

        <div *ngIf="hasCustomerFilter()" class="invoice-banner">
          {{ t('sales_orders.toolbar.showing_for') }} <strong>{{ customerFilterLabel() || ('#' + customerFilterId()) }}</strong>.
        </div>

        <div class="invoice-stats-grid">
          <article class="invoice-stat-card invoice-stat-blue">
            <div class="invoice-stat-label">{{ t('sales_orders.stat.total_invoiced') }}</div>
            <div class="invoice-stat-value invoice-stat-money">{{ formatMoney(totalInvoiced()) }}</div>
            <div class="invoice-stat-foot">{{ filteredOrders().length }} {{ t('sales_orders.stat.invoices') }}</div>
          </article>
          <article class="invoice-stat-card invoice-stat-green">
            <div class="invoice-stat-label">{{ t('sales_orders.stat.total_paid') }}</div>
            <div class="invoice-stat-value invoice-stat-money">{{ formatMoney(totalPaid()) }}</div>
            <div class="invoice-stat-foot">{{ collectionRate() | number:'1.0-0' }}% {{ t('sales_orders.stat.collected') }}</div>
          </article>
          <article class="invoice-stat-card invoice-stat-orange">
            <div class="invoice-stat-label">{{ t('sales_orders.stat.outstanding') }}</div>
            <div class="invoice-stat-value invoice-stat-money">{{ formatMoney(totalOutstanding()) }}</div>
            <div class="invoice-stat-foot">{{ pendingRate() | number:'1.0-0' }}% {{ t('sales_orders.stat.pending') }}</div>
          </article>
          <article class="invoice-stat-card invoice-stat-red">
            <div class="invoice-stat-label">{{ t('sales_orders.stat.overdue') }}</div>
            <div class="invoice-stat-value">{{ overdueCount() }}</div>
            <div class="invoice-stat-foot">{{ t('sales_orders.stat.invoices_overdue') }}</div>
          </article>
        </div>
      </section>

      <section class="pos-section">
        <div class="invoice-toolbar">

          <!-- Row 1: Search + Date Range -->
          <div class="invoice-toolbar-row1">
            <div class="invoice-search">
              <app-icon name="search" size="1.2rem" ariaHidden="true"></app-icon>
              <input
                class="invoice-search-input"
                [ngModel]="query()"
                (ngModelChange)="query.set($event)"
                placeholder="Search by invoice #, customer, note…"
              />
              <button *ngIf="query()" class="invoice-search-clear" (click)="query.set('')">
                <app-icon name="close" size="0.9rem" ariaHidden="true"></app-icon>
              </button>
            </div>

            <div class="invoice-date-range">
              <app-icon name="calendar_today" size="1rem" ariaHidden="true" class="invoice-date-icon"></app-icon>
              <input
                type="date"
                class="invoice-date-input"
                [ngModel]="dateFrom()"
                (ngModelChange)="onDateChange('from', $event)"
                title="From date"
              />
              <span class="invoice-date-sep">→</span>
              <input
                type="date"
                class="invoice-date-input"
                [ngModel]="dateTo()"
                (ngModelChange)="onDateChange('to', $event)"
                title="To date"
              />
              <button *ngIf="dateFrom() || dateTo()" class="invoice-date-clear" (click)="clearDates()" title="Clear dates">
                <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
              </button>
            </div>
          </div>

          <!-- Row 2: Status filter + Source chips + Actions -->
          <div class="invoice-toolbar-row2">
            <select class="pos-input invoice-filter" [ngModel]="statusFilter()" (ngModelChange)="setStatusFilter($event)">
              <option *ngFor="let option of filterOptions" [value]="option.value">{{ option.label }}</option>
            </select>

            <div class="invoice-source-chips">
              <button class="invoice-source-chip" [class.invoice-source-active]="sourceFilter() === 'ALL'" (click)="sourceFilter.set('ALL')">All</button>
              <button class="invoice-source-chip invoice-source-pos" [class.invoice-source-active]="sourceFilter() === 'POS'" (click)="sourceFilter.set('POS')">
                <app-icon name="point_of_sale" size="0.85rem" ariaHidden="true"></app-icon>
                POS
              </button>
              <button class="invoice-source-chip invoice-source-invoice" [class.invoice-source-active]="sourceFilter() === 'INVOICE'" (click)="sourceFilter.set('INVOICE')">
                <app-icon name="receipt_long" size="0.85rem" ariaHidden="true"></app-icon>
                Invoice
              </button>
            </div>

            <div class="invoice-toolbar-actions">
              <span class="invoice-count-badge">{{ filteredOrders().length }} orders</span>
              <button class="pos-secondary-button" (click)="loadAll()" [disabled]="loading()">
                <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
              </button>
              <button class="pos-secondary-button" (click)="exportInvoices()">
                <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
                {{ t('sales_orders.toolbar.export') }}
              </button>
            </div>
          </div>

        </div>
      </section>

      <section class="pos-section">
        <div class="invoice-table-wrap">
          <table class="invoice-table">
            <thead>
              <tr>
                <th>{{ t('sales_orders.table.invoice_no') }}</th>
                <th>Type</th>
                <th>{{ t('sales_orders.table.customer') }}</th>
                <th>{{ t('sales_orders.table.invoice_date') }}</th>
                <th>{{ t('sales_orders.table.due_date') }}</th>
                <th class="text-right">{{ t('sales_orders.table.amount') }}</th>
                <th class="text-right">{{ t('sales_orders.table.remaining') }}</th>
                <th>{{ t('sales_orders.table.status') }}</th>
                <th class="text-right">{{ t('sales_orders.table.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let order of filteredOrders()" class="invoice-row">
                <td>
                  <div class="invoice-number">{{ invoiceNumber(order) }}</div>
                </td>
                <td>
                  <span class="invoice-source-badge" [ngClass]="isPosOrder(order) ? 'invoice-source-badge-pos' : 'invoice-source-badge-inv'">
                    <app-icon [name]="isPosOrder(order) ? 'point_of_sale' : 'receipt_long'" size="0.8rem" ariaHidden="true"></app-icon>
                    {{ isPosOrder(order) ? 'POS' : 'Invoice' }}
                  </span>
                </td>
                <td>
                  <div class="invoice-customer">{{ customerName(order) }}</div>
                  <div class="invoice-subline">
                    {{ order.paymentTerms || t('sales_orders.row.cash') }}
                    <span *ngIf="order.lines?.length">• {{ order.lines.length }} {{ t('sales_orders.row.lines') }}</span>
                  </div>
                </td>
                <td>{{ order.orderDate | date:'yyyy-MM-dd' }}</td>
                <td>
                  <div>{{ dueDate(order) | date:'yyyy-MM-dd' }}</div>
                  <div *ngIf="isOverdue(order)" class="invoice-overdue-note">{{ overdueDays(order) }}{{ t('sales_orders.row.d_late') }}</div>
                </td>
                <td class="text-right invoice-amount">{{ formatMoney(totalAmount(order)) }}</td>
                <td class="text-right">
                  <div class="invoice-balance" [class.invoice-balance-paid]="remainingAmount(order) <= 0" [class.invoice-balance-open]="remainingAmount(order) > 0">
                    {{ formatMoney(remainingAmount(order)) }}
                  </div>
                  <div class="invoice-subline">{{ t('sales_orders.row.paid_prefix') }} {{ formatMoney(paidAmount(order)) }}</div>
                </td>
                <td>
                  <span class="invoice-status-pill" [ngClass]="invoiceStatusClass(invoiceState(order))">
                    {{ invoiceStatusLabel(invoiceState(order)) }}
                  </span>
                </td>
                <td>
                  <div class="invoice-actions">
                    <!-- View — always shown, blue -->
                    <button class="invoice-icon-button invoice-action-view" (click)="viewInvoice(order)" title="View order">
                      <app-icon name="visibility" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Print — shown for PAID / REFUNDED / POS orders, purple -->
                    <button *ngIf="canPrint(order)" class="invoice-icon-button invoice-action-print" (click)="printOrder(order)" title="Print receipt">
                      <app-icon name="print" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Collect payment — unpaid / partial / overdue with customer -->
                    <button *ngIf="canCollectPayment(order)" class="invoice-icon-button invoice-action-payment" (click)="collectPayment(order)" [title]="t('sales_orders.action.collect_payment')">
                      <app-icon name="payments" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Edit — DRAFT / HOLD only, amber -->
                    <button *ngIf="canEdit(order)" class="invoice-icon-button invoice-action-edit" (click)="editInvoice(order)" title="Edit order">
                      <app-icon name="edit" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Confirm / Send — DRAFT only, green -->
                    <button *ngIf="order.status === 'DRAFT'" class="invoice-icon-button invoice-action-confirm" (click)="confirmExistingOrder(order)" [disabled]="processingId() === order.id" title="Confirm & send">
                      <app-icon name="send" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Open in POS — HOLD only -->
                    <button *ngIf="order.status === 'HOLD'" class="invoice-icon-button invoice-action-pos" (click)="openOrderInPos(order.id)" title="Resume in POS">
                      <app-icon name="open_in_new" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Delivery note — HOLD only -->
                    <button *ngIf="order.status === 'HOLD'" class="invoice-icon-button invoice-action-ship" (click)="openDeliveryNote(order)" title="Delivery note">
                      <app-icon name="local_shipping" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    <!-- Void — DRAFT / HOLD only, red -->
                    <button *ngIf="canVoid(order)" class="invoice-icon-button invoice-action-void" (click)="voidOrder(order)" [disabled]="processingId() === order.id" title="Void order">
                      <app-icon name="delete_outline" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredOrders().length">
                <td colspan="9" class="invoice-empty">
                  {{ t('sales_orders.table.empty') }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .invoice-list-page {
      display: grid;
      gap: 1rem;
    }

    .invoice-hero {
      display: grid;
      gap: 1.5rem;
    }

    .invoice-primary-button {
      box-shadow: 0 14px 30px rgba(22, 163, 74, 0.16);
    }

    .invoice-banner {
      border: 1px solid #bbf7d0;
      background: linear-gradient(135deg, #f0fdf4, #ecfdf5);
      color: #166534;
      border-radius: 1rem;
      padding: 0.9rem 1rem;
      font-size: 0.95rem;
    }

    .invoice-stats-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .invoice-stat-card {
      border-radius: 1.2rem;
      padding: 1.4rem 1.5rem;
      border: 1px solid transparent;
      display: grid;
      gap: 0.45rem;
      overflow: hidden;
    }

    .invoice-stat-blue {
      background: linear-gradient(135deg, #eff6ff, #dbeafe);
      border-color: #bfdbfe;
      color: #1d4ed8;
    }

    .invoice-stat-green {
      background: linear-gradient(135deg, #ecfdf5, #dcfce7);
      border-color: #bbf7d0;
      color: #15803d;
    }

    .invoice-stat-orange {
      background: linear-gradient(135deg, #fff7ed, #ffedd5);
      border-color: #fdba74;
      color: #c2410c;
    }

    .invoice-stat-red {
      background: linear-gradient(135deg, #fef2f2, #fee2e2);
      border-color: #fecaca;
      color: #b91c1c;
    }

    .invoice-stat-label {
      font-size: 0.95rem;
      font-weight: 700;
    }

    .invoice-stat-value {
      font-size: clamp(1.9rem, 2.4vw, 2.9rem);
      line-height: 1.05;
      font-weight: 900;
      color: #0f172a;
      letter-spacing: -0.04em;
      overflow-wrap: anywhere;
    }

    .invoice-stat-money {
      font-size: clamp(1.65rem, 2vw, 2.55rem);
    }

    .invoice-stat-foot {
      font-size: 0.9rem;
      opacity: 0.9;
    }

    .invoice-toolbar {
      display: grid;
      gap: 0.75rem;
    }

    /* Row 1: Search + Date Range */
    .invoice-toolbar-row1 {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.75rem;
      align-items: center;
    }

    /* Row 2: Status + Source chips + Actions */
    .invoice-toolbar-row2 {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .invoice-toolbar-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-left: auto;
    }

    .invoice-count-badge {
      font-size: 0.78rem;
      font-weight: 700;
      color: #64748b;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 999px;
      padding: 0.25rem 0.7rem;
      white-space: nowrap;
    }

    /* Search */
    .invoice-search {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-height: 2.75rem;
      border: 1.5px solid #e2e8f0;
      border-radius: 0.875rem;
      padding: 0 0.75rem;
      background: #fff;
      color: #94a3b8;
      transition: border-color 0.15s;
    }
    .invoice-search:focus-within {
      border-color: #27695c;
    }

    .invoice-search-input {
      border: 0;
      outline: 0;
      width: 100%;
      min-width: 0;
      font-size: 0.95rem;
      color: #0f172a;
      background: transparent;
    }

    .invoice-search-clear {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 50%;
      border: none;
      background: #e2e8f0;
      color: #64748b;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.12s;
    }
    .invoice-search-clear:hover { background: #cbd5e1; }

    /* Date range */
    .invoice-date-range {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 2.75rem;
      padding: 0 0.75rem;
      border: 1.5px solid #e2e8f0;
      border-radius: 0.875rem;
      background: #fff;
      transition: border-color 0.15s;
      white-space: nowrap;
    }
    .invoice-date-range:focus-within {
      border-color: #27695c;
    }

    .invoice-date-icon {
      color: #64748b;
      flex-shrink: 0;
    }

    .invoice-date-input {
      border: none;
      outline: none;
      background: transparent;
      font-size: 0.88rem;
      color: #0f172a;
      font-weight: 500;
      cursor: pointer;
      width: 8.5rem;
    }

    .invoice-date-sep {
      color: #94a3b8;
      font-weight: 600;
      font-size: 0.9rem;
    }

    .invoice-date-clear {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 1.4rem;
      height: 1.4rem;
      border-radius: 50%;
      border: none;
      background: #e2e8f0;
      color: #64748b;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.12s;
    }
    .invoice-date-clear:hover { background: #cbd5e1; }

    /* Source filter chips */
    .invoice-source-chips {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      padding: 0.2rem;
    }

    .invoice-source-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.35rem 0.75rem;
      border-radius: 0.55rem;
      border: none;
      background: transparent;
      font-size: 0.78rem;
      font-weight: 700;
      color: #64748b;
      cursor: pointer;
      transition: background 0.12s, color 0.12s;
      white-space: nowrap;
    }
    .invoice-source-chip:hover { background: #e2e8f0; }

    .invoice-source-active {
      background: #fff !important;
      color: #0f172a !important;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
    }

    .invoice-source-pos.invoice-source-active { color: #27695c !important; }
    .invoice-source-invoice.invoice-source-active { color: #1d4ed8 !important; }

    /* Source badge in table */
    .invoice-source-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }

    .invoice-source-badge-pos {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #86efac;
    }

    .invoice-source-badge-inv {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }

    .invoice-filter {
      min-width: 0;
      max-width: 14rem;
    }

    .invoice-table-wrap {
      overflow-x: auto;
      border: 1px solid #e2e8f0;
      border-radius: 1.5rem;
      background: #fff;
    }

    .invoice-table {
      width: 100%;
      min-width: 980px;
      border-collapse: collapse;
    }

    .invoice-table thead th {
      background: #f8fafc;
      color: #0f172a;
      font-size: 0.95rem;
      font-weight: 800;
      text-align: left;
      padding: 1.15rem 1.3rem;
      border-bottom: 1px solid #e2e8f0;
    }

    .invoice-table tbody td {
      padding: 1.15rem 1.3rem;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
      vertical-align: middle;
    }

    .invoice-row:hover {
      background: #f8fafc;
    }

    .invoice-number {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      font-weight: 800;
      color: #0f172a;
      white-space: nowrap;
    }

    .invoice-customer {
      font-weight: 700;
      color: #0f172a;
    }

    .invoice-subline {
      font-size: 0.86rem;
      color: #64748b;
      margin-top: 0.25rem;
    }

    .invoice-overdue-note {
      margin-top: 0.2rem;
      font-size: 0.8rem;
      font-weight: 700;
      color: #dc2626;
    }

    .invoice-amount {
      font-weight: 800;
      color: #0f172a;
      white-space: nowrap;
    }

    .invoice-balance {
      font-size: 1rem;
      font-weight: 900;
      white-space: nowrap;
    }

    .invoice-balance-paid {
      color: #16a34a;
    }

    .invoice-balance-open {
      color: #ea580c;
    }

    .invoice-status-pill {
      display: inline-flex;
      align-items: center;
      border-radius: 999px;
      padding: 0.5rem 0.85rem;
      font-size: 0.9rem;
      font-weight: 800;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .invoice-status-draft {
      background: #f8fafc;
      color: #475569;
      border-color: #cbd5e1;
    }

    .invoice-status-unpaid {
      background: #fff7ed;
      color: #c2410c;
      border-color: #fdba74;
    }

    .invoice-status-partial {
      background: #fffbeb;
      color: #b45309;
      border-color: #fcd34d;
    }

    .invoice-status-paid {
      background: #dcfce7;
      color: #15803d;
      border-color: #86efac;
    }

    .invoice-status-overdue {
      background: #fee2e2;
      color: #b91c1c;
      border-color: #fca5a5;
    }

    .invoice-status-void {
      background: #f1f5f9;
      color: #64748b;
      border-color: #cbd5e1;
    }

    .invoice-status-refunded {
      background: #fdf4ff;
      color: #7e22ce;
      border-color: #d8b4fe;
    }

    .invoice-actions {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    .invoice-icon-button {
      width: 2.1rem;
      height: 2.1rem;
      border-radius: 0.6rem;
      border: 1.5px solid #e2e8f0;
      background: #f8fafc;
      color: #64748b;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 120ms ease, border-color 120ms ease, color 120ms ease, transform 120ms ease, box-shadow 120ms ease;
      flex-shrink: 0;
    }

    .invoice-icon-button:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 2px 6px rgba(0,0,0,0.10);
    }

    .invoice-icon-button:active:not(:disabled) {
      transform: translateY(0);
      box-shadow: none;
    }

    .invoice-icon-button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    /* View — blue */
    .invoice-action-view:hover:not(:disabled) {
      background: #eff6ff;
      border-color: #93c5fd;
      color: #1d4ed8;
    }

    /* Print — violet */
    .invoice-action-print:hover:not(:disabled) {
      background: #f5f3ff;
      border-color: #c4b5fd;
      color: #6d28d9;
    }

    /* Edit — amber */
    .invoice-action-edit:hover:not(:disabled) {
      background: #fffbeb;
      border-color: #fcd34d;
      color: #b45309;
    }

    /* Collect payment — emerald */
    .invoice-action-payment:hover:not(:disabled) {
      background: #ecfdf5;
      border-color: #86efac;
      color: #15803d;
    }

    /* Confirm / send — green */
    .invoice-action-confirm:hover:not(:disabled) {
      background: #f0fdf4;
      border-color: #86efac;
      color: #15803d;
    }

    /* Open in POS — teal */
    .invoice-action-pos:hover:not(:disabled) {
      background: #f0fdfa;
      border-color: #5eead4;
      color: #0f766e;
    }

    /* Delivery / ship — sky */
    .invoice-action-ship:hover:not(:disabled) {
      background: #f0f9ff;
      border-color: #7dd3fc;
      color: #0369a1;
    }

    /* Void — red */
    .invoice-action-void {
      border-color: #fecaca;
      color: #dc2626;
      background: #fff5f5;
    }
    .invoice-action-void:hover:not(:disabled) {
      background: #fef2f2;
      border-color: #f87171;
      color: #b91c1c;
    }

    .invoice-empty {
      text-align: center;
      padding: 3rem 1rem;
      color: #94a3b8;
      font-size: 0.95rem;
    }

    @media (max-width: 1100px) {
      .invoice-stats-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 860px) {
      .invoice-toolbar-row1 {
        grid-template-columns: minmax(0, 1fr);
      }
      .invoice-date-range {
        width: 100%;
        justify-content: flex-start;
      }
    }

    @media (max-width: 640px) {
      .invoice-stats-grid {
        grid-template-columns: 1fr;
      }
      .invoice-date-input { width: 7rem; }
      .invoice-toolbar-actions { margin-left: 0; }
    }
  `]
})
  export class SalesOrdersPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly currencySymbol = this.currency.symbol;

  orders = signal<any[]>([]);
  query = signal('');
  statusFilter = signal<InvoiceFilter>('ALL');
  sourceFilter = signal<SourceFilter>('ALL');
  dateFrom = signal('');
  dateTo = signal('');
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  processingId = signal<number | null>(null);
  loading = signal(false);

  get filterOptions(): { value: InvoiceFilter; label: string }[] {
    return [
      { value: 'ALL', label: this.t('sales_orders.filter.all_status') },
      { value: 'DRAFT', label: this.t('sales_orders.filter.draft') },
      { value: 'UNPAID', label: this.t('sales_orders.filter.unpaid') },
      { value: 'PARTIAL', label: this.t('sales_orders.filter.partial') },
      { value: 'PAID', label: this.t('sales_orders.filter.paid') },
      { value: 'OVERDUE', label: this.t('sales_orders.filter.overdue') },
      { value: 'VOID', label: this.t('sales_orders.filter.void') },
      { value: 'REFUNDED', label: 'Refunded' }
    ];
  }

  filteredOrders = computed(() => {
    const query = this.query().trim().toLowerCase();
    const filter = this.statusFilter();
    const source = this.sourceFilter();
    const customerId = this.customerFilterId();
    return this.orders().filter((order) => {
      if (customerId && Number(order.customerId || 0) !== customerId) return false;
      if (filter !== 'ALL') {
        const state = this.invoiceState(order);
        if (state !== filter) return false;
      }
      if (source === 'POS' && !this.isPosOrder(order)) return false;
      if (source === 'INVOICE' && this.isPosOrder(order)) return false;
      if (!query) return true;
      const haystack = [
        this.invoiceNumber(order),
        this.customerName(order),
        order.paymentTerms,
        order.note,
        order.status,
        order.cashierName,
        order.tableNumber
      ].join(' ').toLowerCase();
      return haystack.includes(query);
    });
  });

  totalInvoiced = computed(() => this.filteredOrders().reduce((sum, order) => sum + this.totalAmount(order), 0));
  totalPaid = computed(() => this.filteredOrders().reduce((sum, order) => sum + this.paidAmount(order), 0));
  totalOutstanding = computed(() => this.filteredOrders().reduce((sum, order) => sum + this.remainingAmount(order), 0));
  overdueCount = computed(() => this.filteredOrders().filter((order) => this.invoiceState(order) === 'OVERDUE').length);
  collectionRate = computed(() => this.totalInvoiced() > 0 ? (this.totalPaid() / this.totalInvoiced()) * 100 : 0);
  pendingRate = computed(() => this.totalInvoiced() > 0 ? (this.totalOutstanding() / this.totalInvoiced()) * 100 : 0);

  constructor() {
    this.currency.load();
    this.route.queryParamMap.subscribe((params) => {
      this.query.set(params.get('q') || '');
      this.statusFilter.set(this.parseStatusFilter(params.get('status')));
      const customerId = Number(params.get('customerId') || 0);
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
    });
    this.loadAll();
  }

  hasCustomerFilter() {
    return this.customerFilterId() !== null;
  }

  newOrderQueryParams() {
    return {
      customerId: this.customerFilterId() || undefined,
      customer: this.customerFilterLabel() || undefined
    };
  }

  loadAll() {
    this.loading.set(true);
    const params: string[] = [];
    if (this.dateFrom()) {
      params.push(`dateFrom=${encodeURIComponent(this.dateFrom() + 'T00:00:00Z')}`);
    }
    if (this.dateTo()) {
      params.push(`dateTo=${encodeURIComponent(this.dateTo() + 'T23:59:59Z')}`);
    }
    const url = '/api/pos/sales' + (params.length ? '?' + params.join('&') : '');
    this.api.get<any[]>(url).subscribe({
      next: (res) => {
        const orders = (res || []).sort((a, b) => this.timeValue(b.createdAt) - this.timeValue(a.createdAt));
        this.orders.set(orders);
      },
      error: (err) => this.toast.error(err?.error?.message || this.t('sales_orders.error_save')),
      complete: () => this.loading.set(false)
    });
  }

  onDateChange(field: 'from' | 'to', value: string) {
    if (field === 'from') this.dateFrom.set(value);
    else this.dateTo.set(value);
    this.loadAll();
  }

  clearDates() {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.loadAll();
  }

  setStatusFilter(value: string) {
    this.statusFilter.set(this.parseStatusFilter(value));
  }

  invoiceNumber(order: any) {
    return order.invoiceNumber || order.displayName || `INV-${order.id}`;
  }

  customerName(order: any) {
    return order.customerName || this.t('sales_orders.walk_in_customer');
  }

  totalAmount(order: any) {
    return Number(order.grandTotal || 0);
  }

  formatMoney(value: number) {
    return `${this.currencySymbol()} ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Number(value || 0))}`;
  }

  paidAmount(order: any) {
    return Number(order.paidAmount || order.depositAmount || 0);
  }

  remainingAmount(order: any) {
    return Math.max(0, Number((this.totalAmount(order) - this.paidAmount(order)).toFixed(2)));
  }

  dueDate(order: any) {
    return order.deliveryDate || order.orderDate || order.createdAt || null;
  }

  isOverdue(order: any) {
    return this.invoiceState(order) === 'OVERDUE';
  }

  overdueDays(order: any) {
    const due = this.dueDate(order);
    if (!due) return 0;
    const ms = Date.now() - (Date.parse(due) || 0);
    return ms > 0 ? Math.floor(ms / 86400000) : 0;
  }

  isPosOrder(order: any): boolean {
    // POS sales have a shiftId (created via cashier shift) or a cashierName
    return !!(order.shiftId || order.cashierName);
  }

  invoiceState(order: any): InvoiceFilter {
    if (order.status === 'VOID') return 'VOID';
    if (order.status === 'REFUNDED' || order.status === 'PARTIALLY_REFUNDED') return 'REFUNDED';
    const total = this.totalAmount(order);
    const paid = this.paidAmount(order);
    const remaining = this.remainingAmount(order);
    if (order.status === 'DRAFT') return 'DRAFT';
    if (order.status === 'PAID' || (total > 0 && remaining <= 0)) return 'PAID';
    if (this.dueDate(order) && remaining > 0 && (Date.parse(this.dueDate(order)) || 0) < Date.now()) return 'OVERDUE';
    if (paid > 0 && remaining > 0) return 'PARTIAL';
    return 'UNPAID';
  }

  invoiceStatusLabel(status: InvoiceFilter) {
    switch (status) {
      case 'DRAFT':   return this.t('sales_orders.filter.draft');
      case 'UNPAID':  return this.t('sales_orders.filter.unpaid');
      case 'PARTIAL': return this.t('sales_orders.filter.partial');
      case 'PAID':    return this.t('sales_orders.filter.paid');
      case 'OVERDUE': return this.t('sales_orders.filter.overdue');
      case 'VOID':    return this.t('sales_orders.filter.void');
      case 'REFUNDED': return 'Refunded';
      default:        return this.t('sales_orders.filter.all_status');
    }
  }

  invoiceStatusClass(status: InvoiceFilter) {
    switch (status) {
      case 'DRAFT':    return 'invoice-status-draft';
      case 'UNPAID':   return 'invoice-status-unpaid';
      case 'PARTIAL':  return 'invoice-status-partial';
      case 'PAID':     return 'invoice-status-paid';
      case 'OVERDUE':  return 'invoice-status-overdue';
      case 'VOID':     return 'invoice-status-void';
      case 'REFUNDED': return 'invoice-status-refunded';
      default:         return 'invoice-status-draft';
    }
  }

  canEdit(order: any) {
    return order.status === 'DRAFT' || order.status === 'HOLD';
  }

  canVoid(order: any) {
    return order.status === 'DRAFT' || order.status === 'HOLD';
  }

  canPrint(order: any) {
    return order.status === 'PAID' || order.status === 'REFUNDED' || order.status === 'PARTIALLY_REFUNDED' || this.isPosOrder(order);
  }

  canCollectPayment(order: any) {
    const state = this.invoiceState(order);
    const hasCustomer = Number(order.customerId || 0) > 0;
    return hasCustomer && (state === 'UNPAID' || state === 'PARTIAL' || state === 'OVERDUE');
  }

  viewInvoice(order: any) {
    this.router.navigate(['/sales-orders', order.id, 'edit']);
  }

  editInvoice(order: any) {
    this.router.navigate(['/sales-orders', order.id, 'edit']);
  }

  printOrder(order: any) {
    this.router.navigate(['/sales-orders', order.id, 'print']);
  }

  collectPayment(order: any) {
    const customerId = Number(order.customerId || 0);
    if (!customerId) return;
    this.router.navigate(['/customers', customerId], {
      queryParams: {
        collect: 1,
        saleId: Number(order.saleId || order.id) || undefined
      }
    });
  }

  exportInvoices() {
    const rows = this.filteredOrders().map((order) => ({
      invoiceNumber: this.invoiceNumber(order),
      customer: this.customerName(order),
      invoiceDate: order.orderDate || '',
      dueDate: this.dueDate(order) || '',
      amount: this.totalAmount(order).toFixed(2),
      paid: this.paidAmount(order).toFixed(2),
      remaining: this.remainingAmount(order).toFixed(2),
      status: this.invoiceStatusLabel(this.invoiceState(order))
    }));
    const header = ['Invoice #', 'Customer', 'Invoice Date', 'Due Date', 'Amount', 'Paid', 'Remaining', 'Status'];
    const lines = [header.join(',')].concat(
      rows.map((row) => [
        row.invoiceNumber,
        row.customer,
        row.invoiceDate,
        row.dueDate,
        row.amount,
        row.paid,
        row.remaining,
        row.status
      ].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  confirmExistingOrder(order: any) {
    if (this.processingId()) return;
    const form = toSalesOrderForm(order);
    const payload = buildSalesOrderPayload(form, (key) => this.toast.error(this.t(key)));
    if (!payload) return;
    this.processingId.set(order.id);
    this.api.put<any>(`/api/pos/sales/${order.id}`, payload).subscribe({
      next: (updatedOrder) => {
        const currentPaid = Number(updatedOrder.paidAmount || 0);
        const depositTarget = Math.max(0, Number(updatedOrder.depositAmount || 0));
        const depositToPost = Number((depositTarget - currentPaid).toFixed(2));
        const proceedHold = (latestOrder: any) => {
          const latestPaid = Number(latestOrder?.paidAmount || 0);
          const latestTotal = Number(latestOrder?.grandTotal || 0);
          if (latestPaid >= latestTotal && latestTotal > 0) {
            this.toast.success(this.t('sales_orders.confirmed_success'));
            this.loadAll();
            this.processingId.set(null);
            return;
          }
          this.api.put<any>(`/api/pos/sales/${latestOrder.id}/hold`, {}).subscribe({
            next: () => {
              this.toast.success(this.t('sales_orders.confirmed_success'));
              this.loadAll();
            },
            error: (err) => this.toast.error(err?.error?.message || this.t('sales_orders.confirmed_success')),
            complete: () => this.processingId.set(null)
          });
        };

        if (depositToPost > 0) {
          this.api.post<any>(`/api/pos/sales/${updatedOrder.id}/pay`, { payments: [{ method: 'CASH', amount: depositToPost }] }).subscribe({
            next: (paidOrder) => proceedHold(paidOrder),
            error: (err) => {
              this.toast.error(err?.error?.message || this.t('sales_orders.error_post_deposit'));
              this.processingId.set(null);
            }
          });
          return;
        }
        proceedHold(updatedOrder);
      },
      error: (err) => {
        this.toast.error(err?.error?.message || this.t('sales_orders.error_save'));
        this.processingId.set(null);
      }
    });
  }

  voidOrder(order: any) {
    if (this.processingId()) return;
    const reason = window.prompt(this.t('sales_orders.void_prompt')) ?? null;
    if (reason === null) return;
    this.processingId.set(order.id);
    this.api.put<any>(`/api/pos/sales/${order.id}/void`, { reason }).subscribe({
      next: () => {
        this.toast.success(this.t('sales_orders.voided_success'));
        this.loadAll();
      },
      error: (err) => this.toast.error(err?.error?.message || this.t('sales_orders.void_failed')),
      complete: () => this.processingId.set(null)
    });
  }

  openOrderInPos(orderId: number) {
    this.router.navigate(['/pos'], { queryParams: { holdId: orderId } });
  }

  openDeliveryNote(order: any) {
    this.router.navigate(['/delivery-notes'], {
      queryParams: { saleId: order.id, customerId: order.customerId, customer: order.customerName }
    });
  }

  private parseStatusFilter(value: string | null): InvoiceFilter {
    if (value === 'DRAFT' || value === 'UNPAID' || value === 'PARTIAL' || value === 'PAID' || value === 'OVERDUE' || value === 'VOID') {
      return value;
    }
    return 'ALL';
  }

  private timeValue(value: string | null | undefined) {
    return value ? (Date.parse(value) || 0) : 0;
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
