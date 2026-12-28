import { Component, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';
import { ShiftService } from '../services/shift.service';
import { SaleService, Sale } from '../services/sale.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { ManagerApprovalModalComponent } from '../components/manager-approval-modal.component';

interface RefundLineForm {
  saleLineId: number;
  name: string;
  soldQty: number;
  refundedQty: number;
  refundableQty: number;
  unitPrice: number;
  selectedQty: number;
}

@Component({
  selector: 'app-transactions-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent, ManagerApprovalModalComponent],
  styleUrls: ['./transactions-page.component.css'],
  template: `
    <div class="sh-page" [class.sh-payments-page]="isReceivePaymentsView()">
      <!-- ── Hero ─────────────────────────────────────────────── -->
      <div class="sh-hero">
        <div class="sh-hero-top">
          <a routerLink="/pos" class="sh-back">
            <app-icon name="arrow_back" size="0.95rem" ariaHidden="true"></app-icon>
            POS
          </a>
          <div class="sh-hero-title">
            @if (isReceivePaymentsView()) {
              <div class="sh-hero-eyebrow">Sales Workspace</div>
            }
            <app-icon name="receipt_long" size="1.35rem" ariaHidden="true"></app-icon>
            <h1>{{ transactionPageTitle() }}</h1>
          </div>
          <p class="sh-hero-subtitle">{{ transactionPageSubtitle() }}</p>
        </div>
        <div class="sh-hero-bottom">
          @if (isReceivePaymentsView()) {
            <div class="sh-stats sh-payment-stats">
              <div class="sh-stat">
                <span class="sh-stat-val">{{ resultCount() }}</span>
                <span class="sh-stat-lbl">repayments</span>
              </div>
              <div class="sh-stat">
                <span class="sh-stat-val sh-col-total">{{ totalAmount() | number: '1.0-0' }}</span>
                <span class="sh-stat-lbl">total received</span>
              </div>
              <div class="sh-stat">
                <span class="sh-stat-val sh-col-paid">{{ invoicePaymentCount() }}</span>
                <span class="sh-stat-lbl">invoice payments</span>
              </div>
              <div class="sh-stat">
                <span class="sh-stat-val">{{ receiptPaymentCount() }}</span>
                <span class="sh-stat-lbl">sale receipt payments</span>
              </div>
            </div>
          } @else {
            <div class="sh-stats">
              <div class="sh-stat">
                <span class="sh-stat-val">{{ resultCount() }}</span>
                <span class="sh-stat-lbl">{{ t('transactions.filtered_transactions') }}</span>
              </div>
              <div class="sh-stat-sep"></div>
              <div class="sh-stat">
                <span class="sh-stat-val sh-col-total">{{ totalAmount() | number: '1.0-0' }}</span>
                <span class="sh-stat-lbl">{{ t('transactions.total_khr') }}</span>
              </div>
              <div class="sh-stat-sep"></div>
              <div class="sh-stat">
                <span class="sh-stat-val sh-col-paid">{{ totalPaid() | number: '1.0-0' }}</span>
                <span class="sh-stat-lbl">{{ t('transactions.paid_khr') }}</span>
              </div>
              @if (totalBalance() > 0) {
                <div class="sh-stat-sep"></div>
                <div class="sh-stat">
                  <span class="sh-stat-val sh-col-bal">{{ totalBalance() | number: '1.0-0' }}</span>
                  <span class="sh-stat-lbl">{{ t('transactions.balance_khr') }}</span>
                </div>
              }
            </div>
          }
          <button class="sh-refresh" (click)="refresh()" [title]="t('common.refresh')">
            <app-icon name="refresh" size="1.05rem" ariaHidden="true"></app-icon>
          </button>
          @if (isReceivePaymentsView()) {
            <button class="sh-primary-action" type="button" (click)="openCustomersForPayment()">
              <app-icon name="add_card" size="1rem" ariaHidden="true"></app-icon>
              Receive payment
            </button>
          }
        </div>
        @if (isReceivePaymentsView()) {
          <div class="sh-qb-bar" aria-hidden="true">
            <span class="sh-qb-bar-blue"></span>
            <span class="sh-qb-bar-green"></span>
            <span class="sh-qb-bar-orange"></span>
            <span class="sh-qb-bar-gray"></span>
          </div>
        }
      </div>

      @if (isReceivePaymentsView()) {
        <div class="sh-qbo-flow">
          <div class="sh-qbo-flow-step">
            <span class="sh-qbo-dot sh-qbo-dot-invoice"></span>
            <strong>Open invoice</strong>
            <small>Customer still owes money</small>
          </div>
          <div class="sh-qbo-flow-step">
            <span class="sh-qbo-dot sh-qbo-dot-payment"></span>
            <strong>Receive payment</strong>
            <small>Apply cash, bank, card, or KHQR</small>
          </div>
          <div class="sh-qbo-flow-step">
            <span class="sh-qbo-dot sh-qbo-dot-balance"></span>
            <strong>Update balance</strong>
            <small>Customer AR and receipt history stay linked</small>
          </div>
        </div>
      }

      <!-- ── Filters ───────────────────────────────────────────── -->
      <div class="sh-filters" [class.sh-payment-filters]="isReceivePaymentsView()">
        <div class="sh-search-wrap">
          <app-icon name="search" size="1rem" ariaHidden="true" class="sh-search-ico"></app-icon>
          <input
            class="sh-search"
            type="text"
            [placeholder]="
              isReceivePaymentsView()
                ? 'Search ref, invoice, receipt, method, or note'
                : t('transactions.search_placeholder')
            "
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
          />
        </div>
        <div class="sh-date-presets">
          <button
            class="sh-preset-chip"
            [class.sh-preset-on]="datePresetActive('today')"
            (click)="setDatePreset('today')"
          >
            {{ t('transactions.today') }}
          </button>
          <button
            class="sh-preset-chip"
            [class.sh-preset-on]="datePresetActive('week')"
            (click)="setDatePreset('week')"
          >
            {{ t('transactions.this_week') }}
          </button>
          <button
            class="sh-preset-chip"
            [class.sh-preset-on]="datePresetActive('month')"
            (click)="setDatePreset('month')"
          >
            {{ t('transactions.this_month') }}
          </button>
          <button
            class="sh-preset-chip"
            [class.sh-preset-on]="datePresetActive('year')"
            (click)="setDatePreset('year')"
          >
            {{ t('transactions.this_year') }}
          </button>
        </div>
        <div class="sh-dates">
          <input
            class="sh-date-in"
            type="date"
            [ngModel]="dateFrom()"
            (ngModelChange)="dateFrom.set($event || ''); currentPage.set(1); loadTransactions()"
            [title]="t('transactions.from')"
          />
          <span class="sh-date-arrow">→</span>
          <input
            class="sh-date-in"
            type="date"
            [ngModel]="dateTo()"
            (ngModelChange)="dateTo.set($event || ''); currentPage.set(1); loadTransactions()"
            [title]="t('transactions.to')"
          />
        </div>
        @if (!isReceivePaymentsView()) {
          <div class="sh-status-chips">
            @for (s of transactionTypeOptions; track s) {
              <button
                class="sh-chip"
                [class.sh-chip-on]="statusFilter() === s.value"
                (click)="setStatusFilter(s.value)"
              >
                {{ s.label }}
              </button>
            }
          </div>
        }
        <div class="sh-view-row">
          <button
            class="sh-view-btn"
            [class.sh-view-on]="viewMode() === 'list'"
            (click)="viewMode.set('list')"
            [title]="t('transactions.list')"
          >
            <app-icon name="format_list_bulleted" size="1rem" ariaHidden="true"></app-icon>
          </button>
          @if (!isReceivePaymentsView()) {
            <button
              class="sh-view-btn"
              [class.sh-view-on]="viewMode() === 'grid'"
              (click)="viewMode.set('grid')"
              [title]="t('transactions.grid')"
            >
              <app-icon name="view_quilt" size="1rem" ariaHidden="true"></app-icon>
            </button>
          }
          <button
            class="sh-clear"
            (click)="clearFilters()"
            [title]="t('transactions.clear_filters')"
          >
            <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
          </button>
        </div>
      </div>

      <!-- Customer filter notice -->
      @if (hasCustomerFilter()) {
        <div class="sh-customer-notice">
          <app-icon name="person" size="1rem" ariaHidden="true"></app-icon>
          {{ t('transactions.filtered_for_customer') }}
          <strong>{{ customerFilterLabel() || '#' + customerFilterId() }}</strong>
          <button class="sh-notice-clear" (click)="clearFilters()">
            <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
          </button>
        </div>
      }

      <!-- ── Loading ───────────────────────────────────────────── -->
      @if (transactionsLoading()) {
        <div class="sh-loading">
          <div class="sh-spinner"></div>
          <span>{{ t('transactions.loading_title') }}</span>
        </div>
      }

      <!-- ── List View ─────────────────────────────────────────── -->
      @if (!transactionsLoading() && isReceivePaymentsView() && pagedPayments().length > 0) {
        <div class="sh-list sh-payment-list">
          <div class="sh-list-head sh-payment-head">
            <div class="shp-ref">REF</div>
            <div class="shp-date">Date</div>
            <div class="shp-type">Type</div>
            <div class="shp-source">Source</div>
            <div class="shp-method">Method</div>
            <div class="shp-amount">Amount</div>
            <div class="shp-status">Status</div>
            <div class="shp-action">Action</div>
          </div>
          @for (payment of pagedPayments(); track trackByPaymentId($index, payment)) {
            <div class="sh-row sh-payment-row">
              <div class="shp-ref">
                <button
                  type="button"
                  class="sh-link-btn sh-inv-num"
                  (click)="openPaymentSource(payment)"
                >
                  {{ payment.referenceNumber || 'PAY-' + payment.id }}
                </button>
              </div>
              <div class="shp-date sh-date-text">{{ payment.createdAt | date: 'dd MMM yyyy' }}</div>
              <div class="shp-type">
                <span class="sh-type-pill" [ngClass]="paymentTypeClass(payment)">{{
                  paymentTypeLabel(payment)
                }}</span>
              </div>
              <div class="shp-source">
                <button
                  type="button"
                  class="sh-link-btn sh-source-link"
                  (click)="openPaymentSource(payment)"
                >
                  {{ paymentSourceReference(payment) }}
                </button>
              </div>
              <div class="shp-method">
                <span class="sh-method-pill">{{ payment.paymentMethod || '—' }}</span>
              </div>
              <div
                class="shp-amount"
                [ngClass]="paymentAmount(payment) < 0 ? 'sh-col-refund' : 'sh-col-paid'"
              >
                {{ paymentAmount(payment) | number: '1.0-0' }} ៛
              </div>
              <div class="shp-status">
                <span
                  class="sh-badge"
                  [ngClass]="
                    payment.status === 'COMPLETED'
                      ? 'sh-badge-paid'
                      : payment.status === 'VOID'
                        ? 'sh-badge-void'
                        : 'sh-badge-draft'
                  "
                >
                  {{ payment.status }}
                </span>
              </div>
              <div class="shp-action">
                <button
                  class="sh-action-menu-btn"
                  type="button"
                  (click)="openPaymentSource(payment)"
                >
                  View
                </button>
              </div>
            </div>
          }
        </div>
      }

      @if (
        !transactionsLoading() &&
        !isReceivePaymentsView() &&
        filteredSales().length > 0 &&
        viewMode() === 'list'
      ) {
        <div class="sh-list">
          <div class="sh-list-head">
            <div class="shc-inv">Ref #</div>
            <div class="shc-type">Type</div>
            <div class="shc-date">{{ t('common.date') }}</div>
            <div class="shc-cust">{{ t('common.customer') }}</div>
            <div class="shc-num">{{ t('transactions.total') }}</div>
            <div class="shc-num">{{ t('transactions.paid') }}</div>
            <div class="shc-num">{{ t('common.balance') }}</div>
            <div class="shc-status">{{ t('transactions.status') }}</div>
            <div class="shc-act"></div>
          </div>
          @for (sale of pagedSales(); track trackBySaleId($index, sale)) {
            <div class="sh-row">
              <div class="shc-inv">
                <button
                  type="button"
                  class="sh-link-btn sh-inv-trigger sh-inv-num"
                  (click)="openSaleActions(sale)"
                >
                  #{{ sale.invoiceNumber }}
                </button>
              </div>
              <div class="shc-type">
                <span class="sh-type-pill" [ngClass]="transactionTypeClass(sale)">{{
                  transactionTypeLabel(sale)
                }}</span>
              </div>
              <div class="shc-date sh-date-text">{{ sale.createdAt | date: 'dd MMM, HH:mm' }}</div>
              <div class="shc-cust">
                @if (sale.customerId) {
                  <a
                    class="sh-cust-name sh-cust-link"
                    [routerLink]="['/customers', sale.customerId]"
                  >
                    {{ sale.customerName || t('transactions.walk_in') }}
                  </a>
                } @else {
                  <span class="sh-cust-name">{{
                    sale.customerName || t('transactions.walk_in')
                  }}</span>
                }
                <span class="sh-cashier-name">{{
                  sale.cashierName || t('transactions.unknown_cashier')
                }}</span>
              </div>
              <div class="shc-num sh-col-total">{{ sale.grandTotal | number: '1.0-0' }}</div>
              <div class="shc-num sh-col-paid">{{ sale.paidAmount | number: '1.0-0' }}</div>
              <div class="shc-num">
                @if (sale.grandTotal - sale.paidAmount > 0) {
                  <span class="sh-col-bal">
                    {{ sale.grandTotal - sale.paidAmount | number: '1.0-0' }}
                  </span>
                } @else {
                  <span class="sh-zero">—</span>
                }
              </div>
              <div class="shc-status">
                <span class="sh-badge" [ngClass]="badgeClass(saleDisplayStatus(sale))">{{
                  statusLabel(saleDisplayStatus(sale))
                }}</span>
              </div>
              <div class="shc-act sh-row-acts">
                <a
                  class="sh-icon-btn sh-icon-view"
                  [routerLink]="['/invoice', sale.id]"
                  [title]="primaryActionTitle(sale)"
                >
                  <app-icon
                    [name]="primaryActionIcon(sale)"
                    size="0.95rem"
                    ariaHidden="true"
                  ></app-icon>
                </a>
                @if (canRefundSale(sale.status, sale.paidAmount)) {
                  <button
                    class="sh-icon-btn sh-icon-refund"
                    (click)="openRefundModal(sale)"
                    [title]="t('transactions.refund')"
                  >
                    <app-icon name="undo" size="0.95rem" ariaHidden="true"></app-icon>
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- ── Grid View ─────────────────────────────────────────── -->
      @if (
        !transactionsLoading() &&
        !isReceivePaymentsView() &&
        filteredSales().length > 0 &&
        viewMode() === 'grid'
      ) {
        <div class="sh-grid">
          @for (sale of pagedSales(); track trackBySaleId($index, sale)) {
            <div class="sh-card">
              <div class="sh-card-head">
                <div>
                  <button
                    type="button"
                    class="sh-link-btn sh-inv-trigger sh-inv-num"
                    (click)="openSaleActions(sale)"
                  >
                    #{{ sale.invoiceNumber }}
                  </button>
                  <div class="sh-date-text sh-card-date">
                    {{ sale.createdAt | date: 'dd MMM yyyy, HH:mm' }}
                  </div>
                </div>
                <div class="sh-card-status-stack">
                  <span class="sh-type-pill" [ngClass]="transactionTypeClass(sale)">{{
                    transactionTypeLabel(sale)
                  }}</span>
                  <span class="sh-badge" [ngClass]="badgeClass(saleDisplayStatus(sale))">{{
                    statusLabel(saleDisplayStatus(sale))
                  }}</span>
                </div>
              </div>
              <div class="sh-card-cust">
                <app-icon name="person" size="0.85rem" ariaHidden="true"></app-icon>
                @if (sale.customerId) {
                  <a class="sh-cust-link" [routerLink]="['/customers', sale.customerId]">
                    {{ sale.customerName || t('transactions.walk_in_customer') }}
                  </a>
                } @else {
                  <span>{{ sale.customerName || t('transactions.walk_in_customer') }}</span>
                }
              </div>
              <div class="sh-card-amounts">
                <div class="sh-ca-row">
                  <span class="sh-ca-lbl">{{ t('transactions.total') }}</span>
                  <span class="sh-col-total sh-ca-val"
                    >{{ sale.grandTotal | number: '1.0-0' }} ៛</span
                  >
                </div>
                <div class="sh-ca-row">
                  <span class="sh-ca-lbl">{{ t('transactions.paid') }}</span>
                  <span class="sh-col-paid sh-ca-val"
                    >{{ sale.paidAmount | number: '1.0-0' }} ៛</span
                  >
                </div>
                @if (sale.grandTotal - sale.paidAmount > 0) {
                  <div class="sh-ca-row">
                    <span class="sh-ca-lbl">{{ t('common.balance') }}</span>
                    <span class="sh-col-bal sh-ca-val"
                      >{{ sale.grandTotal - sale.paidAmount | number: '1.0-0' }} ៛</span
                    >
                  </div>
                }
              </div>
              <div class="sh-card-foot">
                <button class="sh-card-act sh-ca-view" (click)="openSaleActions(sale)">
                  <app-icon
                    [name]="primaryActionIcon(sale)"
                    size="0.9rem"
                    ariaHidden="true"
                  ></app-icon>
                  {{ t('transactions.actions') }}
                </button>
                @if (canRefundSale(sale.status, sale.paidAmount)) {
                  <button class="sh-card-act sh-ca-refund" (click)="openRefundModal(sale)">
                    <app-icon name="undo" size="0.9rem" ariaHidden="true"></app-icon>
                    {{ t('transactions.refund') }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- ── Empty State ───────────────────────────────────────── -->
      @if (
        !transactionsLoading() &&
        ((isReceivePaymentsView() && filteredPayments().length === 0) ||
          (!isReceivePaymentsView() && filteredSales().length === 0))
      ) {
        <div class="sh-empty">
          <div class="sh-empty-ico">
            <app-icon name="receipt_long" size="2.25rem" ariaHidden="true"></app-icon>
          </div>
          <h3>{{ t('transactions.empty_title') }}</h3>
          <p>
            {{
              hasCustomerFilter()
                ? t('transactions.empty_customer_subtitle')
                : t('transactions.empty_subtitle')
            }}
          </p>
          <button class="sh-empty-btn" (click)="clearFilters()">
            {{ t('transactions.clear_filters') }}
          </button>
        </div>
      }

      <!-- ── Pagination ────────────────────────────────────────── -->
      @if (!transactionsLoading() && totalPages() > 1) {
        <div class="sh-pager">
          <span class="sh-pager-info"
            >{{ pageStart() + 1 }}–{{ pageEnd() }} {{ t('transactions.of') }}
            {{ resultCount() }}</span
          >
          <div class="sh-pager-btns">
            <button
              class="sh-pager-btn"
              [disabled]="currentPage() === 1"
              (click)="goToPreviousPage()"
            >
              <app-icon
                name="keyboard_double_arrow_left"
                size="0.95rem"
                ariaHidden="true"
              ></app-icon>
              {{ t('common.prev') }}
            </button>
            <span class="sh-pager-num">{{ currentPage() }} / {{ totalPages() }}</span>
            <button
              class="sh-pager-btn"
              [disabled]="currentPage() === totalPages()"
              (click)="goToNextPage()"
            >
              {{ t('common.next') }}
              <app-icon
                name="keyboard_double_arrow_right"
                size="0.95rem"
                ariaHidden="true"
              ></app-icon>
            </button>
          </div>
        </div>
      }

      <!-- ── Refund Modal ──────────────────────────────────────── -->
      @if (showRefundModal()) {
        <div class="sh-modal-overlay" (click)="closeRefundModal()">
          <div class="sh-modal" (click)="$event.stopPropagation()">
            <div class="sh-modal-head">
              <div class="sh-modal-title">
                <app-icon name="undo" size="1.1rem" ariaHidden="true"></app-icon>
                {{ t('transactions.refund_sale_title') }} #{{ refundForm().saleId }}
              </div>
              <button class="sh-modal-close" (click)="closeRefundModal()">
                <app-icon name="close" size="1.1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="sh-modal-body">
              @if (requiresShiftForTransactions() && !shiftService.currentShift()) {
                <div class="sh-alert sh-alert-warn">
                  <app-icon name="warning" size="1rem" ariaHidden="true"></app-icon>
                  {{ t('transactions.open_shift_for_refund') }}
                </div>
              }
              @if (refundPreviewLoading()) {
                <div class="sh-modal-loading">
                  <div class="sh-spinner"></div>
                  {{ t('transactions.loading_sale_lines') }}
                </div>
              }
              @if (!refundPreviewLoading() && refundLines().length) {
                <div class="sh-refund-lines">
                  <p class="sh-lines-hint">{{ t('transactions.select_return_quantities') }}</p>
                  @for (line of refundLines(); track line; let i = $index) {
                    <div class="sh-refund-line">
                      <div class="sh-line-info">
                        <span class="sh-line-name">{{ line.name }}</span>
                        <span class="sh-line-meta"
                          >{{ t('transactions.sold') }}: {{ line.soldQty }} ·
                          {{ t('transactions.refunded') }}: {{ line.refundedQty }} ·
                          {{ t('transactions.available') }}: {{ line.refundableQty }}</span
                        >
                      </div>
                      <div class="sh-line-qty">
                        <label class="sh-field-lbl">{{ t('transactions.return_qty') }}</label>
                        <input
                          class="sh-field-in"
                          type="number"
                          min="0"
                          [max]="line.refundableQty"
                          step="0.01"
                          [ngModel]="line.selectedQty"
                          (ngModelChange)="updateRefundLineQty(i, $event)"
                        />
                      </div>
                    </div>
                  }
                </div>
              }
              <div class="sh-refund-fields">
                <div class="sh-field">
                  <label class="sh-field-lbl">{{ t('transactions.amount_khr') }}</label>
                  <input
                    class="sh-field-in"
                    type="number"
                    [ngModel]="refundForm().amount"
                    (ngModelChange)="updateRefund('amount', $event)"
                    [readonly]="selectedRefundLines().length > 0"
                  />
                  @if (selectedRefundLines().length > 0) {
                    <span class="sh-field-hint">{{ t('transactions.calculated_from_lines') }}</span>
                  }
                  @if (refundLines().length > 0 && selectedRefundLines().length === 0) {
                    <span class="sh-field-hint sh-field-warn">{{
                      t('transactions.manual_refund_requires_manager')
                    }}</span>
                  }
                </div>
                <div class="sh-field">
                  <label class="sh-field-lbl">{{ t('transactions.method') }}</label>
                  <select
                    class="sh-field-in"
                    [ngModel]="refundForm().method"
                    (ngModelChange)="updateRefund('method', $event)"
                  >
                    <option ngValue="CASH">{{ paymentMethodLabel('CASH') }}</option>
                    <option ngValue="KHQR">{{ paymentMethodLabel('KHQR') }}</option>
                    <option ngValue="ABA">{{ paymentMethodLabel('ABA') }}</option>
                    <option ngValue="WING">{{ paymentMethodLabel('WING') }}</option>
                    <option ngValue="CARD">{{ paymentMethodLabel('CARD') }}</option>
                    <option ngValue="BANK_TRANSFER">
                      {{ paymentMethodLabel('BANK_TRANSFER') }}
                    </option>
                  </select>
                </div>
                <div class="sh-field">
                  <label class="sh-field-lbl">{{ t('transactions.reason') }}</label>
                  <textarea
                    class="sh-field-in sh-field-ta"
                    rows="3"
                    [ngModel]="refundForm().reason"
                    (ngModelChange)="updateRefund('reason', $event)"
                  ></textarea>
                </div>
                @if (refundRequiresApproval()) {
                  <div class="sh-alert sh-alert-warn">
                    <app-icon name="warning" size="1rem" ariaHidden="true"></app-icon>
                    {{ t('transactions.manager_approval_required') }}
                  </div>
                }
              </div>
              <div class="sh-modal-foot">
                <button class="sh-modal-cancel" (click)="closeRefundModal()">
                  {{ t('common.cancel') }}
                </button>
                <button
                  class="sh-modal-submit"
                  (click)="submitRefund()"
                  [disabled]="refundLoading()"
                >
                  <app-icon name="undo" size="0.95rem" ariaHidden="true"></app-icon>
                  {{
                    refundLoading()
                      ? t('transactions.processing')
                      : t('transactions.process_refund')
                  }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Receipt Preview Modal -->
      @if (receipt()) {
        <div class="sh-modal-overlay" (click)="receipt.set(null)">
          <div class="sh-modal sh-modal-sm" (click)="$event.stopPropagation()">
            <div class="sh-modal-head">
              <div class="sh-modal-title">{{ t('transactions.receipt_preview') }}</div>
              <button class="sh-modal-close" (click)="receipt.set(null)">
                <app-icon name="close" size="1.1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="sh-modal-body">
              <div class="sh-receipt-body">
                <div class="font-semibold">{{ receipt()?.businessName }}</div>
                <div class="mt-2 text-sm">
                  {{ t('transactions.sale_number') }}
                  {{ receipt()?.saleNumber || '#' + receipt()?.saleId }}
                </div>
                <div class="mt-1 text-sm">
                  {{ t('transactions.total') }}:
                  {{ formatReceiptAmount(receipt()?.grandTotal ?? receipt()?.total) }}
                </div>
                @if (receipt()?.customerName && receipt()?.oldBalance !== undefined) {
                  <div class="mt-1 text-sm">
                    Old Balance: {{ formatReceiptAmount(receipt()?.oldBalance) }}
                  </div>
                }
                @if (receipt()?.customerName && receipt()?.totalBalance !== undefined) {
                  <div class="mt-1 text-sm font-semibold">
                    Total Balance: {{ formatReceiptAmount(receipt()?.totalBalance) }}
                  </div>
                }
                <div class="mt-2 text-xs text-slate-500">{{ receipt()?.footer }}</div>
              </div>
            </div>
          </div>
        </div>
      }

      @if (actionSale()) {
        <div class="sh-modal-overlay" (click)="closeSaleActions()">
          <div class="sh-modal sh-modal-sm" (click)="$event.stopPropagation()">
            <div class="sh-modal-head">
              <div class="sh-modal-title">{{ saleActionTitle(actionSale()!) }}</div>
              <button class="sh-modal-close" (click)="closeSaleActions()">
                <app-icon name="close" size="1.1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="sh-modal-body sh-action-list">
              @if (canCollectPayment(actionSale()!)) {
                <button class="sh-action-item" (click)="runSaleAction('collect')">
                  {{ t('sales_orders.action.collect_payment') }}
                </button>
              }
              <button class="sh-action-item" (click)="runSaleAction('invoice')">
                {{ t('transactions.view_receipt') }}
              </button>
              <button class="sh-action-item" (click)="runSaleAction('edit')">
                {{ t('transactions.open_sale_invoice') }}
              </button>
              <button class="sh-action-item" (click)="runSaleAction('pos')">
                {{ t('sales_orders.open_in_pos') }}
              </button>
            </div>
          </div>
        </div>
      }

      <pos-manager-approval-modal
        [open]="showRefundApprovalModal()"
        [title]="t('transactions.manager_approval_title')"
        [subtitle]="t('transactions.manager_approval_subtitle')"
        [confirmLabel]="t('transactions.approve_refund')"
        [noteLabel]="t('transactions.approval_reason')"
        [notePlaceholder]="t('transactions.approval_reason_placeholder')"
        [showVarianceSummary]="false"
        (cancel)="closeRefundApprovalModal()"
        (confirm)="submitApprovedRefund($event)"
      ></pos-manager-approval-modal>
    </div>
  `,
})
export class TransactionsPageComponent {
  shiftService = inject(ShiftService);
  saleService = inject(SaleService);
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  apiBase = (window as any).__env?.apiUrl || 'http://localhost:8080';

  receipt = signal<any>(null);
  actionSale = signal<Sale | null>(null);
  payments = signal<any[]>([]);
  saleId = signal('');
  search = signal('');
  dateFrom = signal('');
  dateTo = signal('');
  viewMode = signal<'list' | 'grid'>('list');
  currentPage = signal(1);
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  statusFilter = signal<string>('ALL');
  pageSize = 15;
  transactionsLoading = signal(false);
  private transactionsSearchTimer: ReturnType<typeof setTimeout> | null = null;
  showRefundModal = signal(false);
  showRefundApprovalModal = signal(false);
  refundLoading = signal(false);
  refundPreviewLoading = signal(false);
  refundForm = signal({ saleId: 0, amount: 0, maxAmount: 0, method: 'CASH', reason: '' });
  refundLines = signal<RefundLineForm[]>([]);
  pendingRefundRequest = signal<any | null>(null);
  businessSettings = signal<any>({ requireShiftForSales: true });

  transactionTypeOptions = [
    { value: 'BALANCE', label: 'Open Balances' },
    { value: 'ALL', label: 'All Sales Activity' },
    { value: 'SALE_RECEIPT', label: 'Sale Receipts' },
    { value: 'SALE_INVOICE', label: 'Sale Invoices' },
    { value: 'REPAYMENT', label: 'Customer Repayments' },
    { value: 'REFUNDED', label: 'Refunds' },
    { value: 'VOID', label: 'Voids' },
    { value: 'HOLD', label: 'Held Sales' },
    { value: 'DRAFT', label: 'Drafts' },
  ];

  constructor() {
    this.applyDefaultDateRange();
    this.route.queryParamMap.subscribe(params => {
      this.search.set(params.get('q') || '');
      if (params.has('from')) this.dateFrom.set(params.get('from') || '');
      if (params.has('to')) this.dateTo.set(params.get('to') || '');
      this.viewMode.set(params.get('view') === 'grid' ? 'grid' : 'list');
      const routeType = String(this.route.snapshot.data?.['transactionType'] || '').toLowerCase();
      const type = String(params.get('type') || routeType || '').toLowerCase();
      this.statusFilter.set('ALL');
      if (type === 'receipt') this.statusFilter.set('SALE_RECEIPT');
      if (type === 'invoice') this.statusFilter.set('SALE_INVOICE');
      if (type === 'refund') this.statusFilter.set('REFUNDED');
      if (type === 'payment' || type === 'repayment') this.statusFilter.set('REPAYMENT');
      if (type === 'balance' || type === 'open') this.statusFilter.set('BALANCE');
      const customerId = Number(params.get('customerId') || 0);
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
    });

    this.loadTransactions();
    this.shiftService.loadCurrent();
    this.loadBusinessSettings();

    effect(
      () => {
        const totalPages = this.totalPages();
        const page = this.currentPage();
        this.viewMode();
        if (page > totalPages) {
          this.currentPage.set(totalPages);
        }
      },
      { allowSignalWrites: true }
    );

    effect(
      () => {
        this.search();
        this.dateFrom();
        this.dateTo();
        this.currentPage.set(1);
        this.scheduleTransactionsReload();
      },
      { allowSignalWrites: true }
    );
  }

  filteredSales = computed(() => {
    const customerId = this.customerFilterId();
    const status = this.statusFilter();
    let sales = this.saleService.sales();
    if (customerId) {
      sales = sales.filter((sale: any) => Number(sale.customerId || 0) === customerId);
    }
    if (status !== 'ALL') {
      sales = sales.filter((sale: any) => this.matchesStatusFilter(sale, status));
    }
    return sales;
  });

  filteredPayments = computed(() => {
    const query = this.search().trim().toLowerCase();
    const customerId = this.customerFilterId();
    return this.payments()
      .filter((payment: any) => Number(payment?.amount || 0) !== 0)
      .filter((payment: any) => !customerId || Number(payment?.customerId || 0) === customerId)
      .filter((payment: any) => {
        if (!query) return true;
        return [
          payment?.referenceNumber,
          payment?.saleDocumentNumber,
          payment?.paymentMethod,
          payment?.status,
          payment?.notes,
        ].some(value =>
          String(value || '')
            .toLowerCase()
            .includes(query)
        );
      });
  });

  pagedSales = computed(() => {
    const page = this.currentPage();
    const start = (page - 1) * this.pageSize;
    return this.filteredSales().slice(start, start + this.pageSize);
  });

  pagedPayments = computed(() => {
    const page = this.currentPage();
    const start = (page - 1) * this.pageSize;
    return this.filteredPayments().slice(start, start + this.pageSize);
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.resultCount() / this.pageSize)));
  pageStart = computed(() => (this.resultCount() ? (this.currentPage() - 1) * this.pageSize : 0));
  pageEnd = computed(() => Math.min(this.pageStart() + this.pageSize, this.resultCount()));
  resultCount = computed(() =>
    this.isReceivePaymentsView() ? this.filteredPayments().length : this.filteredSales().length
  );

  totalAmount = computed(() =>
    this.isReceivePaymentsView()
      ? this.filteredPayments().reduce(
          (s: number, x: any) => s + Math.abs(Number(x.amount || 0)),
          0
        )
      : this.filteredSales().reduce((s: number, x: any) => s + Number(x.grandTotal || 0), 0)
  );
  totalPaid = computed(() =>
    this.isReceivePaymentsView()
      ? this.filteredPayments().reduce(
          (s: number, x: any) => s + Math.max(0, Number(x.amount || 0)),
          0
        )
      : this.filteredSales().reduce((s: number, x: any) => s + Number(x.paidAmount || 0), 0)
  );
  totalBalance = computed(() =>
    this.filteredSales().reduce(
      (s: number, x: any) => s + Math.max(0, Number(x.grandTotal || 0) - Number(x.paidAmount || 0)),
      0
    )
  );
  invoicePaymentCount = computed(
    () =>
      this.filteredPayments().filter((payment: any) =>
        String(payment?.saleDocumentNumber || '')
          .toUpperCase()
          .startsWith('INV-')
      ).length
  );
  receiptPaymentCount = computed(
    () =>
      this.filteredPayments().filter((payment: any) =>
        String(payment?.saleDocumentNumber || '')
          .toUpperCase()
          .startsWith('SR-')
      ).length
  );

  refresh() {
    this.loadTransactions();
  }

  setDatePreset(preset: 'today' | 'week' | 'month' | 'year') {
    const now = new Date();
    const toStr = (d: Date) => d.toISOString().slice(0, 10);
    const todayStr = toStr(now);
    if (preset === 'today') {
      this.dateFrom.set(todayStr);
      this.dateTo.set(todayStr);
    } else if (preset === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      this.dateFrom.set(toStr(start));
      this.dateTo.set(todayStr);
    } else if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      this.dateFrom.set(toStr(start));
      this.dateTo.set(todayStr);
    } else {
      const start = new Date(now.getFullYear(), 0, 1);
      this.dateFrom.set(toStr(start));
      this.dateTo.set(todayStr);
    }
    this.currentPage.set(1);
    this.loadTransactions();
  }

  datePresetActive(preset: 'today' | 'week' | 'month' | 'year'): boolean {
    const from = this.dateFrom();
    const to = this.dateTo();
    if (!from || !to) return false;
    const now = new Date();
    const toStr = (d: Date) => d.toISOString().slice(0, 10);
    const todayStr = toStr(now);
    if (preset === 'today') return from === todayStr && to === todayStr;
    if (preset === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      return from === toStr(start) && to === todayStr;
    }
    if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return from === toStr(start) && to === todayStr;
    }
    // year
    const start = new Date(now.getFullYear(), 0, 1);
    return from === toStr(start) && to === todayStr;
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

  clearFilters() {
    const keepPaymentList = this.isReceivePaymentsView();
    this.clearTransactionsSearchTimer();
    this.search.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.statusFilter.set(keepPaymentList ? 'REPAYMENT' : 'ALL');
    this.customerFilterId.set(null);
    this.customerFilterLabel.set('');
    this.viewMode.set('list');
    this.currentPage.set(1);
    this.loadTransactions();
  }

  hasCustomerFilter() {
    return this.customerFilterId() !== null;
  }
  goToPreviousPage() {
    this.currentPage.update(p => Math.max(1, p - 1));
  }
  goToNextPage() {
    this.currentPage.update(p => Math.min(this.totalPages(), p + 1));
  }
  isReceivePaymentsView() {
    return this.statusFilter() === 'REPAYMENT';
  }
  openCustomersForPayment() {
    this.router.navigate(['/sales-payments/new']);
  }

  setStatusFilter(value: string) {
    this.statusFilter.set(value);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  badgeClass(status: string): string {
    const map: Record<string, string> = {
      PAID: 'sh-badge-paid',
      CREDIT: 'sh-badge-credit',
      PARTIAL: 'sh-badge-partial',
      VOID: 'sh-badge-void',
      REFUNDED: 'sh-badge-refunded',
      PARTIALLY_REFUNDED: 'sh-badge-refunded',
      HOLD: 'sh-badge-hold',
      DRAFT: 'sh-badge-draft',
      UNPAID: 'sh-badge-unpaid',
    };
    return map[status] || 'sh-badge-draft';
  }

  statusLabel(status: string): string {
    const keyMap: Record<string, string> = {
      PAID: 'transactions.status_paid',
      CREDIT: 'transactions.status_credit',
      PARTIAL: 'transactions.status_partial',
      HOLD: 'transactions.status_hold',
      UNPAID: 'transactions.status_unpaid',
      VOID: 'transactions.status_void',
      REFUNDED: 'transactions.status_refunded',
      PARTIALLY_REFUNDED: 'transactions.status_partially_refunded',
      DRAFT: 'transactions.status_draft',
    };
    return this.t(keyMap[status] || 'transactions.status');
  }

  transactionPageTitle(): string {
    const titles: Record<string, string> = {
      BALANCE: 'Open Customer Balances',
      ALL: 'All Sales Activity',
      SALE_RECEIPT: 'Sale Receipts',
      SALE_INVOICE: 'Sale Invoices',
      REPAYMENT: 'Customer Repayments',
      REFUNDED: 'Refunds',
      VOID: 'Voids',
      HOLD: 'Held Sales',
      DRAFT: 'Draft Sales',
    };
    return titles[this.statusFilter()] || 'Sales Activity';
  }

  transactionPageSubtitle(): string {
    const subtitles: Record<string, string> = {
      BALANCE: 'Invoices and opening balances that still need collection.',
      ALL: 'Receipts, invoices, payments, refunds, voids, and drafts in one audit list.',
      SALE_RECEIPT: 'Paid-at-sale receipts. Customer paid immediately, so no balance remains.',
      SALE_INVOICE:
        'Credit or unpaid invoices that create customer balance until payment is collected.',
      REPAYMENT:
        'Customer repayments received against invoices, opening balances, and account balances.',
      REFUNDED: 'Money returned to customers for returned or cancelled sales.',
      VOID: 'Cancelled sale documents kept for audit.',
      HOLD: 'Saved sales not completed yet.',
      DRAFT: 'Draft sale documents before confirmation.',
    };
    return subtitles[this.statusFilter()] || 'Filtered sales documents and payments.';
  }

  saleDisplayStatus(sale: Sale): string {
    const rawStatus = String(sale?.status || '').toUpperCase();
    const grandTotal = Number(sale?.grandTotal || 0);
    const paidAmount = Number(sale?.paidAmount || 0);
    const balance = Math.max(0, grandTotal - paidAmount);

    if (rawStatus === 'VOID') return 'VOID';
    if (rawStatus === 'REFUNDED' || rawStatus === 'PARTIALLY_REFUNDED') return rawStatus;
    if (rawStatus === 'HOLD') return 'HOLD';
    if (rawStatus === 'DRAFT' || rawStatus === 'IN_PROGRESS') return 'DRAFT';
    if (rawStatus === 'CREDIT') return 'CREDIT';
    if (rawStatus === 'PAID' || (grandTotal > 0 && balance <= 0)) return 'PAID';
    if (paidAmount > 0 && balance > 0) return 'PARTIAL';
    if (grandTotal > 0) return 'UNPAID';
    return rawStatus || 'DRAFT';
  }

  transactionType(sale: Sale): string {
    const displayStatus = this.saleDisplayStatus(sale);
    const grandTotal = Number(sale?.grandTotal || 0);
    const paidAmount = Number(sale?.paidAmount || 0);
    const balance = Math.max(0, grandTotal - paidAmount);

    if (displayStatus === 'REFUNDED' || displayStatus === 'PARTIALLY_REFUNDED') return 'REFUND';
    if (displayStatus === 'VOID') return 'VOID';
    if (displayStatus === 'HOLD') return 'HELD_TICKET';
    if (displayStatus === 'DRAFT') return 'DRAFT';
    if (paidAmount > 0 && balance > 0) return 'REPAYMENT';
    if (balance > 0 || displayStatus === 'CREDIT' || displayStatus === 'UNPAID')
      return 'SALE_INVOICE';
    return 'SALE_RECEIPT';
  }

  transactionTypeLabel(sale: Sale): string {
    const labels: Record<string, string> = {
      SALE_RECEIPT: 'Sale Receipt',
      SALE_INVOICE: 'Sale Invoice',
      REPAYMENT: 'Receive Payment',
      REFUND: 'Refund',
      VOID: 'Void',
      HELD_TICKET: 'Held Sale',
      DRAFT: 'Draft Sale',
    };
    return labels[this.transactionType(sale)] || 'Sales Activity';
  }

  transactionTypeClass(sale: Sale): string {
    const classes: Record<string, string> = {
      SALE_RECEIPT: 'sh-type-receipt',
      SALE_INVOICE: 'sh-type-invoice',
      REPAYMENT: 'sh-type-payment',
      REFUND: 'sh-type-refund',
      VOID: 'sh-type-void',
      HELD_TICKET: 'sh-type-hold',
      DRAFT: 'sh-type-draft',
    };
    return classes[this.transactionType(sale)] || 'sh-type-draft';
  }

  canCollectPayment(sale: Sale): boolean {
    const customerId = Number((sale as any)?.customerId || 0);
    const balance = Math.max(0, Number(sale?.grandTotal || 0) - Number(sale?.paidAmount || 0));
    const status = this.saleDisplayStatus(sale);
    return (
      customerId > 0 &&
      balance > 0 &&
      !['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'HOLD'].includes(status)
    );
  }

  matchesStatusFilter(sale: Sale, status: string): boolean {
    const displayStatus = this.saleDisplayStatus(sale);
    const type = this.transactionType(sale);
    if (status === 'BALANCE') {
      const balance = Math.max(0, Number(sale?.grandTotal || 0) - Number(sale?.paidAmount || 0));
      return (
        balance > 0 && !['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'HOLD'].includes(displayStatus)
      );
    }
    if (status === 'SALE_RECEIPT') return type === 'SALE_RECEIPT';
    if (status === 'SALE_INVOICE') return type === 'SALE_INVOICE';
    if (status === 'REPAYMENT') return type === 'REPAYMENT';
    if (status === 'REFUNDED') {
      return displayStatus === 'REFUNDED' || displayStatus === 'PARTIALLY_REFUNDED';
    }
    return displayStatus === status;
  }

  isHoldSale(sale: Sale): boolean {
    return this.saleDisplayStatus(sale) === 'HOLD';
  }

  openSaleActions(sale: Sale) {
    this.actionSale.set(sale);
  }

  closeSaleActions() {
    this.actionSale.set(null);
  }

  saleActionTitle(sale: Sale): string {
    return `#${sale.invoiceNumber}`;
  }

  runSaleAction(action: 'collect' | 'invoice' | 'edit' | 'pos') {
    const sale = this.actionSale();
    if (!sale) return;
    this.closeSaleActions();
    switch (action) {
      case 'collect':
        this.collectPayment(sale);
        return;
      case 'invoice':
        this.router.navigate(['/invoice', sale.id]);
        return;
      case 'edit':
        this.router.navigate(['/sales-orders', sale.id, 'edit']);
        return;
      case 'pos':
        this.router.navigate(['/pos'], { queryParams: { saleId: sale.id } });
        return;
    }
  }

  collectPayment(sale: Sale) {
    const customerId = Number((sale as any)?.customerId || 0);
    if (!this.canCollectPayment(sale) || !customerId) return;
    this.router.navigate(['/customers', customerId], {
      queryParams: {
        collect: 1,
        saleId: sale.id,
      },
    });
  }

  saleRowLink(sale: Sale): any[] {
    return this.isHoldSale(sale) ? ['/pos'] : ['/invoice', sale.id];
  }

  saleRowQueryParams(sale: Sale): Record<string, any> | null {
    return this.isHoldSale(sale) ? { holdId: sale.id } : null;
  }

  primaryActionTitle(sale: Sale): string {
    if (this.isHoldSale(sale)) return this.t('transactions.resume_ticket');
    return this.transactionType(sale) === 'SALE_INVOICE'
      ? this.t('transactions.open_sale_invoice')
      : this.t('transactions.view_receipt');
  }

  primaryActionIcon(sale: Sale): string {
    return this.isHoldSale(sale) ? 'play_arrow' : 'visibility';
  }

  paymentMethodLabel(method: string): string {
    const keyMap: Record<string, string> = {
      CASH: 'common.cash',
      KHQR: 'common.khqr',
      ABA: 'common.aba',
      WING: 'common.wing',
      CARD: 'common.card',
      BANK_TRANSFER: 'common.bank_transfer',
    };
    return this.t(keyMap[method] || 'transactions.method');
  }

  canRefundSale(status: string, paidAmount: number): boolean {
    return ['PAID', 'PARTIALLY_REFUNDED'].includes(status) && Number(paidAmount || 0) > 0;
  }

  requiresShiftForTransactions() {
    return this.businessSettings()?.requireShiftForSales !== false;
  }

  private ensureShiftForTransaction(actionLabel: string) {
    if (!this.requiresShiftForTransactions()) return true;
    if (this.shiftService.currentShift()) return true;
    this.toast.error(
      this.t('transactions.error_open_shift') || `Open a shift before ${actionLabel}`
    );
    return false;
  }

  openRefundModal(sale: Sale) {
    if (!this.canRefundSale(sale.status, sale.paidAmount)) {
      this.toast.error(this.t('transactions.error_cannot_refund'));
      return;
    }
    if (!this.ensureShiftForTransaction('refund')) {
      return;
    }
    this.refundForm.set({
      saleId: sale.id,
      amount: Number(sale.paidAmount || 0),
      maxAmount: Number(sale.paidAmount || 0),
      method: 'CASH',
      reason: '',
    });
    this.refundLines.set([]);
    this.pendingRefundRequest.set(null);
    this.showRefundModal.set(true);
    this.refundPreviewLoading.set(true);
    this.api.get<any>(`/api/pos/sales/${sale.id}/receipt`).subscribe({
      next: receipt => {
        const lines = (receipt?.lines || [])
          .map((line: any) => {
            const soldQty = Number(line.qty || 0);
            const refundedQty = Number(line.refundedQty || 0);
            const refundableQty = Math.max(0, soldQty - refundedQty);
            const lineTotal = Number(line.lineTotal);
            const unitPrice = Number(line.unitPrice || 0);
            const effectiveUnitPrice =
              soldQty > 0 && Number.isFinite(lineTotal) && lineTotal > 0
                ? Number((lineTotal / soldQty).toFixed(2))
                : unitPrice;
            return {
              saleLineId: Number(line.saleLineId || 0),
              name: line.nameKm || line.nameEn || this.t('transactions.item'),
              soldQty,
              refundedQty,
              refundableQty,
              unitPrice: effectiveUnitPrice,
              selectedQty: 0,
            } satisfies RefundLineForm;
          })
          .filter((line: RefundLineForm) => line.saleLineId > 0 && line.refundableQty > 0);
        this.refundLines.set(lines);
      },
      error: () => this.refundLines.set([]),
      complete: () => this.refundPreviewLoading.set(false),
    });
  }

  closeRefundModal() {
    this.showRefundModal.set(false);
    this.refundPreviewLoading.set(false);
    this.refundLines.set([]);
    this.pendingRefundRequest.set(null);
    this.showRefundApprovalModal.set(false);
  }

  updateRefund(field: 'amount' | 'method' | 'reason', value: any) {
    this.refundForm.set({ ...this.refundForm(), [field]: value });
  }

  updateRefundLineQty(index: number, value: any) {
    const lines = [...this.refundLines()];
    const current = lines[index];
    if (!current) return;
    const numeric = Number(value);
    current.selectedQty = Number.isFinite(numeric)
      ? Math.min(Math.max(0, numeric), current.refundableQty)
      : 0;
    this.refundLines.set(lines);
    const calculatedAmount = lines.reduce(
      (sum, line) => sum + line.selectedQty * line.unitPrice,
      0
    );
    this.refundForm.set({ ...this.refundForm(), amount: Number(calculatedAmount.toFixed(2)) });
  }

  selectedRefundLines() {
    return this.refundLines()
      .filter(line => line.selectedQty > 0)
      .map(line => ({ saleLineId: line.saleLineId, quantity: Number(line.selectedQty) }));
  }

  refundRequiresApproval() {
    const payload = this.refundForm();
    const amount = Number(payload.amount || 0);
    const maxAmount = Number(payload.maxAmount || 0);
    const selectedLines = this.selectedRefundLines();
    return (
      selectedLines.length === 0 ||
      String(payload.method || '').toUpperCase() !== 'CASH' ||
      amount >= maxAmount ||
      amount >= 50
    );
  }

  submitRefund() {
    const payload = this.refundForm();
    if (!this.ensureShiftForTransaction('refund')) {
      return;
    }
    if (!payload.saleId) {
      this.toast.error(this.t('transactions.error_invalid_sale'));
      return;
    }
    if (!payload.amount || Number(payload.amount) <= 0) {
      this.toast.error(this.t('transactions.error_enter_refund_amount'));
      return;
    }
    if (!payload.reason?.trim()) {
      this.toast.error(this.t('transactions.error_refund_reason_required'));
      return;
    }
    if (Number(payload.amount) > Number(payload.maxAmount || 0)) {
      this.toast.error(this.t('transactions.error_refund_exceeds_paid'));
      return;
    }

    const requestBody: any = {
      amount: Number(payload.amount),
      method: payload.method,
      reason: payload.reason,
    };
    const selectedLines = this.selectedRefundLines();
    if (selectedLines.length > 0) requestBody.lines = selectedLines;
    if (this.refundRequiresApproval()) {
      this.pendingRefundRequest.set(requestBody);
      this.showRefundApprovalModal.set(true);
      return;
    }
    this.postRefund(requestBody);
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
    });
  }

  submitApprovedRefund(approval: { email: string; password: string; note: string }) {
    const requestBody = this.pendingRefundRequest();
    if (!requestBody) {
      this.toast.error(this.t('transactions.error_refund_request_expired'));
      return;
    }
    this.showRefundApprovalModal.set(false);
    this.postRefund({
      ...requestBody,
      managerEmail: approval.email,
      managerPassword: approval.password,
      approvalReason: approval.note,
      forceApproval: true,
    });
  }

  closeRefundApprovalModal() {
    this.showRefundApprovalModal.set(false);
    this.pendingRefundRequest.set(null);
  }

  private postRefund(requestBody: any) {
    this.refundLoading.set(true);
    this.api.post(`/api/pos/sales/${this.refundForm().saleId}/refund`, requestBody).subscribe({
      next: () => {
        this.toast.success(this.t('transactions.refund_processed'));
        this.closeRefundModal();
        this.saleService.loadAll();
      },
      error: err =>
        this.toast.error(err.error?.message || this.t('transactions.error_failed_refund')),
      complete: () => this.refundLoading.set(false),
    });
  }

  loadReceipt() {
    const id = this.saleId();
    if (!id) return;
    fetch(`/api/pos/sales/${id}/receipt`)
      .then(r => r.json())
      .then(res => this.receipt.set(res));
  }

  formatReceiptAmount(value: unknown): string {
    const amount = Number(value);
    if (!Number.isFinite(amount)) {
      return '0';
    }
    return amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  trackBySaleId(index: number, sale: Sale): any {
    return sale.id;
  }
  trackByPaymentId(index: number, payment: any): any {
    return payment?.id || index;
  }

  paymentAmount(payment: any): number {
    const amount = Number(payment?.amount || 0);
    return Number.isFinite(amount) ? amount : 0;
  }

  paymentTypeLabel(payment: any): string {
    if (this.paymentAmount(payment) < 0) return 'Refund';
    const source = String(payment?.saleDocumentNumber || '').toUpperCase();
    if (source.startsWith('SR-')) return 'Sale receipt';
    if (source.startsWith('INV-')) return 'Invoice payment';
    return 'Balance payment';
  }

  paymentTypeClass(payment: any): string {
    const type = this.paymentTypeLabel(payment);
    if (type === 'Refund') return 'sh-type-refund';
    if (type === 'Sale receipt') return 'sh-type-receipt';
    if (type === 'Invoice payment') return 'sh-type-payment';
    return 'sh-type-invoice';
  }

  paymentSourceReference(payment: any): string {
    return payment?.saleDocumentNumber || payment?.referenceNumber || '—';
  }

  openPaymentSource(payment: any) {
    const saleId = Number(payment?.saleId || 0);
    if (saleId > 0) {
      const source = String(payment?.saleDocumentNumber || '').toUpperCase();
      this.router.navigate([source.startsWith('SR-') ? '/sales-receipts' : '/invoice', saleId]);
      return;
    }
    const customerId = Number(payment?.customerId || 0);
    if (customerId > 0) {
      this.router.navigate(['/customers', customerId]);
    }
  }

  loadTransactions() {
    this.clearTransactionsSearchTimer();
    this.transactionsLoading.set(true);
    const filters: { query?: string; dateFrom?: string; dateTo?: string } = {};
    const query = this.search().trim();
    if (query) filters.query = query;
    const from = this.dateFrom();
    if (from) {
      const s = new Date(from);
      s.setHours(0, 0, 0, 0);
      filters.dateFrom = s.toISOString();
    }
    const to = this.dateTo();
    if (to) {
      const e = new Date(to);
      e.setHours(23, 59, 59, 999);
      filters.dateTo = e.toISOString();
    }
    if (this.isReceivePaymentsView()) {
      this.loadPayments(filters);
      return;
    }
    this.saleService.searchSales(filters).subscribe({
      next: (sales: any) => {
        const c = Array.isArray(sales) ? sales : sales?.content || [];
        this.saleService.sales.set(c);
      },
      error: () => this.saleService.sales.set([]),
      complete: () => this.transactionsLoading.set(false),
    });
  }

  private loadPayments(filters: { query?: string; dateFrom?: string; dateTo?: string }) {
    const params = new URLSearchParams();
    if (filters.dateFrom) params.set('from', filters.dateFrom);
    if (filters.dateTo) params.set('to', filters.dateTo);
    this.api
      .get<any>(`/api/payments${params.toString() ? `?${params.toString()}` : ''}`)
      .subscribe({
        next: res => this.payments.set(res?.payments || []),
        error: () => this.payments.set([]),
        complete: () => this.transactionsLoading.set(false),
      });
  }

  private scheduleTransactionsReload() {
    this.clearTransactionsSearchTimer();
    this.transactionsSearchTimer = setTimeout(() => {
      this.transactionsSearchTimer = null;
      this.loadTransactions();
    }, 250);
  }

  private clearTransactionsSearchTimer() {
    if (this.transactionsSearchTimer) {
      clearTimeout(this.transactionsSearchTimer);
      this.transactionsSearchTimer = null;
    }
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
