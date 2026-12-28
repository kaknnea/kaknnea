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

type InvoiceFilter =
  | 'ALL'
  | 'DRAFT'
  | 'UNPAID'
  | 'PARTIAL'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID'
  | 'REFUNDED'
  | 'ESTIMATE_SENT'
  | 'ESTIMATE_ACCEPTED'
  | 'ESTIMATE_DECLINED'
  | 'ESTIMATE_CONVERTED';
type SourceFilter = 'ALL' | 'POS' | 'INVOICE';
type SalesOrdersView = 'LIST' | 'BALANCE';
type SalesListMode = 'INVOICES' | 'RECEIPTS' | 'SALES_ORDERS' | 'ESTIMATES';

@Component({
  selector: 'app-sales-orders-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp invoice-list-page">
      <section class="invoice-qb-shell">
        <div class="invoice-qb-head">
          <div>
            <div class="invoice-qb-eyebrow">{{ listEyebrow() }}</div>
            <h1>{{ listHeading() }}</h1>
          </div>
          <div class="invoice-qb-actions">
            <a
              class="invoice-qb-primary"
              [routerLink]="[newDocumentPath()]"
              [queryParams]="newOrderQueryParams()"
            >
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              {{ newDocumentLabel() }}
            </a>
            <button
              type="button"
              class="invoice-qb-icon-btn"
              (click)="loadAll()"
              [disabled]="loading()"
              title="Refresh"
            >
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>

        @if (hasCustomerFilter()) {
          <div class="invoice-banner">
            {{ t('sales_orders.toolbar.showing_for') }}
            <strong>{{ customerFilterLabel() || '#' + customerFilterId() }}</strong
            >.
          </div>
        }

        <div
          class="invoice-qb-summary"
          [attr.aria-label]="
            isEstimateMode()
              ? 'Quotation summary'
              : isSalesOrdersMode()
                ? 'Sales Order summary'
                : 'Invoice balance summary'
          "
        >
          <div class="invoice-qb-metric">
            <strong>{{ formatMoney(totalInvoiced()) }}</strong>
            <span
              >{{ filteredOrders().length }}
              {{
                isEstimateMode()
                  ? 'quotations'
                  : isReceiptList()
                    ? 'receipts'
                    : isSalesOrdersMode()
                      ? 'orders'
                      : t('sales_orders.stat.invoices')
              }}</span
            >
          </div>
          <div class="invoice-qb-metric">
            <strong>{{ formatMoney(totalPaid()) }}</strong>
            <span>{{
              isEstimateMode()
                ? 'Total amount'
                : isReceiptList()
                  ? 'Payments received'
                  : isSalesOrdersMode()
                    ? 'Invoiced'
                    : t('sales_orders.stat.total_paid')
            }}</span>
          </div>
          <div class="invoice-qb-metric">
            <strong>{{ formatMoney(totalOutstanding()) }}</strong>
            <span>{{
              isEstimateMode()
                ? 'Sent to customer'
                : isReceiptList()
                  ? 'Open balance'
                  : isSalesOrdersMode()
                    ? 'Not yet invoiced'
                    : t('sales_orders.stat.outstanding')
            }}</span>
          </div>
          <div class="invoice-qb-metric">
            <strong>{{
              isEstimateMode()
                ? estimateSentCount()
                : isReceiptList()
                  ? refundedCount()
                  : isSalesOrdersMode()
                    ? draftCount()
                    : overdueCount()
            }}</strong>
            <span>{{
              isEstimateMode()
                ? 'pending response'
                : isReceiptList()
                  ? 'refunded receipts'
                  : isSalesOrdersMode()
                    ? 'draft orders'
                    : t('sales_orders.stat.invoices_overdue')
            }}</span>
          </div>
        </div>
        <div class="invoice-qb-bar">
          <span class="invoice-qb-bar-blue"></span>
          <span class="invoice-qb-bar-green"></span>
          <span class="invoice-qb-bar-orange"></span>
          <span class="invoice-qb-bar-gray"></span>
        </div>
      </section>

      <section class="invoice-qb-table-section">
        <div class="invoice-qb-toolbar">
          <div class="invoice-search">
            <app-icon name="search" size="1.15rem" ariaHidden="true"></app-icon>
            <input
              class="invoice-search-input"
              [ngModel]="query()"
              (ngModelChange)="setQuery($event)"
              [placeholder]="searchPlaceholder()"
            />
            @if (query()) {
              <button class="invoice-search-clear" (click)="query.set('')" title="Clear search">
                <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
              </button>
            }
          </div>

          @if (!isReceiptList() && !isEstimateMode()) {
            <div class="invoice-view-toggle">
              <button
                type="button"
                class="invoice-view-chip"
                [class.invoice-view-chip-active]="viewMode() === 'LIST'"
                (click)="setViewMode('LIST')"
              >
                {{ t('sales_orders.view.list') }}
              </button>
              <button
                type="button"
                class="invoice-view-chip"
                [class.invoice-view-chip-active]="viewMode() === 'BALANCE'"
                (click)="setViewMode('BALANCE')"
              >
                {{ t('sales_orders.view.balance') }}
              </button>
            </div>
          }

          <div class="invoice-filter-shell">
            <select
              class="invoice-filter"
              [ngModel]="statusFilter()"
              (ngModelChange)="setStatusFilter($event)"
            >
              @for (option of filterOptions; track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>

          <button
            type="button"
            class="invoice-qb-icon-btn"
            (click)="exportInvoices()"
            title="Export"
          >
            <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
          </button>
        </div>

        <div class="invoice-qb-subtoolbar">
          <div class="invoice-date-range">
            <div class="invoice-date-presets">
              <button
                type="button"
                class="invoice-date-preset-btn"
                [class.active]="activeDatePreset() === 'today'"
                (click)="setDatePreset('today')"
              >
                {{ t('transactions.today') }}
              </button>
              <button
                type="button"
                class="invoice-date-preset-btn"
                [class.active]="activeDatePreset() === 'week'"
                (click)="setDatePreset('week')"
              >
                {{ t('transactions.this_week') }}
              </button>
              <button
                type="button"
                class="invoice-date-preset-btn"
                [class.active]="activeDatePreset() === 'month'"
                (click)="setDatePreset('month')"
              >
                {{ t('transactions.this_month') }}
              </button>
              <button
                type="button"
                class="invoice-date-preset-btn"
                [class.active]="activeDatePreset() === 'year'"
                (click)="setDatePreset('year')"
              >
                {{ t('dashboard.summary.this_year') }}
              </button>
            </div>
            <div class="invoice-date-preset-divider"></div>
            <app-icon
              name="calendar_today"
              size="0.95rem"
              ariaHidden="true"
              class="invoice-date-icon"
            ></app-icon>
            <input
              type="date"
              class="invoice-date-input"
              [ngModel]="dateFrom()"
              (ngModelChange)="onDateChange('from', $event)"
              title="From date"
            />
            <span class="invoice-date-sep">to</span>
            <input
              type="date"
              class="invoice-date-input"
              [ngModel]="dateTo()"
              (ngModelChange)="onDateChange('to', $event)"
              title="To date"
            />
            @if (dateFrom() || dateTo()) {
              <button class="invoice-date-clear" (click)="clearDates()" title="Clear dates">
                <app-icon name="close" size="0.8rem" ariaHidden="true"></app-icon>
              </button>
            }
          </div>
          <span class="invoice-count-badge">{{ pageRangeLabel() }}</span>
        </div>

        <div class="invoice-table-wrap">
          <table class="invoice-table">
            <thead>
              <tr>
                <th class="invoice-check-col">
                  <input
                    type="checkbox"
                    [attr.aria-label]="
                      isEstimateMode()
                        ? 'Select all quotations'
                        : isSalesOrdersMode()
                          ? 'Select all sales orders'
                          : 'Select all invoices'
                    "
                  />
                </th>
                <th>{{ t('sales_orders.table.customer') }}</th>
                <th>
                  {{
                    isEstimateMode()
                      ? 'Quotation #'
                      : isSalesOrdersMode()
                        ? t('sales_orders.table.sales_order_no')
                        : isReceiptList()
                          ? 'Receipt #'
                          : t('sales_orders.table.invoice_no')
                  }}
                </th>
                <th>
                  {{
                    isEstimateMode()
                      ? 'Quotation Date'
                      : isSalesOrdersMode()
                        ? t('sales_orders.table.order_date')
                        : isReceiptList()
                          ? 'Receipt Date'
                          : t('sales_orders.table.invoice_date')
                  }}
                </th>
                @if (!isReceiptList()) {
                  <th>
                    {{
                      isEstimateMode()
                        ? 'Expiry Date'
                        : isSalesOrdersMode()
                          ? t('sales_orders.table.delivery_date')
                          : t('sales_orders.table.due_date')
                    }}
                  </th>
                }
                @if (!isReceiptList() && !isSalesOrdersMode() && !isEstimateMode()) {
                  <th>Age</th>
                }
                <th>{{ t('sales_orders.table.status') }}</th>
                @if (!isReceiptList() && !isSalesOrdersMode() && !isEstimateMode()) {
                  <th class="text-right">{{ t('sales_orders.table.remaining') }}</th>
                }
                @if (isReceiptList()) {
                  <th class="text-right">Paid</th>
                }
                <th class="text-right">{{ t('sales_orders.table.amount') }}</th>
                <th class="invoice-action-col">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (order of pagedOrders(); track order) {
                <tr class="invoice-row">
                  <td class="invoice-check-col">
                    <input
                      type="checkbox"
                      [attr.aria-label]="
                        (isSalesOrdersMode() ? 'Select order ' : 'Select ') + invoiceNumber(order)
                      "
                    />
                  </td>
                  <td>
                    @if (order.customerId) {
                      <a
                        class="invoice-customer-link"
                        [routerLink]="['/customers', order.customerId]"
                      >
                        <div class="invoice-customer">{{ customerName(order) }}</div>
                      </a>
                    } @else {
                      <div class="invoice-customer">{{ customerName(order) }}</div>
                    }
                    <div class="invoice-subline">
                      @if (order.lines?.length) {
                        <span>{{ order.lines.length }} {{ t('sales_orders.row.lines') }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      class="invoice-trigger"
                      (click)="openInvoiceActions(order)"
                    >
                      <span class="invoice-number">{{ invoiceNumber(order) }}</span>
                    </button>
                    <span class="invoice-source-badge" [ngClass]="invoiceSourceClass(order)">
                      {{ invoiceSourceLabel(order) }}
                    </span>
                  </td>
                  <td>{{ displayDate(order.orderDate) }}</td>
                  @if (!isReceiptList() && !isSalesOrdersMode() && !isEstimateMode()) {
                    <td>
                      <div>{{ displayDate(dueDate(order)) }}</div>
                      @if (isOverdue(order)) {
                        <div class="invoice-overdue-note">{{ agingText(order) }}</div>
                      }
                    </td>
                  }
                  @if (isEstimateMode()) {
                    <td>
                      <div>{{ displayDate(order.estimateExpiryDate) }}</div>
                    </td>
                  }
                  @if (!isReceiptList() && !isSalesOrdersMode() && !isEstimateMode()) {
                    <td>
                      <span class="invoice-age" [ngClass]="invoiceAgeClass(order)">{{
                        invoiceAgeText(order)
                      }}</span>
                    </td>
                  }
                  <td>
                    <span
                      class="invoice-status-pill"
                      [ngClass]="
                        estimateStatusClass(order.status) || invoiceStatusClass(invoiceState(order))
                      "
                    >
                      {{
                        isEstimateMode()
                          ? estimateStatusLabel(order.status)
                          : invoiceStatusLabel(invoiceState(order))
                      }}
                    </span>
                  </td>
                  @if (!isReceiptList() && !isSalesOrdersMode() && !isEstimateMode()) {
                    <td class="text-right">
                      <div
                        class="invoice-balance"
                        [class.invoice-balance-paid]="remainingAmount(order) <= 0"
                        [class.invoice-balance-open]="remainingAmount(order) > 0"
                      >
                        {{ formatMoney(remainingAmount(order)) }}
                      </div>
                      <div class="invoice-subline">
                        {{ t('sales_orders.row.paid_prefix') }} {{ formatMoney(paidAmount(order)) }}
                      </div>
                    </td>
                  }
                  @if (isReceiptList()) {
                    <td class="text-right">
                      <div class="invoice-balance invoice-balance-paid">
                        {{ formatMoney(paidAmount(order)) }}
                      </div>
                      <div class="invoice-subline">{{ paymentMethodLabel(order) }}</div>
                    </td>
                  }
                  <td class="text-right invoice-amount">{{ formatMoney(totalAmount(order)) }}</td>
                  <td class="invoice-action-col">
                    <div class="invoice-row-actions">
                      <button
                        type="button"
                        class="invoice-row-primary-action"
                        (click)="openInvoiceActions(order)"
                      >
                        Options
                      </button>
                      <button
                        type="button"
                        class="invoice-row-menu"
                        (click)="openInvoiceActions(order)"
                        title="Options"
                      >
                        <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
                      </button>
                    </div>
                  </td>
                </tr>
              }
              @if (!filteredOrders().length) {
                <tr>
                  <td
                    [attr.colspan]="
                      isReceiptList() ? 8 : isEstimateMode() ? 6 : isSalesOrdersMode() ? 7 : 10
                    "
                    class="invoice-empty"
                  >
                    {{
                      isEstimateMode()
                        ? 'No quotations match the current search or filter.'
                        : isReceiptList()
                          ? 'No sale receipts found.'
                          : isSalesOrdersMode()
                            ? 'No sales orders match the current search or status filter.'
                            : t('sales_orders.table.empty')
                    }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (filteredOrders().length) {
          <div class="invoice-pagination">
            <div class="invoice-page-size">
              <span>Rows per page</span>
              <select [ngModel]="pageSize()" (ngModelChange)="setPageSize($event)">
                <option [ngValue]="10">10</option>
                <option [ngValue]="25">25</option>
                <option [ngValue]="50">50</option>
                <option [ngValue]="100">100</option>
                <option [ngValue]="200">200</option>
                <option [ngValue]="500">500</option>
                <option [ngValue]="0">All</option>
              </select>
            </div>
            <div class="invoice-page-controls">
              <button
                type="button"
                class="invoice-page-btn"
                [disabled]="boundedCurrentPage() <= 1"
                (click)="goToPage(1)"
                title="First page"
              >
                <span aria-hidden="true">&laquo;</span>
              </button>
              <button
                type="button"
                class="invoice-page-btn"
                [disabled]="boundedCurrentPage() <= 1"
                (click)="goToPage(boundedCurrentPage() - 1)"
                title="Previous page"
              >
                <span aria-hidden="true">&lsaquo;</span>
              </button>
              <span class="invoice-page-status"
                >Page {{ boundedCurrentPage() }} of {{ totalPages() }}</span
              >
              <button
                type="button"
                class="invoice-page-btn"
                [disabled]="boundedCurrentPage() >= totalPages()"
                (click)="goToPage(boundedCurrentPage() + 1)"
                title="Next page"
              >
                <span aria-hidden="true">&rsaquo;</span>
              </button>
              <button
                type="button"
                class="invoice-page-btn"
                [disabled]="boundedCurrentPage() >= totalPages()"
                (click)="goToPage(totalPages())"
                title="Last page"
              >
                <span aria-hidden="true">&raquo;</span>
              </button>
            </div>
          </div>
        }
      </section>

      @if (actionOrder()) {
        <div class="invoice-modal-backdrop" (click)="closeInvoiceActions()">
          <div class="invoice-modal" (click)="$event.stopPropagation()">
            <div class="invoice-modal-head">
              <div>
                <div class="invoice-modal-label">{{ modalLabel() }}</div>
                <div class="invoice-modal-title">{{ invoiceNumber(actionOrder()) }}</div>
              </div>
              <button type="button" class="invoice-modal-close" (click)="closeInvoiceActions()">
                <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="invoice-modal-body">
              <button type="button" class="invoice-modal-action" (click)="runInvoiceAction('view')">
                <app-icon name="visibility" size="1rem" ariaHidden="true"></app-icon>
                <span>{{ modalViewLabel() }}</span>
              </button>
              @if (canCollectPayment(actionOrder()) && !isSalesOrdersMode() && !isEstimateMode()) {
                <button
                  type="button"
                  class="invoice-modal-action"
                  (click)="runInvoiceAction('collect')"
                >
                  <app-icon name="payments" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ t('sales_orders.action.collect_payment') }}</span>
                </button>
              }
              @if (canPrint(actionOrder())) {
                <button
                  type="button"
                  class="invoice-modal-action"
                  (click)="runInvoiceAction('print')"
                >
                  <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ modalPrintLabel() }}</span>
                </button>
              }
              <button type="button" class="invoice-modal-action" (click)="runInvoiceAction('edit')">
                <app-icon name="edit" size="1rem" ariaHidden="true"></app-icon>
                <span>{{ modalEditLabel() }}</span>
              </button>
              <!-- SO: Convert to Invoice -->
              @if (isSalesOrdersMode() && actionOrder()?.status === 'DRAFT') {
                <button
                  type="button"
                  class="invoice-modal-action"
                  (click)="runInvoiceAction('confirm')"
                  [disabled]="processingId() === actionOrder()?.id"
                >
                  <app-icon name="send" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ t('sales_orders.action.convert_to_invoice') }}</span>
                </button>
              }
              <!-- SO: View deliveries -->
              @if (isSalesOrdersMode() && actionOrder()?.status !== 'DRAFT') {
                <button
                  type="button"
                  class="invoice-modal-action"
                  (click)="openDeliveryNote(actionOrder())"
                >
                  <app-icon name="local_shipping" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ t('sales_orders.action.delivery_note') }}</span>
                </button>
              }
              @if (actionOrder()?.status === 'HOLD') {
                <button
                  type="button"
                  class="invoice-modal-action"
                  (click)="runInvoiceAction('resume')"
                >
                  <app-icon name="open_in_new" size="1rem" ariaHidden="true"></app-icon>
                  <span>Open In POS</span>
                </button>
              }
              <button
                type="button"
                class="invoice-modal-action invoice-modal-action-danger"
                (click)="runInvoiceAction('void')"
                [disabled]="processingId() === actionOrder()?.id"
              >
                <app-icon name="cancel" size="1rem" ariaHidden="true"></app-icon>
                <span>{{
                  isEstimateMode() ? 'Void Quotation' : t('sales_orders.action.cancel_order')
                }}</span>
              </button>
              @if (actionOrder()?.status === 'DRAFT') {
                <button
                  type="button"
                  class="invoice-modal-action invoice-modal-action-danger"
                  (click)="runInvoiceAction('delete')"
                  [disabled]="processingId() === actionOrder()?.id"
                >
                  <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ t('common.delete') }}</span>
                </button>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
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

      .invoice-view-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.25rem;
        border-radius: 999px;
        border: 1px solid #dbe4ee;
        background: #f8fafc;
        width: fit-content;
      }

      .invoice-view-chip {
        border: none;
        background: transparent;
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 800;
        border-radius: 999px;
        padding: 0.45rem 0.9rem;
        cursor: pointer;
        transition:
          background 0.15s ease,
          color 0.15s ease,
          box-shadow 0.15s ease;
      }

      .invoice-view-chip:hover {
        background: #e2e8f0;
        color: #0f172a;
      }

      .invoice-view-chip-active {
        background: #ffffff;
        color: #0f172a;
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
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

      /* Row 2: Status + Actions */
      .invoice-toolbar-row2 {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
      }

      .invoice-filter-shell {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-height: 2.75rem;
        padding: 0 0.9rem;
        border: 1.5px solid #e2e8f0;
        border-radius: 0.95rem;
        background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
      }

      .invoice-filter-label {
        font-size: 0.78rem;
        font-weight: 800;
        color: #64748b;
        white-space: nowrap;
        letter-spacing: 0.01em;
      }

      .invoice-filter {
        min-width: 11rem;
        border: none;
        background: transparent;
        box-shadow: none;
        padding: 0;
        font-weight: 700;
        color: #0f172a;
      }

      .invoice-filter:focus {
        outline: none;
        box-shadow: none;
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
      .invoice-search-clear:hover {
        background: #cbd5e1;
      }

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

      .invoice-date-presets {
        display: inline-flex;
        gap: 2px;
        flex-shrink: 0;
      }

      .invoice-date-preset-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 26px;
        padding: 0 0.55rem;
        border: none;
        border-radius: 0.4rem;
        background: transparent;
        color: #64748b;
        font-size: 0.7rem;
        font-weight: 700;
        cursor: pointer;
        transition:
          background 0.12s ease,
          color 0.12s ease;
        white-space: nowrap;
      }

      .invoice-date-preset-btn:hover {
        background: rgba(39, 105, 92, 0.08);
        color: #0f172a;
      }

      .invoice-date-preset-btn.active {
        background: #27695c;
        color: #ffffff;
      }

      .invoice-date-preset-divider {
        width: 1px;
        height: 1.5rem;
        background: #dbe4ee;
        flex-shrink: 0;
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
      .invoice-date-clear:hover {
        background: #cbd5e1;
      }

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

      .invoice-source-badge-est {
        background: #f0fdf4;
        color: #166534;
        border: 1px solid #bbf7d0;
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
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
          monospace;
        font-weight: 800;
        color: #0f172a;
        white-space: nowrap;
      }

      .invoice-trigger {
        display: grid;
        gap: 0.35rem;
        border: none;
        background: transparent;
        padding: 0;
        text-align: left;
        cursor: pointer;
      }

      .invoice-trigger:hover .invoice-number {
        color: #1d4ed8;
        text-decoration: underline;
      }

      .invoice-customer {
        font-weight: 700;
        color: #0f172a;
      }

      .invoice-customer-link {
        color: inherit;
        text-decoration: none;
      }

      .invoice-customer-link:hover .invoice-customer {
        color: #1d4ed8;
        text-decoration: underline;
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

      .invoice-age {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 0.35rem 0.65rem;
        font-size: 0.78rem;
        font-weight: 800;
        white-space: nowrap;
        border: 1px solid transparent;
      }

      .invoice-age-current {
        background: #eef2f7;
        color: #475569;
        border-color: #dbe4ee;
      }

      .invoice-age-due {
        background: #fff7ed;
        color: #c2410c;
        border-color: #fed7aa;
      }

      .invoice-age-overdue {
        background: #fef2f2;
        color: #b91c1c;
        border-color: #fecaca;
      }

      .invoice-age-settled {
        background: #ecfdf5;
        color: #047857;
        border-color: #bbf7d0;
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
        transition:
          background 120ms ease,
          border-color 120ms ease,
          color 120ms ease,
          transform 120ms ease,
          box-shadow 120ms ease;
        flex-shrink: 0;
      }

      .invoice-icon-button:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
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

      .invoice-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.32);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        z-index: 80;
      }

      .invoice-modal {
        width: min(100%, 24rem);
        border-radius: 1.25rem;
        background: #fff;
        box-shadow: 0 28px 80px rgba(15, 23, 42, 0.22);
        border: 1px solid #e2e8f0;
        overflow: hidden;
      }

      .invoice-modal-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1rem 1rem 0.85rem;
        border-bottom: 1px solid #e2e8f0;
      }

      .invoice-modal-label {
        font-size: 0.72rem;
        font-weight: 800;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }

      .invoice-modal-title {
        margin-top: 0.2rem;
        font-size: 1.05rem;
        font-weight: 900;
        color: #0f172a;
      }

      .invoice-modal-close {
        width: 2rem;
        height: 2rem;
        border-radius: 999px;
        border: none;
        background: #f1f5f9;
        color: #475569;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }

      .invoice-modal-body {
        display: grid;
        gap: 0.55rem;
        padding: 1rem;
      }

      .invoice-modal-action {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        width: 100%;
        min-height: 2.9rem;
        padding: 0.75rem 0.9rem;
        border-radius: 0.9rem;
        border: 1px solid #e2e8f0;
        background: #fff;
        color: #0f172a;
        font-size: 0.95rem;
        font-weight: 700;
        cursor: pointer;
        text-align: left;
        transition:
          background 0.12s ease,
          border-color 0.12s ease,
          transform 0.12s ease;
      }

      .invoice-modal-action:hover:not(:disabled) {
        background: #f8fafc;
        border-color: #cbd5e1;
        transform: translateY(-1px);
      }

      .invoice-modal-action:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .invoice-modal-action-danger {
        color: #b91c1c;
        border-color: #fecaca;
      }

      .invoice-modal-action-danger:hover:not(:disabled) {
        background: #fef2f2;
        border-color: #fca5a5;
      }

      .invoice-modal-action-locked {
        color: #64748b;
        background: #f8fafc;
      }

      :host ::ng-deep .pos-page.invoice-list-page {
        max-width: none;
      }

      .invoice-list-page {
        gap: 0;
        color: #111827;
      }

      .invoice-qb-shell {
        display: grid;
        gap: 1rem;
        margin: -0.75rem -1rem 0;
        padding: 1.35rem 1.5rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #eef3f4;
      }

      .invoice-qb-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }

      .invoice-qb-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .invoice-qb-head h1 {
        margin: 0.25rem 0 0;
        color: #111827;
        font-size: clamp(1.45rem, 2vw, 1.9rem);
        line-height: 1.15;
        font-weight: 800;
      }

      .invoice-qb-actions {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        flex-wrap: wrap;
      }

      .invoice-qb-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        min-height: 2.35rem;
        padding: 0 1rem;
        border: 1px solid #108000;
        border-radius: 0.25rem;
        background: #2ca01c;
        color: #fff;
        font-size: 0.9rem;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
      }

      .invoice-qb-primary:hover {
        background: #23830f;
      }

      .invoice-qb-icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.35rem;
        height: 2.35rem;
        border: 1px solid #b9c4cc;
        border-radius: 0.25rem;
        background: #fff;
        color: #374151;
        cursor: pointer;
      }

      .invoice-qb-icon-btn:hover:not(:disabled) {
        border-color: #6b7280;
        background: #f4f6f8;
      }

      .invoice-qb-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
        max-width: 100%;
        background: transparent;
      }

      .invoice-qb-metric {
        min-width: 0;
        padding: 0.45rem 1.25rem 0.35rem 0;
      }

      .invoice-qb-metric strong {
        display: block;
        color: #1f2937;
        font-size: clamp(1.1rem, 1.45vw, 1.45rem);
        line-height: 1.15;
        font-weight: 800;
        overflow-wrap: anywhere;
      }

      .invoice-qb-metric span {
        display: block;
        margin-top: 0.25rem;
        color: #4b5563;
        font-size: 0.86rem;
        font-weight: 650;
      }

      .invoice-qb-bar {
        display: grid;
        grid-template-columns: 2.6fr 1.2fr 3fr 1fr;
        gap: 2px;
        height: 1.15rem;
        overflow: hidden;
        border-radius: 0.2rem;
        background: #cfd8dc;
      }

      .invoice-qb-bar span {
        min-width: 0;
      }

      .invoice-qb-bar-blue {
        background: #61a8e8;
      }
      .invoice-qb-bar-green {
        background: #2ca01c;
      }
      .invoice-qb-bar-orange {
        background: #ff7a00;
      }
      .invoice-qb-bar-gray {
        background: #b9c0c4;
      }

      .invoice-qb-table-section {
        margin: 0 -1rem;
        padding: 1rem 1.5rem 1.5rem;
        background: #fff;
      }

      .invoice-qb-toolbar {
        display: grid;
        grid-template-columns: minmax(18rem, 28rem) auto auto auto;
        align-items: center;
        gap: 0.65rem;
        margin-bottom: 0.65rem;
      }

      .invoice-qb-subtoolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.7rem;
        flex-wrap: wrap;
      }

      .invoice-search {
        min-height: 2.5rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        padding: 0 0.65rem;
        background: #fff;
      }

      .invoice-search:focus-within,
      .invoice-date-range:focus-within {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c inset;
      }

      .invoice-search-input {
        font-size: 0.88rem;
      }

      .invoice-search-clear,
      .invoice-date-clear {
        border-radius: 0.2rem;
      }

      .invoice-view-toggle {
        border-radius: 999px;
        border: 1px solid #8b949b;
        background: #777;
        padding: 0;
        overflow: hidden;
      }

      .invoice-view-chip {
        min-width: 6.8rem;
        border-radius: 0;
        color: #fff;
        padding: 0.55rem 0.9rem;
        font-size: 0.86rem;
      }

      .invoice-view-chip + .invoice-view-chip {
        border-left: 1px solid #5f666b;
      }

      .invoice-view-chip-active {
        background: #fff;
        color: #2ca01c;
        box-shadow: none;
      }

      .invoice-filter-shell {
        min-height: 2.5rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        padding: 0 0.55rem;
      }

      .invoice-filter {
        appearance: auto;
        min-width: 10.5rem;
        max-width: 13rem;
        border: 0;
        background: transparent;
        color: #111827;
        font-size: 0.88rem;
        font-weight: 650;
        outline: 0;
      }

      .invoice-date-range {
        min-height: 2.3rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        padding: 0 0.55rem;
        background: #fff;
      }

      .invoice-date-input {
        width: 8.25rem;
        font-size: 0.82rem;
      }

      .invoice-date-sep {
        color: #6b7280;
        font-size: 0.78rem;
        text-transform: uppercase;
      }

      .invoice-count-badge {
        border: 0;
        border-radius: 0;
        background: transparent;
        color: #4b5563;
        padding: 0;
        font-size: 0.82rem;
        font-weight: 700;
      }

      .invoice-table-wrap {
        border: 0;
        border-radius: 0;
        overflow-x: auto;
        background: #fff;
      }

      .invoice-table {
        min-width: 1120px;
        border-collapse: separate;
        border-spacing: 0;
      }

      .invoice-table thead th {
        position: sticky;
        top: 0;
        z-index: 1;
        padding: 0.7rem 0.85rem;
        border-top: 1px solid #d8dee3;
        border-bottom: 1px solid #c7d0d8;
        background: #fff;
        color: #333;
        font-size: 0.78rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.02em;
        white-space: nowrap;
      }

      .invoice-table tbody td {
        padding: 0.78rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
        color: #333;
        font-size: 0.88rem;
        vertical-align: middle;
      }

      .invoice-row:hover {
        background: #f5f8f6;
      }

      .invoice-check-col {
        width: 2.75rem;
        text-align: center;
      }

      .invoice-check-col input {
        width: 1.05rem;
        height: 1.05rem;
        accent-color: #2ca01c;
      }

      .invoice-number {
        color: #126b86;
        font-family: inherit;
        font-size: 0.88rem;
        font-weight: 800;
        text-decoration: none;
      }

      .invoice-trigger:hover .invoice-number {
        color: #0b5d72;
        text-decoration: underline;
      }

      .invoice-source-badge {
        margin-top: 0.3rem;
        padding: 0.12rem 0.42rem;
        border-radius: 0.2rem;
        font-size: 0.64rem;
        letter-spacing: 0.04em;
      }

      .invoice-source-badge-pos {
        border-color: #b6d7bd;
        background: #edf7ef;
        color: #286b35;
      }

      .invoice-source-badge-inv {
        border-color: #cbd5e1;
        background: #f8fafc;
        color: #475569;
      }

      .invoice-customer {
        color: #222;
        font-size: 0.9rem;
        font-weight: 750;
      }

      .invoice-subline {
        color: #69737d;
        font-size: 0.76rem;
        margin-top: 0.16rem;
      }

      .invoice-overdue-note {
        color: #b3261e;
        font-size: 0.75rem;
        font-weight: 750;
      }

      .invoice-status-pill {
        border-radius: 0.2rem;
        padding: 0.28rem 0.5rem;
        font-size: 0.74rem;
        font-weight: 800;
      }

      .invoice-balance,
      .invoice-amount {
        color: #111827;
        font-size: 0.9rem;
        font-weight: 800;
      }

      .invoice-balance-open {
        color: #111827;
      }

      .invoice-balance-paid {
        color: #168000;
      }

      .invoice-action-col {
        width: 13rem;
        text-align: right;
      }

      .invoice-row-actions {
        display: inline-flex;
        align-items: stretch;
        justify-content: flex-end;
        gap: 0;
        min-width: 10.5rem;
      }

      .invoice-row-primary-action,
      .invoice-row-menu {
        min-height: 2rem;
        border: 1px solid #b8c4ce;
        background: #fff;
        color: #126b86;
        font-size: 0.8rem;
        font-weight: 800;
        cursor: pointer;
      }

      .invoice-row-primary-action {
        min-width: 8.75rem;
        padding: 0 0.7rem;
        border-radius: 0.25rem 0 0 0.25rem;
        white-space: nowrap;
      }

      .invoice-row-menu {
        width: 2rem;
        border-left: 0;
        border-radius: 0 0.25rem 0.25rem 0;
      }

      .invoice-row-primary-action:hover:not(:disabled),
      .invoice-row-menu:hover {
        background: #f4f6f8;
        color: #0b5d72;
      }

      .invoice-row-primary-action:disabled {
        color: #6b7280;
        cursor: pointer;
        opacity: 1;
      }

      .invoice-empty {
        padding: 2.5rem 1rem;
        color: #6b7280;
      }

      .invoice-pagination {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem 0 0;
        color: #374151;
        font-size: 0.84rem;
        flex-wrap: wrap;
      }

      .invoice-page-size,
      .invoice-page-controls {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
      }

      .invoice-page-size span,
      .invoice-page-status {
        color: #4b5563;
        font-weight: 700;
        white-space: nowrap;
      }

      .invoice-page-size select {
        min-height: 2rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        color: #111827;
        padding: 0 0.45rem;
        font-weight: 700;
      }

      .invoice-page-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        color: #374151;
        cursor: pointer;
      }

      .invoice-page-btn span {
        display: block;
        color: currentColor;
        font-size: 1.2rem;
        line-height: 1;
        font-weight: 900;
        transform: translateY(-1px);
      }

      .invoice-page-btn:hover:not(:disabled) {
        background: #f4f6f8;
        border-color: #6b7280;
      }

      .invoice-page-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      @media (max-width: 1100px) {
        .invoice-stats-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .invoice-qb-summary {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .invoice-qb-toolbar {
          grid-template-columns: minmax(0, 1fr) auto;
        }
      }

      @media (max-width: 860px) {
        .invoice-toolbar-row1 {
          grid-template-columns: minmax(0, 1fr);
        }
        .invoice-qb-head {
          display: grid;
        }
        .invoice-qb-toolbar {
          grid-template-columns: 1fr;
          align-items: stretch;
        }
        .invoice-view-toggle,
        .invoice-filter-shell {
          width: 100%;
        }
        .invoice-filter {
          width: 100%;
          max-width: none;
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
        .invoice-date-input {
          width: 7rem;
        }
        .invoice-toolbar-actions {
          margin-left: 0;
        }
      }
    `,
  ],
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
  listMode = signal<SalesListMode>('INVOICES');
  query = signal('');
  statusFilter = signal<InvoiceFilter>('ALL');
  viewMode = signal<SalesOrdersView>('LIST');
  dateFrom = signal('');
  dateTo = signal('');
  activeDatePreset = signal<string>('');
  pageSize = signal(25);
  currentPage = signal(1);
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  processingId = signal<number | null>(null);
  loading = signal(false);
  actionOrder = signal<any | null>(null);

  get filterOptions(): { value: InvoiceFilter; label: string }[] {
    if (this.isEstimateMode()) {
      return [
        { value: 'ALL', label: 'All Status' },
        { value: 'DRAFT', label: 'Draft' },
        { value: 'ESTIMATE_SENT', label: 'Sent' },
        { value: 'ESTIMATE_ACCEPTED', label: 'Accepted' },
        { value: 'ESTIMATE_DECLINED', label: 'Declined' },
        { value: 'ESTIMATE_CONVERTED', label: 'Converted' },
        { value: 'VOID', label: 'Void' },
      ];
    }
    if (this.isReceiptList()) {
      return [
        { value: 'ALL', label: this.t('sales_orders.filter.all_status') },
        { value: 'PAID', label: this.t('sales_orders.filter.paid') },
        { value: 'REFUNDED', label: 'Refunded' },
        { value: 'VOID', label: this.t('sales_orders.filter.void') },
      ];
    }
    return [
      { value: 'ALL', label: this.t('sales_orders.filter.all_status') },
      { value: 'DRAFT', label: this.t('sales_orders.filter.draft') },
      { value: 'UNPAID', label: this.t('sales_orders.filter.unpaid') },
      { value: 'PARTIAL', label: this.t('sales_orders.filter.partial') },
      { value: 'PAID', label: this.t('sales_orders.filter.paid') },
      { value: 'OVERDUE', label: this.t('sales_orders.filter.overdue') },
      { value: 'VOID', label: this.t('sales_orders.filter.void') },
      { value: 'REFUNDED', label: 'Refunded' },
    ];
  }

  filteredOrders = computed(() => {
    const query = this.query().trim().toLowerCase();
    const filter = this.statusFilter();
    const view = this.viewMode();
    const customerId = this.customerFilterId();
    const receiptList = this.isReceiptList();
    return this.orders().filter(order => {
      const saleReceipt = this.isSaleReceiptOrder(order);
      if (receiptList && !saleReceipt) return false;
      if (!receiptList && saleReceipt) return false;
      if (customerId && Number(order.customerId || 0) !== customerId) return false;
      if (!receiptList && view === 'BALANCE' && !this.isBalanceInvoice(order)) return false;
      if (filter !== 'ALL') {
        const state = this.invoiceState(order);
        if (state !== filter) return false;
      }
      if (!query) return true;
      const haystack = [
        this.invoiceNumber(order),
        this.customerName(order),
        order.paymentTerms,
        order.note,
        order.status,
        order.cashierName,
        order.tableNumber,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  });

  totalInvoiced = computed(() =>
    this.filteredOrders().reduce((sum, order) => sum + this.totalAmount(order), 0)
  );
  totalPaid = computed(() =>
    this.filteredOrders().reduce((sum, order) => sum + this.paidAmount(order), 0)
  );
  totalOutstanding = computed(() =>
    this.filteredOrders().reduce((sum, order) => sum + this.remainingAmount(order), 0)
  );
  overdueCount = computed(
    () => this.filteredOrders().filter(order => this.invoiceState(order) === 'OVERDUE').length
  );
  refundedCount = computed(
    () => this.filteredOrders().filter(order => this.invoiceState(order) === 'REFUNDED').length
  );
  estimateSentCount = computed(
    () => this.filteredOrders().filter(o => o.status === 'ESTIMATE_SENT').length
  );
  draftCount = computed(
    () => this.filteredOrders().filter(order => order.status === 'DRAFT').length
  );
  collectionRate = computed(() =>
    this.totalInvoiced() > 0 ? (this.totalPaid() / this.totalInvoiced()) * 100 : 0
  );
  pendingRate = computed(() =>
    this.totalInvoiced() > 0 ? (this.totalOutstanding() / this.totalInvoiced()) * 100 : 0
  );
  effectivePageSize = computed(() =>
    this.pageSize() <= 0 ? Math.max(1, this.filteredOrders().length) : this.pageSize()
  );
  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredOrders().length / this.effectivePageSize()))
  );
  boundedCurrentPage = computed(() => Math.min(Math.max(1, this.currentPage()), this.totalPages()));
  pagedOrders = computed(() => {
    if (this.pageSize() <= 0) return this.filteredOrders();
    const start = (this.boundedCurrentPage() - 1) * this.effectivePageSize();
    return this.filteredOrders().slice(start, start + this.effectivePageSize());
  });

  constructor() {
    this.currency.load();
    this.applyDefaultDateRange();
    const url = this.router.url;
    if (url.startsWith('/estimates')) {
      this.listMode.set('ESTIMATES');
      this.statusFilter.set('ALL');
    } else {
      const listMode = this.route.snapshot?.data?.['listMode'];
      if (listMode === 'receipts') {
        this.listMode.set('RECEIPTS');
      } else if (listMode === 'invoices') {
        this.listMode.set('INVOICES');
      } else {
        this.listMode.set('SALES_ORDERS');
        this.statusFilter.set('DRAFT');
      }
    }
    this.route.queryParamMap.subscribe(params => {
      this.query.set(params.get('q') || '');
      if (this.listMode() !== 'SALES_ORDERS' && this.listMode() !== 'ESTIMATES') {
        this.statusFilter.set(this.parseStatusFilter(params.get('status')));
      }
      this.viewMode.set(this.isReceiptList() ? 'LIST' : this.parseViewMode(params.get('view')));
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
      customer: this.customerFilterLabel() || undefined,
      view: this.viewMode() === 'BALANCE' ? 'balance' : undefined,
    };
  }

  newDocumentPath() {
    if (this.isEstimateMode()) return '/estimates/new';
    if (this.isReceiptList()) return '/sales-receipts/new';
    if (this.isSalesOrdersMode()) return '/sales-orders/new';
    return '/sales-invoices/new';
  }

  isReceiptList() {
    return this.listMode() === 'RECEIPTS';
  }

  isSalesOrdersMode() {
    return this.listMode() === 'SALES_ORDERS';
  }

  isEstimateMode() {
    return this.listMode() === 'ESTIMATES';
  }

  modalLabel(): string {
    if (this.isEstimateMode()) return 'Quotation';
    if (this.isReceiptList()) return 'Sale Receipt';
    if (this.isSalesOrdersMode()) return 'Sales Order';
    return this.t('common.invoice');
  }

  modalViewLabel(): string {
    if (this.isEstimateMode()) return 'View Quotation';
    if (this.isReceiptList()) return 'View Receipt';
    if (this.isSalesOrdersMode()) return this.t('sales_orders.action.view_order');
    return 'View Invoice';
  }

  modalPrintLabel(): string {
    if (this.isEstimateMode()) return 'Print Quotation';
    if (this.isReceiptList()) return 'Print Receipt';
    if (this.isSalesOrdersMode()) return this.t('sales_orders.action.print_order');
    return 'Print Invoice';
  }

  modalEditLabel(): string {
    if (this.isEstimateMode()) return 'Edit Quotation';
    if (this.isReceiptList()) return 'Edit Receipt';
    if (this.isSalesOrdersMode()) return this.t('sales_orders.action.edit_order');
    return 'Edit Invoice';
  }

  listEyebrow() {
    if (this.isEstimateMode()) return 'Sales · Quotations';
    if (this.isReceiptList()) return 'Sales · Sale Receipts';
    if (this.isSalesOrdersMode()) return 'Sales · Sales Orders';
    return this.t('sales_orders.hero.label');
  }

  listHeading() {
    if (this.isEstimateMode()) return 'Quotations';
    if (this.isReceiptList()) return 'Sale Receipts';
    if (this.isSalesOrdersMode()) return 'Sales Orders';
    return this.viewMode() === 'BALANCE'
      ? this.t('sales_orders.view.balance')
      : this.t('sales_orders.heading');
  }

  newDocumentLabel() {
    if (this.isEstimateMode()) return 'New Quotation';
    if (this.isReceiptList()) return 'New Sale Receipt';
    if (this.isSalesOrdersMode()) return 'New Sales Order';
    return this.t('sales_orders.toolbar.new_invoice');
  }

  searchPlaceholder() {
    if (this.isEstimateMode()) return 'Search quotations, customers, notes';
    if (this.isReceiptList()) return 'Search receipts, customers, cashier, notes';
    if (this.isSalesOrdersMode()) return 'Search orders, customers, notes';
    return 'Search invoices, customers, notes';
  }

  loadAll() {
    this.loading.set(true);

    // Estimates use their own endpoint
    if (this.isEstimateMode()) {
      this.api.get<any[]>('/api/pos/sales/estimates').subscribe({
        next: res => {
          this.orders.set(
            (res || []).sort((a, b) => this.timeValue(b.createdAt) - this.timeValue(a.createdAt))
          );
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to load quotations'),
        complete: () => this.loading.set(false),
      });
      return;
    }

    const params: string[] = [];
    if (this.dateFrom()) {
      params.push(`dateFrom=${encodeURIComponent(this.dateFrom() + 'T00:00:00Z')}`);
    }
    if (this.dateTo()) {
      params.push(`dateTo=${encodeURIComponent(this.dateTo() + 'T23:59:59Z')}`);
    }
    // Sales Orders: only fetch DRAFT orders (not yet converted to invoices)
    if (this.isSalesOrdersMode()) {
      params.push('status=DRAFT');
    }
    const url = '/api/pos/sales' + (params.length ? '?' + params.join('&') : '');
    this.api.get<any[]>(url).subscribe({
      next: res => {
        let orders = (res || []).sort(
          (a, b) => this.timeValue(b.createdAt) - this.timeValue(a.createdAt)
        );
        // Sales Invoices: exclude DRAFT orders (those belong to Sales Orders)
        if (this.listMode() === 'INVOICES') {
          orders = orders.filter(o => o.status !== 'DRAFT');
        }
        this.orders.set(orders);
      },
      error: err => this.toast.error(err?.error?.message || this.t('sales_orders.error_save')),
      complete: () => this.loading.set(false),
    });
  }

  private todayStr(): string {
    return new Date().toISOString().substring(0, 10);
  }

  private startOfWeekStr(): string {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.getFullYear(), d.getMonth(), diff).toISOString().substring(0, 10);
  }

  private firstOfMonthStr(): string {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().substring(0, 10);
  }

  private firstOfYearStr(): string {
    return new Date(new Date().getFullYear(), 0, 1).toISOString().substring(0, 10);
  }

  setDatePreset(preset: string): void {
    this.activeDatePreset.set(preset);
    switch (preset) {
      case 'today':
        this.dateFrom.set(this.todayStr());
        this.dateTo.set(this.todayStr());
        break;
      case 'week':
        this.dateFrom.set(this.startOfWeekStr());
        this.dateTo.set(this.todayStr());
        break;
      case 'month':
        this.dateFrom.set(this.firstOfMonthStr());
        this.dateTo.set(this.todayStr());
        break;
      case 'year':
        this.dateFrom.set(this.firstOfYearStr());
        this.dateTo.set(this.todayStr());
        break;
    }
    this.resetPaging();
    this.loadAll();
  }

  onDateChange(field: 'from' | 'to', value: string) {
    this.activeDatePreset.set('');
    if (field === 'from') this.dateFrom.set(value);
    else this.dateTo.set(value);
    this.resetPaging();
    this.loadAll();
  }

  clearDates() {
    this.activeDatePreset.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.resetPaging();
    this.loadAll();
  }

  setQuery(value: string) {
    this.query.set(value || '');
    this.resetPaging();
  }

  setStatusFilter(value: string) {
    this.statusFilter.set(this.parseStatusFilter(value));
    this.resetPaging();
  }

  setViewMode(view: SalesOrdersView) {
    this.viewMode.set(view);
    this.resetPaging();
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        view: view === 'BALANCE' ? 'balance' : null,
      },
      queryParamsHandling: 'merge',
    });
  }

  setPageSize(value: number | string) {
    const size = Number(value);
    this.pageSize.set(Number.isFinite(size) ? Math.max(0, size) : 25);
    this.resetPaging();
  }

  goToPage(page: number) {
    this.currentPage.set(Math.min(Math.max(1, Number(page) || 1), this.totalPages()));
  }

  pageRangeLabel() {
    const total = this.filteredOrders().length;
    const noun = this.isReceiptList() ? 'receipts' : 'orders';
    if (!total) return `0 ${noun}`;
    if (this.pageSize() <= 0) return `1-${total} of ${total} ${noun}`;
    const start = (this.boundedCurrentPage() - 1) * this.effectivePageSize() + 1;
    const end = Math.min(total, start + this.effectivePageSize() - 1);
    return `${start}-${end} of ${total} ${noun}`;
  }

  invoiceNumber(order: any) {
    const raw = order.invoiceNumber || order.displayName || `${order.id}`;
    if (this.isEstimateMode() || order.isEstimate) {
      return this.estimateNumberFrom(raw, order.id);
    }
    if (this.isSaleReceiptOrder(order)) {
      return this.receiptNumberFrom(raw, order.id);
    }
    if (this.isSalesOrdersMode()) {
      return this.salesOrderNumberFrom(raw, order.id);
    }
    return this.invoiceNumberFrom(raw, order.id);
  }

  private estimateNumberFrom(raw: string, id: number | string | null | undefined) {
    return this.documentNumberFrom(raw, id, 'EST');
  }

  private invoiceNumberFrom(raw: string, id: number | string | null | undefined) {
    return this.documentNumberFrom(raw, id, 'INV');
  }

  private receiptNumberFrom(raw: string, id: number | string | null | undefined) {
    return this.documentNumberFrom(raw, id, 'SR');
  }

  private salesOrderNumberFrom(raw: string, id: number | string | null | undefined) {
    return this.documentNumberFrom(raw, id, 'SO');
  }

  private documentNumberFrom(
    raw: string,
    id: number | string | null | undefined,
    prefix: 'INV' | 'SR' | 'SO' | 'EST'
  ) {
    const value = String(raw || '').trim();
    const numericId = Number(id || value.replace(/\D/g, ''));
    const fallback = Number.isFinite(numericId) && numericId > 0 ? numericId : 0;

    // Extract year and sequence if raw already has a formatted pattern
    const yearSeqMatch = value.match(/^(?:INV|SALE|SO|SR|EST)-(\d{4})-(\d+)$/i);
    if (yearSeqMatch) {
      // Raw has year prefix already - rebuild with our prefix
      const [, year, seq] = yearSeqMatch;
      return `${prefix}-${year}-${String(seq).padStart(5, '0')}`;
    }

    // If it has old format without year (INV-00019), add the current year
    const currentYear = new Date().getFullYear();
    if (!value || /^(INV|SALE|SO|SR|EST)-\d+$/i.test(value) || /^\d+$/.test(value)) {
      return `${prefix}-${currentYear}-${String(fallback).padStart(5, '0')}`;
    }

    return value;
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
    return this.effectiveDueDate(order);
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

  agingText(order: any) {
    const days = this.overdueDays(order);
    return days <= 0 ? 'Due today' : `${days}d late`;
  }

  invoiceAgeText(order: any) {
    if (this.remainingAmount(order) <= 0) return 'Settled';
    const days = this.invoiceAgeDays(order);
    if (days === null) return '—';
    if (days < 0) return 'Current';
    if (days === 0) return 'Due today';
    return `${days}d overdue`;
  }

  invoiceAgeClass(order: any) {
    if (this.remainingAmount(order) <= 0) return 'invoice-age-settled';
    const days = this.invoiceAgeDays(order);
    if (days === null || days < 0) return 'invoice-age-current';
    if (days === 0) return 'invoice-age-due';
    return 'invoice-age-overdue';
  }

  private invoiceAgeDays(order: any): number | null {
    const due = this.dueDate(order);
    if (!due) return null;
    const dueDate = new Date(due);
    if (Number.isNaN(dueDate.getTime())) return null;
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const dueStart = new Date(
      dueDate.getFullYear(),
      dueDate.getMonth(),
      dueDate.getDate()
    ).getTime();
    return Math.floor((todayStart - dueStart) / 86400000);
  }

  displayDate(value: string | null | undefined) {
    if (!value) return '—';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '—';
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${day}-${month}-${parsed.getFullYear()}`;
  }

  isPosOrder(order: any): boolean {
    // POS sales have a shiftId (created via cashier shift) or a cashierName
    return !!(order.shiftId || order.cashierName);
  }

  invoiceSourceLabel(order: any): string {
    if (this.isEstimateMode() || order.isEstimate) return 'Quotation';
    if (this.isSaleReceiptOrder(order)) return 'Sale Receipt';
    if (this.isSalesOrdersMode()) return 'Sales Order';
    return 'Sale Invoice';
  }

  invoiceSourceClass(order: any): string {
    if (this.isEstimateMode() || order.isEstimate) return 'invoice-source-badge-est';
    return this.isSaleReceiptOrder(order) ? 'invoice-source-badge-pos' : 'invoice-source-badge-inv';
  }

  paymentMethodLabel(order: any): string {
    const payments = Array.isArray(order?.payments) ? order.payments : [];
    const method =
      payments[0]?.method || order.paymentMethod || order.depositMethod || order.tenderMethod || '';
    return method ? String(method).replace(/_/g, ' ') : 'Payment received';
  }

  invoiceState(order: any): InvoiceFilter {
    if (order.status === 'VOID') return 'VOID';
    if (order.status === 'REFUNDED' || order.status === 'PARTIALLY_REFUNDED') return 'REFUNDED';
    // Estimate statuses pass through for filtering
    if (order.isEstimate || String(order.status || '').startsWith('ESTIMATE')) {
      return order.status || 'DRAFT';
    }
    const total = this.totalAmount(order);
    const paid = this.paidAmount(order);
    const remaining = this.remainingAmount(order);
    if (order.status === 'DRAFT') return 'DRAFT';
    if (order.status === 'PAID' || (total > 0 && remaining <= 0)) return 'PAID';
    if (this.isCreditOrder(order) && this.isPastDue(order) && remaining > 0) return 'OVERDUE';
    if (paid > 0 && remaining > 0) return 'PARTIAL';
    return 'UNPAID';
  }

  invoiceStatusLabel(status: InvoiceFilter) {
    if (this.isSalesOrdersMode()) {
      switch (status) {
        case 'DRAFT':
          return this.t('sales_orders.filter.draft');
        case 'UNPAID':
          return 'Open';
        case 'PARTIAL':
          return this.t('sales_orders.filter.partial');
        case 'PAID':
          return 'Closed';
        case 'OVERDUE':
          return this.t('sales_orders.filter.overdue');
        case 'VOID':
          return this.t('sales_orders.filter.void');
        case 'REFUNDED':
          return 'Refunded';
        default:
          return this.t('sales_orders.filter.all_status');
      }
    }
    switch (status) {
      case 'DRAFT':
        return this.t('sales_orders.filter.draft');
      case 'UNPAID':
        return this.t('sales_orders.filter.unpaid');
      case 'PARTIAL':
        return this.t('sales_orders.filter.partial');
      case 'PAID':
        return this.t('sales_orders.filter.paid');
      case 'OVERDUE':
        return this.t('sales_orders.filter.overdue');
      case 'VOID':
        return this.t('sales_orders.filter.void');
      case 'REFUNDED':
        return 'Refunded';
      default:
        return this.t('sales_orders.filter.all_status');
    }
  }

  invoiceStatusClass(status: InvoiceFilter) {
    if (this.isSalesOrdersMode()) {
      switch (status) {
        case 'DRAFT':
          return 'invoice-status-draft';
        case 'UNPAID':
          return 'invoice-status-partial'; // Open = amber
        case 'PARTIAL':
          return 'invoice-status-partial';
        case 'PAID':
          return 'invoice-status-paid'; // Closed = green
        case 'OVERDUE':
          return 'invoice-status-overdue';
        case 'VOID':
          return 'invoice-status-void';
        case 'REFUNDED':
          return 'invoice-status-refunded';
        default:
          return 'invoice-status-draft';
      }
    }
    switch (status) {
      case 'DRAFT':
        return 'invoice-status-draft';
      case 'UNPAID':
        return 'invoice-status-unpaid';
      case 'PARTIAL':
        return 'invoice-status-partial';
      case 'PAID':
        return 'invoice-status-paid';
      case 'OVERDUE':
        return 'invoice-status-overdue';
      case 'VOID':
        return 'invoice-status-void';
      case 'REFUNDED':
        return 'invoice-status-refunded';
      default:
        return 'invoice-status-draft';
    }
  }

  estimateStatusLabel(status: string): string {
    switch (status) {
      case 'ESTIMATE':
        return 'Draft';
      case 'ESTIMATE_SENT':
        return 'Sent';
      case 'ESTIMATE_ACCEPTED':
        return 'Accepted';
      case 'ESTIMATE_DECLINED':
        return 'Declined';
      case 'ESTIMATE_EXPIRED':
        return 'Expired';
      case 'ESTIMATE_CONVERTED':
        return 'Converted';
      default:
        return status || 'Draft';
    }
  }

  estimateStatusClass(status: string): string {
    switch (status) {
      case 'ESTIMATE':
        return 'invoice-status-draft';
      case 'ESTIMATE_SENT':
        return 'invoice-status-partial';
      case 'ESTIMATE_ACCEPTED':
        return 'invoice-status-paid';
      case 'ESTIMATE_DECLINED':
        return 'invoice-status-void';
      case 'ESTIMATE_EXPIRED':
        return 'invoice-status-overdue';
      case 'ESTIMATE_CONVERTED':
        return 'invoice-status-paid';
      default:
        return 'invoice-status-draft';
    }
  }

  canEdit(order: any) {
    return !!order;
  }

  canVoid(order: any) {
    return !!order;
  }

  canPrint(order: any) {
    if (this.isEstimateMode() || order.isEstimate) return true;
    return (
      order.status === 'PAID' ||
      order.status === 'REFUNDED' ||
      order.status === 'PARTIALLY_REFUNDED' ||
      this.isPosOrder(order)
    );
  }

  canCollectPayment(order: any) {
    const hasCustomer = Number(order.customerId || 0) > 0;
    return hasCustomer;
  }

  rowPrimaryAction(order: any) {
    if (this.isEstimateMode()) {
      this.editInvoice(order);
      return;
    }
    if (this.isReceiptList()) {
      this.viewReceipt(order);
      return;
    }
    if (this.isSalesOrdersMode()) {
      if (order.status === 'DRAFT') {
        this.confirmExistingOrder(order);
        return;
      }
      this.openInvoiceActions(order);
      return;
    }
    this.canCollectPayment(order) ? this.collectPayment(order) : this.viewInvoice(order);
  }

  rowPrimaryActionLabel(order: any) {
    if (this.isReceiptList()) return 'View Receipt';
    if (this.isSalesOrdersMode()) {
      if (order.status === 'DRAFT') return this.t('sales_orders.action.convert_to_invoice');
      return 'Options';
    }
    return this.canCollectPayment(order) ? this.t('sales_orders.action.collect_payment') : 'View';
  }

  viewInvoice(order: any) {
    if (this.isEstimateMode() || order.isEstimate) {
      this.router.navigate(['/estimates', order.id, 'edit']);
      return;
    }
    this.router.navigate(['/invoice', order.id]);
  }

  viewReceipt(order: any) {
    this.router.navigate(['/sales-receipts', order.id]);
  }

  editInvoice(order: any) {
    if (this.isEstimateMode() || order.isEstimate) {
      this.router.navigate(['/estimates', order.id, 'edit']);
    } else if (this.isSalesOrdersMode()) {
      this.router.navigate(['/sales-orders', order.id, 'edit']);
    } else {
      this.router.navigate(['/sales-invoices', order.id, 'edit']);
    }
  }

  printOrder(order: any) {
    if (this.isEstimateMode() || order.isEstimate) {
      window.open(`/api/pos/sales/${order.id}/estimate.pdf`, '_blank');
      return;
    }
    if (this.isSaleReceiptOrder(order)) {
      this.router.navigate(['/sales-receipts', order.id], { queryParams: { autoprint: true } });
      return;
    }
    this.router.navigate(['/invoice', order.id]);
  }

  collectPayment(order: any) {
    const customerId = Number(order.customerId || 0);
    if (!customerId) {
      this.toast.warning('Select a customer before collecting payment.');
      return;
    }
    this.router.navigate(['/customers', customerId], {
      queryParams: {
        collect: 1,
        saleId: Number(order.saleId || order.id) || undefined,
      },
    });
  }

  exportInvoices() {
    if (this.isEstimateMode()) {
      const rows = this.filteredOrders().map(order => ({
        number: this.invoiceNumber(order),
        customer: this.customerName(order),
        date: order.orderDate || '',
        expiry: order.estimateExpiryDate || '',
        amount: this.totalAmount(order).toFixed(2),
        status: this.estimateStatusLabel(order.status),
      }));
      const header = [
        'Quotation #',
        'Customer',
        'Quotation Date',
        'Expiry Date',
        'Amount',
        'Status',
      ];
      const lines = [header.join(',')].concat(
        rows.map(row =>
          [row.number, row.customer, row.date, row.expiry, row.amount, row.status]
            .map(v => `"${String(v).replace(/"/g, '""')}"`)
            .join(',')
        )
      );
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'estimates.csv';
      link.click();
      URL.revokeObjectURL(url);
      return;
    }
    const rows = this.filteredOrders().map(order => ({
      invoiceNumber: this.invoiceNumber(order),
      customer: this.customerName(order),
      invoiceDate: order.orderDate || '',
      dueDate: this.dueDate(order) || '',
      age: this.invoiceAgeText(order),
      amount: this.totalAmount(order).toFixed(2),
      paid: this.paidAmount(order).toFixed(2),
      remaining: this.remainingAmount(order).toFixed(2),
      status: this.invoiceStatusLabel(this.invoiceState(order)),
    }));
    const header = this.isReceiptList()
      ? ['Receipt #', 'Customer', 'Receipt Date', 'Amount', 'Paid', 'Payment Method', 'Status']
      : [
          'Invoice #',
          'Customer',
          'Invoice Date',
          'Due Date',
          'Age',
          'Amount',
          'Paid',
          'Remaining',
          'Status',
        ];
    const lines = [header.join(',')].concat(
      rows.map((row, index) => {
        const order = this.filteredOrders()[index];
        const values = this.isReceiptList()
          ? [
              row.invoiceNumber,
              row.customer,
              row.invoiceDate,
              row.amount,
              row.paid,
              this.paymentMethodLabel(order),
              row.status,
            ]
          : [
              row.invoiceNumber,
              row.customer,
              row.invoiceDate,
              row.dueDate,
              row.age,
              row.amount,
              row.paid,
              row.remaining,
              row.status,
            ];
        return values.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',');
      })
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = this.isReceiptList() ? 'sale-receipts.csv' : 'invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  confirmExistingOrder(order: any) {
    if (this.processingId()) return;
    this.processingId.set(order.id);
    // Directly confirm the order — no need to re-save first, the backend handles it
    this.api.post<any>(`/api/pos/sales/${order.id}/confirm`, {}).subscribe({
      next: latestOrder => {
        const latestPaid = Number(latestOrder?.paidAmount || 0);
        const latestTotal = Number(latestOrder?.grandTotal || 0);
        if (latestPaid >= latestTotal && latestTotal > 0) {
          this.toast.success(this.t('sales_orders.confirmed_success'));
          this.loadAll();
          this.processingId.set(null);
          return;
        }
        this.toast.success(this.t('sales_orders.confirmed_success'));
        this.loadAll();
        this.processingId.set(null);
      },
      error: err => {
        this.toast.error(err?.error?.message || this.t('sales_orders.confirmed_success'));
        this.processingId.set(null);
      },
    });
  }

  voidOrder(order: any) {
    if (this.processingId()) return;
    const reason =
      window.prompt(
        this.t('sales_orders.void_prompt') || 'Reason for cancel/void (required for audit):'
      ) ?? null;
    if (reason === null) return;
    if (!String(reason).trim()) {
      this.toast.warning('Cancel/void needs a reason for audit history.');
      return;
    }
    this.processingId.set(order.id);
    this.api.put<any>(`/api/pos/sales/${order.id}/void`, { reason }).subscribe({
      next: () => {
        this.toast.success(this.t('sales_orders.voided_success'));
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.message || this.t('sales_orders.void_failed')),
      complete: () => this.processingId.set(null),
    });
  }

  showLockedReason(order: any) {
    const status = String(order?.status || '').toUpperCase();
    if (
      ['PAID', 'CREDIT'].includes(status) ||
      this.remainingAmount(order) > 0 ||
      Number(order?.paidAmount || 0) > 0
    ) {
      this.toast.info(
        'Posted transactions are locked. Use collect payment, refund, credit note, debit note, or cancel/void only when business rules allow it.'
      );
      return;
    }
    if (['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(status)) {
      this.toast.info('Cancelled and refunded transactions stay read-only for audit.');
      return;
    }
    this.toast.info('This transaction is read-only from this list.');
  }

  openOrderInPos(orderId: number) {
    this.router.navigate(['/pos'], { queryParams: { holdId: orderId } });
  }

  openInvoiceActions(order: any) {
    this.actionOrder.set(order);
  }

  closeInvoiceActions() {
    this.actionOrder.set(null);
  }

  deleteOrder(order: any) {
    if (this.processingId()) return;
    const reason = window.prompt('Reason for delete (required for audit):') ?? null;
    if (reason === null) return;
    if (!String(reason).trim()) {
      this.toast.warning('Delete needs a reason for audit history.');
      return;
    }
    this.processingId.set(order.id);
    this.api
      .delete<any>(`/api/pos/sales/${order.id}?reason=${encodeURIComponent(reason)}`)
      .subscribe({
        next: () => {
          this.toast.success('Transaction deleted');
          this.loadAll();
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to delete transaction'),
        complete: () => this.processingId.set(null),
      });
  }

  runInvoiceAction(
    action: 'view' | 'collect' | 'print' | 'edit' | 'confirm' | 'resume' | 'void' | 'delete'
  ) {
    const order = this.actionOrder();
    if (!order) return;
    this.closeInvoiceActions();
    switch (action) {
      case 'view':
        this.isSaleReceiptOrder(order) ? this.viewReceipt(order) : this.viewInvoice(order);
        return;
      case 'collect':
        this.collectPayment(order);
        return;
      case 'print':
        this.printOrder(order);
        return;
      case 'edit':
        this.editInvoice(order);
        return;
      case 'confirm':
        this.confirmExistingOrder(order);
        return;
      case 'resume':
        this.openOrderInPos(order.id);
        return;
      case 'void':
        this.voidOrder(order);
        return;
      case 'delete':
        this.deleteOrder(order);
        return;
    }
  }

  openDeliveryNote(order: any) {
    this.router.navigate(['/delivery-notes'], {
      queryParams: { saleId: order.id, customerId: order.customerId, customer: order.customerName },
    });
  }

  private parseStatusFilter(value: string | null): InvoiceFilter {
    if (
      value === 'DRAFT' ||
      value === 'UNPAID' ||
      value === 'PARTIAL' ||
      value === 'PAID' ||
      value === 'OVERDUE' ||
      value === 'VOID' ||
      value === 'REFUNDED'
    ) {
      return value;
    }
    return 'ALL';
  }

  private parseViewMode(value: string | null): SalesOrdersView {
    return value === 'balance' ? 'BALANCE' : 'LIST';
  }

  private resetPaging() {
    this.currentPage.set(1);
  }

  private applyDefaultDateRange() {
    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() - 30);
    this.dateFrom.set(this.toDateInputValue(from));
    this.dateTo.set(this.toDateInputValue(today));
  }

  private toDateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private isCreditOrder(order: any): boolean {
    return String(order?.status || '').toUpperCase() === 'CREDIT';
  }

  private effectiveDueDate(order: any): string | null {
    if (this.isCreditOrder(order) && order?.creditDueAt) {
      return String(order.creditDueAt);
    }
    return order.deliveryDate || order.orderDate || order.createdAt || null;
  }

  private isPastDue(order: any): boolean {
    const due = this.effectiveDueDate(order);
    return !!due && (Date.parse(due) || 0) < Date.now();
  }

  private isCollectableOrder(order: any): boolean {
    const status = String(order?.status || '').toUpperCase();
    if (['DRAFT', 'HOLD', 'VOID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(status)) {
      return false;
    }
    return this.remainingAmount(order) > 0;
  }

  private isBalanceInvoice(order: any): boolean {
    const state = this.invoiceState(order);
    if (state === 'DRAFT' || state === 'PAID' || state === 'VOID' || state === 'REFUNDED') {
      return false;
    }
    return this.remainingAmount(order) > 0;
  }

  private isSaleReceiptOrder(order: any): boolean {
    const status = String(order?.status || '').toUpperCase();
    const terms = String(order?.paymentTerms || '').toUpperCase();
    const receiptSource = this.isPosOrder(order) || terms === 'CASH';
    if (['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'DRAFT', 'HOLD', 'CREDIT'].includes(status)) {
      return receiptSource && (status === 'REFUNDED' || status === 'PARTIALLY_REFUNDED');
    }
    return receiptSource && this.paidAmount(order) > 0 && this.remainingAmount(order) <= 0;
  }

  private timeValue(value: string | null | undefined) {
    return value ? Date.parse(value) || 0 : 0;
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
