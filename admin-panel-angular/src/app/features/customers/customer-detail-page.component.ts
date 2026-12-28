import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from '../settings/settings-data.service';
import { formatCurrency } from '../../core/utils/currency.util';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ManagerApprovalModalComponent } from '../../pos/components/manager-approval-modal.component';

type CustomerDetailTab =
  | 'OVERVIEW'
  | 'RECEIPTS'
  | 'INVOICES'
  | 'OPEN_BALANCE'
  | 'PAYMENTS'
  | 'REFUNDS'
  | 'ADJUSTMENTS'
  | 'LEDGER'
  | 'NOTES';

interface RepaymentForm {
  amount: number;
  paymentMethod: string;
  notes: string;
  saleId?: number | null;
  maxAmount?: number | null;
}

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
  selector: 'app-customer-detail-page',
  imports: [
    NgClass,
    FormsModule,
    RouterLink,
    IconComponent,
    ManagerApprovalModalComponent,
    DecimalPipe,
  ],
  template: `
    <div class="pos-page customer-detail-page animate-slideUp" (click)="closeActionMenu()">
      <!-- ── Page Header ────────────────────────────────────── -->
      <div class="pos-section customer-detail-header">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-start gap-4">
            <!-- Avatar ring -->
            <div
              class="customer-avatar flex h-14 w-14 shrink-0 items-center justify-center text-xl font-bold"
              [ngClass]="customerAvatarClass()"
            >
              {{ customerInitials() }}
            </div>
            <div>
              <div class="pos-label">
                <app-icon name="person" size="1.1rem" ariaHidden="true"></app-icon>
                {{ t('customers.detail.label') }}
              </div>
              <div class="pos-heading flex items-center gap-2">
                {{ customerName() }}
                <span class="pos-tag text-xs" [ngClass]="customerStatusClass()">{{
                  customerStatusLabel()
                }}</span>
                @if (customer()?.type) {
                  <span class="pos-tag bg-slate-100 text-slate-600 border-slate-200 text-xs">{{
                    customer()?.type
                  }}</span>
                }
              </div>
              <div class="pos-subtitle mt-0.5">
                {{ customer()?.code }}
                @if (customer()?.phone) {
                  <span> · {{ customer()?.phone }}</span>
                }
                @if (customer()?.email) {
                  <span> · {{ customer()?.email }}</span>
                }
              </div>
            </div>
          </div>

          <div class="customer-header-actions">
            <a class="pos-secondary-button" routerLink="/customers">
              <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
              {{ t('customers.actions.back_to_list') }}
            </a>
            <button class="pos-secondary-button" (click)="openEditModal()">
              <app-icon name="edit" size="1rem" ariaHidden="true"></app-icon> {{ t('common.edit') }}
            </button>
            <button
              class="pos-secondary-button"
              (click)="openRepaymentModal()"
              [disabled]="outstanding() <= 0"
            >
              <app-icon name="add_card" size="1rem" ariaHidden="true"></app-icon>
              {{ t('customers.actions.collect_payment') }}
            </button>
            <button class="pos-button customer-primary-action" (click)="viewInPos()">
              <app-icon name="point_of_sale" size="1rem" ariaHidden="true"></app-icon>
              {{ t('customers.actions.new_sale') }}
            </button>
            <button
              class="pos-secondary-button customer-header-secondary"
              (click)="openOpeningBalanceModal()"
              [disabled]="hasOpeningBalanceHistory()"
              [title]="
                hasOpeningBalanceHistory() ? t('customers.opening_balance.already_exists') : ''
              "
            >
              <app-icon name="account_balance" size="1rem" ariaHidden="true"></app-icon>
              {{ t('customers.actions.add_opening_balance') }}
            </button>
            <button
              class="pos-secondary-button customer-header-secondary"
              (click)="openAdjustmentModal('CREDIT_NOTE')"
            >
              <app-icon name="remove_circle_outline" size="1rem" ariaHidden="true"></app-icon>
              {{ t('customers.actions.credit_note') }}
            </button>
            <button
              class="pos-secondary-button customer-header-secondary"
              (click)="openAdjustmentModal('DEBIT_NOTE')"
            >
              <app-icon name="add_circle_outline" size="1rem" ariaHidden="true"></app-icon>
              {{ t('customers.actions.debit_note') }}
            </button>
            <button class="pos-secondary-button customer-header-secondary" (click)="reload()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            </button>
            <div class="relative">
              <button
                class="pos-secondary-button customer-header-more"
                (click)="toggleHeaderMenu(); $event.stopPropagation()"
              >
                <app-icon name="more_vert" size="1rem" ariaHidden="true"></app-icon> Balance Actions
              </button>
              @if (headerMenuOpen()) {
                <div class="customer-header-menu" (click)="$event.stopPropagation()">
                  <button
                    class="customer-header-menu-item"
                    (click)="openOpeningBalanceModal(); closeHeaderMenu()"
                    [disabled]="hasOpeningBalanceHistory()"
                  >
                    <app-icon name="account_balance" size="1rem" ariaHidden="true"></app-icon>
                    <span
                      ><strong>Opening Balance</strong
                      ><small>Old debt before this system</small></span
                    >
                  </button>
                  <button
                    class="customer-header-menu-item"
                    (click)="openAdjustmentModal('CREDIT_NOTE'); closeHeaderMenu()"
                  >
                    <app-icon name="remove_circle_outline" size="1rem" ariaHidden="true"></app-icon>
                    <span
                      ><strong>Credit Note</strong><small>Reduce what customer owes</small></span
                    >
                  </button>
                  <button
                    class="customer-header-menu-item"
                    (click)="openAdjustmentModal('DEBIT_NOTE'); closeHeaderMenu()"
                  >
                    <app-icon name="add_circle_outline" size="1rem" ariaHidden="true"></app-icon>
                    <span><strong>Debit Note</strong><small>Add extra amount owed</small></span>
                  </button>
                  <button class="customer-header-menu-item" (click)="reload(); closeHeaderMenu()">
                    <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
                    {{ t('common.refresh') }}
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- ── Financial Summary Row ──────────────────────────── -->
      <div class="customer-summary-strip grid gap-0 sm:grid-cols-2 xl:grid-cols-4">
        <!-- Outstanding -->
        <section
          class="customer-summary-panel cursor-pointer transition-colors"
          (click)="activeTab.set('OPEN_BALANCE')"
        >
          <div class="pos-label">{{ t('customers.detail.outstanding_balance') }}</div>
          <div
            class="mt-1 text-3xl font-bold"
            [ngClass]="outstanding() > 0 ? 'text-amber-700' : 'text-emerald-700'"
          >
            {{ formatCurrency(outstanding()) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">{{ outstandingStatusLabel() }}</div>
          <!-- Credit utilization bar -->
          @if (creditLimit() > 0) {
            <div class="mt-3">
              <div class="mb-1 flex justify-between text-[11px] text-slate-500">
                <span>{{ t('customers.detail.credit_used') }}</span>
                <span>{{ creditUtilizationPct() | number: '1.0-0' }}%</span>
              </div>
              <div class="h-1.5 w-full rounded-full bg-slate-100">
                <div
                  class="h-1.5 rounded-full transition-all"
                  [style.width.%]="creditUtilizationPct()"
                  [ngClass]="
                    creditUtilizationPct() >= 90
                      ? 'bg-rose-500'
                      : creditUtilizationPct() >= 70
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  "
                ></div>
              </div>
              <div class="mt-1 text-[10px] text-slate-400">
                {{ formatCurrency(outstanding()) }} / {{ formatCurrency(creditLimit()) }}
                {{ t('customers.detail.limit') }}
              </div>
            </div>
          }
        </section>

        <!-- Total Sales -->
        <section
          class="customer-summary-panel cursor-pointer transition-colors"
          (click)="activeTab.set('RECEIPTS')"
        >
          <div class="pos-label">{{ t('customers.detail.total_sales') }}</div>
          <div class="mt-1 text-3xl font-bold text-slate-800">
            {{ formatCurrency(totalSales()) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ invoices().length }} {{ t('customers.detail.sales_count') }}
          </div>
        </section>

        <!-- Total Paid -->
        <section class="customer-summary-panel">
          <div class="pos-label">{{ t('customers.detail.collected_total') }}</div>
          <div class="mt-1 text-3xl font-bold text-emerald-700">
            {{ formatCurrency(totalPaid()) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ payments().length }} {{ t('customers.detail.payment_records') }}
          </div>
        </section>

        <!-- Credit Limit -->
        <section class="customer-summary-panel">
          <div class="pos-label">{{ t('customers.detail.credit_available') }}</div>
          <div class="mt-1 text-3xl font-bold text-slate-700">
            {{ creditLimit() > 0 ? formatCurrency(creditAvailable()) : '—' }}
          </div>
          @if (creditLimit() > 0) {
            <div class="mt-1 text-xs text-slate-500">
              {{ t('customers.detail.limit') }} {{ formatCurrency(creditLimit()) }}
              @if (customer()?.paymentTerms) {
                <span> · {{ customer()?.paymentTerms }}</span>
              }
            </div>
          }
          @if (creditLimit() <= 0) {
            <div class="mt-1 text-xs text-slate-400">
              {{ t('customers.detail.no_credit_limit') }}
            </div>
          }
        </section>
      </div>

      <!-- ── Tabs ───────────────────────────────────────────── -->
      <div class="pos-section customer-tabs-section">
        <div class="customer-tab-shell">
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'OVERVIEW'"
            (click)="activeTab.set('OVERVIEW')"
          >
            Overview
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'RECEIPTS'"
            (click)="activeTab.set('RECEIPTS')"
          >
            Sales Receipts<span class="customer-tab-count">{{ salesReceipts().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'INVOICES'"
            (click)="activeTab.set('INVOICES')"
          >
            Invoices<span class="customer-tab-count">{{ customerInvoices().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'OPEN_BALANCE'"
            (click)="activeTab.set('OPEN_BALANCE')"
          >
            Open Balance<span class="customer-tab-count">{{ balanceDocuments().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'PAYMENTS'"
            (click)="activeTab.set('PAYMENTS')"
          >
            Payments<span class="customer-tab-count">{{ filteredPayments().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'REFUNDS'"
            (click)="activeTab.set('REFUNDS')"
          >
            Refunds<span class="customer-tab-count">{{ refundRows().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'ADJUSTMENTS'"
            (click)="activeTab.set('ADJUSTMENTS')"
          >
            Adjustments<span class="customer-tab-count">{{ adjustmentRows().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'LEDGER'"
            (click)="activeTab.set('LEDGER')"
          >
            Account History<span class="customer-tab-count">{{ ledgerRows().length }}</span>
          </button>
          <button
            class="customer-tab-button"
            [class.customer-tab-button-active]="activeTab() === 'NOTES'"
            (click)="activeTab.set('NOTES')"
          >
            Notes
          </button>
        </div>
      </div>

      <!-- ── OVERVIEW ───────────────────────────────────────── -->
      @if (activeTab() === 'OVERVIEW') {
        <div class="customer-overview-grid grid gap-4 xl:grid-cols-[1fr_1fr]">
          <!-- Contact Details -->
          <section class="pos-section">
            <div class="pos-label">{{ t('customers.detail.contact_information') }}</div>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div class="customer-info-card">
                <div class="info-label">{{ t('customers.detail.phone') }}</div>
                <div class="info-value">{{ customer()?.phone || '—' }}</div>
              </div>
              <div class="customer-info-card">
                <div class="info-label">{{ t('customers.detail.email') }}</div>
                <div class="info-value">{{ customer()?.email || '—' }}</div>
              </div>
              @if (customer()?.contactPerson) {
                <div class="customer-info-card">
                  <div class="info-label">{{ t('customers.detail.contact_person') }}</div>
                  <div class="info-value">{{ customer()?.contactPerson }}</div>
                </div>
              }
              @if (customer()?.taxNumber) {
                <div class="customer-info-card">
                  <div class="info-label">{{ t('customers.detail.tax_number') }}</div>
                  <div class="info-value font-mono">{{ customer()?.taxNumber }}</div>
                </div>
              }
              @if (customer()?.address) {
                <div class="customer-info-card sm:col-span-2">
                  <div class="info-label">{{ t('customers.detail.address') }}</div>
                  <div class="info-value">{{ customer()?.address }}</div>
                </div>
              }
              @if (customer()?.paymentTerms) {
                <div class="customer-info-card">
                  <div class="info-label">{{ t('customers.detail.payment_terms') }}</div>
                  <div class="info-value">{{ customer()?.paymentTerms }}</div>
                </div>
              }
              <div class="customer-info-card">
                <div class="info-label">{{ t('customers.detail.type') }}</div>
                <div class="info-value">{{ customer()?.type || 'RETAIL' }}</div>
              </div>
            </div>
            @if (customer()?.notes) {
              <div
                class="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
              >
                <div class="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {{ t('customers.detail.notes') }}
                </div>
                {{ customer()?.notes }}
              </div>
            }
          </section>
          <!-- Aging Snapshot -->
          <section class="pos-section">
            <div class="pos-label">{{ t('customers.detail.receivable_aging') }}</div>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div class="customer-metric-card border-l-4 border-l-emerald-400">
                <div class="info-label">{{ t('customers.detail.aging.current') }}</div>
                <div class="mt-1 text-xl font-bold text-slate-900">
                  {{ formatCurrency(agingAmount('Current')) }}
                </div>
              </div>
              <div class="customer-metric-card border-l-4 border-l-amber-400">
                <div class="info-label">{{ t('customers.detail.aging.1_30') }}</div>
                <div class="mt-1 text-xl font-bold text-amber-700">
                  {{ formatCurrency(agingAmount('1-30')) }}
                </div>
              </div>
              <div class="customer-metric-card border-l-4 border-l-orange-400">
                <div class="info-label">{{ t('customers.detail.aging.31_60') }}</div>
                <div class="mt-1 text-xl font-bold text-orange-700">
                  {{ formatCurrency(agingAmount('31-60')) }}
                </div>
              </div>
              <div class="customer-metric-card border-l-4 border-l-rose-500">
                <div class="info-label">{{ t('customers.detail.aging.61_plus') }}</div>
                <div class="mt-1 text-xl font-bold text-rose-700">
                  {{ formatCurrency(agingAmount('61+')) }}
                </div>
              </div>
            </div>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div class="customer-flow-card">
                <div class="info-label">{{ t('customers.detail.average_sale') }}</div>
                <div class="mt-1 text-lg font-semibold text-slate-800">
                  {{ formatCurrency(averageSale()) }}
                </div>
                <div class="text-xs text-slate-400">
                  {{ invoices().length }} {{ t('customers.detail.sales_count') }}
                </div>
              </div>
              <div class="customer-flow-card">
                <div class="info-label">{{ t('customers.detail.last_payment') }}</div>
                <div class="mt-1 text-lg font-semibold text-slate-800">
                  {{ lastPaymentAmount() }}
                </div>
                <div class="text-xs text-slate-400">{{ lastPaymentDate() }}</div>
              </div>
            </div>
          </section>
        </div>
      }

      <!-- ── SALES RECEIPTS ─────────────────────────────────── -->
      @if (activeTab() === 'RECEIPTS') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="receipt_long" size="1.1rem" ariaHidden="true"></app-icon> Sales
                Receipts
              </div>
              <div class="text-lg font-semibold text-slate-900">
                Paid sales where cash came in at sale time
              </div>
              <div class="mt-1 text-sm text-slate-500">
                These are completed sales. They normally do not remain in customer balance.
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="pos-secondary-button" (click)="openCustomerSalesOrders()">
                {{ t('customers.detail.sales_orders.all') }}
              </button>
            </div>
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            <span class="pos-pill pos-pill-success text-[11px]">Paid immediately</span>
            <span class="pos-pill pos-pill-muted text-[11px]">Print anytime</span>
            <span class="pos-pill pos-pill-warning text-[11px]">Refund to correct</span>
            <span class="pos-pill pos-pill-muted text-[11px]">Edit from Options</span>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <input
              class="pos-input flex-1"
              placeholder="Search by #, status..."
              [ngModel]="invoiceQuery()"
              (ngModelChange)="updateInvoiceQuery($event)"
            />
            <div class="pos-tag">{{ salesReceipts().length }} receipts</div>
          </div>
          <div class="mt-4 customer-table-shell overflow-visible">
            <div
              class="grid grid-cols-[120px_1fr_1fr_1fr_1fr_1fr_80px] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>Receipt</div>
              <div>Status</div>
              <div>Date</div>
              <div class="text-right">{{ t('customers.detail.sales_orders.table.total') }}</div>
              <div class="text-right">{{ t('customers.detail.sales_orders.table.paid') }}</div>
              <div class="text-right">{{ t('customers.detail.sales_orders.table.balance') }}</div>
              <div class="text-right">Action</div>
            </div>
            <div class="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
              @for (sale of pagedInvoices(); track sale) {
                <div
                  class="grid grid-cols-[120px_1fr_1fr_1fr_1fr_1fr_80px] items-center gap-2 px-4 py-3 transition-colors hover:bg-slate-50"
                >
                  <div class="font-mono text-sm font-bold text-slate-700">
                    {{ saleDocumentNumber(sale) }}
                  </div>
                  <div>
                    <span class="pos-pill" [ngClass]="saleStatusClass(sale.status)">{{
                      sale.status
                    }}</span>
                  </div>
                  <div class="text-xs text-slate-500">{{ formatDate(sale.createdAt) }}</div>
                  <div class="text-right text-sm font-semibold text-slate-700">
                    {{ formatCurrency(sale.grandTotal) }}
                  </div>
                  <div class="text-right text-sm text-emerald-700">
                    {{ formatCurrency(sale.paidAmount) }}
                  </div>
                  <div
                    class="text-right text-sm font-bold"
                    [ngClass]="saleBalance(sale) > 0 ? 'text-amber-700' : 'text-emerald-600'"
                  >
                    {{ saleBalance(sale) > 0 ? formatCurrency(saleBalance(sale)) : '✓ Settled' }}
                  </div>
                  <div class="relative">
                    <button
                      class="h-8 w-8 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 flex items-center justify-center"
                      (click)="toggleActionMenu($event, sale.saleId); $event.stopPropagation()"
                    >
                      ⋯
                    </button>
                    @if (actionMenuOpen() === sale.saleId) {
                      <div
                        class="fixed z-[90] min-w-[180px] -translate-y-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                        [style.top.px]="actionMenuPosition()?.top"
                        [style.left.px]="actionMenuPosition()?.left"
                        (click)="$event.stopPropagation()"
                      >
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          (click)="openInvoicePdf(sale)"
                        >
                          <app-icon
                            name="picture_as_pdf"
                            size="0.9rem"
                            ariaHidden="true"
                          ></app-icon>
                          A4 Receipt
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          (click)="openInvoicePdf(sale, true)"
                        >
                          <app-icon name="print" size="0.9rem" ariaHidden="true"></app-icon> Thermal
                          Print
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          (click)="openReceiptModal(sale)"
                        >
                          <app-icon name="receipt" size="0.9rem" ariaHidden="true"></app-icon>
                          Preview Receipt
                        </button>
                        <div class="my-1 border-t border-slate-100"></div>
                        @if (sale.status === 'CREDIT') {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50"
                            (click)="openRepaymentForSale(sale)"
                          >
                            <app-icon name="add_card" size="0.9rem" ariaHidden="true"></app-icon>
                            Collect Repayment
                          </button>
                        }
                        @if (canRefundSale(sale.status, sale.paidAmount)) {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-amber-700 hover:bg-amber-50"
                            (click)="openRefundModal(sale)"
                          >
                            <app-icon name="undo" size="0.9rem" ariaHidden="true"></app-icon> Issue
                            Refund
                          </button>
                        }
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          (click)="editSale(sale)"
                        >
                          <app-icon name="edit" size="0.9rem" ariaHidden="true"></app-icon> Edit
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                          (click)="voidSale(sale.saleId)"
                        >
                          <app-icon name="cancel" size="0.9rem" ariaHidden="true"></app-icon>
                          Cancel/Void
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                          type="button"
                          (click)="deleteSale(sale)"
                        >
                          <app-icon name="delete" size="0.9rem" ariaHidden="true"></app-icon> Delete
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!salesReceipts().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  No paid sales receipts for this customer.
                </div>
              }
            </div>
          </div>
          @if (salesReceipts().length > invoicePageSize) {
            <div class="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span
                >{{ t('common.page') }} {{ invoicePage() + 1 }} {{ t('common.of') }}
                {{ Math.max(1, invoiceTotalPages()) }}</span
              >
              <div class="flex gap-2">
                <button
                  class="pos-secondary-button"
                  (click)="previousInvoicePage()"
                  [disabled]="invoicePage() === 0"
                >
                  ←
                </button>
                <button
                  class="pos-secondary-button"
                  (click)="nextInvoicePage()"
                  [disabled]="invoicePage() + 1 >= invoiceTotalPages()"
                >
                  →
                </button>
              </div>
            </div>
          }
        </section>
      }

      <!-- ── INVOICES ───────────────────────────────────────── -->
      @if (activeTab() === 'INVOICES') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="receipt_long" size="1.1rem" ariaHidden="true"></app-icon> Invoices
              </div>
              <div class="text-lg font-semibold text-slate-900">
                Bills the customer needs to pay
              </div>
              <div class="mt-1 text-sm text-slate-500">
                Invoices increase customer balance until payment is collected.
              </div>
            </div>
            <div class="pos-tag bg-amber-100 text-amber-700 border-amber-200 text-sm font-bold">
              {{ customerInvoices().length }} invoices
            </div>
          </div>
          <div class="mt-4 customer-table-shell overflow-hidden">
            <div
              class="grid grid-cols-[130px_130px_130px_110px_120px_minmax(120px,1fr)_minmax(120px,1fr)_280px] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>Invoice #</div>
              <div>Invoice Date</div>
              <div>Due Date</div>
              <div>Age</div>
              <div>Status</div>
              <div class="text-right">Remaining</div>
              <div class="text-right">Amount</div>
              <div class="text-right">Action</div>
            </div>
            <div class="divide-y divide-slate-100">
              @for (sale of customerInvoices(); track sale) {
                <div
                  class="grid grid-cols-[130px_130px_130px_110px_120px_minmax(120px,1fr)_minmax(120px,1fr)_280px] items-center gap-2 px-4 py-3"
                >
                  <div class="font-mono text-sm font-bold text-slate-700">
                    {{ saleDocumentNumber(sale) }}
                  </div>
                  <div class="text-xs text-slate-500">{{ formatDateOnly(sale.createdAt) }}</div>
                  <div class="text-xs font-semibold" [ngClass]="invoiceDueClass(sale)">
                    {{ formatDateOnly(invoiceDueDate(sale)) }}
                  </div>
                  <div>
                    <span class="pos-pill text-[10px]" [ngClass]="invoiceAgeClass(sale)">{{
                      invoiceAgeText(sale)
                    }}</span>
                  </div>
                  <div>
                    <span class="pos-pill" [ngClass]="saleStatusClass(sale.status)">{{
                      invoiceBusinessStatus(sale)
                    }}</span>
                  </div>
                  <div
                    class="text-right text-sm font-bold"
                    [ngClass]="saleBalance(sale) > 0 ? 'text-amber-700' : 'text-emerald-600'"
                  >
                    {{ saleBalance(sale) > 0 ? formatCurrency(saleBalance(sale)) : 'Settled' }}
                  </div>
                  <div class="text-right text-sm font-semibold text-slate-700">
                    {{ formatCurrency(sale.grandTotal) }}
                  </div>
                  <div class="relative flex justify-end">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                      (click)="toggleActionMenu($event, sale.saleId); $event.stopPropagation()"
                    >
                      Options
                    </button>
                    @if (actionMenuOpen() === sale.saleId) {
                      <div
                        class="fixed z-[90] min-w-[190px] -translate-y-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                        [style.top.px]="actionMenuPosition()?.top"
                        [style.left.px]="actionMenuPosition()?.left"
                        (click)="$event.stopPropagation()"
                      >
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          (click)="openInvoicePdf(sale)"
                        >
                          <app-icon name="visibility" size="0.9rem" ariaHidden="true"></app-icon>
                          View
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          (click)="editSale(sale)"
                        >
                          <app-icon name="edit" size="0.9rem" ariaHidden="true"></app-icon> Edit
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50"
                          (click)="openRepaymentForSale(sale)"
                        >
                          <app-icon name="add_card" size="0.9rem" ariaHidden="true"></app-icon>
                          Collect
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-amber-700 hover:bg-amber-50"
                          (click)="openRefundModal(sale)"
                        >
                          <app-icon name="undo" size="0.9rem" ariaHidden="true"></app-icon> Refund
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                          (click)="voidSale(sale.saleId)"
                        >
                          <app-icon name="cancel" size="0.9rem" ariaHidden="true"></app-icon>
                          Cancel/Void
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                          (click)="deleteSale(sale)"
                        >
                          <app-icon name="delete" size="0.9rem" ariaHidden="true"></app-icon> Delete
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!customerInvoices().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  No unpaid or credit invoices for this customer.
                </div>
              }
            </div>
          </div>
          <div class="customer-rule-note mt-3">
            <strong>Business rule:</strong> use Options to view, edit, collect, refund, cancel, or
            delete invoice transactions. Delete is kept as an auditable cancellation so reports and
            balances stay traceable.
          </div>
        </section>
      }

      <!-- ── BALANCE DOCUMENTS ──────────────────────────────── -->
      @if (activeTab() === 'OPEN_BALANCE') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="pending_actions" size="1.1rem" ariaHidden="true"></app-icon> Open
                Balance
              </div>
              <div class="text-lg font-semibold text-slate-900">
                What this customer still owes today
              </div>
              <div class="mt-1 text-sm text-slate-500">
                Use this page for collection and balance corrections.
              </div>
            </div>
            <div class="pos-tag bg-amber-100 text-amber-700 border-amber-200 text-sm font-bold">
              {{ t('customers.detail.receivables.total') }}: {{ formatCurrency(outstanding()) }}
            </div>
          </div>
          <div class="customer-business-actions">
            <button
              type="button"
              class="customer-business-action customer-business-action-primary"
              (click)="openRepaymentModal()"
              [disabled]="outstanding() <= 0"
            >
              <strong>Collect Payment</strong>
              <span>Cash comes in, balance goes down</span>
            </button>
            <button
              type="button"
              class="customer-business-action"
              (click)="openOpeningBalanceModal()"
              [disabled]="hasOpeningBalanceHistory()"
              [title]="
                hasOpeningBalanceHistory() ? t('customers.opening_balance.already_exists') : ''
              "
            >
              <strong>Opening Balance</strong>
              <span>Old debt before using system</span>
            </button>
            <button
              type="button"
              class="customer-business-action"
              (click)="openAdjustmentModal('DEBIT_NOTE')"
            >
              <strong>Debit Note</strong>
              <span>Add extra amount owed</span>
            </button>
            <button
              type="button"
              class="customer-business-action"
              (click)="openAdjustmentModal('CREDIT_NOTE')"
            >
              <strong>Credit Note</strong>
              <span>Reduce what customer owes</span>
            </button>
          </div>
          <div class="mt-4 customer-table-shell overflow-hidden">
            <div
              class="grid grid-cols-[120px_140px_170px_minmax(140px,1fr)_minmax(220px,1.2fr)_220px] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>{{ t('customers.detail.receivables.table.reference') }}</div>
              <div>Reason</div>
              <div>{{ t('customers.detail.receivables.table.date') }}</div>
              <div class="text-right">{{ t('customers.detail.receivables.table.amount_due') }}</div>
              <div>{{ t('customers.detail.receivables.table.note') }}</div>
              <div class="text-right">{{ t('sales_orders.table.actions') }}</div>
            </div>
            <div class="divide-y divide-slate-100">
              @for (entry of balanceDocuments(); track entry) {
                <div
                  class="grid grid-cols-[120px_140px_170px_minmax(140px,1fr)_minmax(220px,1.2fr)_220px] items-center gap-2 px-4 py-3"
                >
                  <div class="font-mono text-sm font-bold text-slate-700">
                    {{ balanceDocumentReference(entry) }}
                  </div>
                  <div>
                    <span class="pos-pill" [ngClass]="balanceDocumentClass(entry)">{{
                      balanceDocumentType(entry)
                    }}</span>
                  </div>
                  <div class="text-xs text-slate-500">{{ formatDate(entry.createdAt) }}</div>
                  <div
                    class="text-right text-sm font-bold"
                    [ngClass]="balanceDocumentAmountClass(entry)"
                  >
                    {{ formatCurrency(balanceDocumentAmount(entry)) }}
                  </div>
                  <div class="truncate text-xs text-slate-500" [title]="entry.note || ''">
                    {{ entry.note || '—' }}
                  </div>
                  <div class="relative flex justify-end">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                      type="button"
                      (click)="
                        toggleActionMenu($event, balanceActionKey(entry)); $event.stopPropagation()
                      "
                    >
                      Options
                    </button>
                    @if (actionMenuOpen() === balanceActionKey(entry)) {
                      <div
                        class="fixed z-[90] min-w-[190px] -translate-y-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                        [style.top.px]="actionMenuPosition()?.top"
                        [style.left.px]="actionMenuPosition()?.left"
                        (click)="$event.stopPropagation()"
                      >
                        @if (entry.entryType === 'CREDIT_SALE') {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                            (click)="openInvoicePdf(entry)"
                          >
                            <app-icon name="visibility" size="0.9rem" ariaHidden="true"></app-icon>
                            View
                          </button>
                        }
                        @if (entry.entryType === 'CREDIT_SALE') {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50"
                            (click)="openRepaymentForSale(entry)"
                          >
                            <app-icon name="add_card" size="0.9rem" ariaHidden="true"></app-icon>
                            Collect
                          </button>
                        }
                        @if (entry.entryType === 'CREDIT_SALE') {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                            (click)="editSale(entry)"
                          >
                            <app-icon name="edit" size="0.9rem" ariaHidden="true"></app-icon> Edit
                          </button>
                        }
                        @if (entry.entryType === 'CREDIT_SALE') {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                            (click)="deleteSale(entry)"
                          >
                            <app-icon name="delete" size="0.9rem" ariaHidden="true"></app-icon>
                            Delete
                          </button>
                        }
                        @if (entry.entryType !== 'CREDIT_SALE') {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                            type="button"
                            (click)="showLedgerLockedReason(entry)"
                          >
                            <app-icon name="info" size="0.9rem" ariaHidden="true"></app-icon>
                            Details
                          </button>
                        }
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!balanceDocuments().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  {{ t('customers.detail.receivables.empty') }}
                </div>
              }
            </div>
          </div>
        </section>
      }

      <!-- ── PAYMENTS ───────────────────────────────────────── -->
      @if (activeTab() === 'PAYMENTS') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
                {{ t('customers.detail.payments.title') }}
              </div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('customers.detail.payments.subtitle') }}
              </div>
            </div>
            <div class="pos-tag bg-emerald-100 text-emerald-700 border-emerald-200">
              {{ filteredPayments().length }} {{ t('customers.detail.payments.records') }}
            </div>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <input
              class="pos-input flex-1"
              placeholder="{{ t('customers.detail.payments.search_placeholder') }}"
              [ngModel]="paymentQuery()"
              (ngModelChange)="updatePaymentQuery($event)"
            />
          </div>
          <div class="mt-4 customer-table-shell overflow-hidden">
            <div
              class="grid grid-cols-[1fr_1fr_1.1fr_1fr_1fr_90px_120px] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>{{ t('customers.detail.payments.table.date') }}</div>
              <div>Type</div>
              <div>Source</div>
              <div>{{ t('customers.detail.payments.table.method') }}</div>
              <div class="text-right">{{ t('customers.detail.payments.table.amount') }}</div>
              <div class="text-center">{{ t('customers.detail.payments.table.status') }}</div>
              <div class="text-right">Action</div>
            </div>
            <div class="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
              @for (p of pagedPayments(); track p) {
                <div
                  class="grid grid-cols-[1fr_1fr_1.1fr_1fr_1fr_90px_120px] items-center gap-2 px-4 py-3"
                >
                  <div class="text-xs text-slate-500">{{ formatDate(p.createdAt) }}</div>
                  <div>
                    <span class="pos-pill text-[10px]" [ngClass]="paymentBusinessTypeClass(p)">{{
                      paymentBusinessType(p)
                    }}</span>
                  </div>
                  <div class="font-mono text-xs font-semibold">
                    @if (paymentSourceRoute(p); as sourceRoute) {
                      <a
                        class="text-blue-700 underline-offset-2 hover:text-blue-900 hover:underline"
                        [routerLink]="sourceRoute"
                      >
                        {{ paymentSourceReference(p) }}
                      </a>
                    } @else {
                      <span class="text-slate-600">{{ paymentSourceReference(p) }}</span>
                    }
                  </div>
                  <div>
                    <span
                      class="rounded-full px-2 py-0.5 text-xs font-semibold"
                      [ngClass]="paymentMethodClass(p.paymentMethod)"
                    >
                      {{ paymentMethodLabel(p.paymentMethod) }}
                    </span>
                  </div>
                  <div
                    class="text-right text-sm font-bold"
                    [ngClass]="Number(p.amount) < 0 ? 'text-rose-600' : 'text-emerald-700'"
                  >
                    {{ formatCurrency(p.amount) }}
                  </div>
                  <div class="text-center">
                    <span
                      class="pos-pill text-[10px]"
                      [ngClass]="p.status === 'COMPLETED' ? 'pos-pill-success' : 'pos-pill-danger'"
                    >
                      {{ p.status }}
                    </span>
                  </div>
                  <div class="relative flex justify-end">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                      type="button"
                      (click)="
                        toggleActionMenu($event, paymentActionKey(p)); $event.stopPropagation()
                      "
                    >
                      Options
                    </button>
                    @if (actionMenuOpen() === paymentActionKey(p)) {
                      <div
                        class="fixed z-[90] min-w-[190px] -translate-y-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                        [style.top.px]="actionMenuPosition()?.top"
                        [style.left.px]="actionMenuPosition()?.left"
                        (click)="$event.stopPropagation()"
                      >
                        @if (p.saleId) {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                            (click)="openPaymentSource(p)"
                          >
                            <app-icon name="visibility" size="0.9rem" ariaHidden="true"></app-icon>
                            View Source
                          </button>
                        }
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          type="button"
                          (click)="editPayment(p)"
                        >
                          <app-icon name="edit" size="0.9rem" ariaHidden="true"></app-icon> Edit
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
                          type="button"
                          (click)="deletePayment(p)"
                        >
                          <app-icon name="delete" size="0.9rem" ariaHidden="true"></app-icon> Delete
                        </button>
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          type="button"
                          (click)="showPaymentLockedReason(p)"
                        >
                          <app-icon name="info" size="0.9rem" ariaHidden="true"></app-icon> Details
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!filteredPayments().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  {{ t('customers.detail.payments.empty') }}
                </div>
              }
            </div>
          </div>
          <div class="customer-rule-note mt-3">
            <strong>Business rule:</strong> payment actions are under Options. For cash accuracy,
            payment mistakes are corrected with refund, credit note, debit note, or a new collection
            entry.
          </div>
          @if (filteredPayments().length) {
            <div class="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span>Page {{ paymentPage() + 1 }} / {{ Math.max(1, paymentTotalPages()) }}</span>
              <div class="flex gap-2">
                <button
                  class="pos-secondary-button"
                  (click)="previousPaymentPage()"
                  [disabled]="paymentPage() === 0"
                >
                  ←
                </button>
                <button
                  class="pos-secondary-button"
                  (click)="nextPaymentPage()"
                  [disabled]="paymentPage() + 1 >= paymentTotalPages()"
                >
                  →
                </button>
              </div>
            </div>
          }
        </section>
      }

      <!-- ── REFUNDS ────────────────────────────────────────── -->
      @if (activeTab() === 'REFUNDS') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="undo" size="1.1rem" ariaHidden="true"></app-icon> Refunds
              </div>
              <div class="text-lg font-semibold text-slate-900">Money returned to the customer</div>
              <div class="mt-1 text-sm text-slate-500">
                Use this tab to explain returned goods, reversed sales, and customer cash going out.
              </div>
            </div>
            <div class="pos-tag bg-rose-100 text-rose-700 border-rose-200">
              {{ refundRows().length }} refunds
            </div>
          </div>
          <div class="mt-4 customer-table-shell overflow-hidden">
            <div
              class="grid grid-cols-[130px_170px_170px_minmax(140px,1fr)_minmax(220px,1.4fr)_120px] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>Reference</div>
              <div>Date</div>
              <div class="text-right">Amount</div>
              <div>Status</div>
              <div>Reason</div>
              <div class="text-right">Action</div>
            </div>
            <div class="divide-y divide-slate-100">
              @for (row of refundRows(); track row) {
                <div
                  class="grid grid-cols-[130px_170px_170px_minmax(140px,1fr)_minmax(220px,1.4fr)_120px] items-center gap-2 px-4 py-3"
                >
                  <div class="font-mono text-sm font-bold text-slate-700">{{ row.reference }}</div>
                  <div class="text-xs text-slate-500">{{ formatDate(row.createdAt) }}</div>
                  <div class="text-right text-sm font-bold text-rose-700">
                    {{ formatCurrency(row.amount) }}
                  </div>
                  <div>
                    <span class="pos-pill pos-pill-danger">{{ row.status }}</span>
                  </div>
                  <div class="truncate text-xs text-slate-500" [title]="row.reason">
                    {{ row.reason || '—' }}
                  </div>
                  <div class="relative flex justify-end">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                      type="button"
                      (click)="toggleActionMenu($event, row.actionId); $event.stopPropagation()"
                    >
                      Options
                    </button>
                    @if (actionMenuOpen() === row.actionId) {
                      <div
                        class="fixed z-[90] min-w-[190px] -translate-y-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                        [style.top.px]="actionMenuPosition()?.top"
                        [style.left.px]="actionMenuPosition()?.left"
                        (click)="$event.stopPropagation()"
                      >
                        @if (row.saleId) {
                          <button
                            class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                            (click)="openInvoicePdf(row)"
                          >
                            <app-icon name="visibility" size="0.9rem" ariaHidden="true"></app-icon>
                            View Source
                          </button>
                        }
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          type="button"
                          (click)="showRefundLockedReason(row)"
                        >
                          <app-icon name="info" size="0.9rem" ariaHidden="true"></app-icon> Details
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!refundRows().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  No refunds recorded for this customer.
                </div>
              }
            </div>
          </div>
          <div class="customer-rule-note mt-3">
            <strong>Business rule:</strong> refunds reverse paid sales and explain money returned to
            the customer. They should remain visible for audit and cash reconciliation.
          </div>
        </section>
      }

      <!-- ── ADJUSTMENTS ────────────────────────────────────── -->
      @if (activeTab() === 'ADJUSTMENTS') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="tune" size="1.1rem" ariaHidden="true"></app-icon> Adjustments
              </div>
              <div class="text-lg font-semibold text-slate-900">
                Opening balance, debit notes, and credit notes
              </div>
              <div class="mt-1 text-sm text-slate-500">
                Use this tab for old debt before the system and manager-approved balance
                corrections.
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                class="pos-secondary-button min-h-0 px-3 py-2 text-xs"
                (click)="openOpeningBalanceModal()"
                [disabled]="hasOpeningBalanceHistory()"
              >
                Opening Balance
              </button>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2 text-xs"
                (click)="openAdjustmentModal('DEBIT_NOTE')"
              >
                Debit Note
              </button>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2 text-xs"
                (click)="openAdjustmentModal('CREDIT_NOTE')"
              >
                Credit Note
              </button>
            </div>
          </div>
          <div class="mt-4 customer-table-shell overflow-hidden">
            <div
              class="grid grid-cols-[170px_150px_150px_minmax(130px,1fr)_150px_minmax(220px,1.3fr)_120px] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>Date</div>
              <div>Type</div>
              <div>Reference</div>
              <div class="text-right">Amount</div>
              <div>Balance Impact</div>
              <div>Note</div>
              <div class="text-right">Action</div>
            </div>
            <div class="divide-y divide-slate-100">
              @for (row of adjustmentRows(); track row) {
                <div
                  class="grid grid-cols-[170px_150px_150px_minmax(130px,1fr)_150px_minmax(220px,1.3fr)_120px] items-center gap-2 px-4 py-3"
                >
                  <div class="text-xs text-slate-500">{{ formatDate(row.createdAt) }}</div>
                  <div>
                    <span class="pos-pill" [ngClass]="ledgerTypeClass(row)">{{
                      ledgerTypeLabel(row)
                    }}</span>
                  </div>
                  <div class="font-mono text-xs font-semibold text-slate-700">
                    {{ ledgerRef(row) }}
                  </div>
                  <div
                    class="text-right text-sm font-bold"
                    [ngClass]="Number(row.amount) >= 0 ? 'text-amber-700' : 'text-emerald-700'"
                  >
                    {{ formatCurrency(Math.abs(Number(row.amount || 0))) }}
                  </div>
                  <div class="text-sm font-semibold" [ngClass]="adjustmentImpactClass(row)">
                    {{ adjustmentImpactLabel(row) }}
                  </div>
                  <div
                    class="truncate text-xs text-slate-500"
                    [title]="row.note || row.reason || ''"
                  >
                    {{ row.note || row.reason || '—' }}
                  </div>
                  <div class="relative flex justify-end">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                      type="button"
                      (click)="
                        toggleActionMenu($event, ledgerActionKey(row)); $event.stopPropagation()
                      "
                    >
                      Options
                    </button>
                    @if (actionMenuOpen() === ledgerActionKey(row)) {
                      <div
                        class="fixed z-[90] min-w-[190px] -translate-y-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                        [style.top.px]="actionMenuPosition()?.top"
                        [style.left.px]="actionMenuPosition()?.left"
                        (click)="$event.stopPropagation()"
                      >
                        <button
                          class="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                          type="button"
                          (click)="showLedgerLockedReason(row)"
                        >
                          <app-icon name="info" size="0.9rem" ariaHidden="true"></app-icon> Details
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!adjustmentRows().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  No opening balance or adjustment notes for this customer.
                </div>
              }
            </div>
          </div>
          <div class="customer-rule-note mt-3">
            <strong>Business rule:</strong> adjustments are manager corrections. Use Debit Note to
            add owed amount, Credit Note to reduce owed amount, and Opening Balance only once for
            old debt before this system.
          </div>
        </section>
      }

      <!-- ── LEDGER ─────────────────────────────────────────── -->
      @if (activeTab() === 'LEDGER') {
        <section class="pos-section">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="account_balance" size="1.1rem" ariaHidden="true"></app-icon>
                {{ t('customers.detail.ledger.title') }}
              </div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('customers.detail.ledger.subtitle') }}
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-2">
              <div class="pos-tag bg-slate-100 text-slate-700 border-slate-200">
                {{ ledgerRows().length }} {{ t('customers.detail.ledger.entries') }}
              </div>
              <div
                class="pos-tag"
                [ngClass]="
                  ledgerClosingBalance() > 0
                    ? 'bg-amber-100 text-amber-700 border-amber-200'
                    : 'bg-emerald-100 text-emerald-700 border-emerald-200'
                "
              >
                {{ t('customers.detail.ledger.balance') }}
                {{ formatCurrency(ledgerClosingBalance()) }}
              </div>
              <button
                class="pos-secondary-button inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2"
                (click)="printLedger()"
              >
                <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
                {{ t('common.print') }}
              </button>
            </div>
          </div>
          <div
            class="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
          >
            <div class="font-semibold text-slate-800">
              {{ t('customers.detail.ledger.summary_title') }}
            </div>
            <div class="mt-1">
              {{
                t('customers.detail.ledger.summary_copy')
                  .replace('{balance}', formatCurrency(outstanding()))
                  .replace('{entries}', String(ledgerRows().length))
              }}
            </div>
          </div>
          <!-- Credit Hold warning banner -->
          @if (ledgerMeta().creditHold) {
            <div
              class="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3"
            >
              <app-icon
                name="block"
                size="1.1rem"
                ariaHidden="true"
                class="text-rose-600 shrink-0"
              ></app-icon>
              <span class="text-sm font-semibold text-rose-700">{{
                t('customers.detail.ledger.credit_hold')
              }}</span>
            </div>
          }
          <!-- Credit limit summary bar -->
          @if (ledgerMeta().creditLimit > 0) {
            <div
              class="mt-3 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
            >
              <div class="text-center">
                <div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('customers.detail.ledger.limit') }}
                </div>
                <div class="mt-1 text-sm font-bold text-slate-700">
                  {{ formatCurrency(ledgerMeta().creditLimit) }}
                </div>
              </div>
              <div class="text-center">
                <div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('customers.detail.ledger.used') }}
                </div>
                <div
                  class="mt-1 text-sm font-bold"
                  [ngClass]="creditUtilizationPct() >= 90 ? 'text-rose-700' : 'text-amber-700'"
                >
                  {{ formatCurrency(outstanding()) }}
                  <span class="text-xs font-normal">({{ creditUtilizationPct() }}%)</span>
                </div>
              </div>
              <div class="text-center">
                <div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('customers.detail.ledger.available') }}
                </div>
                <div class="mt-1 text-sm font-bold text-emerald-700">
                  {{ formatCurrency(creditAvailable()) }}
                </div>
              </div>
            </div>
          }
          <div class="mt-4 customer-table-shell overflow-hidden">
            <div
              class="grid grid-cols-[100px_120px_90px_70px_100px_100px_110px_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              <div>{{ t('customers.detail.ledger.table.date') }}</div>
              <div>{{ t('customers.detail.ledger.table.reference') }}</div>
              <div>{{ t('customers.detail.ledger.table.type') }}</div>
              <div class="text-right">{{ t('customers.detail.ledger.table.aging') }}</div>
              <div class="text-right">{{ t('customers.detail.ledger.table.increase') }}</div>
              <div class="text-right">{{ t('customers.detail.ledger.table.payment') }}</div>
              <div class="text-right">{{ t('customers.detail.ledger.table.balance_after') }}</div>
              <div>{{ t('customers.detail.ledger.table.note') }}</div>
            </div>
            <div class="max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
              @for (row of ledgerRows(); track row) {
                <div
                  class="grid grid-cols-[100px_120px_90px_70px_100px_100px_110px_1fr] items-center gap-2 px-4 py-3 transition-colors"
                  [ngClass]="
                    row.entryType === 'COLLECTION'
                      ? 'hover:bg-emerald-50'
                      : row.entryType === 'CREDIT_SALE'
                        ? 'hover:bg-amber-50'
                        : 'hover:bg-slate-50'
                  "
                >
                  <div class="text-xs text-slate-500">{{ formatDateShort(row.createdAt) }}</div>
                  <div
                    class="font-mono text-xs font-semibold text-slate-700 truncate"
                    [title]="row.reference"
                  >
                    {{ row.reference }}
                  </div>
                  <div>
                    <span class="pos-pill text-[10px]" [ngClass]="row.typeClass">{{
                      row.typeLabel
                    }}</span>
                  </div>
                  <div
                    class="text-right text-xs font-semibold"
                    [ngClass]="agingClass(row.agingDays, row.entryType)"
                  >
                    {{ row.agingDays != null ? row.agingDays + 'd' : '—' }}
                  </div>
                  <div
                    class="text-right text-sm font-semibold"
                    [ngClass]="row.debit > 0 ? 'text-amber-700' : 'text-slate-300'"
                  >
                    {{ row.debit > 0 ? formatCurrency(row.debit) : '—' }}
                  </div>
                  <div
                    class="text-right text-sm font-semibold"
                    [ngClass]="row.credit > 0 ? 'text-emerald-700' : 'text-slate-300'"
                  >
                    {{ row.credit > 0 ? formatCurrency(row.credit) : '—' }}
                  </div>
                  <div
                    class="text-right text-sm font-bold"
                    [ngClass]="row.runningBalance > 0 ? 'text-amber-700' : 'text-emerald-700'"
                  >
                    {{ formatCurrency(row.runningBalance) }}
                  </div>
                  <div class="truncate text-xs text-slate-400" [title]="row.note">
                    {{ row.note || '—' }}
                  </div>
                </div>
              }
              @if (!ledgerRows().length) {
                <div class="px-4 py-10 text-center text-sm text-slate-400">
                  {{ t('customers.detail.ledger.empty') }}
                </div>
              }
            </div>
            <!-- Closing balance footer -->
            @if (ledgerRows().length) {
              <div
                class="grid grid-cols-[100px_120px_90px_70px_100px_100px_110px_1fr] gap-2 border-t-2 border-slate-300 bg-slate-50 px-4 py-3"
              >
                <div
                  class="col-span-6 text-right text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  {{ t('customers.detail.ledger.closing_balance') }}
                </div>
                <div
                  class="text-right text-sm font-bold"
                  [ngClass]="ledgerClosingBalance() > 0 ? 'text-amber-700' : 'text-emerald-700'"
                >
                  {{ formatCurrency(ledgerClosingBalance()) }}
                </div>
                <div></div>
              </div>
            }
          </div>
        </section>
      }

      <!-- ── NOTES ──────────────────────────────────────────── -->
      @if (activeTab() === 'NOTES') {
        <section class="pos-section">
          <div class="pos-label">{{ t('customers.detail.notes_section.title') }}</div>
          <div class="mt-2 text-lg font-semibold text-slate-900">
            {{ t('customers.detail.notes_section.subtitle') }}
          </div>
          <div
            class="mt-4 min-h-[120px] rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 shadow-sm"
          >
            {{ customer()?.notes || t('customers.detail.notes_section.empty') }}
          </div>
        </section>
      }

      <!-- ── COLLECT REPAYMENT MODAL ────────────────────────── -->
      @if (showRepaymentModal()) {
        <div class="pos-modal" (click)="closeRepaymentModal()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between">
              <div>
                <div class="pos-label">{{ t('customers.detail.repayment_modal.title') }}</div>
                <div class="text-lg font-semibold text-slate-900">{{ customerName() }}</div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeRepaymentModal()"
              >
                ✕
              </button>
            </div>
            <!-- Outstanding context -->
            <div class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <div class="text-xs font-semibold uppercase tracking-wide text-amber-700">
                {{ t('customers.detail.repayment_modal.outstanding_balance') }}
              </div>
              <div class="mt-1 text-2xl font-bold text-amber-800">
                {{ formatCurrency(outstanding()) }}
              </div>
              <div class="mt-0.5 text-xs text-amber-600">
                {{ collectableSales().length }}
                {{ t('customers.detail.repayment_modal.open_invoices') }}
              </div>
            </div>
            <div class="mt-4 grid grid-cols-3 gap-2">
              <button
                class="pos-secondary-button text-sm"
                [ngClass]="
                  repaymentMode() === 'PARTIAL' ? 'border-blue-300 bg-blue-50 !text-blue-800' : ''
                "
                (click)="setRepaymentMode('PARTIAL')"
              >
                {{ t('customers.detail.repayment_modal.partial') }}
              </button>
              <button
                class="pos-secondary-button text-sm"
                [ngClass]="
                  repaymentMode() === 'FULL'
                    ? 'border-emerald-300 bg-emerald-50 !text-emerald-800'
                    : ''
                "
                (click)="setRepaymentMode('FULL')"
              >
                {{ t('customers.detail.repayment_modal.full') }}
              </button>
              <button
                class="pos-secondary-button text-sm"
                [ngClass]="
                  repaymentMode() === 'CREDIT' ? 'border-slate-300 bg-slate-50 !text-slate-700' : ''
                "
                (click)="setRepaymentMode('CREDIT')"
              >
                {{ t('customers.detail.repayment_modal.credit_sale') }}
              </button>
            </div>
            @if (repaymentMode() === 'CREDIT') {
              <div
                class="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700"
              >
                {{ t('customers.detail.repayment_modal.credit_hint') }}
              </div>
            }
            <div class="mt-4 grid gap-3">
              @if (collectableSales().length > 1) {
                <div>
                  <label class="pos-label">{{
                    t('customers.detail.repayment_modal.collect_for')
                  }}</label>
                  <select
                    class="pos-input"
                    [ngModel]="repaymentForm().saleId ?? 'ALL'"
                    (ngModelChange)="selectRepaymentTarget($event)"
                  >
                    <option value="ALL">
                      {{ t('customers.detail.repayment_modal.all_open_balance') }}
                    </option>
                    @for (sale of collectableSales(); track sale) {
                      <option [ngValue]="sale.saleId">
                        {{ repaymentSaleOptionLabel(sale) }}
                      </option>
                    }
                  </select>
                </div>
              }
              <div
                class="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.detail.repayment_modal.target_balance') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-slate-900">
                    {{ formatCurrency(repaymentMaxAmount()) }}
                  </div>
                </div>
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.detail.repayment_modal.remaining_after_collect') }}
                  </div>
                  <div
                    class="mt-1 text-lg font-bold"
                    [ngClass]="repaymentRemaining() > 0 ? 'text-amber-700' : 'text-emerald-700'"
                  >
                    {{ formatCurrency(repaymentRemaining()) }}
                  </div>
                </div>
              </div>
              <div>
                <label class="pos-label">{{ t('customers.detail.repayment_modal.amount') }}</label>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="0"
                  [ngModel]="repaymentForm().amount"
                  (ngModelChange)="updateRepayment('amount', $event)"
                  [disabled]="repaymentMode() === 'CREDIT'"
                />
              </div>
              @if (repaymentMode() !== 'CREDIT') {
                <div class="grid grid-cols-4 gap-2">
                  <button
                    class="pos-secondary-button text-xs"
                    type="button"
                    (click)="applyRepaymentPreset(25)"
                  >
                    25%
                  </button>
                  <button
                    class="pos-secondary-button text-xs"
                    type="button"
                    (click)="applyRepaymentPreset(50)"
                  >
                    50%
                  </button>
                  <button
                    class="pos-secondary-button text-xs"
                    type="button"
                    (click)="applyRepaymentPreset(75)"
                  >
                    75%
                  </button>
                  <button
                    class="pos-secondary-button text-xs"
                    type="button"
                    (click)="applyRepaymentPreset(100)"
                  >
                    {{ t('customers.detail.repayment_modal.exact') }}
                  </button>
                </div>
              }
              <div>
                <label class="pos-label">{{
                  t('customers.detail.repayment_modal.payment_method')
                }}</label>
                <select
                  class="pos-input"
                  [ngModel]="repaymentForm().paymentMethod"
                  (ngModelChange)="updateRepayment('paymentMethod', $event)"
                >
                  <option value="CASH">{{ t('common.cash') }}</option>
                  <option value="KHQR">KHQR</option>
                  <option value="ABA">ABA</option>
                  <option value="WING">{{ t('common.wing') }}</option>
                  <option value="CARD">{{ t('common.card') }}</option>
                  <option value="BANK_TRANSFER">{{ t('common.bank_transfer') }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('customers.detail.repayment_modal.notes') }}</label>
                <textarea
                  class="pos-input min-h-[72px]"
                  [placeholder]="t('customers.detail.repayment_modal.notes_placeholder')"
                  [ngModel]="repaymentForm().notes"
                  (ngModelChange)="updateRepayment('notes', $event)"
                ></textarea>
              </div>
            </div>
            <div class="mt-5 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeRepaymentModal()">
                {{ t('common.cancel') }}
              </button>
              @if (repaymentMode() === 'CREDIT') {
                <button class="pos-button" (click)="openPosCredit()">
                  {{ t('customers.detail.repayment_modal.open_pos') }}
                </button>
              }
              @if (repaymentMode() !== 'CREDIT') {
                <button
                  class="pos-button"
                  (click)="submitRepayment()"
                  [disabled]="repaymentLoading() || !repaymentForm().amount"
                >
                  {{ repaymentLoading() ? t('common.processing') : repaymentActionLabel() }}
                </button>
              }
            </div>
          </div>
        </div>
      }

      <!-- ── REFUND MODAL ───────────────────────────────────── -->
      @if (showRefundModal()) {
        <div class="pos-modal" (click)="closeRefundModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between">
              <div>
                <div class="pos-label">{{ t('customers.detail.refund_modal.title') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ t('customers.detail.refund_modal.sale_number') }} #{{ refundForm().saleId }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeRefundModal()"
              >
                ✕
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              @if (refundPreviewLoading()) {
                <div
                  class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500"
                >
                  {{ t('customers.detail.refund_modal.loading_lines') }}
                </div>
              }
              @if (!refundPreviewLoading() && refundLines().length) {
                <div class="space-y-3">
                  <div
                    class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500"
                  >
                    {{ t('customers.detail.refund_modal.select_items_info') }}
                  </div>
                  @for (line of refundLines(); track line; let i = $index) {
                    <div class="rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div class="flex items-start justify-between gap-3">
                        <div>
                          <div class="font-semibold text-slate-900">{{ line.name }}</div>
                          <div class="text-xs text-slate-500">
                            Sold: {{ line.soldQty }} · Refunded: {{ line.refundedQty }} · Available:
                            {{ line.refundableQty }}
                          </div>
                          <div class="text-xs text-slate-400">
                            {{ formatCurrency(line.unitPrice) }} each
                          </div>
                        </div>
                        <div class="w-28 shrink-0">
                          <label class="pos-label">{{
                            t('customers.detail.refund_modal.return_qty')
                          }}</label>
                          <input
                            class="pos-input"
                            type="number"
                            min="0"
                            [max]="line.refundableQty"
                            step="0.01"
                            [ngModel]="line.selectedQty"
                            (ngModelChange)="updateRefundLineQty(i, $event)"
                          />
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
              <div>
                <label class="pos-label">{{ t('customers.detail.refund_modal.amount') }}</label>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  placeholder="0"
                  [ngModel]="refundForm().amount"
                  (ngModelChange)="updateRefund('amount', $event)"
                  [readonly]="selectedRefundLines().length > 0"
                />
                @if (selectedRefundLines().length > 0) {
                  <div class="mt-1 text-[11px] text-slate-400">
                    {{ t('customers.detail.refund_modal.amount_calculated') }}
                  </div>
                }
              </div>
              <div>
                <label class="pos-label">{{ t('customers.detail.refund_modal.method') }}</label>
                <select
                  class="pos-input"
                  [ngModel]="refundForm().method"
                  (ngModelChange)="updateRefund('method', $event)"
                >
                  <option value="CASH">{{ t('common.cash') }}</option>
                  <option value="KHQR">{{ t('common.khqr') }}</option>
                  <option value="ABA">{{ t('common.aba') }}</option>
                  <option value="WING">{{ t('common.wing') }}</option>
                  <option value="CARD">{{ t('common.card') }}</option>
                  <option value="BANK_TRANSFER">{{ t('common.bank_transfer') }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label"
                  >{{ t('customers.detail.refund_modal.reason') }}
                  <span class="text-rose-500">*</span></label
                >
                <textarea
                  class="pos-input min-h-[72px]"
                  placeholder="{{ t('customers.detail.refund_modal.reason_placeholder') }}"
                  [ngModel]="refundForm().reason"
                  (ngModelChange)="updateRefund('reason', $event)"
                ></textarea>
              </div>
              @if (refundRequiresApproval()) {
                <div
                  class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700"
                >
                  Manager approval required for this refund.
                </div>
              }
            </div>
            <div class="mt-5 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeRefundModal()">Cancel</button>
              <button class="pos-button" (click)="submitRefund()" [disabled]="refundLoading()">
                {{ refundLoading() ? 'Processing...' : 'Issue Refund' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ── EDIT CUSTOMER MODAL ────────────────────────────── -->
      @if (showEditModal()) {
        <div class="pos-modal" (click)="closeEditModal()">
          <div class="pos-modal-card max-w-2xl" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between">
              <div>
                <div class="pos-label">Edit Customer</div>
                <div class="text-lg font-semibold text-slate-900">{{ customerName() }}</div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeEditModal()"
              >
                ✕
              </button>
            </div>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label class="pos-label">Name (EN)</label>
                <input class="pos-input" placeholder="English Name" [(ngModel)]="editForm.nameEn" />
              </div>
              <div>
                <label class="pos-label">Name (KH)</label>
                <input class="pos-input" placeholder="ឈ្មោះខ្មែរ" [(ngModel)]="editForm.nameKm" />
              </div>
              <div>
                <label class="pos-label">Display Name</label>
                <input
                  class="pos-input"
                  placeholder="Display Name"
                  [(ngModel)]="editForm.displayName"
                />
              </div>
              <div>
                <label class="pos-label">Customer Code</label>
                <input
                  class="pos-input font-mono"
                  placeholder="CUST00001"
                  [(ngModel)]="editForm.code"
                />
              </div>
              <div>
                <label class="pos-label">Phone</label>
                <input
                  class="pos-input"
                  type="tel"
                  placeholder="+855 ..."
                  [(ngModel)]="editForm.phone"
                />
              </div>
              <div>
                <label class="pos-label">Email</label>
                <input
                  class="pos-input"
                  type="email"
                  placeholder="email@example.com"
                  [(ngModel)]="editForm.email"
                />
              </div>
              <div>
                <label class="pos-label">Contact Person</label>
                <input
                  class="pos-input"
                  placeholder="Contact person name"
                  [(ngModel)]="editForm.contactPerson"
                />
              </div>
              <div>
                <label class="pos-label">Tax Number</label>
                <input
                  class="pos-input font-mono"
                  placeholder="Tax ID"
                  [(ngModel)]="editForm.taxNumber"
                />
              </div>
              <div sm:col-span-2>
                <label class="pos-label">Address</label>
                <input
                  class="pos-input"
                  placeholder="Full address"
                  [(ngModel)]="editForm.address"
                />
              </div>
              <div>
                <label class="pos-label">Type</label>
                <select class="pos-input" [(ngModel)]="editForm.type">
                  <option value="RETAIL">Retail</option>
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="BUSINESS">Business</option>
                  <option value="WHOLESALE">Wholesale</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Status</label>
                <select class="pos-input" [(ngModel)]="editForm.status">
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="BLOCKED">Blocked</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Payment Terms</label>
                <select class="pos-input" [(ngModel)]="editForm.paymentTerms">
                  <option value="">— No terms —</option>
                  <option value="NET_7">NET 7</option>
                  <option value="NET_15">NET 15</option>
                  <option value="NET_30">NET 30</option>
                  <option value="NET_60">NET 60</option>
                  <option value="IMMEDIATE">Immediate</option>
                  <option value="COD">COD</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Credit Limit</label>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="0"
                  [(ngModel)]="editForm.creditLimit"
                />
              </div>
              <div class="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                <input
                  id="editCreditHoldCheck"
                  type="checkbox"
                  class="h-4 w-4 rounded text-rose-600"
                  [(ngModel)]="editForm.creditHold"
                />
                <label for="editCreditHoldCheck" class="cursor-pointer">
                  <span class="text-sm font-semibold text-slate-700">Credit Hold</span>
                  <div class="text-xs text-slate-400">Block new credit sales</div>
                </label>
              </div>
              <div class="sm:col-span-2">
                <label class="pos-label">Notes</label>
                <textarea
                  class="pos-input min-h-[80px]"
                  placeholder="Internal notes..."
                  [(ngModel)]="editForm.notes"
                ></textarea>
              </div>
            </div>
            <!-- Delete confirm strip -->
            @if (showDeleteCustomerConfirm()) {
              <div
                class="mt-4 flex items-center justify-between rounded-lg border px-4 py-3"
                [ngClass]="
                  canDeleteCustomer()
                    ? 'border-rose-200 bg-rose-50'
                    : 'border-amber-200 bg-amber-50'
                "
              >
                <span
                  class="text-sm font-medium"
                  [ngClass]="canDeleteCustomer() ? 'text-rose-700' : 'text-amber-800'"
                >
                  {{
                    canDeleteCustomer()
                      ? 'Permanently delete "' + customerName() + '"? This cannot be undone.'
                      : 'This customer has business history. Set status to Inactive instead of deleting, so receipts, invoices, payments, and ledger stay auditable.'
                  }}
                </span>
                <div class="flex gap-2">
                  <button
                    class="pos-secondary-button text-xs"
                    (click)="showDeleteCustomerConfirm.set(false)"
                  >
                    Cancel
                  </button>
                  <button
                    class="pos-button bg-rose-600 hover:bg-rose-700 text-xs"
                    (click)="confirmDeleteCustomer()"
                    [disabled]="!canDeleteCustomer()"
                  >
                    Delete
                  </button>
                </div>
              </div>
            }
            <div class="mt-5 flex justify-between">
              <button
                class="pos-secondary-button text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                (click)="deleteCustomer()"
                [title]="
                  canDeleteCustomer()
                    ? 'Delete this customer'
                    : 'Cannot delete customers with transaction history. Change status to Inactive.'
                "
              >
                {{ canDeleteCustomer() ? 'Delete Customer' : 'Cannot Delete - Has History' }}
              </button>
              <div class="flex gap-2">
                <button class="pos-secondary-button" (click)="closeEditModal()">Cancel</button>
                <button class="pos-button" (click)="submitEdit()" [disabled]="editLoading()">
                  {{ editLoading() ? 'Saving...' : 'Save Changes' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ── MANAGER APPROVAL MODAL ─────────────────────────── -->
      <pos-manager-approval-modal
        [open]="showRefundApprovalModal()"
        title="Manager Approval Required"
        subtitle="This refund requires a manager to authorise."
        confirmLabel="Approve & Refund"
        noteLabel="Approval Reason"
        notePlaceholder="Reason for approving..."
        [showVarianceSummary]="false"
        (cancel)="closeRefundApprovalModal()"
        (confirm)="submitApprovedRefund($event)"
      >
      </pos-manager-approval-modal>

      <!-- ── RECEIPT MODAL ──────────────────────────────────── -->
      @if (showReceiptModal()) {
        <div class="pos-modal" (click)="closeReceiptModal()">
          <div class="pos-modal-card max-w-xl" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between">
              <div>
                <div class="pos-label">Receipt</div>
                <div class="text-lg font-semibold text-slate-900">
                  Sale #{{ receiptData()?.saleId || '—' }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeReceiptModal()"
              >
                ✕
              </button>
            </div>
            @if (receiptLoading()) {
              <div class="mt-4 py-6 text-center text-sm text-slate-500">Loading...</div>
            }
            @if (!receiptLoading() && receiptData()) {
              <div class="mt-4 grid gap-3">
                <div
                  class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600"
                >
                  <div class="font-semibold text-slate-900">{{ receiptData()?.businessName }}</div>
                  <div>{{ receiptData()?.address }}</div>
                  <div>{{ receiptData()?.phone }}</div>
                  <div class="mt-1">Date: {{ formatDate(receiptData()?.createdAt) }}</div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white">
                  <div
                    class="grid grid-cols-[1.4fr_0.4fr_0.7fr_0.7fr] gap-2 border-b border-slate-200 px-4 py-2 text-[11px] font-semibold uppercase text-slate-500"
                  >
                    <div>Item</div>
                    <div>Qty</div>
                    <div class="text-right">Price</div>
                    <div class="text-right">Total</div>
                  </div>
                  <div class="max-h-56 overflow-y-auto">
                    @for (line of receiptData()?.lines; track line) {
                      <div
                        class="grid grid-cols-[1.4fr_0.4fr_0.7fr_0.7fr] gap-2 px-4 py-2 text-xs text-slate-700"
                      >
                        <div>{{ line.nameKm || line.nameEn }}</div>
                        <div>{{ line.qty }}</div>
                        <div class="text-right font-mono">{{ formatCurrency(line.unitPrice) }}</div>
                        <div class="text-right font-mono font-semibold">
                          {{ formatCurrency(line.lineTotal) }}
                        </div>
                      </div>
                    }
                  </div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
                  <div class="flex justify-between">
                    <span>Subtotal</span
                    ><span class="font-mono">{{ formatCurrency(receiptData()?.subtotal) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span>Tax</span
                    ><span class="font-mono">{{ formatCurrency(receiptData()?.taxAmount) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span>Discount</span
                    ><span class="font-mono">{{
                      formatCurrency(receiptData()?.discountAmount)
                    }}</span>
                  </div>
                  <div
                    class="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold"
                  >
                    <span>Total</span
                    ><span class="font-mono">{{ formatCurrency(receiptData()?.total) }}</span>
                  </div>
                  @if (receiptData()?.customerName && receiptData()?.oldBalance !== undefined) {
                    <div class="mt-2 flex justify-between text-slate-600">
                      <span>Old Balance</span
                      ><span class="font-mono">{{
                        formatCurrency(receiptData()?.oldBalance)
                      }}</span>
                    </div>
                  }
                  @if (receiptData()?.customerName && receiptData()?.totalBalance !== undefined) {
                    <div class="flex justify-between font-semibold text-amber-700">
                      <span>Total Balance</span
                      ><span class="font-mono">{{
                        formatCurrency(receiptData()?.totalBalance)
                      }}</span>
                    </div>
                  }
                  @if (receiptData()?.payments?.length) {
                    <div class="mt-3 border-t border-slate-200 pt-3 space-y-1">
                      <div
                        class="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                      >
                        Payments
                      </div>
                      @for (p of receiptData()?.payments; track p) {
                        <div class="flex justify-between">
                          <span>{{ paymentMethodLabel(p.method) }}</span>
                          <span class="font-mono">{{ formatCurrency(p.amount) }}</span>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ── OPENING BALANCE MODAL ──────────────────────────── -->
      @if (showOpeningBalanceModal()) {
        <div class="pos-modal" (click)="closeOpeningBalanceModal()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between mb-4">
              <div>
                <div class="pos-label">{{ t('customers.opening_balance.title') }}</div>
                <div class="text-lg font-semibold text-slate-900">{{ customerName() }}</div>
                <div class="mt-1 text-sm text-slate-500">
                  {{ t('customers.opening_balance.simple_hint') }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeOpeningBalanceModal()"
              >
                &#x2715;
              </button>
            </div>
            <div class="space-y-3">
              @if (openingBalanceNeedsCare()) {
                <div
                  class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                >
                  {{ t('customers.opening_balance.warning_simple') }}
                </div>
              }
              <div
                class="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.opening_balance.current_balance') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-slate-900">
                    {{ formatCurrency(outstanding()) }}
                  </div>
                </div>
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.opening_balance.balance_after') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-amber-700">
                    {{ formatCurrency(openingBalanceProjectedOutstanding()) }}
                  </div>
                </div>
              </div>
              <div>
                <label class="pos-label">{{ t('customers.opening_balance.amount') }}</label>
                <input
                  type="number"
                  class="pos-input"
                  min="0.01"
                  step="0.01"
                  [ngModel]="openingBalanceForm.amount"
                  (ngModelChange)="openingBalanceForm.amount = $event"
                  [placeholder]="t('customers.opening_balance.amount_placeholder')"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('customers.opening_balance.note') }}</label>
                <textarea
                  class="pos-input min-h-[70px]"
                  [ngModel]="openingBalanceForm.note"
                  (ngModelChange)="openingBalanceForm.note = $event"
                  [placeholder]="t('customers.opening_balance.note_placeholder')"
                ></textarea>
              </div>
            </div>
            <div class="mt-5 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeOpeningBalanceModal()">
                {{ t('common.cancel') }}
              </button>
              <button
                class="pos-button"
                (click)="submitOpeningBalance()"
                [disabled]="
                  openingBalanceLoading() || !hasPositiveAmount(openingBalanceForm.amount)
                "
              >
                {{
                  openingBalanceLoading()
                    ? t('common.saving')
                    : t('customers.opening_balance.submit')
                }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ── CREDIT NOTE MODAL ──────────────────────────────── -->
      @if (showCreditNoteModal()) {
        <div class="pos-modal" (click)="closeAdjustmentModals()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between mb-4">
              <div>
                <div class="pos-label">{{ t('customers.adjustment.credit_note_title') }}</div>
                <div class="text-lg font-semibold text-slate-900">{{ customerName() }}</div>
                <div class="mt-1 text-sm text-slate-500">
                  {{ t('customers.adjustment.credit_note_simple') }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeAdjustmentModals()"
              >
                &#x2715;
              </button>
            </div>
            <div class="space-y-3">
              <div
                class="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.opening_balance.current_balance') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-slate-900">
                    {{ formatCurrency(outstanding()) }}
                  </div>
                </div>
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.adjustment.balance_after') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-emerald-700">
                    {{ formatCurrency(projectedAdjustmentBalance('CREDIT_NOTE')) }}
                  </div>
                </div>
              </div>
              <div>
                <label class="pos-label">{{ t('customers.adjustment.amount') }}</label>
                <input
                  type="number"
                  class="pos-input"
                  min="0.01"
                  step="0.01"
                  [ngModel]="adjustmentForm.amount"
                  (ngModelChange)="adjustmentForm.amount = $event"
                  [placeholder]="t('customers.adjustment.amount_placeholder')"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('customers.adjustment.reason') }}</label>
                <input
                  type="text"
                  class="pos-input"
                  [ngModel]="adjustmentForm.reason"
                  (ngModelChange)="adjustmentForm.reason = $event"
                  [placeholder]="t('customers.adjustment.reason_placeholder')"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('customers.adjustment.note') }}</label>
                <textarea
                  class="pos-input min-h-[60px]"
                  [ngModel]="adjustmentForm.note"
                  (ngModelChange)="adjustmentForm.note = $event"
                ></textarea>
              </div>
            </div>
            <div class="mt-5 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeAdjustmentModals()">
                {{ t('common.cancel') }}
              </button>
              <button
                class="pos-button"
                (click)="submitAdjustment('CREDIT_NOTE')"
                [disabled]="adjustmentLoading() || !hasPositiveAmount(adjustmentForm.amount)"
              >
                {{
                  adjustmentLoading() ? t('common.saving') : t('customers.adjustment.submit_credit')
                }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ── DEBIT NOTE MODAL ───────────────────────────────── -->
      @if (showDebitNoteModal()) {
        <div class="pos-modal" (click)="closeAdjustmentModals()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between mb-4">
              <div>
                <div class="pos-label">{{ t('customers.adjustment.debit_note_title') }}</div>
                <div class="text-lg font-semibold text-slate-900">{{ customerName() }}</div>
                <div class="mt-1 text-sm text-slate-500">
                  {{ t('customers.adjustment.debit_note_simple') }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeAdjustmentModals()"
              >
                &#x2715;
              </button>
            </div>
            <div class="space-y-3">
              <div
                class="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.opening_balance.current_balance') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-slate-900">
                    {{ formatCurrency(outstanding()) }}
                  </div>
                </div>
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {{ t('customers.adjustment.balance_after') }}
                  </div>
                  <div class="mt-1 text-lg font-bold text-amber-700">
                    {{ formatCurrency(projectedAdjustmentBalance('DEBIT_NOTE')) }}
                  </div>
                </div>
              </div>
              <div>
                <label class="pos-label">{{ t('customers.adjustment.amount') }}</label>
                <input
                  type="number"
                  class="pos-input"
                  min="0.01"
                  step="0.01"
                  [ngModel]="adjustmentForm.amount"
                  (ngModelChange)="adjustmentForm.amount = $event"
                  [placeholder]="t('customers.adjustment.amount_placeholder')"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('customers.adjustment.reason') }}</label>
                <input
                  type="text"
                  class="pos-input"
                  [ngModel]="adjustmentForm.reason"
                  (ngModelChange)="adjustmentForm.reason = $event"
                  [placeholder]="t('customers.adjustment.reason_placeholder')"
                />
              </div>
            </div>
            <div class="mt-5 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeAdjustmentModals()">
                {{ t('common.cancel') }}
              </button>
              <button
                class="pos-button bg-amber-600 hover:bg-amber-700"
                (click)="submitAdjustment('DEBIT_NOTE')"
                [disabled]="adjustmentLoading() || !hasPositiveAmount(adjustmentForm.amount)"
              >
                {{
                  adjustmentLoading() ? t('common.saving') : t('customers.adjustment.submit_debit')
                }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .customer-detail-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .customer-detail-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        background: #fff;
        box-shadow: none;
      }
      .customer-detail-header {
        padding: 1.05rem 1.25rem;
      }
      .customer-avatar {
        border: 1px solid #cbd5e1;
        border-radius: 0.4rem;
        box-shadow: none;
      }
      .customer-header-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        align-items: center;
        justify-content: flex-end;
      }
      .customer-header-more {
        display: inline-flex;
      }
      .customer-header-secondary {
        display: none;
      }
      .customer-primary-action {
        min-height: 2.5rem;
        border-color: #2ca01c;
        background: #2ca01c;
        color: #fff;
        box-shadow: none;
      }
      .customer-header-menu {
        position: absolute;
        top: calc(100% + 0.35rem);
        right: 0;
        z-index: 30;
        min-width: 13rem;
        border: 1px solid #e2e8f0;
        border-radius: 0.35rem;
        background: #fff;
        padding: 0.45rem;
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
      }
      .customer-header-menu-item {
        display: flex;
        width: 100%;
        align-items: flex-start;
        gap: 0.6rem;
        border: 0;
        border-radius: 0.3rem;
        background: transparent;
        padding: 0.7rem 0.8rem;
        color: #334155;
        text-align: left;
        font-size: 0.9rem;
        font-weight: 600;
      }
      .customer-header-menu-item span {
        display: grid;
        gap: 0.12rem;
      }
      .customer-header-menu-item strong {
        color: #1f2937;
        font-size: 0.88rem;
        line-height: 1.1;
      }
      .customer-header-menu-item small {
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 600;
        line-height: 1.2;
      }
      .customer-header-menu-item:hover {
        background: #f8fafc;
        color: #0f172a;
      }
      .customer-summary-strip {
        overflow: hidden;
        border: 1px solid #d9e2ea;
        border-radius: 0.45rem;
        background: #fff;
      }
      .customer-summary-panel {
        min-height: 8.25rem;
        border-right: 1px solid #e2e8f0;
        background: #fff;
        padding: 1rem 1.15rem;
      }
      .customer-summary-panel:nth-child(1) {
        box-shadow: inset 0 -0.38rem 0 #fb923c;
      }
      .customer-summary-panel:nth-child(2) {
        box-shadow: inset 0 -0.38rem 0 #60a5fa;
      }
      .customer-summary-panel:nth-child(3) {
        box-shadow: inset 0 -0.38rem 0 #2ca01c;
      }
      .customer-summary-panel:nth-child(4) {
        box-shadow: inset 0 -0.38rem 0 #cbd5e1;
      }
      .customer-summary-panel:hover {
        background: #f8fbf9;
      }
      .customer-summary-panel:last-child {
        border-right: 0;
      }
      .customer-tabs-section {
        padding: 0;
        border: 0 !important;
        background: transparent !important;
      }
      .customer-tab-shell {
        display: flex;
        flex-wrap: wrap;
        gap: 0;
        border-bottom: 1px solid #d9e2ea;
        background: #fff;
      }
      .customer-tab-button {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 2.9rem;
        padding: 0.65rem 1.05rem;
        border: 0;
        border-bottom: 3px solid transparent;
        border-radius: 0;
        background: transparent;
        color: #475569;
        font-size: 0.88rem;
        font-weight: 700;
        transition:
          background 140ms,
          color 140ms,
          border-color 140ms;
      }
      .customer-tab-button:hover {
        background: #f8fafc;
        color: #0f172a;
      }
      .customer-tab-button-active {
        background: #fff;
        border-bottom-color: #2ca01c;
        color: #1f7a1f;
        box-shadow: none;
      }
      .customer-tab-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 1.5rem;
        padding: 0.1rem 0.4rem;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.08);
        color: inherit;
        font-size: 0.72rem;
        font-weight: 800;
      }
      .customer-tab-button-active .customer-tab-count {
        background: #e8f5e6;
      }

      .customer-info-card,
      .customer-metric-card,
      .customer-flow-card {
        border: 1px solid #e2e8f0;
        border-radius: 0.35rem;
        background: #fff;
        padding: 0.85rem 1rem;
        box-shadow: none;
      }
      .customer-metric-card {
        background: #fff;
      }

      .info-label {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #64748b;
      }
      .info-value {
        margin-top: 0.2rem;
        font-size: 0.9rem;
        font-weight: 600;
        color: #1e293b;
      }

      .customer-business-actions {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.75rem;
        margin-top: 1rem;
      }
      .customer-business-action {
        display: grid;
        gap: 0.22rem;
        min-height: 4.4rem;
        border: 1px solid #d9e2ea;
        border-radius: 0.35rem;
        background: #fff;
        padding: 0.85rem 0.95rem;
        text-align: left;
        cursor: pointer;
        box-shadow: none;
      }
      .customer-business-action strong {
        color: #1f2937;
        font-size: 0.94rem;
        line-height: 1.15;
        font-weight: 800;
      }
      .customer-business-action span {
        color: #64748b;
        font-size: 0.76rem;
        line-height: 1.25;
        font-weight: 650;
      }
      .customer-business-action:hover:not(:disabled) {
        border-color: #8fb8a0;
        background: #f8fbf9;
      }
      .customer-business-action-primary {
        border-color: #2ca01c;
        background: #f0f9ee;
      }
      .customer-business-action-primary strong {
        color: #176b0b;
      }
      .customer-business-action:disabled {
        opacity: 0.48;
        cursor: not-allowed;
      }

      .customer-table-shell {
        border: 0;
        border-radius: 0;
        background: #fff;
        box-shadow: none;
        overflow-x: auto !important;
      }
      .customer-table-shell > div[class*='grid']:first-child {
        min-width: 920px;
        border-top: 1px solid #d8dee3 !important;
        border-bottom: 1px solid #c7d0d8 !important;
        background: #fff !important;
        color: #333 !important;
        padding: 0.72rem 0.85rem !important;
        font-size: 0.76rem !important;
        font-weight: 800 !important;
        letter-spacing: 0.02em !important;
      }
      .customer-table-shell > div:not(:first-child) {
        min-width: 920px;
      }
      .customer-table-shell > div:nth-child(2) > div[class*='grid'] {
        min-height: 3.35rem;
        padding: 0.72rem 0.85rem !important;
        border-bottom: 1px solid #d8dee3;
        color: #333;
      }
      .customer-table-shell > div:nth-child(2) > div[class*='grid']:hover {
        background: #f5f8f6 !important;
      }
      .customer-table-shell > div:nth-child(2) > div[class*='grid'] > div {
        min-width: 0;
        align-self: center;
      }
      .customer-table-shell .font-mono {
        font-family: inherit;
      }
      .customer-rule-note {
        border: 1px solid #d8e4df;
        background: #f7faf8;
        color: #40554d;
        border-radius: 0.35rem;
        padding: 0.7rem 0.85rem;
        font-size: 0.82rem;
        line-height: 1.45;
      }
      .customer-rule-note strong {
        color: #1f3d35;
        font-weight: 800;
      }
      .customer-table-shell .pos-pill,
      .customer-table-shell .rounded-full {
        border-radius: 0.2rem !important;
        padding: 0.25rem 0.5rem !important;
        font-size: 0.72rem !important;
        font-weight: 800 !important;
        white-space: nowrap;
      }
      .customer-table-shell .pos-secondary-button {
        min-height: 2rem;
        border-radius: 0.25rem;
        border-color: #b8c4ce;
        color: #126b86;
        font-size: 0.8rem;
        font-weight: 800;
        box-shadow: none;
        white-space: nowrap;
      }
      .customer-table-shell .pos-secondary-button:hover:not(:disabled) {
        background: #f4f6f8;
        border-color: #6b7280;
        color: #0b5d72;
      }
      .customer-table-shell button[class*='rounded-lg'] {
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem !important;
        background: #fff;
        color: #374151;
        font-weight: 900;
      }
      .customer-table-shell button[class*='rounded-lg']:hover {
        background: #f4f6f8 !important;
        color: #111827 !important;
      }
      .customer-table-shell + div,
      section.pos-section > div[class*='justify-between'][class*='text-xs'] {
        color: #4b5563 !important;
        font-size: 0.84rem !important;
        font-weight: 700;
      }
      section.pos-section > div[class*='justify-between'][class*='text-xs'] .pos-secondary-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 2.1rem;
        min-height: 2rem;
        border-radius: 0.25rem;
        border-color: #b8c4ce;
        background: #fff;
        color: #374151;
        font-size: 1rem;
        font-weight: 900;
        box-shadow: none;
      }
      section.pos-section
        > div[class*='justify-between'][class*='text-xs']
        .pos-secondary-button:hover:not(:disabled) {
        background: #f4f6f8;
        border-color: #6b7280;
      }
      .customer-detail-page section.pos-section > div:first-child .pos-tag {
        border-radius: 0.25rem;
        font-weight: 800;
        box-shadow: none;
      }
      .customer-detail-page section.pos-section input.pos-input {
        border-radius: 0.25rem;
        border-color: #b8c4ce;
        box-shadow: none;
      }
      .customer-detail-page section.pos-section input.pos-input:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c inset;
      }
      .customer-overview-grid .pos-section {
        min-height: 100%;
      }
      @media (max-width: 640px) {
        .customer-detail-page {
          width: 100%;
        }
        .customer-tab-shell {
          gap: 0.4rem;
        }
        .customer-tab-button {
          flex: 1 1 calc(50% - 0.4rem);
          justify-content: center;
        }
        .customer-summary-panel {
          border-right: 0;
          border-bottom: 1px solid #e2e8f0;
        }
        .customer-summary-panel:last-child {
          border-bottom: 0;
        }
        .customer-business-actions {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CustomerDetailPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private i18n = inject(I18nService);
  private settingsData = inject(SettingsDataService);

  t = (key: string) => this.i18n.t(key);

  readonly Math = Math;
  readonly Number = Number;
  readonly String = String;

  // ── State ───────────────────────────────────────────────────────────
  repaymentLoading = signal(false);
  refundLoading = signal(false);
  editLoading = signal(false);

  customer = signal<any | null>(null);
  invoices = signal<any[]>([]); // CustomerSaleResponse[]
  payments = signal<any[]>([]); // PaymentResponse[]
  ledger = signal<any[]>([]); // LedgerEntry[]
  ledgerMeta = signal<{ creditLimit: number; creditHold: boolean }>({
    creditLimit: 0,
    creditHold: false,
  });

  invoiceQuery = signal('');
  paymentQuery = signal('');
  invoicePage = signal(0);
  paymentPage = signal(0);
  readonly invoicePageSize = 8;
  readonly paymentPageSize = 8;

  showRepaymentModal = signal(false);
  showRefundModal = signal(false);
  showRefundApprovalModal = signal(false);
  showReceiptModal = signal(false);
  showEditModal = signal(false);
  showDeleteCustomerConfirm = signal(false);

  showOpeningBalanceModal = signal(false);
  showCreditNoteModal = signal(false);
  showDebitNoteModal = signal(false);
  headerMenuOpen = signal(false);
  pendingCollectRepayment = signal(false);
  pendingCollectSaleId = signal<number | null>(null);
  invoicesLoaded = signal(false);
  openingBalanceLoading = signal(false);
  openingBalanceForm: any = { amount: null, note: '' };
  adjustmentForm: any = { amount: null, reason: '', note: '' };
  adjustmentLoading = signal(false);

  actionMenuOpen = signal<number | null>(null);
  actionMenuPosition = signal<{ top: number; left: number } | null>(null);
  activeTab = signal<CustomerDetailTab>('OVERVIEW');
  repaymentMode = signal<'CREDIT' | 'PARTIAL' | 'FULL'>('PARTIAL');

  repaymentForm = signal<RepaymentForm>({
    amount: 0,
    paymentMethod: 'CASH',
    notes: '',
    saleId: null,
    maxAmount: null,
  });
  refundForm = signal({ saleId: 0, amount: 0, maxAmount: 0, method: 'CASH', reason: '' });
  refundLines = signal<RefundLineForm[]>([]);
  pendingRefundReq = signal<any | null>(null);
  refundPreviewLoading = signal(false);

  receiptLoading = signal(false);
  receiptData = signal<any | null>(null);

  invoiceSettings = signal<any>({ defaultInvoiceFormat: 'STANDARD' });
  businessSettings = signal<any>({ currency: 'KHR' });

  // Edit form — plain object (not a signal, simpler with ngModel)
  editForm: any = {};

  // ── Computed ────────────────────────────────────────────────────────
  customerId = computed(() => Number(this.route.snapshot.paramMap.get('id')) || 0);

  customerName = computed(() => {
    const c = this.customer();
    return c
      ? c.displayName || c.nameEn || c.nameKm || c.code || this.t('customer')
      : this.t('common.loading');
  });

  customerInitials = computed(() => {
    const name = this.customerName();
    return name.slice(0, 2).toUpperCase();
  });

  hasBusinessHistory = computed(
    () =>
      this.invoices().length > 0 ||
      this.payments().length > 0 ||
      this.ledger().length > 0 ||
      Number(this.customer()?.totalSales ?? 0) > 0 ||
      Number(this.customer()?.openingBalance ?? 0) > 0 ||
      Number(this.customer()?.creditBalance ?? 0) > 0
  );

  canDeleteCustomer = computed(() => !this.hasBusinessHistory());

  // ── AUTHORITATIVE BALANCE — from backend sync ────────────────────
  // `creditBalance` is recalculated by synchronizeCustomerState on every GET
  outstanding = computed(() => Math.max(0, Number(this.customer()?.creditBalance ?? 0)));
  creditLimit = computed(() => Math.max(0, Number(this.customer()?.creditLimit ?? 0)));
  totalSales = computed(() => Number(this.customer()?.totalSales ?? 0));

  totalPaid = computed(() =>
    this.payments()
      .filter(payment => Number(payment?.amount ?? 0) > 0)
      .reduce((sum, payment) => sum + Number(payment?.amount ?? 0), 0)
  );

  creditAvailable = computed(() =>
    this.creditLimit() > 0 ? Math.max(0, this.creditLimit() - this.outstanding()) : 0
  );

  creditUtilizationPct = computed(() => {
    const limit = this.creditLimit();
    if (limit <= 0) return 0;
    return Math.min(100, Math.round((this.outstanding() / limit) * 100));
  });

  averageSale = computed(() =>
    this.invoices().length ? this.totalSales() / this.invoices().length : 0
  );

  openReceivables = computed(() =>
    this.invoices().filter(s => this.isCustomerInvoiceSale(s) && this.saleBalance(s) > 0)
  );

  collectableSales = computed(() => this.invoices().filter(s => this.isCollectableSale(s)));

  salesReceipts = computed(() =>
    this.filteredInvoices().filter(sale => this.isSalesReceiptSale(sale))
  );

  customerInvoices = computed(() =>
    this.filteredInvoices().filter(sale => this.isCustomerInvoiceSale(sale))
  );

  refundRows = computed(() => {
    const refundedSales = this.invoices()
      .filter(sale =>
        ['REFUNDED', 'PARTIALLY_REFUNDED'].includes(String(sale?.status || '').toUpperCase())
      )
      .map(sale => ({
        actionId: this.saleActionKey(sale),
        saleId: Number(sale?.saleId ?? sale?.id ?? 0),
        reference: this.saleDocumentNumber(sale),
        createdAt: sale.updatedAt || sale.createdAt,
        amount: Math.max(0, Number(sale?.paidAmount ?? sale?.grandTotal ?? 0)),
        status: String(sale?.status || 'REFUNDED').replace(/_/g, ' '),
        reason: sale.refundReason || sale.notes || 'Sale refund',
      }));

    const negativePayments = this.payments()
      .filter(payment => Number(payment?.amount ?? 0) < 0)
      .map(payment => ({
        actionId: this.paymentActionKey(payment),
        paymentId: Number(payment?.id ?? payment?.paymentId ?? 0),
        saleId: Number(payment?.saleId ?? 0),
        reference: payment.referenceNumber || `PAY-${payment.id || payment.paymentId || ''}`,
        createdAt: payment.createdAt,
        amount: Math.abs(Number(payment.amount || 0)),
        status: payment.status || 'REFUND',
        reason: payment.notes || payment.description || 'Refund payment',
      }));

    return [...refundedSales, ...negativePayments].sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
  });

  adjustmentRows = computed(() =>
    [...this.ledger()]
      .filter(entry =>
        ['OPENING_BALANCE', 'CREDIT_NOTE', 'DEBIT_NOTE', 'WRITE_OFF'].includes(
          String(entry?.entryType || '').toUpperCase()
        )
      )
      .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''))
  );

  balanceDocuments = computed(() =>
    [...this.ledger()]
      .filter(entry => {
        const entryType = String(entry?.entryType || '').toUpperCase();
        if (entryType === 'OPENING_BALANCE' || entryType === 'CREDIT_SALE') {
          return Number(entry?.remainingAmount ?? entry?.amount ?? 0) > 0;
        }
        if (entryType === 'DEBIT_NOTE') {
          return Number(entry?.remainingAmount ?? entry?.amount ?? 0) > 0;
        }
        return false;
      })
      .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''))
  );

  hasOpeningBalanceHistory = computed(() =>
    this.ledger().some(entry => String(entry?.entryType || '').toUpperCase() === 'OPENING_BALANCE')
  );

  openingBalanceProjectedOutstanding = computed(() => {
    const amount = Math.max(0, Number(this.openingBalanceForm.amount || 0));
    return this.outstanding() + amount;
  });

  openingBalanceNeedsCare = computed(
    () =>
      this.hasOpeningBalanceHistory() ||
      this.outstanding() > 0 ||
      this.invoices().length > 0 ||
      this.payments().length > 0
  );

  hasPositiveAmount(value: any): boolean {
    return Number(value || 0) > 0;
  }

  selectedRepaymentSale = computed(() => {
    const saleId = this.repaymentForm().saleId;
    if (!saleId) return null;
    return this.collectableSales().find(s => Number(s.saleId) === Number(saleId)) || null;
  });

  repaymentMaxAmount = computed(() => {
    const selected = this.selectedRepaymentSale();
    if (selected) {
      return this.saleBalance(selected);
    }
    return this.outstanding();
  });

  repaymentRemaining = computed(() => {
    const max = this.repaymentMaxAmount();
    const amount = Number(this.repaymentForm().amount || 0);
    return Math.max(0, max - amount);
  });

  latestPayment = computed(() => {
    const payments = [...this.payments()];
    payments.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
    return payments[0] || null;
  });

  lastPaymentAmount = computed(() => {
    const p = this.latestPayment();
    return p ? this.formatCurrency(p.amount) : '—';
  });
  lastPaymentDate = computed(() => {
    const p = this.latestPayment();
    return p ? this.formatDate(p.createdAt) : this.t('customers.detail.no_payments_yet');
  });

  filteredInvoices = computed(() => {
    const q = this.invoiceQuery().trim().toLowerCase();
    const list = this.invoices();
    const filtered = q
      ? list.filter(
          s =>
            String(s.saleId).includes(q) ||
            this.saleDocumentNumber(s).toLowerCase().includes(q) ||
            String(s.documentType || '')
              .toLowerCase()
              .includes(q) ||
            (s.status || '').toLowerCase().includes(q)
        )
      : list;
    return [...filtered].sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
  });

  invoiceTotalPages = computed(() => Math.ceil(this.salesReceipts().length / this.invoicePageSize));
  pagedInvoices = computed(() => {
    const s = this.invoicePage() * this.invoicePageSize;
    return this.salesReceipts().slice(s, s + this.invoicePageSize);
  });

  filteredPayments = computed(() => {
    const q = this.paymentQuery().trim().toLowerCase();
    const list = this.payments();
    const filtered = q
      ? list.filter(
          p =>
            (p.paymentMethod || '').toLowerCase().includes(q) ||
            (p.status || '').toLowerCase().includes(q) ||
            (p.referenceNumber || '').toLowerCase().includes(q)
        )
      : list;
    return [...filtered].sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
  });

  paymentTotalPages = computed(() =>
    Math.ceil(this.filteredPayments().length / this.paymentPageSize)
  );
  pagedPayments = computed(() => {
    const s = this.paymentPage() * this.paymentPageSize;
    return this.filteredPayments().slice(s, s + this.paymentPageSize);
  });

  // ── Ledger: sorted ASC and running balance calculated client-side ──
  ledgerRows = computed(() => {
    const entries = [...this.ledger()].sort((a, b) => {
      const t = Date.parse(a.createdAt || '') - Date.parse(b.createdAt || '');
      if (t !== 0) return t;
      // tie-break by id fields
      return (
        Number(a.paymentId || a.saleId || a.openingBalanceId || 0) -
        Number(b.paymentId || b.saleId || b.openingBalanceId || 0)
      );
    });

    let running = 0;
    return entries.map(entry => {
      const amount = Number(entry.amount ?? 0);
      // positive = customer owes (debit); negative = customer paid (credit)
      const debit = amount > 0 ? amount : 0;
      const credit = amount < 0 ? Math.abs(amount) : 0;
      running += amount;
      return {
        ...entry,
        debit,
        credit,
        runningBalance: running,
        reference: this.ledgerRef(entry),
        typeLabel: this.ledgerTypeLabel(entry),
        typeClass: this.ledgerTypeClass(entry),
      };
    });
  });

  ledgerClosingBalance = computed(() => {
    const rows = this.ledgerRows();
    return rows.length ? Number(rows[rows.length - 1].runningBalance) : 0;
  });

  // ── Constructor ─────────────────────────────────────────────────────
  constructor() {
    this.api.get<any>('/api/settings/invoice').subscribe({
      next: res => {
        if (res) this.invoiceSettings.set(res);
      },
    });
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
    });
    this.route.queryParamMap.subscribe(params => {
      this.pendingCollectRepayment.set(params.get('collect') === '1');
      const saleId = Number(params.get('saleId') || 0);
      this.pendingCollectSaleId.set(saleId > 0 ? saleId : null);
      this.maybeOpenRepaymentFromQuery();
    });
    this.reload();
  }

  // ── Data Loading ────────────────────────────────────────────────────
  reload() {
    const id = this.customerId();
    if (!id) {
      this.toast.error(this.t('customers.detail.error_invalid_id'));
      return;
    }
    this.invoicesLoaded.set(false);

    this.api.get<any>(`/api/customers/${id}`).subscribe({
      next: res => {
        this.customer.set(res);
        this.maybeOpenRepaymentFromQuery();
      },
      error: err => {
        if (err.status !== 403) this.toast.error(this.t('customers.detail.error_load'));
      },
    });

    this.api.get<any[]>(`/api/customers/${id}/history`).subscribe({
      next: res => {
        this.invoices.set(res || []);
        this.invoicesLoaded.set(true);
        this.invoicePage.set(0);
        this.maybeOpenRepaymentFromQuery();
      },
      error: () => {
        this.invoices.set([]);
        this.invoicesLoaded.set(true);
        this.maybeOpenRepaymentFromQuery();
      },
    });

    this.api.get<any>(`/api/payments/customer/${id}`).subscribe({
      next: res => {
        this.payments.set(res?.payments || []);
        this.paymentPage.set(0);
      },
      error: () => this.payments.set([]),
    });

    this.api.get<any>(`/api/customers/${id}/credit-ledger`).subscribe({
      next: res => {
        this.ledger.set(res?.entries || []);
        this.ledgerMeta.set({
          creditLimit: Number(res?.creditLimit ?? 0),
          creditHold: res?.creditHold === true,
        });
      },
      error: () => this.ledger.set([]),
    });
  }

  // ── Aging (computed from own sales data — no global AR call needed) ─
  agingAmount(bucket: string): number {
    const now = Date.now();
    return this.openReceivables()
      .filter(sale => this.agingBucket(Date.parse(sale.createdAt || ''), now) === bucket)
      .reduce(
        (sum, sale) =>
          sum + Math.max(0, Number(sale.grandTotal ?? 0) - Number(sale.paidAmount ?? 0)),
        0
      );
  }

  private agingBucket(saleMs: number, nowMs: number): string {
    const days = Math.max(0, Math.floor((nowMs - saleMs) / 86400000));
    if (days === 0) return 'Current';
    if (days <= 30) return '1-30';
    if (days <= 60) return '31-60';
    return '61+';
  }

  agingClass(agingDays: number | null, entryType: string): string {
    if (entryType !== 'CREDIT_SALE' || agingDays == null) return 'text-slate-400';
    if (agingDays <= 0) return 'text-emerald-600';
    if (agingDays <= 30) return 'text-amber-600';
    if (agingDays <= 60) return 'text-orange-600';
    return 'text-rose-700 font-bold';
  }

  // ── Edit Customer ───────────────────────────────────────────────────
  // ── Edit Customer ───────────────────────────────────────────────────
  openEditModal() {
    const c = this.customer();
    if (!c?.id) return;
    this.router.navigate(['/customers', c.id, 'edit']);
  }

  closeEditModal() {
    this.showEditModal.set(false);
  }

  submitEdit() {
    const id = this.customerId();
    if (!id) return;
    const payload = { ...this.editForm };
    this.editLoading.set(true);
    this.api.put<any>(`/api/customers/${id}`, payload).subscribe({
      next: res => {
        this.customer.set(res);
        this.toast.success('Customer updated');
        this.showEditModal.set(false);
      },
      error: err => {
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to update');
      },
      complete: () => this.editLoading.set(false),
    });
  }

  // ── Repayment ────────────────────────────────────────────────────────
  maybeOpenRepaymentFromQuery() {
    if (!this.pendingCollectRepayment() || this.showRepaymentModal()) return;
    const saleId = this.pendingCollectSaleId();
    if (saleId) {
      if (!this.invoicesLoaded()) return;
      const sale = this.collectableSales().find(
        entry => Number(entry.saleId || entry.id) === saleId
      );
      if (sale && this.saleBalance(sale) > 0) {
        this.openRepaymentForSale(sale);
      } else if (this.outstanding() > 0) {
        this.openRepaymentModal();
      } else {
        this.toast.warning('This sale does not have a collectable balance.');
      }
    } else {
      if (this.outstanding() <= 0) return;
      this.openRepaymentModal();
    }
    this.pendingCollectRepayment.set(false);
    this.pendingCollectSaleId.set(null);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { collect: null, saleId: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  openOpeningBalanceModal() {
    if (this.hasOpeningBalanceHistory()) {
      this.toast.warning(this.t('customers.opening_balance.already_exists'));
      return;
    }
    this.openingBalanceForm = {
      amount: null,
      note: '',
    };
    this.closeHeaderMenu();
    this.showOpeningBalanceModal.set(true);
  }

  closeOpeningBalanceModal() {
    this.showOpeningBalanceModal.set(false);
    this.closeHeaderMenu();
  }

  openAdjustmentModal(type: 'CREDIT_NOTE' | 'DEBIT_NOTE') {
    this.adjustmentForm = { amount: null, reason: '', note: '' };
    this.closeHeaderMenu();
    this.showCreditNoteModal.set(type === 'CREDIT_NOTE');
    this.showDebitNoteModal.set(type === 'DEBIT_NOTE');
  }

  closeAdjustmentModals() {
    this.showCreditNoteModal.set(false);
    this.showDebitNoteModal.set(false);
  }

  projectedAdjustmentBalance(type: 'CREDIT_NOTE' | 'DEBIT_NOTE'): number {
    const amount = Math.max(0, Number(this.adjustmentForm.amount || 0));
    if (type === 'CREDIT_NOTE') {
      return Math.max(0, this.outstanding() - amount);
    }
    return this.outstanding() + amount;
  }

  openRepaymentModal() {
    const max = this.outstanding();
    this.repaymentForm.set({
      amount: max > 0 ? max : 0,
      paymentMethod: 'CASH',
      notes: '',
      saleId: null,
      maxAmount: max,
    });
    this.repaymentMode.set(max > 0 ? 'FULL' : 'PARTIAL');
    this.closeHeaderMenu();
    this.showRepaymentModal.set(true);
  }

  openRepaymentForSale(sale: any) {
    const balance = this.saleBalance(sale);
    this.repaymentForm.set({
      amount: balance,
      paymentMethod: 'CASH',
      notes: this.repaymentNoteForSale(sale.saleId),
      saleId: sale.saleId,
      maxAmount: balance,
    });
    this.repaymentMode.set('FULL');
    this.showRepaymentModal.set(true);
    this.actionMenuOpen.set(null);
  }

  closeRepaymentModal() {
    this.showRepaymentModal.set(false);
  }

  setRepaymentMode(mode: 'CREDIT' | 'PARTIAL' | 'FULL') {
    this.repaymentMode.set(mode);
    if (mode === 'CREDIT') {
      this.repaymentForm.set({ ...this.repaymentForm(), amount: 0 });
      return;
    }
    const max = this.repaymentMaxAmount();
    if (mode === 'FULL') {
      this.repaymentForm.set({ ...this.repaymentForm(), amount: max });
      return;
    }
    this.repaymentForm.set({
      ...this.repaymentForm(),
      amount: Math.min(Number(this.repaymentForm().amount || 0), max),
    });
  }

  updateRepayment(field: keyof RepaymentForm, value: any) {
    if (field === 'amount') {
      const maxAmount = this.repaymentMaxAmount();
      const amount = Math.max(0, Number(value || 0));
      this.repaymentForm.set({
        ...this.repaymentForm(),
        amount: Math.min(amount, maxAmount),
      });
      if (this.repaymentMode() === 'FULL' && Math.min(amount, maxAmount) < maxAmount) {
        this.repaymentMode.set('PARTIAL');
      }
      return;
    }
    this.repaymentForm.set({ ...this.repaymentForm(), [field]: value });
  }

  selectRepaymentTarget(value: number | string) {
    const saleId = value === 'ALL' ? null : Number(value) || null;
    const selected = saleId
      ? this.collectableSales().find(s => Number(s.saleId) === saleId) || null
      : null;
    const maxAmount = selected ? this.saleBalance(selected) : this.outstanding();
    const nextAmount =
      this.repaymentMode() === 'FULL'
        ? maxAmount
        : Math.min(Number(this.repaymentForm().amount || 0), maxAmount);

    this.repaymentForm.set({
      ...this.repaymentForm(),
      saleId,
      maxAmount,
      amount: nextAmount,
      notes: selected ? this.repaymentNoteForSale(selected.saleId) : '',
    });
  }

  applyRepaymentPreset(percent: number) {
    const max = this.repaymentMaxAmount();
    const rounded =
      percent === 100 ? max : Math.max(0, Math.round((max * percent) / 100 / 100) * 100);
    this.repaymentForm.set({ ...this.repaymentForm(), amount: rounded });
    if (percent === 100) {
      this.repaymentMode.set('FULL');
    } else if (this.repaymentMode() === 'FULL') {
      this.repaymentMode.set('PARTIAL');
    }
  }

  repaymentActionLabel(): string {
    switch (this.repaymentMode()) {
      case 'FULL':
        return this.t('customers.detail.repayment_modal.collect_full');
      case 'PARTIAL':
        return this.t('customers.detail.repayment_modal.collect_partial');
      default:
        return this.t('customers.detail.repayment_modal.collect');
    }
  }

  submitRepayment() {
    if (this.repaymentMode() === 'CREDIT') {
      this.openPosCredit();
      return;
    }
    const id = this.customerId();
    const payload = this.repaymentForm();
    if (!payload.amount || Number(payload.amount) <= 0) {
      this.toast.error(this.t('customers.detail.repayment_modal.error_amount_required'));
      return;
    }
    const maxAmount = this.repaymentMaxAmount();
    if (Number(payload.amount) > Number(maxAmount)) {
      this.toast.error(this.t('customers.detail.repayment_modal.error_exceeds'));
      return;
    }
    this.repaymentLoading.set(true);
    const selectedSale = payload.saleId
      ? this.collectableSales().find(s => Number(s.saleId) === Number(payload.saleId)) || null
      : null;
    const useCreditRepayment = selectedSale ? this.isCreditReceivableSale(selectedSale) : false;
    const endpoint = payload.saleId
      ? useCreditRepayment
        ? `/api/pos/sales/${payload.saleId}/repayments`
        : `/api/pos/sales/${payload.saleId}/pay`
      : `/api/customers/${id}/repayments`;
    const body = payload.saleId
      ? useCreditRepayment
        ? { amount: Number(payload.amount), method: payload.paymentMethod, notes: payload.notes }
        : { payments: [{ method: payload.paymentMethod, amount: Number(payload.amount) }] }
      : {
          amount: Number(payload.amount),
          paymentMethod: payload.paymentMethod,
          notes: payload.notes,
        };
    this.api.post(endpoint, body).subscribe({
      next: () => {
        this.toast.success(this.t('customers.detail.repayment_modal.success_recorded'));
        this.showRepaymentModal.set(false);
        this.reload(); // triggers balance recalculation on backend
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || 'Failed to record repayment');
      },
      complete: () => this.repaymentLoading.set(false),
    });
  }

  // ── Refund ───────────────────────────────────────────────────────────
  openRefundModal(sale: any) {
    const max = Number(sale.paidAmount || 0);
    this.refundForm.set({
      saleId: sale.saleId || sale.id,
      amount: max,
      maxAmount: max,
      method: 'CASH',
      reason: '',
    });
    this.refundLines.set([]);
    this.showRefundModal.set(true);
    this.actionMenuOpen.set(null);
    this.refundPreviewLoading.set(true);
    this.api.get<any>(`/api/pos/sales/${sale.saleId || sale.id}/receipt`).subscribe({
      next: receipt => {
        const lines = (receipt?.lines || [])
          .map((line: any) => {
            const soldQty = Number(line.qty || 0);
            const refundedQty = Number(line.refundedQty || 0);
            const refundableQty = Math.max(0, soldQty - refundedQty);
            const lineTotal = Number(line.lineTotal);
            const unitPrice =
              soldQty > 0 && lineTotal > 0 ? lineTotal / soldQty : Number(line.unitPrice || 0);
            return {
              saleLineId: Number(line.saleLineId || 0),
              name: line.nameKm || line.nameEn || 'Item',
              soldQty,
              refundedQty,
              refundableQty,
              unitPrice: Number(unitPrice.toFixed(2)),
              selectedQty: 0,
            } satisfies RefundLineForm;
          })
          .filter((l: RefundLineForm) => l.saleLineId > 0 && l.refundableQty > 0);
        this.refundLines.set(lines);
      },
      error: () => this.refundLines.set([]),
      complete: () => this.refundPreviewLoading.set(false),
    });
  }

  closeRefundModal() {
    this.showRefundModal.set(false);
    this.refundLines.set([]);
    this.pendingRefundReq.set(null);
    this.showRefundApprovalModal.set(false);
  }

  updateRefund(field: 'amount' | 'method' | 'reason', value: any) {
    this.refundForm.set({ ...this.refundForm(), [field]: value });
  }

  updateRefundLineQty(index: number, value: any) {
    const lines = [...this.refundLines()];
    const line = lines[index];
    if (!line) return;
    const n = Number(value);
    line.selectedQty = Number.isFinite(n) ? Math.min(Math.max(0, n), line.refundableQty) : 0;
    this.refundLines.set(lines);
    const total = lines.reduce((s, l) => s + l.selectedQty * l.unitPrice, 0);
    this.refundForm.set({ ...this.refundForm(), amount: Number(total.toFixed(2)) });
  }

  selectedRefundLines() {
    return this.refundLines()
      .filter(l => l.selectedQty > 0)
      .map(l => ({ saleLineId: l.saleLineId, quantity: l.selectedQty }));
  }

  refundRequiresApproval(): boolean {
    const p = this.refundForm();
    const amount = Number(p.amount || 0);
    return (
      this.selectedRefundLines().length === 0 ||
      String(p.method || '').toUpperCase() !== 'CASH' ||
      amount >= Number(p.maxAmount || 0)
    );
  }

  submitRefund() {
    const p = this.refundForm();
    if (!p.saleId) {
      this.toast.error('Invalid sale');
      return;
    }
    if (!p.amount || Number(p.amount) <= 0) {
      this.toast.error('Enter refund amount');
      return;
    }
    if (!p.reason?.trim()) {
      this.toast.error('Refund reason is required');
      return;
    }
    if (Number(p.amount) > Number(p.maxAmount)) {
      this.toast.error('Refund exceeds paid amount');
      return;
    }

    const lines = this.selectedRefundLines();
    this.refundLoading.set(true);
    const body: any = { amount: Number(p.amount), method: p.method, reason: p.reason };
    if (lines.length > 0) body.lines = lines;

    if (this.refundRequiresApproval()) {
      this.refundLoading.set(false);
      this.pendingRefundReq.set(body);
      this.showRefundApprovalModal.set(true);
      return;
    }
    this.postRefund(body);
  }

  submitApprovedRefund(approval: { email: string; password: string; note: string }) {
    const body = this.pendingRefundReq();
    if (!body) {
      this.toast.error('Request expired');
      return;
    }
    this.showRefundApprovalModal.set(false);
    this.postRefund({
      ...body,
      managerEmail: approval.email,
      managerPassword: approval.password,
      approvalReason: approval.note,
      forceApproval: true,
    });
  }

  closeRefundApprovalModal() {
    this.showRefundApprovalModal.set(false);
    this.pendingRefundReq.set(null);
  }

  private postRefund(body: any) {
    this.refundLoading.set(true);
    this.api.post(`/api/pos/sales/${this.refundForm().saleId}/refund`, body).subscribe({
      next: () => {
        this.toast.success('Refund processed');
        this.showRefundModal.set(false);
        this.showRefundApprovalModal.set(false);
        this.refundLines.set([]);
        this.pendingRefundReq.set(null);
        this.reload(); // recalculates balance
      },
      error: err => {
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to process refund');
      },
      complete: () => this.refundLoading.set(false),
    });
  }

  // ── Receipt / PDF ────────────────────────────────────────────────────
  openReceiptModal(saleOrId: any) {
    this.actionMenuOpen.set(null);
    const sale = typeof saleOrId === 'object' ? saleOrId : null;
    const saleId = Number(sale?.saleId ?? sale?.id ?? saleOrId);
    const fmt = this.invoiceSettings()?.defaultInvoiceFormat;
    if (fmt === 'STANDARD' || fmt === 'THERMAL') {
      this.openInvoicePdf(sale || saleId, fmt === 'THERMAL');
      return;
    }
    this.showReceiptModal.set(true);
    this.receiptLoading.set(true);
    this.api.get<any>(`/api/pos/sales/${saleId}/receipt`).subscribe({
      next: res => this.receiptData.set(res),
      error: err => {
        if (err.status !== 403) this.toast.error('Failed to load receipt');
      },
      complete: () => this.receiptLoading.set(false),
    });
  }

  closeReceiptModal() {
    this.showReceiptModal.set(false);
    this.receiptData.set(null);
  }

  openInvoicePdf(saleOrId: any, thermal = false) {
    const sale = typeof saleOrId === 'object' ? saleOrId : null;
    const saleId = Number(sale?.saleId ?? sale?.id ?? saleOrId);
    const baseUrl =
      sale && this.isSalesReceiptSale(sale) ? `/sales-receipts/${saleId}` : `/invoice/${saleId}`;
    const url = `${baseUrl}${thermal ? '?thermal=true' : ''}`;
    const w = window.open(url, '_blank');
    if (!w) this.toast.error('Popup blocked. Allow popups to print.');
    this.actionMenuOpen.set(null);
  }

  openPaymentSource(payment: any) {
    const saleId = Number(payment?.saleId || 0);
    if (!saleId) {
      this.showPaymentLockedReason(payment);
      return;
    }
    const source = String(payment?.saleDocumentNumber || '').toUpperCase();
    const baseUrl = source.startsWith('SR-') ? `/sales-receipts/${saleId}` : `/invoice/${saleId}`;
    const w = window.open(baseUrl, '_blank');
    if (!w) this.toast.error('Popup blocked. Allow popups to view the source document.');
  }

  editPayment(payment: any) {
    const paymentId = Number(payment?.id ?? payment?.paymentId ?? 0);
    if (!paymentId) return;
    const amountInput = prompt('Payment amount:', String(Number(payment?.amount || 0)));
    if (amountInput === null) return;
    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount < 0) {
      this.toast.error('Payment amount must be zero or greater.');
      return;
    }
    const methodInput = prompt(
      'Payment method (CASH, KHQR, ABA, WING, CARD, BANK_TRANSFER):',
      this.paymentMethodCode(payment?.paymentMethod)
    );
    if (methodInput === null) return;
    const method = this.paymentMethodCode(methodInput);
    if (!method) {
      this.toast.error('Payment method is required.');
      return;
    }
    const notes = prompt('Payment notes:', payment?.notes || '') ?? '';
    const reason = prompt('Reason for edit (required for audit):', '') ?? '';
    if (!reason.trim()) {
      this.toast.warning('Payment edit needs a reason for audit history.');
      return;
    }
    this.actionMenuOpen.set(null);
    this.api
      .put(`/api/payments/${paymentId}`, {
        amount,
        paymentMethod: method,
        notes,
        reason,
      })
      .subscribe({
        next: () => {
          this.toast.success('Payment updated');
          this.reload();
        },
        error: err => {
          if (err.status !== 403)
            this.toast.error(err.error?.message || 'Failed to update payment');
        },
      });
  }

  deletePayment(payment: any) {
    const paymentId = Number(payment?.id ?? payment?.paymentId ?? 0);
    if (!paymentId) return;
    const reason = prompt('Reason for delete payment (required for audit):') ?? '';
    if (!reason.trim()) {
      this.toast.warning('Payment delete needs a reason for audit history.');
      return;
    }
    this.actionMenuOpen.set(null);
    this.api.delete(`/api/payments/${paymentId}?reason=${encodeURIComponent(reason)}`).subscribe({
      next: () => {
        this.toast.success('Payment deleted');
        this.reload();
      },
      error: err => {
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to delete payment');
      },
    });
  }

  private paymentMethodCode(value: any): string {
    const raw = String(value || 'CASH')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '_');
    if (raw === 'BANK_TRANSFER' || raw === 'TRANSFER') return 'BANK_TRANSFER';
    if (raw === 'CREDIT_CARD' || raw === 'DEBIT_CARD') return 'CARD';
    if (['CASH', 'KHQR', 'ABA', 'WING', 'CARD'].includes(raw)) return raw;
    return raw || 'CASH';
  }

  paymentSourceRoute(payment: any): any[] | null {
    const saleId = Number(payment?.saleId || 0);
    if (!saleId) return null;
    const source = String(payment?.saleDocumentNumber || '').toUpperCase();
    return source.startsWith('SR-') ? ['/sales-receipts', saleId] : ['/invoice', saleId];
  }

  getDefaultInvoiceFormat(): string {
    return this.invoiceSettings()?.defaultInvoiceFormat || 'STANDARD';
  }

  // ── Void ─────────────────────────────────────────────────────────────
  voidSale(saleId: number) {
    const reason = prompt('Reason for cancel/void (required for audit):') ?? '';
    if (!reason.trim()) {
      this.toast.warning('Cancel/void needs a reason for audit history.');
      return;
    }
    this.api.put(`/api/pos/sales/${saleId}/void`, { reason }).subscribe({
      next: () => {
        this.toast.success('Transaction cancelled/voided');
        this.reload();
      },
      error: err => {
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to cancel/void');
      },
    });
    this.actionMenuOpen.set(null);
  }

  editSale(sale: any) {
    const saleId = Number(sale?.saleId ?? sale?.id ?? 0);
    if (!saleId) return;
    this.actionMenuOpen.set(null);
    this.router.navigate(['/sales-orders', saleId, 'edit']);
  }

  deleteSale(sale: any) {
    const saleId = Number(sale?.saleId ?? sale?.id ?? 0);
    if (!saleId) return;
    const reason = prompt('Reason for delete (required for audit):') ?? '';
    if (!reason.trim()) {
      this.toast.warning('Delete needs a reason for audit history.');
      return;
    }
    this.api.delete(`/api/pos/sales/${saleId}?reason=${encodeURIComponent(reason)}`).subscribe({
      next: () => {
        this.toast.success('Transaction deleted');
        this.reload();
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || 'Failed to delete transaction');
      },
    });
    this.actionMenuOpen.set(null);
  }

  showTransactionLockedReason(sale: any) {
    const status = String(sale?.status || '').toUpperCase();
    if (
      ['PAID', 'CREDIT'].includes(status) ||
      this.saleBalance(sale) > 0 ||
      Number(sale?.paidAmount || 0) > 0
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
    this.toast.info('This transaction is read-only from customer detail.');
  }

  showPaymentLockedReason(_payment: any) {
    this.toast.info(
      'Payment details are audit history. Use the source sale, refund, credit note, debit note, or another collection entry to correct cash and balance.'
    );
  }

  showRefundLockedReason(_refund: any) {
    this.toast.info(
      'Refund details are audit history. Use the source transaction or a new correction note if the customer balance needs another adjustment.'
    );
  }

  showLedgerLockedReason(_entry: any) {
    this.toast.info(
      'Ledger rows explain balance history. Use Debit Note, Credit Note, or Opening Balance actions to make corrections.'
    );
  }

  // ── Delete ───────────────────────────────────────────────────────────
  deleteCustomer() {
    if (!this.customer()) return;
    if (!this.canDeleteCustomer()) {
      this.showDeleteCustomerConfirm.set(true);
      this.toast.warning(
        'This customer has business history. Set status to Inactive instead of deleting.'
      );
      return;
    }
    this.showDeleteCustomerConfirm.set(true);
  }

  confirmDeleteCustomer() {
    const c = this.customer();
    if (!c) return;
    if (!this.canDeleteCustomer()) {
      this.toast.warning(
        'Cannot delete customers with receipts, invoices, payments, or ledger history.'
      );
      return;
    }
    this.showDeleteCustomerConfirm.set(false);
    this.api.delete(`/api/customers/${c.id}`).subscribe({
      next: () => {
        this.toast.success('Customer deleted');
        this.router.navigate(['/customers']);
      },
      error: err => {
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to delete');
      },
    });
  }

  // ── Print ledger ─────────────────────────────────────────────────────
  printLedger() {
    window.print();
  }

  // ── Navigation ───────────────────────────────────────────────────────
  viewInPos() {
    this.router.navigate(['/pos'], { queryParams: { customerId: this.customerId() } });
  }

  openCustomerSalesOrders() {
    this.router.navigate(['/sales-invoices'], {
      queryParams: { customerId: this.customerId(), customer: this.customerName() },
    });
  }

  openPosCredit() {
    this.showRepaymentModal.set(false);
    this.router.navigate(['/pos'], {
      queryParams: { customerId: this.customerId(), mode: 'credit' },
    });
  }

  // ── Action Menu ──────────────────────────────────────────────────────
  toggleHeaderMenu() {
    this.headerMenuOpen.set(!this.headerMenuOpen());
  }
  closeHeaderMenu() {
    this.headerMenuOpen.set(false);
  }
  toggleActionMenu(event: MouseEvent, saleId: number) {
    if (this.actionMenuOpen() === saleId) {
      this.actionMenuOpen.set(null);
      this.actionMenuPosition.set(null);
      return;
    }

    const trigger = event.currentTarget as HTMLElement | null;
    if (!trigger) {
      this.actionMenuOpen.set(saleId);
      this.actionMenuPosition.set(null);
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const menuWidth = 196;
    const viewportWidth =
      typeof window !== 'undefined' ? window.innerWidth : rect.right + menuWidth;
    const left = Math.min(
      Math.max(12, rect.right - menuWidth),
      Math.max(12, viewportWidth - menuWidth - 12)
    );
    const top = Math.max(12, rect.top - 8);

    this.actionMenuOpen.set(saleId);
    this.actionMenuPosition.set({ top, left });
  }

  saleActionKey(sale: any): number {
    return Number(sale?.saleId ?? sale?.id ?? 0);
  }

  balanceActionKey(entry: any): number {
    if (String(entry?.entryType || '').toUpperCase() === 'CREDIT_SALE') {
      return this.saleActionKey(entry);
    }
    return 1000000 + Number(entry?.id ?? entry?.ledgerId ?? entry?.entryId ?? 0);
  }

  paymentActionKey(payment: any): number {
    return 2000000 + Number(payment?.id ?? payment?.paymentId ?? 0);
  }

  ledgerActionKey(entry: any): number {
    return 3000000 + Number(entry?.id ?? entry?.ledgerId ?? entry?.entryId ?? 0);
  }

  closeActionMenu() {
    this.actionMenuOpen.set(null);
    this.actionMenuPosition.set(null);
    this.closeHeaderMenu();
  }

  // ── Pagination ───────────────────────────────────────────────────────
  updateInvoiceQuery(v: string) {
    this.invoiceQuery.set(v);
    this.invoicePage.set(0);
  }
  updatePaymentQuery(v: string) {
    this.paymentQuery.set(v);
    this.paymentPage.set(0);
  }
  nextInvoicePage() {
    if (this.invoicePage() + 1 < this.invoiceTotalPages()) this.invoicePage.update(p => p + 1);
  }
  previousInvoicePage() {
    if (this.invoicePage() > 0) this.invoicePage.update(p => p - 1);
  }
  nextPaymentPage() {
    if (this.paymentPage() + 1 < this.paymentTotalPages()) this.paymentPage.update(p => p + 1);
  }
  previousPaymentPage() {
    if (this.paymentPage() > 0) this.paymentPage.update(p => p - 1);
  }

  // ── Helpers ──────────────────────────────────────────────────────────
  saleBalance(sale: any): number {
    if (sale?.remainingAmount != null && sale?.grandTotal == null) {
      return Math.max(0, Number(sale.remainingAmount || 0));
    }
    return Math.max(
      0,
      Number(sale?.grandTotal ?? sale?.amount ?? 0) - Number(sale?.paidAmount ?? 0)
    );
  }

  isCreditReceivableSale(sale: any): boolean {
    return String(sale?.status || '').toUpperCase() === 'CREDIT';
  }

  isCollectableSale(sale: any): boolean {
    const status = String(sale?.status || '').toUpperCase();
    if (['DRAFT', 'HOLD', 'VOID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(status)) {
      return false;
    }
    return this.saleBalance(sale) > 0;
  }

  isSalesReceiptSale(sale: any): boolean {
    const docType = String(sale?.documentType || '').toUpperCase();
    if (docType === 'SALE_RECEIPT') return true;
    if (docType === 'INVOICE') return false;

    const status = String(sale?.status || '').toUpperCase();
    const terms = String(sale?.paymentTerms || sale?.terms || '').toUpperCase();
    const receiptSource = terms === 'CASH' || !!(sale?.shiftId || sale?.cashierName);
    if (['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'DRAFT', 'HOLD', 'CREDIT'].includes(status)) {
      return false;
    }
    return receiptSource && Number(sale?.paidAmount ?? 0) > 0 && this.saleBalance(sale) <= 0;
  }

  isCustomerInvoiceSale(sale: any): boolean {
    const docType = String(sale?.documentType || '').toUpperCase();
    if (docType === 'SALE_RECEIPT') return false;
    if (docType === 'INVOICE') {
      const status = String(sale?.status || '').toUpperCase();
      return !['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'DRAFT', 'HOLD'].includes(status);
    }

    const status = String(sale?.status || '').toUpperCase();
    if (['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'DRAFT', 'HOLD'].includes(status)) {
      return false;
    }
    return status === 'CREDIT' || this.saleBalance(sale) > 0 || !this.isSalesReceiptSale(sale);
  }

  saleDocumentNumber(sale: any): string {
    const explicit = String(sale?.documentNumber || '').trim();
    if (explicit) return explicit;

    const id = Number(sale?.saleId ?? sale?.id ?? 0);
    const prefix = this.isSalesReceiptSale(sale) ? 'SR' : 'INV';
    return `${prefix}-${String(id).padStart(5, '0')}`;
  }

  invoiceBusinessStatus(sale: any): string {
    const balance = this.saleBalance(sale);
    const paid = Number(sale?.paidAmount ?? 0);
    if (balance <= 0 && paid > 0) return 'PAID';
    if (paid > 0 && balance > 0) return 'PARTIAL';
    return 'UNPAID';
  }

  invoiceDueDate(sale: any): any {
    if (sale?.creditDueAt) return sale.creditDueAt;
    const createdAt = sale?.createdAt;
    if (!createdAt) return null;
    const d = new Date(createdAt);
    if (isNaN(d.getTime())) return createdAt;
    d.setDate(d.getDate() + this.paymentTermDays(sale?.paymentTerms));
    return d;
  }

  invoiceDueClass(sale: any): string {
    if (this.saleBalance(sale) <= 0) return 'text-emerald-600';
    const due = new Date(this.invoiceDueDate(sale));
    if (isNaN(due.getTime())) return 'text-slate-500';
    return due.getTime() < Date.now() ? 'text-rose-600' : 'text-slate-600';
  }

  invoiceAgeText(sale: any): string {
    if (this.saleBalance(sale) <= 0) return 'Settled';
    const days = this.invoiceAgeDays(sale);
    if (days === null) return '—';
    if (days < 0) return 'Current';
    if (days === 0) return 'Due today';
    return `${days}d overdue`;
  }

  invoiceAgeClass(sale: any): string {
    if (this.saleBalance(sale) <= 0) return 'pos-pill-success';
    const days = this.invoiceAgeDays(sale);
    if (days === null || days < 0) return 'pos-pill-muted';
    if (days === 0) return 'pos-pill-warning';
    return 'pos-pill-danger';
  }

  private invoiceAgeDays(sale: any): number | null {
    const due = this.invoiceDueDate(sale);
    if (!due) return null;
    const dueDate = new Date(due);
    if (isNaN(dueDate.getTime())) return null;
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const dueStart = new Date(
      dueDate.getFullYear(),
      dueDate.getMonth(),
      dueDate.getDate()
    ).getTime();
    return Math.floor((todayStart - dueStart) / 86400000);
  }

  private paymentTermDays(value: any): number {
    const terms = String(value || '').toUpperCase();
    if (!terms || terms === 'CASH') return 0;
    const match = terms.match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  canEditSale(sale: any): boolean {
    return !!sale;
  }

  canVoidSale(status: string) {
    return true;
  }
  canRefundSale(status: string, paid: any) {
    return (
      ['PAID', 'PARTIALLY_REFUNDED'].includes(String(status || '').toUpperCase()) &&
      Number(paid || 0) > 0
    );
  }

  saleStatusClass(status: string): string {
    switch (status) {
      case 'PAID':
        return 'pos-pill-success';
      case 'CREDIT':
        return 'pos-pill-warning';
      case 'VOID':
      case 'REFUNDED':
      case 'PARTIALLY_REFUNDED':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  balanceDocumentReference(entry: any): string {
    if (entry.entryType === 'OPENING_BALANCE' && entry.openingBalanceId)
      return `OPEN-${entry.openingBalanceId}`;
    return this.ledgerRef(entry);
  }

  adjustmentImpactLabel(entry: any): string {
    const entryType = String(entry?.entryType || '').toUpperCase();
    if (
      entryType === 'CREDIT_NOTE' ||
      entryType === 'WRITE_OFF' ||
      Number(entry?.amount || 0) < 0
    ) {
      return 'Balance decreases';
    }
    return 'Balance increases';
  }

  adjustmentImpactClass(entry: any): string {
    return this.adjustmentImpactLabel(entry) === 'Balance decreases'
      ? 'text-emerald-700'
      : 'text-amber-700';
  }

  balanceDocumentType(entry: any): string {
    return this.ledgerTypeLabel(entry);
  }

  balanceDocumentAmount(entry: any): number {
    const entryType = String(entry?.entryType || '').toUpperCase();
    if (entryType === 'OPENING_BALANCE' || entryType === 'CREDIT_SALE') {
      return Math.abs(Number(entry?.remainingAmount ?? entry?.amount ?? 0));
    }
    return Math.abs(Number(entry?.amount ?? 0));
  }

  balanceDocumentAmountClass(entry: any): string {
    return Number(entry?.amount ?? 0) < 0 ? 'text-emerald-700' : 'text-amber-700';
  }

  balanceDocumentClass(entry: any): string {
    return this.ledgerTypeClass(entry);
  }

  customerStatusLabel(): string {
    const s = (this.customer()?.status || '').toUpperCase();
    return s === 'INACTIVE' ? 'Inactive' : s === 'BLOCKED' ? 'Blocked' : 'Active';
  }

  customerStatusClass(): string {
    const s = (this.customer()?.status || '').toUpperCase();
    if (s === 'INACTIVE') return 'bg-slate-100 text-slate-600 border-slate-200';
    if (s === 'BLOCKED') return 'bg-rose-100 text-rose-700 border-rose-200';
    return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  }

  customerAvatarClass(): string {
    const s = (this.customer()?.status || '').toUpperCase();
    if (s === 'BLOCKED') return 'bg-rose-100 text-rose-700';
    if (s === 'INACTIVE') return 'bg-slate-100 text-slate-500';
    return 'bg-emerald-100 text-emerald-700';
  }

  outstandingStatusLabel(): string {
    const n = this.balanceDocuments().length;
    if (this.outstanding() <= 0) return this.t('customers.detail.outstanding_status.fully_settled');
    return this.t('customers.detail.outstanding_status.open_items').replace('{count}', String(n));
  }

  paymentMethodLabel(method: string | null | undefined): string {
    switch ((method || '').toUpperCase()) {
      case 'BANK_TRANSFER':
        return this.t('common.bank_transfer');
      case 'CREDIT_CARD':
      case 'CARD':
        return this.t('common.card');
      case 'KHQR':
        return 'KHQR';
      case 'ABA':
        return 'ABA';
      case 'WING':
        return this.t('common.wing');
      default:
        return this.t('common.cash');
    }
  }

  repaymentSaleOptionLabel(sale: any): string {
    return this.t('customers.detail.repayment_modal.sale_option')
      .replace('{id}', String(sale.saleId))
      .replace('{amount}', this.formatCurrency(this.saleBalance(sale)));
  }

  repaymentNoteForSale(saleId: number | string): string {
    return this.t('customers.detail.repayment_modal.note_for_sale').replace('{id}', String(saleId));
  }

  paymentMethodClass(method: string | null | undefined): string {
    switch ((method || '').toUpperCase()) {
      case 'CASH':
        return 'bg-emerald-100 text-emerald-700';
      case 'CARD':
      case 'CREDIT_CARD':
        return 'bg-blue-100 text-blue-700';
      case 'KHQR':
      case 'ABA':
        return 'bg-purple-100 text-purple-700';
      case 'WING':
        return 'bg-yellow-100 text-yellow-700';
      case 'BANK_TRANSFER':
        return 'bg-slate-100 text-slate-600';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  }

  paymentBusinessType(payment: any): string {
    if (Number(payment?.amount ?? 0) < 0) return 'Refund';
    const source = String(payment?.saleDocumentNumber || '').toUpperCase();
    if (source.startsWith('SR-')) return 'Sale receipt';
    if (source.startsWith('INV-')) return 'Invoice payment';
    return 'Balance payment';
  }

  paymentBusinessTypeClass(payment: any): string {
    const type = this.paymentBusinessType(payment);
    if (type === 'Refund') return 'pos-pill-danger';
    if (type === 'Sale receipt') return 'pos-pill-success';
    if (type === 'Invoice payment') return 'pos-pill-warning';
    return 'pos-pill-muted';
  }

  paymentSourceReference(payment: any): string {
    return payment?.saleDocumentNumber || payment?.referenceNumber || '—';
  }

  ledgerRef(entry: any): string {
    if (entry.invoiceNumber) return entry.invoiceNumber;
    if (entry.paymentId) return `PAY-${entry.paymentId}`;
    if (entry.openingBalanceId) return `OPEN-${entry.openingBalanceId}`;
    return '—';
  }

  ledgerTypeLabel(entry: any): string {
    switch ((entry.entryType || '').toUpperCase()) {
      case 'OPENING_BALANCE':
        return this.t('customers.detail.ledger.table.type_opening');
      case 'CREDIT_SALE':
        return this.t('customers.detail.ledger.table.type_credit_sale');
      case 'COLLECTION':
        return String(entry?.targetType || '').toUpperCase() === 'OPENING_BALANCE'
          ? this.t('customers.detail.ledger.table.type_collection_opening')
          : this.t('customers.detail.ledger.table.type_collection');
      case 'SALE_RETURN':
        return this.t('customers.detail.ledger.table.type_sale_return');
      case 'CREDIT_NOTE':
        return this.t('customers.detail.ledger.table.type_credit_note');
      case 'DEBIT_NOTE':
        return this.t('customers.detail.ledger.table.type_debit_note');
      default:
        return 'Entry';
    }
  }

  ledgerTypeClass(entry: any): string {
    switch ((entry.entryType || '').toUpperCase()) {
      case 'COLLECTION':
        return 'pos-pill-success';
      case 'CREDIT_SALE':
        return 'pos-pill-warning';
      case 'SALE_RETURN':
        return 'pos-pill-danger';
      case 'CREDIT_NOTE':
        return 'pos-pill-success';
      case 'DEBIT_NOTE':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  submitOpeningBalance(): void {
    const id = this.customerId();
    const body = {
      amount: Number(this.openingBalanceForm.amount),
      note: this.openingBalanceForm.note,
    };
    if (!body.amount || body.amount <= 0) {
      this.toast.error(this.t('customers.opening_balance.amount_required'));
      return;
    }
    this.openingBalanceLoading.set(true);
    this.api.post(`/api/customers/${id}/opening-balance`, body).subscribe({
      next: () => {
        this.toast.success(this.t('customers.opening_balance.success'));
        this.closeOpeningBalanceModal();
        this.openingBalanceForm = { amount: null, note: '' };
        this.reload();
      },
      error: (e: any) =>
        this.toast.error(e?.error?.message || this.t('customers.opening_balance.error')),
      complete: () => this.openingBalanceLoading.set(false),
    });
  }

  submitAdjustment(type: 'CREDIT_NOTE' | 'DEBIT_NOTE'): void {
    const id = this.customerId();
    const body = {
      type,
      amount: Number(this.adjustmentForm.amount),
      reason: this.adjustmentForm.reason,
      note: this.adjustmentForm.note,
    };
    if (!body.amount || body.amount <= 0) {
      this.toast.error(this.t('customers.adjustment.amount_required'));
      return;
    }
    if (!String(body.reason || '').trim()) {
      this.toast.error(this.t('customers.adjustment.reason_required'));
      return;
    }
    if (type === 'CREDIT_NOTE' && body.amount > this.outstanding()) {
      this.toast.error(this.t('customers.adjustment.credit_note_exceeds'));
      return;
    }
    this.adjustmentLoading.set(true);
    this.api.post(`/api/customers/${id}/adjustments`, body).subscribe({
      next: () => {
        this.toast.success(this.t('customers.adjustment.success'));
        this.closeAdjustmentModals();
        this.adjustmentForm = { amount: null, reason: '', note: '' };
        this.adjustmentLoading.set(false);
        this.reload();
      },
      error: (e: any) => {
        this.toast.error(e?.error?.message || 'An error occurred');
        this.adjustmentLoading.set(false);
      },
    });
  }

  formatDate(value: any): string {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  formatDateOnly(value: any): string {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }

  formatDateShort(value: any): string {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
  }

  getCurrency(): string {
    return this.businessSettings()?.currency || this.invoiceSettings()?.currency || 'KHR';
  }

  formatMoney(value: any): string {
    const n = Number(value ?? 0);
    if (!Number.isFinite(n)) {
      return formatCurrency(0, this.getCurrency());
    }
    return formatCurrency(n, this.getCurrency());
  }

  formatCurrency(value: any): string {
    return this.formatMoney(value);
  }
}
