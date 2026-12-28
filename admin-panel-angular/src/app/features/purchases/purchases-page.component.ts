import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { Product } from '../../pos/models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';

type PurchasingTab = 'RFQ' | 'PO' | 'GRN' | 'INVOICE' | 'PAYMENT' | 'RETURN';

@Component({
  selector: 'app-purchases-page',
  imports: [
    FormsModule,
    NgClass,
    RouterLink,
    IconComponent,
    SearchSelectComponent,
    DecimalPipe,
    DatePipe,
  ],
  template: `
    <div
      class="pos-page animate-slideUp"
      [class.purchase-order-list-page]="isStandalonePage() && tab() === 'PO'"
      [class.supplier-bill-list-page]="isStandalonePage() && tab() === 'INVOICE'"
      [class.supplier-payment-list-page]="
        isStandalonePage() && tab() === 'PAYMENT' && !isPaymentEntryPage()
      "
      [class.supplier-payment-entry-page]="isPaymentEntryPage()"
    >
      <!-- Header + tabs + search -->
      @if (!isPaymentEntryPage()) {
        <div class="pos-section">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div class="pos-label">
                <app-icon name="local_shipping" size="1.2rem" ariaHidden="true"></app-icon>
                {{ t('purchases.label') }}
              </div>
              <div class="pos-heading">{{ headerTitle() }}</div>
              <div class="pos-subtitle">{{ headerSubtitle() }}</div>
            </div>
            <div class="flex items-center gap-2">
              @if (isStandalonePage()) {
                <div class="pos-tag">{{ currentDocumentCount() }} {{ currentDocumentLabel() }}</div>
              }
              @if (!isStandalonePage()) {
                <div class="pos-tag">
                  {{ purchaseOrders().length }} {{ t('purchases.po_short') }}
                </div>
              }
              @if (isStandalonePage() && tab() === 'INVOICE') {
                <a class="pos-button" [routerLink]="['/purchases/bills/new']">
                  <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                  {{ currentCreateLabel() }}
                </a>
              }
              @if (isStandalonePage() && tab() !== 'INVOICE') {
                <button class="pos-button" (click)="openDrawer(tab())">
                  <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                  {{ currentCreateLabel() }}
                </button>
              }
              <button class="pos-secondary-button" (click)="loadAll()">
                <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
                {{ t('purchases.refresh') }}
              </button>
            </div>
          </div>
          @if (isStandalonePage()) {
            <div class="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px_auto]">
              <input
                class="pos-input"
                [(ngModel)]="query"
                (ngModelChange)="onDocumentSearchChange()"
                [placeholder]="t('purchases.search_placeholder')"
              />
              <app-search-select
                [(ngModel)]="supplierFilterId"
                (ngModelChange)="setSupplierFilter($event)"
                [options]="supplierFilterOptions()"
                [placeholder]="t('purchases.all_suppliers')"
                [emptyMessage]="t('purchases.no_suppliers')"
                [searchPlaceholder]="t('purchases.search_supplier')"
              />
              <button class="pos-secondary-button" (click)="clearFilters()">
                {{ t('purchases.clear_filters') }}
              </button>
            </div>
          }
        </div>
      }

      @if (!isStandalonePage()) {
        <div class="grid gap-4 lg:grid-cols-3">
          @for (card of workspaceCards(); track card) {
            <button class="purchase-nav-card pos-section" (click)="navigateToTab(card.tab)">
              <div class="purchase-nav-top">
                <div>
                  <div class="pos-label">{{ card.kicker }}</div>
                  <div class="text-xl font-semibold text-slate-900">{{ card.title }}</div>
                </div>
                <div class="purchase-nav-count">{{ card.count }}</div>
              </div>
              <div class="mt-2 text-sm text-slate-500">{{ card.subtitle }}</div>
            </button>
          }
        </div>
      }

      @if (!isStandalonePage()) {
        <div class="pos-section">
          <div class="workspace-summary-strip">
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{ t('purchases.dashboard.open_rfqs') }}</span>
              <strong>{{ dashboard().openRfqs || 0 }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{
                t('purchases.dashboard.pending_approvals')
              }}</span>
              <strong>{{ dashboard().pendingApprovals || 0 }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{
                t('purchases.dashboard.pending_receipts')
              }}</span>
              <strong>{{ dashboard().pendingReceipts || 0 }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{
                t('purchases.dashboard.unpaid_bills')
              }}</span>
              <strong>{{ dashboard().unpaidVendorBills || 0 }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{ t('purchases.dashboard.overdue_ap') }}</span>
              <strong>{{ dashboard().overdueAp | number: '1.2-2' }}</strong>
            </div>
          </div>
        </div>
      }

      @if (!isStandalonePage()) {
        <div class="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <div class="pos-section">
            <div class="section-head">
              <div>
                <div class="pos-label">{{ t('purchases.queues.label') }}</div>
                <div class="text-lg font-semibold text-slate-900">Next actions</div>
              </div>
            </div>
            <div class="mt-4 grid gap-3">
              @for (queue of dashboard().queues || []; track queue) {
                <button class="queue-card" (click)="navigateToTab(queue.actionTab)">
                  <div>
                    <div class="font-semibold text-slate-900">{{ queue.label }}</div>
                    <div class="text-xs text-slate-500">
                      {{ t('purchases.queues.open_lane') }} {{ queue.actionTab }}
                    </div>
                  </div>
                  <div class="queue-card-count">{{ queue.count }}</div>
                </button>
              }
            </div>
          </div>
          <div class="pos-section">
            <div class="section-head">
              <div>
                <div class="pos-label">{{ t('purchases.low_stock.label') }}</div>
                <div class="text-lg font-semibold text-slate-900">Reorder suggestions</div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="openRfqFromLowStock()"
              >
                {{ t('purchases.low_stock.create_rfq') }}
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              @for (item of dashboard().lowStockItems || []; track item) {
                <div class="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                  <div class="flex items-center justify-between gap-3">
                    <div>
                      <div class="font-semibold text-slate-900">{{ item.productNameEn }}</div>
                      <div class="text-xs text-slate-500">
                        {{ item.storeName }}
                        @if (item.stockUnitCode) {
                          <span> • {{ item.stockUnitCode }}</span>
                        }
                      </div>
                    </div>
                    <div class="text-right text-sm">
                      <div class="font-semibold text-rose-700">
                        {{ item.quantity | number: '1.2-2' }}
                      </div>
                      <div class="text-xs text-slate-400">
                        {{ t('purchases.low_stock.threshold') }}
                        {{ item.lowStockThreshold | number: '1.2-2' }}
                      </div>
                    </div>
                  </div>
                </div>
              }
              @if (!(dashboard().lowStockItems || []).length) {
                <div class="text-sm text-slate-400">{{ t('purchases.low_stock.empty') }}</div>
              }
            </div>
          </div>
        </div>
      }

      <!-- AP summary cards -->
      @if (!isStandalonePage()) {
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">Accounts Payable</div>
              <div class="text-lg font-semibold text-slate-900">Payables snapshot</div>
            </div>
          </div>
          <div class="workspace-summary-strip mt-4">
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{ t('purchases.ap_outstanding') }}</span>
              <strong>{{ apSummary().totalOutstanding | number: '1.2-2' }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{ t('purchases.open_invoice_value') }}</span>
              <strong>{{ apSummary().totalOpenInvoices | number: '1.2-2' }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{ t('purchases.ap.current') }}</span>
              <strong>{{ agingAmount('Current') | number: '1.2-2' }}</strong>
            </div>
            <div class="workspace-summary-pill">
              <span class="workspace-summary-label">{{ t('purchases.ap.61_days') }}</span>
              <strong>{{ agingAmount('61+ days') | number: '1.2-2' }}</strong>
            </div>
          </div>
        </div>
      }

      <!-- ── RFQ TABLE ── -->
      @if (isStandalonePage() && tab() === 'RFQ') {
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">{{ t('purchases.rfq.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('purchases.rfq.subtitle') }}
              </div>
            </div>
            <div class="flex items-center gap-2">
              <div class="pos-tag">{{ filteredRfqs().length }} {{ t('purchases.rfq.count') }}</div>
              <button class="pos-button" (click)="openDrawer('RFQ')">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('purchases.rfq.new') }}
              </button>
            </div>
          </div>
          <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.rfq.table.num') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.rfq.table.supplier') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.rfq.table.status') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.rfq.table.target') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('purchases.rfq.table.total') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('purchases.rfq.table.actions') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (rfq of filteredRfqs(); track rfq) {
                  <tr class="align-middle hover:bg-slate-50">
                    <td class="px-4 py-3 font-medium text-slate-900">RFQ&nbsp;#{{ rfq.id }}</td>
                    <td class="px-4 py-3 text-slate-700">
                      {{ rfq.supplierName || t('purchases.rfq.unassigned_supplier') }}
                    </td>
                    <td class="px-4 py-3">
                      <span class="pos-pill" [ngClass]="purchaseOrderStatusClass(rfq.status)">{{
                        rfq.status
                      }}</span>
                    </td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ rfq.targetDate || t('purchases.rfq.no_target_date') }}
                    </td>
                    <td class="px-4 py-3 text-right font-medium text-slate-900">
                      {{ rfq.totalAmount | number: '1.2-2' }}
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-2">
                        @if (rfq.status === 'DRAFT' || rfq.status === 'SUBMITTED') {
                          <button
                            class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                            (click)="editRfq(rfq)"
                          >
                            {{ t('purchases.rfq.action.edit') }}
                          </button>
                        }
                        @if (rfq.status === 'DRAFT') {
                          <button
                            class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                            (click)="transitionRfq(rfq.id, 'submit')"
                          >
                            {{ t('purchases.rfq.action.submit') }}
                          </button>
                        }
                        @if (rfq.status === 'SUBMITTED') {
                          <button
                            class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                            (click)="transitionRfq(rfq.id, 'approve')"
                          >
                            {{ t('purchases.rfq.action.approve') }}
                          </button>
                        }
                        @if (rfq.status === 'APPROVED') {
                          <button
                            class="pos-button min-h-0 px-3 py-1.5 text-xs"
                            (click)="convertRfqToPo(rfq.id)"
                          >
                            {{ t('purchases.rfq.action.convert_to_po') }}
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
                @if (!filteredRfqs().length) {
                  <tr>
                    <td colspan="6" class="px-4 py-8 text-center text-sm text-slate-400">
                      {{ t('purchases.rfq.empty') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- ── PURCHASE ORDERS LIST ── -->
      @if (isStandalonePage() && tab() === 'PO' && !isPurchaseOrderEntryPage()) {
        <section class="supplier-bill-qb-shell purchase-order-qb-shell">
          <div class="supplier-bill-qb-head">
            <div>
              <div class="supplier-bill-qb-eyebrow">PURCHASE WORKSPACE</div>
              <h1>Purchase Orders</h1>
            </div>
            <div class="supplier-bill-qb-actions">
              <a class="supplier-bill-qb-primary" [routerLink]="['/purchases/orders/new']">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('purchases.po.new') }}
              </a>
              <button
                type="button"
                class="supplier-bill-qb-icon-btn"
                (click)="loadAll()"
                [disabled]="purchaseOrderLoading()"
                title="Refresh"
              >
                <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
          </div>
          <div class="supplier-bill-qb-summary" aria-label="Purchase order summary">
            <div class="supplier-bill-qb-metric">
              <strong>{{ billMoney(purchaseOrderTotalAmount()) }}</strong>
              <span>{{ purchaseOrderRows().length }} orders</span>
            </div>
            <div class="supplier-bill-qb-metric">
              <strong>{{ purchaseOrderOpenCount() }}</strong>
              <span>open orders</span>
            </div>
            <div class="supplier-bill-qb-metric">
              <strong>{{ purchaseOrderPendingReceiptCount() }}</strong>
              <span>ready to receive</span>
            </div>
            <div class="supplier-bill-qb-metric">
              <strong>{{ purchaseOrderClosedCount() }}</strong>
              <span>closed or received</span>
            </div>
          </div>
          <div class="supplier-bill-qb-bar" aria-hidden="true">
            <span class="supplier-bill-qb-bar-blue"></span>
            <span class="supplier-bill-qb-bar-green"></span>
            <span class="supplier-bill-qb-bar-orange"></span>
            <span class="supplier-bill-qb-bar-gray"></span>
          </div>
        </section>
        <section class="supplier-bill-table-section">
          <div class="supplier-bill-toolbar purchase-order-toolbar">
            <div class="supplier-bill-search">
              <app-icon name="search" size="1.15rem" ariaHidden="true"></app-icon>
              <input
                class="supplier-bill-search-input"
                [(ngModel)]="query"
                (ngModelChange)="onPurchaseOrderSearchChange()"
                placeholder="Search orders, vendors, references, or notes"
              />
              @if (query) {
                <button
                  class="supplier-bill-search-clear"
                  type="button"
                  (click)="clearPurchaseOrderSearch()"
                  title="Clear search"
                >
                  <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <div class="supplier-bill-view-toggle">
              <button
                type="button"
                class="supplier-bill-view-chip supplier-bill-view-chip-active"
                (click)="setPurchaseOrderStatusFilter('ALL')"
              >
                List
              </button>
              <button
                type="button"
                class="supplier-bill-view-chip"
                (click)="setPurchaseOrderStatusFilter('OPEN')"
              >
                Open Orders
              </button>
            </div>
            <div class="supplier-bill-filter-shell">
              <select
                class="supplier-bill-filter"
                [ngModel]="purchaseOrderStatusFilter()"
                (ngModelChange)="setPurchaseOrderStatusFilter($event)"
              >
                @for (option of purchaseOrderStatusOptions(); track option) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
            </div>
            <button
              type="button"
              class="supplier-bill-qb-icon-btn"
              (click)="exportPurchaseOrders()"
              title="Export"
            >
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
          <div class="supplier-bill-subtoolbar">
            <div class="supplier-bill-date-range">
              <app-icon
                name="calendar_today"
                size="0.95rem"
                ariaHidden="true"
                class="supplier-bill-date-icon"
              ></app-icon>
              <input
                type="date"
                class="supplier-bill-date-input"
                [ngModel]="purchaseOrderDateFrom()"
                (ngModelChange)="setPurchaseOrderDate('from', $event)"
                title="From date"
              />
              <span class="supplier-bill-date-sep">to</span>
              <input
                type="date"
                class="supplier-bill-date-input"
                [ngModel]="purchaseOrderDateTo()"
                (ngModelChange)="setPurchaseOrderDate('to', $event)"
                title="To date"
              />
              @if (purchaseOrderDateFrom() || purchaseOrderDateTo()) {
                <button
                  class="supplier-bill-date-clear"
                  type="button"
                  (click)="clearPurchaseOrderDates()"
                  title="Clear dates"
                >
                  <app-icon name="close" size="0.8rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <span class="supplier-bill-count-badge">{{ purchaseOrderPageRangeLabel() }}</span>
          </div>
          <div class="supplier-bill-table-wrap">
            <table class="supplier-bill-table purchase-order-table">
              <thead>
                <tr>
                  <th class="supplier-bill-check-col">
                    <input type="checkbox" aria-label="Select all purchase orders" />
                  </th>
                  <th>Vendor</th>
                  <th>PO #</th>
                  <th>Order Date</th>
                  <th>Expected</th>
                  <th>Status</th>
                  <th class="text-right">Lines</th>
                  <th class="text-right">Amount</th>
                  <th class="supplier-bill-action-col">Action</th>
                </tr>
              </thead>
              <tbody>
                @if (purchaseOrderLoading() && !purchaseOrderRows().length) {
                  <tr>
                    <td colspan="9" class="supplier-bill-state">
                      <span class="supplier-bill-spinner"></span>
                      Loading purchase orders...
                    </td>
                  </tr>
                }
                @if (!purchaseOrderLoading() && purchaseOrderLoadError()) {
                  <tr>
                    <td colspan="9" class="supplier-bill-state supplier-bill-state-error">
                      {{ purchaseOrderLoadError() }}
                      <button
                        type="button"
                        class="supplier-bill-inline-action"
                        (click)="loadPurchaseOrders(true)"
                      >
                        Retry
                      </button>
                    </td>
                  </tr>
                }
                @for (po of pagedPurchaseOrders(); track po) {
                  <tr class="supplier-bill-row">
                    <td class="supplier-bill-check-col">
                      <input
                        type="checkbox"
                        [attr.aria-label]="'Select ' + purchaseOrderNumber(po)"
                      />
                    </td>
                    <td>
                      <a
                        class="supplier-bill-vendor-link"
                        [routerLink]="['/suppliers', po.supplierId]"
                      >
                        <div class="supplier-bill-vendor">{{ po.supplierName || 'No vendor' }}</div>
                        <div class="supplier-bill-subline">{{ purchaseOrderReference(po) }}</div>
                      </a>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="supplier-bill-trigger"
                        (click)="editPurchaseOrder(po)"
                      >
                        <span class="supplier-bill-number">{{ purchaseOrderNumber(po) }}</span>
                        <span class="supplier-bill-source-badge">{{
                          po.referenceNumber || 'No ref'
                        }}</span>
                      </button>
                    </td>
                    <td>{{ displayPurchaseOrderDate(po.orderedAt) }}</td>
                    <td>
                      {{ displayPurchaseOrderDate(po.expectedArrival || po.orderDeadline) }}
                      @if (purchaseOrderDueSoon(po)) {
                        <div class="supplier-bill-overdue-note">{{ purchaseOrderDueSoon(po) }}</div>
                      }
                    </td>
                    <td>
                      <span
                        class="supplier-bill-status-pill"
                        [ngClass]="purchaseOrderQbStatusClass(po.status)"
                        >{{ purchaseOrderStatusLabel(po.status) }}</span
                      >
                    </td>
                    <td class="text-right">{{ po.lines?.length || 0 }}</td>
                    <td class="text-right">
                      <span class="supplier-bill-amount">{{ billMoney(po.totalAmount) }}</span>
                    </td>
                    <td class="supplier-bill-action-col">
                      <div class="supplier-bill-row-actions purchase-order-row-actions">
                        <button
                          type="button"
                          class="supplier-bill-row-primary-action"
                          (click)="purchaseOrderPrimaryAction(po)"
                        >
                          {{ purchaseOrderPrimaryActionLabel(po) }}
                        </button>
                        <button
                          type="button"
                          class="supplier-bill-row-menu"
                          (click)="togglePurchaseOrderMenu(po.id)"
                          [title]="t('common.more_options')"
                        >
                          <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
                        </button>
                        @if (purchaseOrderMenuId() === po.id) {
                          <div class="supplier-bill-menu">
                            <button type="button" (click)="editPurchaseOrder(po)">
                              {{
                                canEditPurchaseOrder(po)
                                  ? t('purchases.po.action.edit')
                                  : t('purchases.po.action.view')
                              }}
                            </button>
                            @if (canSubmitPurchaseOrder(po)) {
                              <button
                                type="button"
                                (click)="transitionPurchaseOrder(po.id, 'submit')"
                              >
                                {{ t('purchases.po.action.mark_pending') }}
                              </button>
                            }
                            @if (canApprovePurchaseOrder(po)) {
                              <button
                                type="button"
                                (click)="transitionPurchaseOrder(po.id, 'approve')"
                              >
                                {{ t('purchases.po.action.approve') }}
                              </button>
                            }
                            @if (canReceivePurchaseOrder(po)) {
                              <button type="button" (click)="prepareReceipt(po)">
                                {{ t('purchases.po.action.receive') }}
                              </button>
                            }
                            @if (canCopyPurchaseOrderToBill(po)) {
                              <button type="button" (click)="openPurchaseOrderBill(po)">
                                {{ t('purchases.po.form.copy_to_bill') }}
                              </button>
                            }
                            @if (canSendPurchaseOrder(po)) {
                              <button
                                type="button"
                                (click)="transitionPurchaseOrder(po.id, 'send')"
                                [disabled]="!po.supplierEmail"
                              >
                                {{ t('purchases.po.action.send_email') }}
                              </button>
                            }
                            @if (canClosePurchaseOrder(po)) {
                              <button
                                type="button"
                                (click)="transitionPurchaseOrder(po.id, 'close')"
                              >
                                {{ t('purchases.po.action.close') }}
                              </button>
                            }
                            @if (canCancelPurchaseOrder(po)) {
                              <button
                                type="button"
                                class="danger"
                                (click)="transitionPurchaseOrder(po.id, 'cancel')"
                              >
                                {{ t('purchases.po.action.cancel') }}
                              </button>
                            }
                          </div>
                        }
                      </div>
                    </td>
                  </tr>
                }
                @if (
                  !purchaseOrderLoading() &&
                  !purchaseOrderLoadError() &&
                  !purchaseOrderRows().length
                ) {
                  <tr>
                    <td colspan="9" class="supplier-bill-empty">{{ t('purchases.po.empty') }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (purchaseOrderRows().length) {
            <div class="supplier-bill-pagination">
              <div class="supplier-bill-page-size">
                <span>Rows per page</span>
                <select
                  [ngModel]="purchaseOrderPageSize()"
                  (ngModelChange)="setPurchaseOrderPageSize($event)"
                >
                  <option [ngValue]="10">10</option>
                  <option [ngValue]="25">25</option>
                  <option [ngValue]="50">50</option>
                  <option [ngValue]="100">100</option>
                  <option [ngValue]="200">200</option>
                  <option [ngValue]="500">500</option>
                  <option [ngValue]="0">All</option>
                </select>
              </div>
              <div class="supplier-bill-page-controls">
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  (click)="goToPurchaseOrderPage(1)"
                  [disabled]="boundedPurchaseOrderPage() <= 1"
                  title="First page"
                >
                  <span aria-hidden="true">&laquo;</span>
                </button>
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  (click)="goToPurchaseOrderPage(boundedPurchaseOrderPage() - 1)"
                  [disabled]="boundedPurchaseOrderPage() <= 1"
                >
                  <span aria-hidden="true">&lsaquo;</span>
                </button>
                <span class="supplier-bill-page-status"
                  >Page {{ boundedPurchaseOrderPage() }} of {{ purchaseOrderTotalPages() }}</span
                >
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  (click)="goToPurchaseOrderPage(boundedPurchaseOrderPage() + 1)"
                  [disabled]="boundedPurchaseOrderPage() >= purchaseOrderTotalPages()"
                >
                  <span aria-hidden="true">&rsaquo;</span>
                </button>
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  (click)="goToPurchaseOrderPage(purchaseOrderTotalPages())"
                  [disabled]="boundedPurchaseOrderPage() >= purchaseOrderTotalPages()"
                  title="Last page"
                >
                  <span aria-hidden="true">&raquo;</span>
                </button>
              </div>
            </div>
          }
        </section>
      }

      <!-- ── GOODS RECEIPTS TABLE ── -->
      @if (isStandalonePage() && tab() === 'GRN') {
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">{{ t('purchases.grn.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('purchases.grn.subtitle') }}
              </div>
            </div>
            <div class="flex items-center gap-2">
              <div class="pos-tag">
                {{ filteredReceipts().length }} {{ t('purchases.grn.count') }}
              </div>
              <button class="pos-button" (click)="openDrawer('GRN')">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('purchases.grn.new') }}
              </button>
            </div>
          </div>
          <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.grn.table.num') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.grn.table.ref') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.grn.table.po_ref') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.grn.table.supplier') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.grn.table.store') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('purchases.grn.table.total') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.grn.table.received') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('purchases.grn.table.actions') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (receipt of filteredReceipts(); track receipt) {
                  <tr class="align-middle hover:bg-slate-50">
                    <td class="px-4 py-3 font-medium text-slate-900">GRN&nbsp;#{{ receipt.id }}</td>
                    <td class="px-4 py-3 font-mono text-xs text-slate-500">
                      {{ receipt.referenceNumber || '—' }}
                    </td>
                    <td class="px-4 py-3 font-mono text-xs text-slate-500">
                      {{ receipt.poReferenceNumber || 'PO #' + receipt.purchaseOrderId }}
                    </td>
                    <td class="px-4 py-3">
                      <a
                        class="font-semibold text-emerald-700 hover:text-emerald-800"
                        [routerLink]="['/suppliers', receipt.supplierId]"
                        >{{ receipt.supplierName }}</a
                      >
                    </td>
                    <td class="px-4 py-3 text-slate-500">{{ receipt.storeName }}</td>
                    <td class="px-4 py-3 text-right font-medium text-slate-900">
                      {{ receipt.totalAmount | number: '1.2-2' }}
                    </td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ receipt.receivedAt | date: 'mediumDate' }}
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-2">
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="openReceipt(receipt)"
                        >
                          {{ t('purchases.grn.action.open') }}
                        </button>
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="
                            jumpToDocument(
                              'PO',
                              'PO #' + receipt.purchaseOrderId,
                              receipt.supplierId
                            )
                          "
                        >
                          {{ t('purchases.grn.action.source_po') }}
                        </button>
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="prepareInvoiceFromReceipt(receipt)"
                        >
                          {{ t('purchases.grn.action.invoice') }}
                        </button>
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="prepareReturnFromReceipt(receipt)"
                        >
                          {{ t('purchases.grn.action.return') }}
                        </button>
                      </div>
                    </td>
                  </tr>
                }
                @if (!filteredReceipts().length) {
                  <tr>
                    <td colspan="8" class="px-4 py-8 text-center text-sm text-slate-400">
                      {{ t('purchases.grn.empty') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- ── SUPPLIER BILLS LIST ── -->
      @if (isStandalonePage() && tab() === 'INVOICE') {
        <section class="supplier-bill-qb-shell">
          <div class="supplier-bill-qb-head">
            <div>
              <div class="supplier-bill-qb-eyebrow">PURCHASE WORKSPACE</div>
              <h1>Supplier Bills</h1>
            </div>
            <div class="supplier-bill-qb-actions">
              <a class="supplier-bill-qb-primary" [routerLink]="['/purchases/bills/new']">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('purchases.invoice.new') }}
              </a>
              <button
                type="button"
                class="supplier-bill-qb-icon-btn"
                (click)="loadAll()"
                [disabled]="supplierBillLoading()"
                title="Refresh"
              >
                <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
          </div>
          <div class="supplier-bill-qb-summary" aria-label="Supplier bill summary">
            <div class="supplier-bill-qb-metric">
              <strong>{{ billMoney(supplierBillTotalAmount()) }}</strong>
              <span>{{ supplierBillRows().length }} bills</span>
            </div>
            <div class="supplier-bill-qb-metric">
              <strong>{{ billMoney(supplierBillPaidAmount()) }}</strong>
              <span>Total paid</span>
            </div>
            <div class="supplier-bill-qb-metric">
              <strong>{{ billMoney(supplierBillOutstandingAmount()) }}</strong>
              <span>Outstanding</span>
            </div>
            <div class="supplier-bill-qb-metric">
              <strong>{{ supplierBillOverdueCount() }}</strong>
              <span>bills overdue</span>
            </div>
          </div>
          <div class="supplier-bill-qb-bar">
            <span class="supplier-bill-qb-bar-blue"></span>
            <span class="supplier-bill-qb-bar-green"></span>
            <span class="supplier-bill-qb-bar-orange"></span>
            <span class="supplier-bill-qb-bar-gray"></span>
          </div>
        </section>
        <section class="supplier-bill-table-section">
          <div class="supplier-bill-toolbar">
            <div class="supplier-bill-search">
              <app-icon name="search" size="1.15rem" ariaHidden="true"></app-icon>
              <input
                class="supplier-bill-search-input"
                [(ngModel)]="query"
                (ngModelChange)="onSupplierBillSearchChange()"
                placeholder="Search bills, vendors, notes"
              />
              @if (query) {
                <button
                  class="supplier-bill-search-clear"
                  type="button"
                  (click)="clearSupplierBillSearch()"
                  title="Clear search"
                >
                  <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <div class="supplier-bill-view-toggle">
              <button type="button" class="supplier-bill-view-chip supplier-bill-view-chip-active">
                List
              </button>
              <button
                type="button"
                class="supplier-bill-view-chip"
                (click)="setSupplierBillStatusFilter('OPEN')"
              >
                Balance Bills
              </button>
            </div>
            <div class="supplier-bill-filter-shell">
              <select
                class="supplier-bill-filter"
                [ngModel]="supplierBillStatusFilter()"
                (ngModelChange)="setSupplierBillStatusFilter($event)"
              >
                @for (option of supplierBillStatusOptions(); track option) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
            </div>
            <button
              type="button"
              class="supplier-bill-qb-icon-btn"
              (click)="exportSupplierBills()"
              title="Export"
            >
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
          <div class="supplier-bill-subtoolbar">
            <div class="supplier-bill-date-range">
              <app-icon
                name="calendar_today"
                size="0.95rem"
                ariaHidden="true"
                class="supplier-bill-date-icon"
              ></app-icon>
              <input
                type="date"
                class="supplier-bill-date-input"
                [ngModel]="supplierBillDateFrom()"
                (ngModelChange)="setSupplierBillDate('from', $event)"
                title="From date"
              />
              <span class="supplier-bill-date-sep">to</span>
              <input
                type="date"
                class="supplier-bill-date-input"
                [ngModel]="supplierBillDateTo()"
                (ngModelChange)="setSupplierBillDate('to', $event)"
                title="To date"
              />
              @if (supplierBillDateFrom() || supplierBillDateTo()) {
                <button
                  class="supplier-bill-date-clear"
                  type="button"
                  (click)="clearSupplierBillDates()"
                  title="Clear dates"
                >
                  <app-icon name="close" size="0.8rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <span class="supplier-bill-count-badge">{{ supplierBillPageRangeLabel() }}</span>
          </div>
          <div class="supplier-bill-table-wrap">
            <table class="supplier-bill-table">
              <thead>
                <tr>
                  <th class="supplier-bill-check-col">
                    <input type="checkbox" aria-label="Select all bills" />
                  </th>
                  <th>Vendor</th>
                  <th>Bill #</th>
                  <th>Bill Date</th>
                  <th>Due Date</th>
                  <th>Age</th>
                  <th>Status</th>
                  <th class="text-right">Remaining</th>
                  <th class="text-right">Amount</th>
                  <th class="supplier-bill-action-col">Action</th>
                </tr>
              </thead>
              <tbody>
                @if (supplierBillLoading() && !supplierBillRows().length) {
                  <tr>
                    <td colspan="10" class="supplier-bill-state">
                      <span class="supplier-bill-spinner" aria-hidden="true"></span>
                      Loading supplier bills...
                    </td>
                  </tr>
                }
                @if (!supplierBillLoading() && supplierBillLoadError()) {
                  <tr>
                    <td colspan="10" class="supplier-bill-state supplier-bill-state-error">
                      {{ supplierBillLoadError() }}
                      <button
                        type="button"
                        class="supplier-bill-inline-action"
                        (click)="loadInvoices(true)"
                      >
                        Retry
                      </button>
                    </td>
                  </tr>
                }
                @for (invoice of pagedSupplierBills(); track invoice) {
                  <tr class="supplier-bill-row">
                    <td class="supplier-bill-check-col">
                      <input
                        type="checkbox"
                        [attr.aria-label]="'Select ' + supplierBillNumber(invoice)"
                      />
                    </td>
                    <td>
                      <a
                        class="supplier-bill-vendor-link"
                        [routerLink]="['/suppliers', invoice.supplierId]"
                      >
                        <div class="supplier-bill-vendor">{{ invoice.supplierName || '—' }}</div>
                      </a>
                      <div class="supplier-bill-subline">
                        @if (invoice.lines?.length) {
                          <span>{{ invoice.lines.length }} lines</span>
                        }
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="supplier-bill-trigger"
                        (click)="editInvoice(invoice)"
                      >
                        <span class="supplier-bill-number">{{ supplierBillNumber(invoice) }}</span>
                      </button>
                      <span class="supplier-bill-source-badge">Supplier Bill</span>
                    </td>
                    <td>{{ displayBillDate(invoice.invoiceDate) }}</td>
                    <td>
                      <div>{{ displayBillDate(invoice.dueDate) }}</div>
                      @if (isOverdue(invoice)) {
                        <div class="supplier-bill-overdue-note">overdue</div>
                      }
                    </td>
                    <td>
                      <span class="supplier-bill-age" [ngClass]="supplierBillAgeClass(invoice)">{{
                        supplierBillAgeText(invoice)
                      }}</span>
                    </td>
                    <td>
                      <span
                        class="supplier-bill-status-pill"
                        [ngClass]="supplierBillStatusClass(invoice.status)"
                      >
                        {{ supplierBillStatusLabel(invoice.status) }}
                      </span>
                    </td>
                    <td class="text-right">
                      <div
                        class="supplier-bill-balance"
                        [class.supplier-bill-balance-paid]="supplierBillRemaining(invoice) <= 0"
                        [class.supplier-bill-balance-open]="supplierBillRemaining(invoice) > 0"
                      >
                        {{ billMoney(supplierBillRemaining(invoice)) }}
                      </div>
                      <div class="supplier-bill-subline">
                        Paid: {{ billMoney(supplierBillPaid(invoice)) }}
                      </div>
                    </td>
                    <td class="text-right supplier-bill-amount">
                      {{ billMoney(invoice.totalAmount) }}
                    </td>
                    <td class="supplier-bill-action-col">
                      <div class="supplier-bill-row-actions supplier-bill-actions-menu">
                        <button
                          type="button"
                          class="supplier-bill-row-primary-action"
                          (click)="toggleSupplierBillMenu(invoice.id, $event)"
                        >
                          Options
                        </button>
                        <button
                          type="button"
                          class="supplier-bill-row-menu"
                          (click)="toggleSupplierBillMenu(invoice.id, $event)"
                          title="Options"
                        >
                          <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
                        </button>
                        @if (supplierBillActionMenuId() === invoice.id) {
                          <div class="supplier-bill-menu">
                            <button type="button" (click)="editInvoice(invoice)">
                              View / Edit bill
                            </button>
                            <button
                              type="button"
                              [disabled]="
                                supplierBillRemaining(invoice) <= 0 || invoice.status === 'VOID'
                              "
                              (click)="preparePayment(invoice)"
                            >
                              Pay bill
                            </button>
                            <button
                              type="button"
                              [disabled]="invoice.status === 'VOID'"
                              (click)="prepareReturnFromInvoice(invoice)"
                            >
                              Vendor return / credit
                            </button>
                            <button
                              type="button"
                              [disabled]="
                                supplierBillPaid(invoice) > 0 || invoice.status === 'VOID'
                              "
                              (click)="voidSupplierBill(invoice)"
                            >
                              Void bill
                            </button>
                            <button
                              type="button"
                              class="danger"
                              [disabled]="supplierBillPaid(invoice) > 0"
                              (click)="deleteSupplierBill(invoice)"
                            >
                              Delete bill
                            </button>
                          </div>
                        }
                      </div>
                    </td>
                  </tr>
                }
                @if (
                  !supplierBillLoading() && !supplierBillLoadError() && !supplierBillRows().length
                ) {
                  <tr>
                    <td colspan="10" class="supplier-bill-empty">
                      {{ t('purchases.invoice.empty') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (supplierBillRows().length) {
            <div class="supplier-bill-pagination">
              <div class="supplier-bill-page-size">
                <span>Rows per page</span>
                <select
                  [ngModel]="supplierBillPageSize()"
                  (ngModelChange)="setSupplierBillPageSize($event)"
                >
                  <option [ngValue]="10">10</option>
                  <option [ngValue]="25">25</option>
                  <option [ngValue]="50">50</option>
                  <option [ngValue]="100">100</option>
                  <option [ngValue]="200">200</option>
                  <option [ngValue]="500">500</option>
                  <option [ngValue]="0">All</option>
                </select>
              </div>
              <div class="supplier-bill-page-controls">
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  [disabled]="boundedSupplierBillPage() <= 1"
                  (click)="goToSupplierBillPage(1)"
                  title="First page"
                >
                  <span aria-hidden="true">&laquo;</span>
                </button>
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  [disabled]="boundedSupplierBillPage() <= 1"
                  (click)="goToSupplierBillPage(boundedSupplierBillPage() - 1)"
                  title="Previous page"
                >
                  <span aria-hidden="true">&lsaquo;</span>
                </button>
                <span class="supplier-bill-page-status"
                  >Page {{ boundedSupplierBillPage() }} of {{ supplierBillTotalPages() }}</span
                >
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  [disabled]="boundedSupplierBillPage() >= supplierBillTotalPages()"
                  (click)="goToSupplierBillPage(boundedSupplierBillPage() + 1)"
                  title="Next page"
                >
                  <span aria-hidden="true">&rsaquo;</span>
                </button>
                <button
                  type="button"
                  class="supplier-bill-page-btn"
                  [disabled]="boundedSupplierBillPage() >= supplierBillTotalPages()"
                  (click)="goToSupplierBillPage(supplierBillTotalPages())"
                  title="Last page"
                >
                  <span aria-hidden="true">&raquo;</span>
                </button>
              </div>
            </div>
          }
        </section>
      }

      <!-- ── PAYMENTS TABLE ── -->
      @if (isStandalonePage() && tab() === 'PAYMENT' && !isPaymentEntryPage()) {
        <div class="pos-section">
          <section class="supplier-payment-qb-shell">
            <div class="supplier-payment-qb-head">
              <div>
                <div class="supplier-payment-qb-eyebrow">Purchases Workspace</div>
                <h1>Pay Bills</h1>
              </div>
              <div class="supplier-payment-qb-actions">
                <button
                  class="supplier-bill-qb-icon-btn"
                  type="button"
                  (click)="loadAll()"
                  title="Refresh"
                >
                  <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
                </button>
                <a class="supplier-bill-qb-primary" [routerLink]="['/purchases/payments/new']">
                  Pay bill
                </a>
              </div>
            </div>
            <div class="supplier-payment-qb-summary">
              <div class="supplier-payment-qb-metric">
                <strong>{{ supplierPaymentRows().length }}</strong>
                <span>payments</span>
              </div>
              <div class="supplier-payment-qb-metric">
                <strong>{{ billMoney(supplierPaymentTotalAmount()) }}</strong>
                <span>total paid</span>
              </div>
              <div class="supplier-payment-qb-metric">
                <strong>{{ supplierPaymentRows().length }}</strong>
                <span>bill payments</span>
              </div>
              <div class="supplier-payment-qb-metric">
                <strong>{{ supplierPaymentUniqueSupplierCount() }}</strong>
                <span>vendors paid</span>
              </div>
            </div>
            <div class="supplier-bill-qb-bar" aria-hidden="true">
              <span class="supplier-bill-qb-bar-blue"></span>
              <span class="supplier-bill-qb-bar-green"></span>
              <span class="supplier-bill-qb-bar-orange"></span>
              <span class="supplier-bill-qb-bar-gray"></span>
            </div>
          </section>
          <section class="supplier-payment-flow">
            <div class="supplier-payment-flow-step">
              <span class="supplier-payment-dot supplier-payment-dot-open"></span>
              <strong>Open bill</strong>
              <small>Vendor still needs to be paid</small>
            </div>
            <div class="supplier-payment-flow-step">
              <span class="supplier-payment-dot supplier-payment-dot-pay"></span>
              <strong>Pay bill</strong>
              <small>Apply cash, bank, card, cheque, or transfer</small>
            </div>
            <div class="supplier-payment-flow-step">
              <span class="supplier-payment-dot supplier-payment-dot-update"></span>
              <strong>Update AP</strong>
              <small>Vendor balance and payment history stay linked</small>
            </div>
          </section>
          <section class="supplier-payment-toolbar">
            <div class="supplier-bill-search">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              <input
                class="supplier-bill-search-input"
                [(ngModel)]="query"
                (ngModelChange)="loadPayments(true)"
                placeholder="Search ref, bill, vendor, method, or note"
              />
              @if (query) {
                <button
                  class="supplier-bill-search-clear"
                  type="button"
                  (click)="clearPaymentSearch()"
                  title="Clear search"
                >
                  <app-icon name="close" size="0.8rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <button
              class="supplier-payment-chip"
              type="button"
              (click)="setSupplierPaymentPreset('today')"
            >
              Today
            </button>
            <button
              class="supplier-payment-chip"
              type="button"
              (click)="setSupplierPaymentPreset('week')"
            >
              This Week
            </button>
            <button
              class="supplier-payment-chip"
              type="button"
              (click)="setSupplierPaymentPreset('month')"
            >
              This Month
            </button>
            <div class="supplier-bill-date-range">
              <input
                type="date"
                class="supplier-bill-date-input"
                [ngModel]="supplierPaymentDateFrom()"
                (ngModelChange)="setSupplierPaymentDate('from', $event)"
                title="From date"
              />
              <span class="supplier-bill-date-sep">→</span>
              <input
                type="date"
                class="supplier-bill-date-input"
                [ngModel]="supplierPaymentDateTo()"
                (ngModelChange)="setSupplierPaymentDate('to', $event)"
                title="To date"
              />
              @if (supplierPaymentDateFrom() || supplierPaymentDateTo()) {
                <button
                  class="supplier-bill-date-clear"
                  type="button"
                  (click)="clearSupplierPaymentDates()"
                  title="Clear dates"
                >
                  <app-icon name="close" size="0.8rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
          </section>
          <div class="supplier-payment-table-wrap">
            <table class="supplier-payment-table">
              <thead>
                <tr>
                  <th>REF</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Source</th>
                  <th>Method</th>
                  <th class="text-right">Amount</th>
                  <th class="text-right">Status</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (payment of supplierPaymentRows(); track payment) {
                  <tr class="supplier-payment-row">
                    <td>
                      <button
                        type="button"
                        class="supplier-payment-ref"
                        (click)="openPayment(payment)"
                      >
                        {{ supplierPaymentRef(payment) }}
                      </button>
                    </td>
                    <td>{{ displaySupplierPaymentDate(payment) }}</td>
                    <td><span class="supplier-payment-type">Bill payment</span></td>
                    <td>
                      <button
                        type="button"
                        class="supplier-payment-source"
                        (click)="jumpToInvoicePayment(payment.supplierInvoiceId)"
                      >
                        {{ payment.invoiceNumber || 'BILL-' + payment.supplierInvoiceId }}
                      </button>
                      <div class="supplier-payment-subline">{{ payment.supplierName || '—' }}</div>
                    </td>
                    <td>
                      <span class="supplier-payment-method">{{
                        payment.paymentMethod || '—'
                      }}</span>
                    </td>
                    <td class="text-right supplier-payment-amount">
                      {{ billMoney(payment.amount) }}
                    </td>
                    <td class="text-right">
                      <span
                        class="supplier-payment-status"
                        [class.supplier-payment-status-void]="payment.status === 'VOID'"
                        >{{ supplierPaymentStatusLabel(payment.status) }}</span
                      >
                    </td>
                    <td class="text-right">
                      <button
                        class="supplier-payment-view"
                        type="button"
                        (click)="openPayment(payment)"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                }
                @if (!supplierPaymentRows().length) {
                  <tr>
                    <td colspan="8" class="supplier-bill-empty">
                      {{ t('purchases.payment.empty') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- ── PURCHASE RETURNS TABLE ── -->
      @if (isStandalonePage() && tab() === 'RETURN') {
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">{{ t('purchases.return.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('purchases.return.title') }}
              </div>
            </div>
            <div class="flex items-center gap-2">
              <div class="pos-tag">
                {{ filteredReturns().length }} {{ t('purchases.return.items') }}
              </div>
              <button class="pos-button" (click)="openDrawer('RETURN')">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('purchases.return.new') }}
              </button>
            </div>
          </div>
          <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">#</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.common.supplier') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.return.return_date') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('purchases.common.total') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.common.status') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('purchases.return.source') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('purchases.common.actions') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (purchaseReturn of filteredReturns(); track purchaseReturn) {
                  <tr class="align-middle hover:bg-slate-50">
                    <td class="px-4 py-3 font-medium text-slate-900">
                      RET&nbsp;#{{ purchaseReturn.id }}
                    </td>
                    <td class="px-4 py-3">
                      <a
                        class="font-semibold text-emerald-700 hover:text-emerald-800"
                        [routerLink]="['/suppliers', purchaseReturn.supplierId]"
                        >{{ purchaseReturn.supplierName }}</a
                      >
                    </td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ purchaseReturn.returnDate | date: 'mediumDate' }}
                    </td>
                    <td class="px-4 py-3 text-right font-medium text-slate-900">
                      {{ purchaseReturn.totalAmount | number: '1.2-2' }}
                    </td>
                    <td class="px-4 py-3">
                      <span class="pos-pill" [ngClass]="returnStatusClass(purchaseReturn.status)">{{
                        returnStatusLabel(purchaseReturn.status)
                      }}</span>
                    </td>
                    <td class="px-4 py-3 text-[11px] text-slate-500">
                      @if (purchaseReturn.goodsReceiptId) {
                        <span>GRN #{{ purchaseReturn.goodsReceiptId }}</span>
                      }
                      @if (purchaseReturn.goodsReceiptId && purchaseReturn.supplierInvoiceId) {
                        <span> · </span>
                      }
                      @if (purchaseReturn.supplierInvoiceId) {
                        <span>INV #{{ purchaseReturn.supplierInvoiceId }}</span>
                      }
                      @if (!purchaseReturn.goodsReceiptId && !purchaseReturn.supplierInvoiceId) {
                        <span>—</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end">
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="openReturn(purchaseReturn)"
                        >
                          {{ t('purchases.return.open') }}
                        </button>
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="jumpToReturnSource(purchaseReturn)"
                        >
                          {{ t('purchases.return.source') }}
                        </button>
                      </div>
                    </td>
                  </tr>
                }
                @if (!filteredReturns().length) {
                  <tr>
                    <td colspan="7" class="px-4 py-8 text-center text-sm text-slate-400">
                      {{ t('purchases.return.empty') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- ── INLINE EDITOR ── -->
      @if (drawerType() !== null) {
        <section
          class="pos-section purchase-editor-shell"
          [class.purchase-order-editor-shell]="drawerType() === 'PO'"
        >
          <!-- RFQ FORM -->
          @if (drawerType() === 'RFQ') {
            <div class="purchase-editor-header">
              <div>
                <div class="pos-label">{{ t('purchases.rfq.form.label') }}</div>
                <div class="text-2xl font-semibold text-slate-900">{{ rfqDocumentNumber() }}</div>
                <div class="text-sm text-slate-500">{{ t('purchases.rfq.form.subtitle') }}</div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="saveRfq()">
                  {{ t('purchases.rfq.form.save') }}
                </button>
                <button class="pos-button min-h-0 px-3 py-2" (click)="saveRfq(rfqConfirmAction())">
                  {{ rfqConfirmLabel() }}
                </button>
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">
                  {{ t('purchases.rfq.form.close') }}
                </button>
              </div>
            </div>
            <div class="purchase-editor-body">
              <div class="purchase-editor-grid purchase-editor-grid-po">
                <div class="drawer-section purchase-document-card">
                  <div class="drawer-section-title">{{ t('purchases.rfq.form.header') }}</div>
                  <div class="grid gap-4 md:grid-cols-2">
                    <div class="md:col-span-2">
                      <label class="pos-label">{{ t('purchases.rfq.form.supplier') }}</label>
                      <app-search-select
                        [(ngModel)]="rfqForm.supplierId"
                        [options]="supplierOptions()"
                        [placeholder]="t('purchases.rfq.form.select_supplier')"
                        [emptyMessage]="t('purchases.no_suppliers')"
                        [searchPlaceholder]="t('purchases.rfq.form.search_supplier')"
                      />
                    </div>
                    <div>
                      <label class="pos-label">{{ t('purchases.rfq.form.store') }}</label>
                      <app-search-select
                        [(ngModel)]="rfqForm.storeId"
                        [options]="storeOptions()"
                        [placeholder]="t('purchases.rfq.form.select_store')"
                        [emptyMessage]="t('purchases.grn.form.no_pos')"
                        [searchPlaceholder]="t('purchases.rfq.form.search_store')"
                      />
                    </div>
                    <div>
                      <label class="pos-label">{{ t('purchases.rfq.form.target_date') }}</label>
                      <input class="pos-input" type="date" [(ngModel)]="rfqForm.targetDate" />
                    </div>
                    <div>
                      <label class="pos-label">{{ t('purchases.rfq.form.reference') }}</label>
                      <input class="pos-input" [(ngModel)]="rfqForm.requestReference" />
                    </div>
                  </div>
                </div>
                <div class="drawer-section purchase-document-card purchase-document-summary">
                  <div class="drawer-section-title">
                    {{ t('purchases.rfq.form.summary_title') }}
                  </div>
                  <div class="purchase-summary-grid">
                    <div class="purchase-summary-row">
                      <span>{{ t('purchases.rfq.form.estimated_total') }}</span>
                      <strong>{{ rfqTotal() | number: '1.2-2' }}</strong>
                    </div>
                    <div class="purchase-summary-row">
                      <span>{{ t('purchases.rfq.form.status') }}</span>
                      <strong>{{ rfqStatus() }}</strong>
                    </div>
                    <div class="purchase-summary-row">
                      <span>{{ t('purchases.rfq.form.supplier_label') }}</span>
                      <strong>{{
                        rfqSelectedSupplier()?.name || t('purchases.rfq.form.not_chosen')
                      }}</strong>
                    </div>
                  </div>
                </div>
                <div class="drawer-section purchase-document-card" style="grid-column: 1 / -1;">
                  <div
                    class="rounded-2xl border px-4 py-3"
                    [ngClass]="
                      rfqStatus() === 'APPROVED'
                        ? 'border-emerald-200 bg-emerald-50'
                        : rfqStatus() === 'SUBMITTED'
                          ? 'border-amber-200 bg-amber-50'
                          : 'border-slate-200 bg-slate-50'
                    "
                  >
                    <div class="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div class="text-sm font-semibold text-slate-900">
                          {{ rfqApprovalHeadline() }}
                        </div>
                        <div class="text-xs text-slate-600">{{ rfqApprovalMessage() }}</div>
                      </div>
                      <span class="pos-pill" [ngClass]="purchaseOrderStatusClass(rfqStatus())">{{
                        rfqStatus()
                      }}</span>
                    </div>
                  </div>
                </div>
                <div
                  class="drawer-section purchase-document-card purchase-document-lines"
                  style="grid-column: 1 / -1;"
                >
                  <div class="flex items-center justify-between">
                    <div class="drawer-section-title !mb-0">
                      {{ t('purchases.rfq.form.lines_title') }}
                    </div>
                    <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addRfqLine()">
                      {{ t('purchases.rfq.form.add_line') }}
                    </button>
                  </div>
                  <div class="mt-3 grid gap-3">
                    <div class="purchase-line-table purchase-line-table-head">
                      <div>{{ t('purchases.rfq.form.col_product') }}</div>
                      <div>{{ t('purchases.rfq.form.col_unit') }}</div>
                      <div>{{ t('purchases.rfq.form.col_qty') }}</div>
                      <div>{{ t('purchases.rfq.form.col_estimate') }}</div>
                      <div>{{ t('purchases.rfq.form.col_last_cost') }}</div>
                      <div></div>
                    </div>
                    @for (line of rfqForm.lines; track line; let i = $index) {
                      <div class="purchase-line-table purchase-line-table-row">
                        <app-search-select
                          [ngModel]="line.productId"
                          (ngModelChange)="updateRfqLine(i, 'productId', $event)"
                          [options]="purchasableProductOptions()"
                          [placeholder]="t('purchases.rfq.form.select_product')"
                          [emptyMessage]="purchasableProductEmptyMessage()"
                          [searchPlaceholder]="t('purchases.rfq.form.search_product')"
                        />
                        <div class="purchase-readonly-inline">{{ poLineUnit(line.productId) }}</div>
                        <input
                          class="pos-input"
                          type="number"
                          [ngModel]="line.quantity"
                          (ngModelChange)="updateRfqLine(i, 'quantity', $event)"
                        />
                        <input
                          class="pos-input"
                          type="number"
                          [ngModel]="line.estimatedUnitCost"
                          (ngModelChange)="updateRfqLine(i, 'estimatedUnitCost', $event)"
                        />
                        <div class="purchase-readonly-inline font-semibold">
                          {{ rfqLastCost(line.productId) | number: '1.2-2' }}
                        </div>
                        <button class="pos-secondary-button" (click)="removeRfqLine(i)">
                          <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
                        </button>
                      </div>
                    }
                    @if (!rfqForm.lines.length) {
                      <div
                        class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400"
                      >
                        {{ t('purchases.rfq.form.empty_lines') }}
                      </div>
                    }
                  </div>
                </div>
                <div class="drawer-section purchase-document-card" style="grid-column: 1 / -1;">
                  <div class="drawer-section-title">{{ t('purchases.rfq.form.notes') }}</div>
                  <textarea
                    class="pos-input min-h-[120px]"
                    [(ngModel)]="rfqForm.notes"
                    [placeholder]="t('purchases.rfq.form.notes_placeholder')"
                  ></textarea>
                </div>
              </div>
            </div>
          }
          <!-- PO FORM -->
          @if (drawerType() === 'PO') {
            <div class="qb-po-form">
              <div class="qb-po-titlebar">
                <div class="qb-po-title">
                  <app-icon name="history" size="1.55rem" ariaHidden="true"></app-icon>
                  <h1>{{ poDocumentNumber() }}</h1>
                </div>
                <div class="qb-po-title-actions">
                  <button
                    type="button"
                    class="qb-po-feedback"
                    (click)="sendPurchaseOrderEmail()"
                    [disabled]="!poCanSend()"
                  >
                    <app-icon name="edit" size="1.1rem" ariaHidden="true"></app-icon>
                    {{ t('purchases.po.form.send_email') }}
                  </button>
                  <button type="button" class="qb-po-icon-button" [title]="t('common.settings')">
                    <app-icon name="settings" size="1.2rem" ariaHidden="true"></app-icon>
                  </button>
                  <button type="button" class="qb-po-icon-button" [title]="t('common.help')">
                    <app-icon name="help" size="1.2rem" ariaHidden="true"></app-icon>
                  </button>
                  <button
                    type="button"
                    class="qb-po-close-button"
                    (click)="closeDrawer()"
                    [title]="t('common.close')"
                  >
                    <app-icon name="close" size="1.35rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
              </div>
              <div class="qb-po-header">
                <div class="qb-po-header-left">
                  <div class="qb-po-top-grid">
                    <div>
                      <label>{{ t('purchases.po.form.vendor') }}</label>
                      <app-search-select
                        class="qb-po-vendor-select"
                        [(ngModel)]="poForm.supplierId"
                        [options]="poSupplierOptions()"
                        [placeholder]="t('purchases.po.form.vendor')"
                        [emptyMessage]="t('purchases.no_suppliers')"
                        [searchPlaceholder]="t('purchases.search_supplier')"
                        density="compact"
                        [panelMinWidth]="560"
                        [disabled]="!poCanEdit()"
                      />
                    </div>
                    <div>
                      <div class="qb-po-label-row">
                        <label>{{ t('purchases.po.form.email') }}</label>
                        <button type="button" class="qb-po-link">
                          {{ t('purchases.po.form.cc_bcc') }}
                        </button>
                      </div>
                      <input
                        class="qb-po-input"
                        [ngModel]="poSelectedSupplier()?.email || ''"
                        placeholder="vendor@example.com"
                        readonly
                      />
                    </div>
                  </div>
                  <div class="qb-po-status-row">
                    <label>{{ t('purchases.po.form.purchase_order_status') }}</label>
                    <div>
                      <div
                        class="qb-po-status-control"
                        [ngClass]="purchaseOrderQbStatusClass(poDocumentStatus())"
                      >
                        <span class="qb-po-status-dot" aria-hidden="true"></span>
                        <strong>{{ purchaseOrderStatusLabel(poDocumentStatus()) }}</strong>
                      </div>
                      <div class="qb-po-status-help">{{ poStatusHelpText() }}</div>
                    </div>
                  </div>
                  <div class="qb-po-address-grid">
                    <div>
                      <label>{{ t('purchases.po.form.mailing_address') }}</label>
                      <textarea
                        class="qb-po-textarea"
                        [ngModel]="poSupplierAddress()"
                        readonly
                      ></textarea>
                    </div>
                    <div>
                      <label>{{ t('purchases.po.form.ship_to') }}</label>
                      <app-search-select
                        [(ngModel)]="poForm.storeId"
                        [options]="storeOptions()"
                        [placeholder]="t('purchases.rfq.form.select_store')"
                        [emptyMessage]="t('purchases.grn.form.no_pos')"
                        [searchPlaceholder]="t('purchases.rfq.form.search_store')"
                        density="compact"
                        [disabled]="!poCanEdit()"
                      />
                      <label class="qb-po-nested-label">{{
                        t('purchases.po.form.shipping_address')
                      }}</label>
                      <textarea
                        class="qb-po-textarea"
                        [ngModel]="poShippingAddress()"
                        readonly
                      ></textarea>
                    </div>
                    <div class="qb-po-date-stack">
                      <div>
                        <label>{{ t('purchases.po.form.purchase_order_date') }}</label>
                        <input
                          class="qb-po-input"
                          type="date"
                          [(ngModel)]="poForm.orderDeadline"
                          [readonly]="!poCanEdit()"
                        />
                      </div>
                      <div>
                        <label>{{ t('purchases.po.form.expected_arrival') }}</label>
                        <input
                          class="qb-po-input"
                          type="date"
                          [(ngModel)]="poForm.expectedArrival"
                          [readonly]="!poCanEdit()"
                        />
                      </div>
                      <div>
                        <label>{{ t('purchases.po.form.purchase_rep_short') }}</label>
                        <app-search-select
                          [(ngModel)]="poForm.purchaseRepresentativeId"
                          [options]="userOptions()"
                          [placeholder]="t('purchases.po.form.purchase_rep')"
                          [emptyMessage]="t('purchases.po.form.not_assigned')"
                          [searchPlaceholder]="t('purchases.rfq.form.search_supplier')"
                          density="compact"
                          [panelMinWidth]="360"
                          [disabled]="!poCanEdit()"
                        />
                      </div>
                    </div>
                  </div>
                  <div class="qb-po-tags-row">
                    <div>
                      <label>{{ t('purchases.po.form.tags') }}</label>
                      <input
                        class="qb-po-input"
                        [placeholder]="t('purchases.po.form.tags_placeholder')"
                        [readonly]="!poCanEdit()"
                      />
                    </div>
                    <button type="button" class="qb-po-link qb-po-manage-tags">
                      {{ t('purchases.po.form.manage_tags') }}
                    </button>
                  </div>
                </div>
                <div class="qb-po-amount-panel">
                  <button
                    type="button"
                    class="qb-light-button"
                    (click)="prepareInvoiceFromPurchaseOrder()"
                    [disabled]="!poForm.id"
                  >
                    {{ t('purchases.po.form.copy_to_bill') }}
                  </button>
                  <span>{{ t('common.amount') }}</span>
                  <strong>{{ money(poTotal()) }}</strong>
                </div>
              </div>
              <section class="qb-po-lines">
                <button type="button" class="qb-po-section-title">
                  <app-icon name="expand_more" size="1.35rem" ariaHidden="true"></app-icon>
                  <span>{{ t('purchases.po.form.category_details') }}</span>
                </button>
                <div class="qb-po-line-table-wrap">
                  <div class="qb-po-line-header">
                    <div></div>
                    <div>#</div>
                    <div>{{ t('purchases.po.form.col_category') }}</div>
                    <div>{{ t('common.description') }}</div>
                    <div class="text-right">{{ t('purchases.po.form.col_qty') }}</div>
                    <div class="text-right">{{ t('purchases.po.form.col_rate') }}</div>
                    <div class="text-right">{{ t('common.amount') }}</div>
                    <div>{{ t('purchases.po.form.col_customer') }}</div>
                    <div>{{ t('purchases.po.form.col_received') }}</div>
                    <div>{{ t('purchases.po.form.col_closed') }}</div>
                    <div></div>
                  </div>
                  @for (line of poForm.lines; track trackByPoLineIndex(i, line); let i = $index) {
                    <div class="qb-po-line-row">
                      <div class="qb-bill-drag">
                        <app-icon name="drag_indicator" size="1rem" ariaHidden="true"></app-icon>
                      </div>
                      <div class="qb-bill-row-num">{{ i + 1 }}</div>
                      <app-search-select
                        [ngModel]="line.productId"
                        (ngModelChange)="updatePoLine(i, 'productId', $event)"
                        [options]="purchasableProductOptions()"
                        [placeholder]="t('purchases.rfq.form.select_product')"
                        [emptyMessage]="purchasableProductEmptyMessage()"
                        [searchPlaceholder]="t('purchases.rfq.form.search_product')"
                        density="compact"
                        [panelMinWidth]="520"
                        [disabled]="!poCanEdit()"
                      />
                      <input
                        class="qb-po-line-input"
                        [ngModel]="poLineProductName(line.productId)"
                        [placeholder]="t('common.description')"
                        readonly
                      />
                      <input
                        class="qb-po-line-input text-right"
                        type="number"
                        [ngModel]="line.quantity"
                        (ngModelChange)="updatePoLine(i, 'quantity', $event)"
                        [readonly]="!poCanEdit()"
                      />
                      <input
                        class="qb-po-line-input text-right"
                        type="number"
                        [ngModel]="line.unitCost"
                        (ngModelChange)="updatePoLine(i, 'unitCost', $event)"
                        [readonly]="!poCanEdit()"
                      />
                      <div class="qb-po-line-amount">{{ money(poLineSubtotal(line)) }}</div>
                      <div class="qb-po-line-muted">{{ poSelectedStore()?.name || '' }}</div>
                      <div class="qb-po-checkbox-cell">
                        <input
                          type="checkbox"
                          [checked]="
                            line.receivedQuantity &&
                            Number(line.receivedQuantity) >= Number(line.quantity)
                          "
                          disabled
                        />
                      </div>
                      <div class="qb-po-checkbox-cell">
                        <input
                          type="checkbox"
                          [checked]="poDocumentStatus() === 'CLOSED'"
                          disabled
                        />
                      </div>
                      <button
                        class="qb-bill-delete-row"
                        type="button"
                        (click)="removePoLine(i)"
                        [disabled]="!poCanEdit()"
                      >
                        <app-icon name="delete" size="1.05rem" ariaHidden="true"></app-icon>
                      </button>
                    </div>
                  }
                  @if (!poForm.lines.length) {
                    <div class="qb-po-empty-line">
                      {{ t('purchases.po.form.empty_lines') }}
                    </div>
                  }
                </div>
                <div class="qb-po-line-actions">
                  <button
                    type="button"
                    class="qb-light-button"
                    (click)="addPoLine()"
                    [disabled]="!poCanEdit()"
                  >
                    {{ t('purchases.po.form.add_line') }}
                  </button>
                  <button
                    type="button"
                    class="qb-light-button"
                    (click)="clearPoLines()"
                    [disabled]="!poCanEdit()"
                  >
                    {{ t('purchases.po.form.clear_all_lines') }}
                  </button>
                </div>
              </section>
              <div class="qb-po-lower">
                <div>
                  <label>{{ t('purchases.po.form.memo') }}</label>
                  <textarea
                    class="qb-bill-memo"
                    [(ngModel)]="poForm.notes"
                    [placeholder]="t('purchases.po.form.notes_placeholder')"
                    [readonly]="!poCanEdit()"
                  ></textarea>
                </div>
                <div class="qb-bill-total-panel">
                  <div>
                    <span>{{ t('purchases.po.form.untaxed') }}</span
                    ><strong>{{ money(poSubtotal()) }}</strong>
                  </div>
                  <div>
                    <span>{{ t('purchases.po.form.tax_rate') }}</span
                    ><input
                      class="qb-bill-tax-input"
                      type="number"
                      [(ngModel)]="poForm.taxRate"
                      [readonly]="!poCanEdit()"
                    />
                  </div>
                  <div>
                    <span>{{ t('purchases.po.form.taxes') }}</span
                    ><strong>{{ money(poTaxAmount()) }}</strong>
                  </div>
                  <div class="qb-bill-total-row">
                    <span>{{ t('purchases.po.form.total') }}</span
                    ><strong>{{ money(poTotal()) }}</strong>
                  </div>
                </div>
              </div>
              @if (poForm.id) {
                <div class="qb-bill-secondary-panels">
                  <div>
                    <div class="drawer-section-title">
                      {{ t('purchases.po.form.attachments_title') }}
                    </div>
                    <input
                      #poAttachmentInput
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      class="hidden"
                      (change)="uploadPoAttachment($event)"
                    />
                    <button
                      class="qb-light-button"
                      type="button"
                      (click)="poAttachmentInput.click()"
                    >
                      {{ t('purchases.po.form.upload_image') }}
                    </button>
                    <div class="mt-3 grid gap-2">
                      @for (attachment of poAttachments(); track attachment) {
                        <a
                          class="text-sm font-semibold text-teal-700"
                          [href]="attachment.fileUrl"
                          target="_blank"
                          rel="noreferrer"
                          >{{ attachment.fileName }}</a
                        >
                      }
                      @if (!poAttachments().length) {
                        <div class="text-sm text-slate-400">
                          {{ t('purchases.po.form.no_attachments') }}
                        </div>
                      }
                    </div>
                  </div>
                  <div>
                    <div class="drawer-section-title">
                      {{ t('purchases.po.form.activity_title') }}
                    </div>
                    <div class="mt-2 grid gap-2">
                      @for (activity of poActivities(); track activity) {
                        <div class="text-sm text-slate-600">{{ activity.summary }}</div>
                      }
                      @if (!poActivities().length) {
                        <div class="text-sm text-slate-400">
                          {{ t('purchases.po.form.no_activity') }}
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
            <div class="qb-bill-footer">
              <div class="qb-bill-footer-left">
                <button type="button" class="qb-dark-outline" (click)="closeDrawer()">
                  {{ t('common.cancel') }}
                </button>
                <button
                  type="button"
                  class="qb-dark-outline"
                  (click)="resetPoForm()"
                  [disabled]="!poCanEdit()"
                >
                  {{ t('common.clear') }}
                </button>
              </div>
              <div class="qb-bill-footer-center">
                <button
                  type="button"
                  class="qb-footer-link"
                  (click)="printPurchaseOrder()"
                  [disabled]="!poForm.id"
                >
                  {{ t('common.print') }}
                </button>
                <button type="button" class="qb-footer-link">
                  {{ t('purchases.invoice.form.make_recurring') }}
                </button>
                <button type="button" class="qb-footer-link">{{ t('common.more_options') }}</button>
              </div>
              <div class="qb-bill-footer-right">
                <button
                  type="button"
                  class="qb-dark-outline"
                  (click)="savePurchaseOrder()"
                  [disabled]="!poCanEdit()"
                >
                  {{ t('purchases.po.form.save') }}
                </button>
                <button
                  type="button"
                  class="qb-green-button"
                  (click)="savePurchaseOrder(poConfirmAction())"
                  [disabled]="!poCanEdit()"
                >
                  {{ poConfirmLabel() }}
                  <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
                </button>
              </div>
            </div>
          }
          <!-- GRN FORM -->
          @if (drawerType() === 'GRN') {
            <div class="purchase-editor-header">
              <div>
                <div class="pos-label">{{ t('purchases.grn.form.label') }}</div>
                <div class="text-2xl font-semibold text-slate-900">
                  {{
                    receiptForm.id ? 'GRN #' + receiptForm.id : t('purchases.grn.form.new_title')
                  }}
                </div>
                <div class="text-sm text-slate-500">{{ t('purchases.grn.form.subtitle') }}</div>
              </div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">
                {{ t('purchases.grn.form.close') }}
              </button>
            </div>
            <div class="purchase-editor-body">
              <div class="drawer-section">
                <div class="drawer-section-title">{{ t('purchases.grn.form.po_section') }}</div>
                <app-search-select
                  [(ngModel)]="receiptForm.purchaseOrderId"
                  (ngModelChange)="selectPurchaseOrderForReceipt($event)"
                  [options]="purchaseOrderOptions()"
                  [placeholder]="t('purchases.grn.form.select_po')"
                  [emptyMessage]="t('purchases.grn.form.no_pos')"
                  [searchPlaceholder]="t('purchases.search_supplier')"
                  [disabled]="receiptReadonly()"
                />
              </div>
              <div class="drawer-section">
                <label class="pos-label">{{ t('purchases.grn.form.notes') }}</label>
                <textarea
                  class="pos-input min-h-[80px]"
                  [(ngModel)]="receiptForm.notes"
                  [placeholder]="t('purchases.grn.form.receiving_note')"
                  [disabled]="receiptReadonly()"
                ></textarea>
              </div>
              <div class="drawer-section">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">
                    {{ t('purchases.grn.form.lines_title') }}
                  </div>
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    (click)="markAllReceived()"
                    [disabled]="receiptReadonly() || !receiptForm.lines.length"
                  >
                    {{ t('purchases.grn.form.mark_all') }}
                  </button>
                </div>
                <div class="mt-3 grid gap-3">
                  @for (line of receiptForm.lines; track line; let i = $index) {
                    <div class="rounded-2xl border border-slate-200 bg-white/80 p-3">
                      <div class="grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr]">
                        <div class="pos-input bg-slate-50">{{ line.productNameEn }}</div>
                        <input
                          class="pos-input"
                          type="number"
                          [placeholder]="t('purchases.common.qty')"
                          [ngModel]="line.quantity"
                          (ngModelChange)="updateReceiptLine(i, 'quantity', $event)"
                          [disabled]="receiptReadonly()"
                        />
                        <input
                          class="pos-input"
                          type="number"
                          [placeholder]="t('purchases.return.unit_cost')"
                          [ngModel]="line.unitCost"
                          (ngModelChange)="updateReceiptLine(i, 'unitCost', $event)"
                          [disabled]="receiptReadonly()"
                        />
                      </div>
                      <div class="mt-1.5 text-xs text-slate-500">
                        {{ t('purchases.grn.form.po_line_ref') }} #{{ line.purchaseOrderLineId }} ·
                        {{ t('purchases.grn.form.open_qty') }} {{ line.openQuantity }}
                      </div>
                    </div>
                  }
                  @if (!receiptForm.lines.length) {
                    <div
                      class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400"
                    >
                      {{ t('purchases.grn.form.select_po_prompt') }}
                    </div>
                  }
                </div>
              </div>
              @if (receiptForm.id) {
                <div class="drawer-section purchase-document-card">
                  <div class="flex items-center justify-between">
                    <div class="drawer-section-title !mb-0">
                      {{ t('purchases.po.form.attachments_title') }}
                    </div>
                    <div class="flex items-center gap-2">
                      <div class="pos-tag">{{ receiptAttachments().length }} file(s)</div>
                      <input
                        #receiptAttachmentInput
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        class="hidden"
                        (change)="uploadReceiptAttachment($event)"
                      />
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-2"
                        (click)="receiptAttachmentInput.click()"
                      >
                        {{ t('purchases.grn.form.upload_image') }}
                      </button>
                    </div>
                  </div>
                  <div class="mt-3 grid gap-3">
                    @for (attachment of receiptAttachments(); track attachment) {
                      <a
                        class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300"
                        [href]="attachment.fileUrl"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <div class="flex items-center justify-between gap-3">
                          <div>
                            <div class="font-semibold text-slate-900">
                              {{ attachment.fileName }}
                            </div>
                            <div class="text-xs text-slate-500">
                              {{ attachment.contentType || t('purchases.attachment.file_label') }}
                              @if (attachment.createdByEmail) {
                                <span> • {{ attachment.createdByEmail }}</span>
                              }
                            </div>
                          </div>
                          <div class="text-xs text-slate-400">
                            {{ attachment.createdAt | date: 'dd MMM y, HH:mm' }}
                          </div>
                        </div>
                      </a>
                    }
                    @if (!receiptAttachments().length) {
                      <div class="text-sm text-slate-400">
                        {{ t('purchases.attachment.no_attachments_grn') }}
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!receiptReadonly()) {
                <div class="mt-2">
                  <button class="pos-button w-full" (click)="saveGoodsReceipt()">
                    {{ t('purchases.grn.form.post_button') }}
                  </button>
                </div>
              }
            </div>
          }
          <!-- INVOICE FORM -->
          @if (drawerType() === 'INVOICE') {
            <div class="qb-bill-form">
              <div class="qb-bill-header">
                <div class="qb-bill-header-left">
                  <div class="qb-bill-vendor-field">
                    <label>{{ t('purchases.invoice.form.vendor') }}</label>
                    <app-search-select
                      [(ngModel)]="invoiceForm.supplierId"
                      [options]="supplierOptions()"
                      [placeholder]="t('purchases.rfq.form.select_supplier')"
                      [emptyMessage]="t('purchases.no_suppliers')"
                      [searchPlaceholder]="t('purchases.search_supplier')"
                    />
                  </div>
                  <div class="qb-bill-header-grid">
                    <div>
                      <label>{{ t('purchases.invoice.form.mailing_address') }}</label>
                      <textarea
                        class="qb-bill-textarea"
                        [ngModel]="
                          invoiceSelectedSupplier()?.address ||
                          invoiceSelectedSupplier()?.name ||
                          ''
                        "
                        readonly
                      ></textarea>
                    </div>
                    <div>
                      <label>{{ t('purchases.invoice.form.terms') }}</label>
                      <input
                        class="qb-bill-input"
                        [ngModel]="invoiceSelectedSupplier()?.paymentTerms || 'Net 30'"
                        readonly
                      />
                    </div>
                    <div>
                      <label>{{ t('purchases.invoice.form.bill_date') }}</label>
                      <input
                        class="qb-bill-input"
                        type="date"
                        [(ngModel)]="invoiceForm.invoiceDate"
                      />
                    </div>
                    <div>
                      <label>{{ t('purchases.invoice.form.due_date') }}</label>
                      <input class="qb-bill-input" type="date" [(ngModel)]="invoiceForm.dueDate" />
                    </div>
                    <div>
                      <label>{{ t('purchases.invoice.form.bill_no') }}</label>
                      <input class="qb-bill-input" [(ngModel)]="invoiceForm.invoiceNumber" />
                    </div>
                  </div>
                  <div class="qb-bill-tags-row">
                    <label>{{ t('purchases.invoice.form.tags') }}</label>
                    <input
                      class="qb-bill-input"
                      [placeholder]="t('purchases.invoice.form.tags_placeholder')"
                    />
                  </div>
                </div>
                <div class="qb-bill-balance">
                  <span>{{ t('purchases.invoice.form.balance_due') }}</span>
                  <strong>{{ money(invoiceRemainingAmount()) }}</strong>
                </div>
              </div>
              <div class="qb-bill-lines">
                <div class="qb-bill-line-header">
                  <div></div>
                  <div></div>
                  <div>#</div>
                  <div>{{ t('purchases.invoice.form.col_category') }}</div>
                  <div>{{ t('purchases.invoice.form.col_description') }}</div>
                  <div>{{ t('purchases.invoice.form.col_qty') }}</div>
                  <div>{{ t('purchases.invoice.form.col_price') }}</div>
                  <div>{{ t('purchases.invoice.form.col_amount') }}</div>
                  <div></div>
                </div>
                @for (line of invoiceForm.lines; track line; let i = $index) {
                  <div class="qb-bill-line-row">
                    @if (i === invoiceForm.lines.length - 1) {
                      <button class="qb-bill-add-row" type="button" (click)="addInvoiceLine()">
                        <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                      </button>
                    }
                    <div class="qb-bill-drag">
                      <app-icon name="drag_indicator" size="1.1rem" ariaHidden="true"></app-icon>
                    </div>
                    <div class="qb-bill-row-num">{{ i + 1 }}</div>
                    <app-search-select
                      [ngModel]="line.productId"
                      (ngModelChange)="updateInvoiceLine(i, 'productId', $event)"
                      [options]="purchasableProductOptions()"
                      [placeholder]="t('purchases.rfq.form.select_product')"
                      [emptyMessage]="purchasableProductEmptyMessage()"
                      [searchPlaceholder]="t('purchases.rfq.form.search_product')"
                    />
                    <input
                      class="qb-bill-line-input"
                      [ngModel]="invoiceLineProductName(line.productId)"
                      (ngModelChange)="updateInvoiceLine(i, 'description', $event)"
                      [placeholder]="t('purchases.invoice.form.col_description')"
                    />
                    <input
                      class="qb-bill-line-input text-right"
                      type="number"
                      [ngModel]="line.quantity"
                      (ngModelChange)="updateInvoiceLine(i, 'quantity', $event)"
                    />
                    <input
                      class="qb-bill-line-input text-right"
                      type="number"
                      [ngModel]="line.unitCost"
                      (ngModelChange)="updateInvoiceLine(i, 'unitCost', $event)"
                    />
                    <div class="qb-bill-line-amount">{{ money(invoiceLineAmount(line)) }}</div>
                    <button class="qb-bill-delete-row" type="button" (click)="removeInvoiceLine(i)">
                      <app-icon name="delete" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                }
                @if (!invoiceForm.lines.length) {
                  <div class="qb-bill-empty-line">
                    {{ t('purchases.invoice.form.empty_lines') }}
                  </div>
                }
              </div>
              <div class="qb-bill-actions-under-table">
                <button type="button" class="qb-light-button" (click)="addInvoiceLine()">
                  {{ t('purchases.invoice.form.add_line') }}
                </button>
                <button type="button" class="qb-light-button" (click)="clearInvoiceLines()">
                  {{ t('purchases.invoice.form.clear_all_lines') }}
                </button>
              </div>
              <div class="qb-bill-lower">
                <div>
                  <label>{{ t('purchases.invoice.form.memo') }}</label>
                  <textarea
                    class="qb-bill-memo"
                    [(ngModel)]="invoiceForm.notes"
                    [placeholder]="t('purchases.invoice.form.notes_placeholder')"
                  ></textarea>
                </div>
                <div class="qb-bill-total-panel">
                  <div>
                    <span>{{ t('purchases.invoice.form.subtotal') }}</span
                    ><strong>{{ money(invoiceSubtotal()) }}</strong>
                  </div>
                  <div>
                    <span>{{ t('purchases.invoice.form.tax') }}</span
                    ><input
                      class="qb-bill-tax-input"
                      type="number"
                      [(ngModel)]="invoiceForm.taxAmount"
                    />
                  </div>
                  <div class="qb-bill-total-row">
                    <span>{{ t('purchases.invoice.form.total') }}</span
                    ><strong>{{ money(invoiceTotal()) }}</strong>
                  </div>
                  @if (invoicePaidAmount() > 0) {
                    <div>
                      <span>{{ t('purchases.invoice.form.total_paid') }}</span
                      ><strong>{{ money(invoicePaidAmount()) }}</strong>
                    </div>
                  }
                  <div class="qb-bill-balance-row">
                    <span>{{ t('purchases.invoice.form.balance_due') }}</span
                    ><strong>{{ money(invoiceRemainingAmount()) }}</strong>
                  </div>
                </div>
              </div>
              @if (invoiceForm.id) {
                <div class="qb-bill-secondary-panels">
                  <div>
                    <div class="drawer-section-title">
                      {{ t('purchases.invoice.form.attachments_title') }}
                    </div>
                    <input
                      #invoiceAttachmentInput
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      class="hidden"
                      (change)="uploadInvoiceAttachment($event)"
                    />
                    <button
                      class="qb-light-button"
                      type="button"
                      (click)="invoiceAttachmentInput.click()"
                    >
                      {{ t('purchases.invoice.form.upload_image') }}
                    </button>
                    <div class="mt-3 grid gap-2">
                      @for (attachment of invoiceAttachments(); track attachment) {
                        <a
                          class="text-sm font-semibold text-teal-700"
                          [href]="attachment.fileUrl"
                          target="_blank"
                          rel="noreferrer"
                          >{{ attachment.fileName }}</a
                        >
                      }
                      @if (!invoiceAttachments().length) {
                        <div class="text-sm text-slate-400">
                          {{ t('purchases.attachment.no_attachments_invoice') }}
                        </div>
                      }
                    </div>
                  </div>
                  <div>
                    <div class="drawer-section-title">
                      {{ t('purchases.invoice.form.payments_title') }}
                    </div>
                    <button
                      class="qb-light-button"
                      type="button"
                      [disabled]="!paymentInvoicePreview()"
                      (click)="preparePayment(paymentInvoicePreview())"
                    >
                      {{ t('purchases.invoice.form.pay_balance') }}
                    </button>
                    @if (!paymentInvoicePreview()) {
                      <div class="mt-3 text-xs text-slate-500">
                        {{ t('purchases.invoice.form.save_first') }}
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
            <div class="qb-bill-footer">
              <div class="qb-bill-footer-left">
                <button type="button" class="qb-dark-outline" (click)="closeDrawer()">
                  {{ t('common.cancel') }}
                </button>
                <button
                  type="button"
                  class="qb-dark-outline"
                  (click)="resetInvoiceForm(); ensureInvoiceDefaults()"
                >
                  {{ t('common.clear') }}
                </button>
              </div>
              <button type="button" class="qb-footer-link">
                {{ t('purchases.invoice.form.make_recurring') }}
              </button>
              <div class="qb-bill-footer-right">
                <button type="button" class="qb-dark-outline" (click)="saveSupplierInvoice('stay')">
                  {{ t('purchases.invoice.form.save_short') }}
                </button>
                <button
                  type="button"
                  class="qb-green-button"
                  (click)="saveSupplierInvoice('payment')"
                >
                  {{ t('purchases.invoice.form.save_schedule_payment') }}
                  <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
                </button>
              </div>
            </div>
          }
          <!-- PAYMENT FORM -->
          @if (drawerType() === 'PAYMENT') {
            <div class="purchase-editor-header pay-bills-header">
              <div>
                <div class="pos-label">{{ t('purchases.payment.form.label') }}</div>
                <div class="text-2xl font-semibold text-slate-900">
                  {{
                    paymentForm.id
                      ? t('purchases.payment.form.title_existing') + ' #' + paymentForm.id
                      : t('purchases.payment.form.title_new')
                  }}
                </div>
                <div class="text-sm text-slate-500">{{ t('purchases.payment.form.subtitle') }}</div>
              </div>
              <div class="pay-bills-amount-due">
                <span>Amount to pay</span>
                <strong>{{ billMoney(paymentForm.amount || 0) }}</strong>
              </div>
            </div>
            <div class="purchase-editor-body pay-bills-body">
              <div class="pay-bills-top">
                <div class="pay-bills-customer-row">
                  <label>{{ t('purchases.payment.form.supplier') }}</label>
                  <app-search-select
                    [ngModel]="paymentForm.supplierInvoiceId"
                    (ngModelChange)="selectInvoiceForPayment($event)"
                    [options]="payableInvoiceOptions()"
                    [placeholder]="t('purchases.payment.form.select_invoice')"
                    [emptyMessage]="t('purchases.payment.form.no_invoices')"
                    [searchPlaceholder]="t('purchases.payment.form.search_invoice')"
                    density="compact"
                    [panelMinWidth]="640"
                  />
                </div>
                <div class="pay-bills-meta-grid">
                  <div>
                    <label>Payment Date</label>
                    <input
                      class="pay-bills-input"
                      type="date"
                      [(ngModel)]="paymentForm.paymentDate"
                    />
                  </div>
                  <div>
                    <label>Payment method</label>
                    <select class="pay-bills-input" [(ngModel)]="paymentForm.paymentMethod">
                      <option value="Cash">Cash</option>
                      <option value="Bank transfer">Bank transfer</option>
                      <option value="ABA">ABA</option>
                      <option value="Card">Card</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label>{{ t('purchases.payment.form.reference') }}</label>
                    <input
                      class="pay-bills-input"
                      [(ngModel)]="paymentForm.reference"
                      placeholder="Reference no."
                    />
                  </div>
                  <div>
                    <label>{{ t('purchases.payment.form.amount') }}</label>
                    <input
                      class="pay-bills-input text-right"
                      type="number"
                      min="0"
                      step="0.01"
                      [(ngModel)]="paymentForm.amount"
                    />
                  </div>
                </div>
              </div>
              <section class="pay-bills-section">
                <div class="pay-bills-section-head">
                  <div>
                    <h3>Outstanding Transactions</h3>
                    <p>Select one open supplier bill and post the amount paid.</p>
                  </div>
                  <button
                    class="qb-light-button"
                    type="button"
                    [disabled]="!paymentInvoicePreview()"
                    (click)="payInvoiceBalance()"
                  >
                    {{ t('purchases.payment.form.pay_balance') }}
                  </button>
                </div>
                <div class="pay-bills-table-wrap">
                  <table class="pay-bills-table">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th>Due date</th>
                        <th class="text-right">Original amount</th>
                        <th class="text-right">Open balance</th>
                        <th class="text-right">Payment</th>
                      </tr>
                    </thead>
                    <tbody>
                      @if (paymentInvoicePreview()) {
                        <tr>
                          <td>
                            <button
                              type="button"
                              class="pay-bills-link"
                              (click)="jumpToInvoicePayment(paymentInvoicePreview()?.id)"
                            >
                              Bill {{ paymentInvoicePreview()?.invoiceNumber }}
                            </button>
                            <div class="pay-bills-subline">
                              {{ paymentPreviewSupplierName() }} ·
                              {{
                                paymentPreviewInvoiceDate()
                                  ? (paymentPreviewInvoiceDate() | date: 'dd-MM-yyyy')
                                  : '—'
                              }}
                            </div>
                          </td>
                          <td>
                            {{
                              paymentInvoicePreview()?.dueDate
                                ? (paymentInvoicePreview()?.dueDate | date: 'dd-MM-yyyy')
                                : '—'
                            }}
                          </td>
                          <td class="text-right">
                            {{ billMoney(paymentInvoicePreview()?.totalAmount || 0) }}
                          </td>
                          <td class="text-right">
                            {{ billMoney(paymentInvoicePreview()?.outstandingAmount || 0) }}
                          </td>
                          <td class="text-right">
                            <input
                              class="pay-bills-table-amount"
                              type="number"
                              min="0"
                              step="0.01"
                              [(ngModel)]="paymentForm.amount"
                            />
                          </td>
                        </tr>
                      } @else {
                        <tr>
                          <td colspan="5" class="pay-bills-empty">
                            {{ t('purchases.payment.form.no_invoices') }}
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </section>
              <section class="pay-bills-section">
                <label class="pos-label">{{ t('purchases.payment.form.notes') }}</label>
                <textarea
                  class="pay-bills-notes"
                  [(ngModel)]="paymentForm.notes"
                  placeholder="Memo or payment note"
                ></textarea>
              </section>
              @if (paymentForm.id) {
                <section class="pay-bills-section">
                  <div class="flex items-center justify-between">
                    <div class="drawer-section-title !mb-0">
                      {{ t('purchases.po.form.attachments_title') }}
                    </div>
                    <div class="flex items-center gap-2">
                      <div class="pos-tag">{{ paymentAttachments().length }} file(s)</div>
                      <input
                        #paymentAttachmentInput
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        class="hidden"
                        (change)="uploadPaymentAttachment($event)"
                      />
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-2"
                        (click)="paymentAttachmentInput.click()"
                      >
                        {{ t('purchases.payment.form.upload_image') }}
                      </button>
                    </div>
                  </div>
                  <div class="mt-3 grid gap-3">
                    @for (attachment of paymentAttachments(); track attachment) {
                      <a
                        class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300"
                        [href]="attachment.fileUrl"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <div class="flex items-center justify-between gap-3">
                          <div>
                            <div class="font-semibold text-slate-900">
                              {{ attachment.fileName }}
                            </div>
                            <div class="text-xs text-slate-500">
                              {{ attachment.contentType || t('purchases.attachment.file_label') }}
                              @if (attachment.createdByEmail) {
                                <span> • {{ attachment.createdByEmail }}</span>
                              }
                            </div>
                          </div>
                          <div class="text-xs text-slate-400">
                            {{ attachment.createdAt | date: 'dd MMM y, HH:mm' }}
                          </div>
                        </div>
                      </a>
                    }
                    @if (!paymentAttachments().length) {
                      <div class="text-sm text-slate-400">
                        {{ t('purchases.attachment.no_attachments_payment') }}
                      </div>
                    }
                  </div>
                </section>
              }
              <div class="pay-bills-footer">
                <button type="button" class="qb-footer-link-light" (click)="closeDrawer()">
                  {{ t('common.cancel') }}
                </button>
                <button type="button" class="qb-footer-link-light" (click)="resetPaymentForm()">
                  Clear
                </button>
                <button
                  type="button"
                  class="qb-dark-outline-light"
                  (click)="printSupplierPayment()"
                  [disabled]="!paymentForm.id"
                >
                  Print
                </button>
                <button
                  type="button"
                  class="qb-dark-outline-light"
                  (click)="saveSupplierPayment('stay')"
                >
                  {{ t('purchases.invoice.form.save_short') }}
                </button>
                <button
                  type="button"
                  class="qb-green-button-light"
                  (click)="saveSupplierPayment('close')"
                >
                  Save and close
                </button>
              </div>
            </div>
          }
          <!-- RETURN FORM -->
          @if (drawerType() === 'RETURN') {
            <div class="purchase-editor-header">
              <div>
                <div class="pos-label">{{ t('purchases.return.workspace') }}</div>
                <div class="text-2xl font-semibold text-slate-900">
                  {{
                    returnForm.id
                      ? t('purchases.return.document') + ' #' + returnForm.id
                      : t('purchases.return.return_stock')
                  }}
                </div>
                <div class="text-sm text-slate-500">
                  {{ t('purchases.return.workspace_subtitle') }}
                </div>
              </div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">
                {{ t('purchases.close_editor') }}
              </button>
            </div>
            <div class="purchase-editor-body">
              <div class="drawer-section">
                <div class="drawer-section-title">
                  {{ t('purchases.return.supplier_and_date') }}
                </div>
                <div class="grid gap-3 md:grid-cols-2">
                  <div>
                    <label class="pos-label">{{ t('purchases.common.supplier') }}</label>
                    <app-search-select
                      [(ngModel)]="returnForm.supplierId"
                      [options]="supplierOptions()"
                      [placeholder]="t('purchases.return.select_supplier')"
                      [emptyMessage]="t('purchases.no_suppliers')"
                      [searchPlaceholder]="t('purchases.search_supplier')"
                      [disabled]="returnReadonly()"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.return.return_date') }}</label>
                    <input
                      class="pos-input"
                      type="date"
                      [(ngModel)]="returnForm.returnDate"
                      [disabled]="returnReadonly()"
                    />
                  </div>
                </div>
              </div>
              <div class="drawer-section">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">{{ t('purchases.return.lines') }}</div>
                  @if (!returnReadonly()) {
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-2"
                      (click)="addReturnLine()"
                    >
                      {{ t('purchases.return.add_line') }}
                    </button>
                  }
                </div>
                <div class="mt-3 grid gap-3">
                  @for (line of returnForm.lines; track line; let i = $index) {
                    <div class="rounded-2xl border border-slate-200 bg-white/80 p-3">
                      <div class="grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr_auto]">
                        <app-search-select
                          [ngModel]="line.productId"
                          (ngModelChange)="updateReturnLine(i, 'productId', $event)"
                          [options]="inventoryProductOptions()"
                          [placeholder]="t('purchases.return.select_product')"
                          [emptyMessage]="inventoryProductEmptyMessage()"
                          [searchPlaceholder]="t('purchases.return.search_product')"
                          [disabled]="returnReadonly()"
                        />
                        <input
                          class="pos-input"
                          type="number"
                          [placeholder]="t('purchases.common.qty')"
                          [ngModel]="line.quantity"
                          (ngModelChange)="updateReturnLine(i, 'quantity', $event)"
                          [disabled]="returnReadonly()"
                        />
                        <input
                          class="pos-input"
                          type="number"
                          [placeholder]="t('purchases.return.unit_cost')"
                          [ngModel]="line.unitCost"
                          (ngModelChange)="updateReturnLine(i, 'unitCost', $event)"
                          [disabled]="returnReadonly()"
                        />
                        @if (!returnReadonly()) {
                          <button class="pos-secondary-button" (click)="removeReturnLine(i)">
                            <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
                          </button>
                        }
                      </div>
                    </div>
                  }
                  @if (!returnForm.lines.length) {
                    <div
                      class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400"
                    >
                      {{ t('purchases.return.empty_lines') }}
                    </div>
                  }
                </div>
              </div>
              @if (returnForm.id) {
                <div class="drawer-section purchase-document-card">
                  <div class="flex items-center justify-between">
                    <div class="drawer-section-title !mb-0">
                      {{ t('purchases.po.form.attachments_title') }}
                    </div>
                    <div class="flex items-center gap-2">
                      <div class="pos-tag">{{ returnAttachments().length }} file(s)</div>
                      <input
                        #returnAttachmentInput
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        class="hidden"
                        (change)="uploadReturnAttachment($event)"
                      />
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-2"
                        (click)="returnAttachmentInput.click()"
                      >
                        {{ t('purchases.attachment.upload_image') }}
                      </button>
                    </div>
                  </div>
                  <div class="mt-3 grid gap-3">
                    @for (attachment of returnAttachments(); track attachment) {
                      <a
                        class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300"
                        [href]="attachment.fileUrl"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <div class="flex items-center justify-between gap-3">
                          <div>
                            <div class="font-semibold text-slate-900">
                              {{ attachment.fileName }}
                            </div>
                            <div class="text-xs text-slate-500">
                              {{ attachment.contentType || t('purchases.attachment.file_label') }}
                              @if (attachment.createdByEmail) {
                                <span> • {{ attachment.createdByEmail }}</span>
                              }
                            </div>
                          </div>
                          <div class="text-xs text-slate-400">
                            {{ attachment.createdAt | date: 'dd MMM y, HH:mm' }}
                          </div>
                        </div>
                      </a>
                    }
                    @if (!returnAttachments().length) {
                      <div class="text-sm text-slate-400">
                        {{ t('purchases.attachment.no_attachments_return') }}
                      </div>
                    }
                  </div>
                </div>
              }
              @if (!returnReadonly()) {
                <div class="mt-2">
                  <button class="pos-button w-full" (click)="savePurchaseReturn()">
                    {{ t('purchases.return.save') }}
                  </button>
                </div>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: [
    `
      .pay-bills-header {
        align-items: flex-start;
        background: #eef3f4;
        border-bottom: 1px solid #d9e2ea;
      }

      .pay-bills-amount-due {
        min-width: 190px;
        text-align: right;
      }

      .pay-bills-amount-due span {
        display: block;
        color: #475569;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .pay-bills-amount-due strong {
        display: block;
        margin-top: 0.3rem;
        color: #111827;
        font-size: 2rem;
        line-height: 1;
      }

      .pay-bills-body {
        display: grid;
        gap: 1rem;
        padding-bottom: 5rem;
      }

      .pay-bills-top,
      .pay-bills-section {
        border: 1px solid #d7e2ec;
        border-radius: 0.35rem;
        background: #fff;
        padding: 1rem;
      }

      .pay-bills-customer-row {
        max-width: 560px;
        margin-bottom: 1rem;
      }

      .pay-bills-top label,
      .pay-bills-section label {
        display: block;
        margin-bottom: 0.35rem;
        color: #475569;
        font-size: 0.78rem;
        font-weight: 800;
      }

      .pay-bills-meta-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.85rem;
        align-items: end;
      }

      .pay-bills-input,
      .pay-bills-notes {
        width: 100%;
        border: 1px solid #cbd5e1;
        border-radius: 0.25rem;
        background: #fff;
        color: #111827;
        outline: none;
        font-size: 0.95rem;
        font-weight: 650;
      }

      .pay-bills-input {
        min-height: 2.55rem;
        padding: 0.55rem 0.7rem;
      }

      .pay-bills-notes {
        min-height: 5rem;
        padding: 0.7rem;
        resize: vertical;
      }

      .pay-bills-input:focus,
      .pay-bills-notes:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }

      .pay-bills-section-head {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
        margin-bottom: 0.75rem;
      }

      .pay-bills-section-head h3 {
        margin: 0;
        color: #111827;
        font-size: 1.05rem;
        font-weight: 900;
      }

      .pay-bills-section-head p {
        margin: 0.2rem 0 0;
        color: #64748b;
        font-size: 0.85rem;
      }

      .pay-bills-table-wrap {
        overflow-x: auto;
        border: 1px solid #d7dee8;
      }

      .pay-bills-table {
        min-width: 860px;
        width: 100%;
        border-collapse: collapse;
        font-size: 0.9rem;
      }

      .pay-bills-table th {
        border-bottom: 1px solid #d7dee8;
        background: #fbfcfd;
        color: #334155;
        padding: 0.7rem 0.8rem;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.06em;
        text-align: left;
        text-transform: uppercase;
      }

      .pay-bills-table td {
        border-bottom: 1px solid #e5eaf0;
        color: #111827;
        padding: 0.75rem 0.8rem;
        vertical-align: middle;
      }

      .pay-bills-link {
        border: 0;
        background: transparent;
        color: #0f6b7a;
        padding: 0;
        font-weight: 900;
        cursor: pointer;
      }

      .pay-bills-subline {
        margin-top: 0.15rem;
        color: #64748b;
        font-size: 0.78rem;
      }

      .pay-bills-table-amount {
        width: 9rem;
        min-height: 2.25rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.25rem;
        padding: 0.45rem 0.55rem;
        text-align: right;
        font-weight: 800;
      }

      .pay-bills-empty {
        color: #94a3b8 !important;
        text-align: center;
      }

      .pay-bills-footer {
        position: sticky;
        bottom: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.75rem;
        margin: 0 -1rem -1rem;
        min-height: 4.4rem;
        background: #232526;
        padding: 0.75rem 1rem;
      }

      .qb-footer-link-light {
        border: 0;
        background: transparent;
        color: #e5e7eb;
        font-weight: 900;
      }

      .qb-dark-outline-light {
        min-height: 2.35rem;
        border: 1px solid #d1d5db;
        border-radius: 999px;
        background: transparent;
        color: #fff;
        padding: 0 1rem;
        font-weight: 900;
      }

      .qb-green-button-light {
        min-height: 2.55rem;
        border: 0;
        border-radius: 999px;
        background: #2ca01c;
        color: #fff;
        padding: 0 1.35rem;
        font-weight: 900;
      }

      :host ::ng-deep .pos-page.supplier-bill-list-page {
        max-width: none;
        gap: 0;
        color: #111827;
        animation: none;
      }

      :host ::ng-deep .pos-page.supplier-bill-list-page > .pos-section:first-child {
        display: none;
      }

      :host ::ng-deep .pos-page.purchase-order-list-page {
        max-width: none;
        gap: 0;
        color: #111827;
        animation: none;
      }

      :host ::ng-deep .pos-page.purchase-order-list-page > .pos-section:first-child {
        display: none;
      }

      .purchase-order-qb-shell {
        background: #eef3f4;
      }

      .purchase-order-flow {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        overflow: hidden;
        border: 1px solid #d7e2ec;
        border-radius: 0.55rem;
        background: #fff;
      }

      .purchase-order-flow-step {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0.25rem 0.75rem;
        align-items: center;
        min-height: 4.25rem;
        padding: 0.75rem 1rem;
        border-right: 1px solid #d7e2ec;
      }

      .purchase-order-flow-step:last-child {
        border-right: 0;
      }

      .purchase-order-flow-step strong {
        color: #1f2937;
        font-size: 0.95rem;
        font-weight: 900;
      }

      .purchase-order-flow-step small {
        grid-column: 2;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .purchase-order-dot {
        width: 0.65rem;
        height: 0.65rem;
        border-radius: 999px;
      }

      .purchase-order-dot-draft {
        background: #94a3b8;
      }
      .purchase-order-dot-approved {
        background: #61a8e8;
      }
      .purchase-order-dot-received {
        background: #2ca01c;
      }

      .purchase-order-toolbar {
        grid-template-columns: minmax(18rem, 30rem) auto minmax(12rem, 1fr) auto;
      }

      .purchase-order-table {
        min-width: 1180px;
      }

      .purchase-order-status-draft,
      .purchase-order-status-closed,
      .purchase-order-status-cancelled {
        background: #f8fafc;
        color: #475569;
        border-color: #cbd5e1;
      }

      .purchase-order-status-submitted {
        background: #fff7ed;
        color: #c2410c;
        border-color: #fdba74;
      }

      .purchase-order-status-approved {
        background: #dbeafe;
        color: #1d4ed8;
        border-color: #93c5fd;
      }

      .purchase-order-status-partial {
        background: #fffbeb;
        color: #b45309;
        border-color: #fcd34d;
      }

      .purchase-order-status-received {
        background: #dcfce7;
        color: #15803d;
        border-color: #86efac;
      }

      :host ::ng-deep .pos-page.supplier-payment-list-page {
        max-width: none;
        gap: 0;
        color: #111827;
      }

      :host ::ng-deep .pos-page.supplier-payment-list-page > .pos-section:first-child {
        display: none;
      }

      .supplier-payment-qb-shell {
        display: grid;
        gap: 1rem;
        margin: -0.75rem -1rem 0;
        padding: 1.35rem 1.5rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #eef3f4;
      }

      .supplier-payment-qb-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }

      .supplier-payment-qb-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .supplier-payment-qb-head h1 {
        margin: 0.25rem 0 0;
        color: #111827;
        font-size: clamp(1.45rem, 2vw, 1.9rem);
        line-height: 1.15;
        font-weight: 800;
      }

      .supplier-payment-qb-actions {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        flex-wrap: wrap;
      }

      .supplier-payment-qb-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
      }

      .supplier-payment-qb-metric {
        min-width: 0;
        padding: 0.45rem 1.25rem 0.35rem 0;
      }

      .supplier-payment-qb-metric strong {
        display: block;
        color: #1f2937;
        font-size: clamp(1.1rem, 1.45vw, 1.45rem);
        line-height: 1.15;
        font-weight: 800;
        overflow-wrap: anywhere;
      }

      .supplier-payment-qb-metric span {
        display: block;
        margin-top: 0.25rem;
        color: #4b5563;
        font-size: 0.86rem;
        font-weight: 650;
      }

      .supplier-payment-flow {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        margin: 0.85rem 0;
        border: 1px solid #d7e2ec;
        border-radius: 0.55rem;
        background: #fff;
        overflow: hidden;
      }

      .supplier-payment-flow-step {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0.25rem 0.75rem;
        align-items: center;
        min-height: 4.25rem;
        padding: 0.75rem 1rem;
        border-right: 1px solid #d7e2ec;
      }

      .supplier-payment-flow-step:last-child {
        border-right: 0;
      }

      .supplier-payment-flow-step strong {
        color: #1f2937;
        font-size: 0.95rem;
        font-weight: 900;
      }

      .supplier-payment-flow-step small {
        grid-column: 2;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .supplier-payment-dot {
        width: 0.65rem;
        height: 0.65rem;
        border-radius: 999px;
      }

      .supplier-payment-dot-open {
        background: #61a8e8;
      }
      .supplier-payment-dot-pay {
        background: #2ca01c;
      }
      .supplier-payment-dot-update {
        background: #cfd8dc;
      }

      .supplier-payment-toolbar {
        display: grid;
        grid-template-columns: minmax(18rem, 1fr) auto auto auto minmax(22rem, auto);
        gap: 0.6rem;
        align-items: center;
        margin-bottom: 0.8rem;
        padding: 0.8rem;
        border: 1px solid #d7e2ec;
        border-radius: 0.65rem;
        background: #fff;
      }

      .supplier-payment-chip {
        min-height: 2.35rem;
        border: 1px solid #d7e2ec;
        border-radius: 999px;
        background: #fff;
        color: #64748b;
        padding: 0 0.85rem;
        font-size: 0.82rem;
        font-weight: 850;
        white-space: nowrap;
      }

      .supplier-payment-chip:hover {
        border-color: #2ca01c;
        color: #15803d;
      }

      .supplier-payment-table-wrap {
        overflow-x: auto;
        border: 1px solid #d7e2ec;
        border-radius: 0.65rem;
        background: #fff;
      }

      .supplier-payment-table {
        min-width: 70rem;
        width: 100%;
        border-collapse: collapse;
        font-size: 0.88rem;
      }

      .supplier-payment-table th {
        height: 2.45rem;
        border-bottom: 1px solid #d7e2ec;
        background: #f8fafc;
        color: #94a3b8;
        padding: 0.65rem 0.9rem;
        text-align: left;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }

      .supplier-payment-table td {
        min-height: 3.35rem;
        border-bottom: 1px solid #edf2f7;
        color: #334155;
        padding: 0.72rem 0.9rem;
        vertical-align: middle;
      }

      .supplier-payment-row:hover {
        background: #f8fafc;
      }

      .supplier-payment-ref,
      .supplier-payment-source {
        border: 0;
        background: transparent;
        color: #0f6c81;
        padding: 0;
        font-weight: 900;
        cursor: pointer;
      }

      .supplier-payment-ref:hover,
      .supplier-payment-source:hover {
        color: #12805c;
        text-decoration: underline;
      }

      .supplier-payment-subline {
        margin-top: 0.15rem;
        color: #64748b;
        font-size: 0.75rem;
        font-weight: 650;
      }

      .supplier-payment-type {
        display: inline-flex;
        align-items: center;
        width: fit-content;
        min-height: 1.35rem;
        border: 1px solid #93c5fd;
        border-radius: 0.35rem;
        background: #dbeafe;
        color: #1d4ed8;
        padding: 0.12rem 0.5rem;
        font-size: 0.72rem;
        font-weight: 850;
        white-space: nowrap;
      }

      .supplier-payment-method {
        display: inline-flex;
        align-items: center;
        width: fit-content;
        min-height: 1.45rem;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        background: #eef6f2;
        color: #4f6f66;
        font-size: 0.72rem;
        font-weight: 800;
        white-space: nowrap;
      }

      .supplier-payment-amount {
        color: #0a7a0a;
        font-weight: 900;
      }

      .supplier-payment-status {
        display: inline-flex;
        align-items: center;
        min-height: 1.45rem;
        padding: 0.18rem 0.7rem;
        border: 1px solid #86efac;
        border-radius: 999px;
        background: #dcfce7;
        color: #15803d;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.04em;
      }

      .supplier-payment-status-void {
        border-color: #fecaca;
        background: #fee2e2;
        color: #b91c1c;
      }

      .supplier-payment-view {
        min-height: 2rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.35rem;
        background: #fff;
        color: #0f6c81;
        padding: 0.35rem 0.8rem;
        font-size: 0.78rem;
        font-weight: 900;
        cursor: pointer;
      }

      .supplier-payment-view:hover {
        border-color: #0d9488;
        color: #0f766e;
        background: #f0fdfa;
      }

      .supplier-bill-qb-shell {
        display: grid;
        gap: 1rem;
        margin: -0.75rem -1rem 0;
        padding: 1.35rem 1.5rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #eef3f4;
      }

      .supplier-bill-qb-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }

      .supplier-bill-qb-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .supplier-bill-qb-head h1 {
        margin: 0.25rem 0 0;
        color: #111827;
        font-size: clamp(1.45rem, 2vw, 1.9rem);
        line-height: 1.15;
        font-weight: 800;
      }

      .supplier-bill-qb-actions {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        flex-wrap: wrap;
      }

      .supplier-bill-qb-primary {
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

      .supplier-bill-qb-primary:hover {
        background: #23830f;
      }

      .supplier-bill-qb-icon-btn {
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

      .supplier-bill-qb-icon-btn:hover:not(:disabled) {
        border-color: #6b7280;
        background: #f4f6f8;
      }

      .supplier-bill-qb-icon-btn:disabled {
        cursor: wait;
        opacity: 0.55;
      }

      .supplier-bill-qb-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
        max-width: 100%;
        background: transparent;
      }

      .supplier-bill-qb-metric {
        min-width: 0;
        padding: 0.45rem 1.25rem 0.35rem 0;
      }

      .supplier-bill-qb-metric strong {
        display: block;
        color: #1f2937;
        font-size: clamp(1.1rem, 1.45vw, 1.45rem);
        line-height: 1.15;
        font-weight: 800;
        overflow-wrap: anywhere;
      }

      .supplier-bill-qb-metric span {
        display: block;
        margin-top: 0.25rem;
        color: #4b5563;
        font-size: 0.86rem;
        font-weight: 650;
      }

      .supplier-bill-qb-bar {
        display: grid;
        grid-template-columns: 2.6fr 1.2fr 3fr 1fr;
        gap: 2px;
        height: 1.15rem;
        overflow: hidden;
        border-radius: 0.2rem;
        background: #cfd8dc;
      }

      .supplier-bill-qb-bar-blue {
        background: #61a8e8;
      }
      .supplier-bill-qb-bar-green {
        background: #2ca01c;
      }
      .supplier-bill-qb-bar-orange {
        background: #ff7a00;
      }
      .supplier-bill-qb-bar-gray {
        background: #b9c0c4;
      }

      .supplier-bill-table-section {
        margin: 0 -1rem;
        padding: 1rem 1.5rem 1.5rem;
        background: #fff;
      }

      .supplier-bill-toolbar {
        display: grid;
        grid-template-columns: minmax(18rem, 28rem) auto minmax(12rem, 1fr) auto;
        align-items: center;
        gap: 0.65rem;
        margin-bottom: 0.65rem;
      }

      .supplier-bill-subtoolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.7rem;
        flex-wrap: wrap;
      }

      .supplier-bill-search,
      .supplier-bill-date-range,
      .supplier-bill-filter-shell {
        min-height: 2.5rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
      }

      .supplier-bill-search {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        padding: 0 0.65rem;
        color: #94a3b8;
      }

      .supplier-bill-search:focus-within,
      .supplier-bill-date-range:focus-within {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c inset;
      }

      .supplier-bill-search-input {
        width: 100%;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: #0f172a;
        font-size: 0.88rem;
      }

      .supplier-bill-search-clear,
      .supplier-bill-date-clear {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.5rem;
        height: 1.5rem;
        border: 0;
        border-radius: 0.2rem;
        background: #e2e8f0;
        color: #64748b;
        cursor: pointer;
        flex-shrink: 0;
      }

      .supplier-bill-view-toggle {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        border: 1px solid #8b949b;
        background: #777;
        overflow: hidden;
      }

      .supplier-bill-view-chip {
        min-width: 6.8rem;
        border: 0;
        border-left: 1px solid #5f666b;
        background: transparent;
        color: #fff;
        padding: 0.55rem 0.9rem;
        font-size: 0.86rem;
        font-weight: 800;
        cursor: pointer;
      }

      .supplier-bill-view-chip:first-child {
        border-left: 0;
      }

      .supplier-bill-view-chip-active {
        background: #fff;
        color: #2ca01c;
      }

      .supplier-bill-filter-shell {
        display: flex;
        align-items: center;
        padding: 0 0.55rem;
      }

      .supplier-bill-filter {
        width: 100%;
        min-width: 10.5rem;
        border: 0;
        outline: 0;
        background: transparent;
        color: #111827;
        font-size: 0.88rem;
        font-weight: 650;
      }

      .supplier-bill-date-range {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        min-height: 2.3rem;
        padding: 0 0.55rem;
        white-space: nowrap;
      }

      .supplier-bill-date-icon {
        color: #64748b;
        flex-shrink: 0;
      }

      .supplier-bill-date-input {
        width: 8.25rem;
        border: 0;
        outline: 0;
        background: transparent;
        color: #0f172a;
        font-size: 0.82rem;
        font-weight: 500;
      }

      .supplier-bill-date-sep {
        color: #6b7280;
        font-size: 0.78rem;
        font-weight: 800;
        text-transform: uppercase;
      }

      .supplier-bill-count-badge {
        color: #4b5563;
        font-size: 0.82rem;
        font-weight: 700;
        white-space: nowrap;
      }

      .supplier-bill-table-wrap {
        overflow-x: auto;
        background: #fff;
      }

      .supplier-bill-table {
        width: 100%;
        min-width: 1120px;
        border-collapse: separate;
        border-spacing: 0;
      }

      .supplier-bill-table thead th {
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
        text-align: left;
        text-transform: uppercase;
        letter-spacing: 0.02em;
        white-space: nowrap;
      }

      .supplier-bill-table tbody td {
        padding: 0.78rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
        color: #333;
        font-size: 0.88rem;
        vertical-align: middle;
      }

      .supplier-bill-row:hover {
        background: #f5f8f6;
      }

      .supplier-bill-check-col {
        width: 2.75rem;
        text-align: center;
      }

      .supplier-bill-check-col input {
        width: 1.05rem;
        height: 1.05rem;
        accent-color: #2ca01c;
      }

      .supplier-bill-vendor {
        color: #222;
        font-size: 0.9rem;
        font-weight: 750;
      }

      .supplier-bill-vendor-link {
        color: inherit;
        text-decoration: none;
      }

      .supplier-bill-vendor-link:hover .supplier-bill-vendor {
        color: #126b86;
        text-decoration: underline;
      }

      .supplier-bill-subline {
        color: #69737d;
        font-size: 0.76rem;
        margin-top: 0.16rem;
      }

      .supplier-bill-number {
        color: #126b86;
        font-size: 0.88rem;
        font-weight: 800;
        white-space: nowrap;
      }

      .supplier-bill-trigger {
        display: grid;
        gap: 0.35rem;
        border: 0;
        background: transparent;
        padding: 0;
        text-align: left;
        cursor: pointer;
      }

      .supplier-bill-trigger:hover .supplier-bill-number {
        color: #0b5d72;
        text-decoration: underline;
      }

      .supplier-bill-source-badge {
        display: inline-flex;
        margin-top: 0.3rem;
        padding: 0.12rem 0.42rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.2rem;
        background: #f8fafc;
        color: #475569;
        font-size: 0.64rem;
        font-weight: 800;
        letter-spacing: 0.04em;
        white-space: nowrap;
      }

      .supplier-bill-overdue-note {
        margin-top: 0.2rem;
        color: #b3261e;
        font-size: 0.75rem;
        font-weight: 750;
      }

      .supplier-bill-age {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 0.35rem 0.65rem;
        border: 1px solid transparent;
        font-size: 0.78rem;
        font-weight: 800;
        white-space: nowrap;
      }

      .supplier-bill-age-current {
        background: #eef2f7;
        color: #475569;
        border-color: #dbe4ee;
      }

      .supplier-bill-age-due {
        background: #fff7ed;
        color: #c2410c;
        border-color: #fed7aa;
      }

      .supplier-bill-age-overdue {
        background: #fef2f2;
        color: #b91c1c;
        border-color: #fecaca;
      }

      .supplier-bill-age-settled {
        background: #ecfdf5;
        color: #047857;
        border-color: #bbf7d0;
      }

      .supplier-bill-status-pill {
        display: inline-flex;
        align-items: center;
        border-radius: 0.2rem;
        padding: 0.28rem 0.5rem;
        border: 1px solid transparent;
        font-size: 0.74rem;
        font-weight: 800;
        white-space: nowrap;
      }

      .supplier-bill-status-draft,
      .supplier-bill-status-void {
        background: #f8fafc;
        color: #475569;
        border-color: #cbd5e1;
      }

      .supplier-bill-status-unpaid {
        background: #fff7ed;
        color: #c2410c;
        border-color: #fdba74;
      }

      .supplier-bill-status-partial {
        background: #fffbeb;
        color: #b45309;
        border-color: #fcd34d;
      }

      .supplier-bill-status-paid {
        background: #dcfce7;
        color: #15803d;
        border-color: #86efac;
      }

      .supplier-bill-balance,
      .supplier-bill-amount {
        color: #111827;
        font-size: 0.9rem;
        font-weight: 800;
        white-space: nowrap;
      }

      .supplier-bill-balance-paid {
        color: #168000;
      }

      .supplier-bill-balance-open {
        color: #111827;
      }

      .supplier-bill-action-col {
        width: 13rem;
        text-align: right;
      }

      .supplier-bill-row-actions {
        position: relative;
        display: inline-flex;
        align-items: stretch;
        justify-content: flex-end;
        gap: 0;
        min-width: 10.5rem;
      }

      .supplier-bill-row-primary-action,
      .supplier-bill-row-menu {
        min-height: 2rem;
        border: 1px solid #b8c4ce;
        background: #fff;
        color: #126b86;
        font-size: 0.8rem;
        font-weight: 800;
        cursor: pointer;
      }

      .supplier-bill-row-primary-action {
        min-width: 8.75rem;
        padding: 0 0.7rem;
        border-radius: 0.25rem 0 0 0.25rem;
        white-space: nowrap;
      }

      .supplier-bill-row-menu {
        width: 2rem;
        border-left: 0;
        border-radius: 0 0.25rem 0.25rem 0;
      }

      .supplier-bill-row-primary-action:hover,
      .supplier-bill-row-menu:hover {
        background: #f4f6f8;
        color: #0b5d72;
      }

      .supplier-bill-menu {
        position: absolute;
        top: calc(100% + 0.35rem);
        right: 0;
        z-index: 20;
        min-width: 13.5rem;
        overflow: hidden;
        border: 1px solid #cbd5e1;
        border-radius: 0.35rem;
        background: #fff;
        box-shadow: 0 16px 34px rgba(15, 23, 42, 0.16);
        text-align: left;
      }

      .supplier-bill-menu button {
        display: block;
        width: 100%;
        min-height: 2.35rem;
        border: 0;
        border-bottom: 1px solid #edf2f7;
        background: #fff;
        color: #334155;
        padding: 0.55rem 0.8rem;
        text-align: left;
        font-size: 0.82rem;
        font-weight: 800;
        cursor: pointer;
      }

      .supplier-bill-menu button:hover:not(:disabled) {
        background: #f8fafc;
        color: #0f6b7a;
      }

      .supplier-bill-menu button:disabled {
        color: #a8b2bf;
        cursor: not-allowed;
      }

      .supplier-bill-menu button.danger {
        color: #b42318;
      }

      .purchase-order-table .supplier-bill-action-col {
        width: 14.25rem;
      }

      .purchase-order-table .supplier-bill-row-actions {
        min-width: 13rem;
      }

      .purchase-order-table .supplier-bill-row-primary-action,
      .purchase-order-table .supplier-bill-row-menu {
        min-height: 2.65rem;
        font-size: 0.95rem;
      }

      .purchase-order-table .supplier-bill-row-primary-action {
        min-width: 10.75rem;
        font-size: 1rem;
      }

      .purchase-order-table .supplier-bill-row-menu {
        width: 2.25rem;
      }

      .supplier-bill-empty {
        padding: 2.5rem 1rem;
        color: #6b7280;
        text-align: center;
      }

      .supplier-bill-state {
        height: 5rem;
        color: #64748b !important;
        font-weight: 800;
        text-align: center;
      }

      .supplier-bill-state-error {
        color: #b91c1c !important;
        background: #fef2f2;
      }

      .supplier-bill-spinner {
        display: inline-block;
        width: 1rem;
        height: 1rem;
        margin-right: 0.5rem;
        border: 2px solid #cbd5e1;
        border-top-color: #2ca01c;
        border-radius: 999px;
        vertical-align: -0.15rem;
        animation: supplier-bill-spin 0.75s linear infinite;
      }

      .supplier-bill-inline-action {
        margin-left: 0.75rem;
        border: 1px solid #fca5a5;
        border-radius: 0.25rem;
        background: #fff;
        color: #991b1b;
        padding: 0.25rem 0.65rem;
        font-size: 0.78rem;
        font-weight: 900;
      }

      @keyframes supplier-bill-spin {
        to {
          transform: rotate(360deg);
        }
      }

      .supplier-bill-pagination {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem 0 0;
        color: #374151;
        font-size: 0.84rem;
        flex-wrap: wrap;
      }

      .supplier-bill-page-size,
      .supplier-bill-page-controls {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
      }

      .supplier-bill-page-size span,
      .supplier-bill-page-status {
        color: #4b5563;
        font-weight: 700;
        white-space: nowrap;
      }

      .supplier-bill-page-size select {
        min-height: 2rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        color: #111827;
        padding: 0 0.45rem;
        font-weight: 700;
      }

      .supplier-bill-page-btn {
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

      .supplier-bill-page-btn span {
        display: block;
        color: currentColor;
        font-size: 1.2rem;
        line-height: 1;
        font-weight: 900;
        transform: translateY(-1px);
      }

      .supplier-bill-page-btn:hover:not(:disabled) {
        background: #f4f6f8;
        border-color: #6b7280;
      }

      .supplier-bill-page-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .workspace-switch {
        display: inline-flex;
        gap: 0.5rem;
        padding: 0.35rem;
        border-radius: 999px;
        background: rgba(236, 244, 239, 0.95);
        border: 1px solid #d7e0dc;
        flex-wrap: wrap;
      }
      .workspace-switch-button {
        border: 0;
        background: transparent;
        color: #537369;
        padding: 0.7rem 1rem;
        border-radius: 999px;
        font-weight: 700;
      }
      .workspace-switch-button-active {
        background: linear-gradient(135deg, #175c4d, #277861);
        color: white;
        box-shadow: 0 12px 28px rgba(23, 92, 77, 0.18);
      }
      .section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
      .purchase-nav-card {
        text-align: left;
        transition:
          transform 0.14s ease,
          box-shadow 0.14s ease,
          border-color 0.14s ease;
      }
      .purchase-nav-card:hover {
        transform: translateY(-1px);
        border-color: rgba(23, 92, 77, 0.22);
        box-shadow: 0 16px 32px rgba(20, 46, 38, 0.08);
      }
      .purchase-nav-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }
      .purchase-nav-count {
        min-width: 2.7rem;
        height: 2.7rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 999px;
        background: rgba(23, 92, 77, 0.12);
        color: #175c4d;
        font-weight: 800;
        font-size: 1rem;
      }
      .workspace-summary-strip {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
        gap: 0.85rem;
      }
      .workspace-summary-pill {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.95rem 1rem;
        border-radius: 1rem;
        border: 1px solid rgba(148, 163, 184, 0.18);
        background: rgba(248, 250, 252, 0.9);
      }
      .workspace-summary-pill strong {
        color: #0f172a;
        font-size: 1rem;
      }
      .workspace-summary-label {
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: #64748b;
      }
      .queue-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 1rem;
        background: rgba(255, 255, 255, 0.92);
        padding: 1rem;
        text-align: left;
      }
      .queue-card:hover {
        background: #f8fafc;
      }
      .queue-card-count {
        min-width: 2.5rem;
        height: 2.5rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 999px;
        background: rgba(23, 92, 77, 0.12);
        color: #175c4d;
        font-weight: 800;
      }
      .purchase-action-menu {
        position: absolute;
        right: 0;
        top: calc(100% + 0.45rem);
        z-index: 30;
        display: grid;
        gap: 0.2rem;
        min-width: 12rem;
        padding: 0.45rem;
        border-radius: 1rem;
        border: 1px solid rgba(39, 105, 92, 0.12);
        background: rgba(255, 255, 255, 0.98);
        box-shadow: 0 16px 34px rgba(20, 46, 38, 0.14);
      }
      .purchase-action-menu-item {
        width: 100%;
        text-align: left;
        border-radius: 0.8rem;
        padding: 0.72rem 0.85rem;
        font-weight: 700;
        color: #16362d;
      }
      .purchase-action-menu-item:hover {
        background: #eef6f2;
      }
      .purchase-action-menu-item-danger {
        color: #b91c1c;
      }
      .qb-bill-form {
        background: #fff;
        border: 1px solid #d9e1e7;
        border-radius: 0.25rem;
        overflow: hidden;
        color: #111827;
      }
      .qb-bill-header {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(13rem, 0.22fr);
        gap: 2rem;
        min-height: 17rem;
        padding: 1.5rem 1.7rem 1.25rem;
        background: #edf3f4;
      }
      .qb-bill-header label,
      .qb-bill-lower label,
      .qb-bill-tags-row label {
        display: block;
        margin-bottom: 0.35rem;
        color: #2f3b45;
        font-size: 0.88rem;
        font-weight: 800;
      }
      .qb-bill-vendor-field {
        width: min(22rem, 100%);
        margin-bottom: 4rem;
      }
      .qb-bill-header-grid {
        display: grid;
        grid-template-columns: minmax(14rem, 0.95fr) minmax(9rem, 0.55fr) minmax(
            11rem,
            0.7fr
          ) minmax(11rem, 0.7fr) minmax(9rem, 0.5fr);
        gap: 1rem;
        align-items: start;
      }
      .qb-bill-input,
      .qb-bill-textarea,
      .qb-bill-line-input,
      .qb-bill-memo {
        width: 100%;
        border: 1px solid #bfcbd3;
        border-radius: 0;
        background: #fff;
        color: #111827;
        font-size: 1rem;
        min-height: 2.75rem;
        padding: 0.55rem 0.7rem;
        outline: none;
        box-shadow: none;
      }
      .qb-bill-input:focus,
      .qb-bill-textarea:focus,
      .qb-bill-line-input:focus,
      .qb-bill-memo:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .qb-bill-textarea {
        min-height: 5.6rem;
        resize: vertical;
      }
      .qb-bill-tags-row {
        margin-top: 0.8rem;
        width: min(52rem, 100%);
      }
      .qb-bill-balance {
        justify-self: end;
        text-align: right;
        padding-top: 0.4rem;
        text-transform: uppercase;
        color: #4b5563;
        font-size: 0.85rem;
        font-weight: 800;
      }
      .qb-bill-balance strong {
        display: block;
        margin-top: 0.35rem;
        color: #111827;
        font-size: clamp(2.5rem, 4.6vw, 4.35rem);
        line-height: 1;
        font-weight: 800;
        letter-spacing: 0;
      }
      .qb-bill-lines {
        margin: 1.3rem 1.7rem 0;
        overflow-x: auto;
        border-bottom: 0.45rem solid #858585;
      }
      .qb-bill-line-header,
      .qb-bill-line-row {
        display: grid;
        grid-template-columns: 2.4rem 2rem 3rem minmax(20rem, 1.15fr) minmax(20rem, 1.1fr) minmax(
            8rem,
            0.45fr
          ) minmax(9rem, 0.5fr) minmax(11rem, 0.55fr) 3rem;
        min-width: 88rem;
        align-items: center;
      }
      .qb-bill-line-header {
        color: #1f2933;
        font-size: 0.86rem;
        font-weight: 900;
        text-transform: uppercase;
        border-bottom: 1px solid #aeb8c2;
      }
      .qb-bill-line-header > div {
        min-height: 3.05rem;
        display: flex;
        align-items: center;
        padding: 0 0.65rem;
        border-right: 1px solid #d8dee5;
      }
      .qb-bill-line-header > div:nth-child(8) {
        justify-content: flex-end;
      }
      .qb-bill-line-row {
        border-bottom: 1px solid #cfd6dd;
        background: #fff;
      }
      .qb-bill-line-row > * {
        min-height: 3.25rem;
        border-right: 1px solid #e0e5ea;
      }
      .qb-bill-add-row {
        width: 1.85rem;
        height: 1.85rem;
        margin: 0 auto;
        border-radius: 999px;
        background: #2ca01c;
        color: #fff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .qb-bill-drag,
      .qb-bill-row-num,
      .qb-bill-delete-row {
        display: flex;
        align-items: center;
        justify-content: center;
        color: #6b7280;
      }
      .qb-bill-row-num {
        justify-content: flex-end;
        padding-right: 0.65rem;
        color: #374151;
        font-weight: 700;
      }
      .qb-bill-line-input {
        border: 0;
        min-height: 3.2rem;
        border-radius: 0;
      }
      .qb-bill-line-amount {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 0 0.8rem;
        color: #111827;
        font-weight: 800;
      }
      .qb-bill-delete-row {
        border: 0;
        background: transparent;
      }
      .qb-bill-empty-line {
        min-width: 88rem;
        padding: 1rem;
        color: #94a3b8;
        text-align: center;
        border-bottom: 1px solid #cfd6dd;
      }
      .qb-bill-actions-under-table {
        display: flex;
        gap: 0.65rem;
        margin: 0.75rem 1.7rem 1.2rem;
      }
      .qb-light-button {
        min-height: 2.35rem;
        padding: 0 1rem;
        border: 1px solid #aeb8c2;
        border-radius: 0.25rem;
        background: #fff;
        color: #1f2933;
        font-weight: 800;
      }
      .qb-light-button:hover {
        background: #f8fafc;
      }
      .qb-bill-lower {
        display: grid;
        grid-template-columns: minmax(20rem, 0.5fr) minmax(20rem, 0.38fr);
        gap: 2rem;
        justify-content: space-between;
        align-items: start;
        padding: 0 1.7rem 6.25rem;
      }
      .qb-bill-memo {
        min-height: 6rem;
        resize: vertical;
      }
      .qb-bill-total-panel {
        display: grid;
        gap: 0.85rem;
        color: #334155;
        font-size: 1.05rem;
        font-weight: 700;
      }
      .qb-bill-total-panel > div {
        display: grid;
        grid-template-columns: 1fr minmax(9rem, auto);
        align-items: center;
        gap: 1rem;
      }
      .qb-bill-total-panel strong {
        text-align: right;
        color: #111827;
        font-size: 1.15rem;
      }
      .qb-bill-tax-input {
        width: 9rem;
        justify-self: end;
        min-height: 2.35rem;
        border: 1px solid #cbd5e1;
        padding: 0.35rem 0.6rem;
        text-align: right;
        font-weight: 800;
      }
      .qb-bill-total-row {
        padding-top: 0.9rem;
        border-top: 1px solid #d6dee6;
      }
      .qb-bill-balance-row {
        padding: 1rem;
        border: 1px solid #d6dee6;
        border-radius: 0.35rem;
        background: #f8fafc;
      }
      .qb-bill-balance-row strong {
        font-size: 1.8rem;
      }
      .qb-bill-secondary-panels {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        padding: 0 1.7rem 6.25rem;
      }
      .qb-bill-footer {
        position: sticky;
        bottom: 0;
        z-index: 10;
        min-height: 5rem;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        gap: 1rem;
        align-items: center;
        padding: 0.75rem 1.35rem;
        background: #25282b;
        color: #fff;
        box-shadow: 0 -14px 32px rgba(15, 23, 42, 0.2);
      }
      .qb-bill-footer-left,
      .qb-bill-footer-center,
      .qb-bill-footer-right {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .qb-bill-footer-right {
        justify-content: flex-end;
      }
      .qb-bill-footer-center {
        justify-content: center;
        gap: 1.35rem;
      }
      .qb-dark-outline {
        min-height: 2.75rem;
        padding: 0 1.25rem;
        border: 1px solid rgba(255, 255, 255, 0.45);
        border-radius: 999px;
        background: transparent;
        color: #fff;
        font-weight: 800;
      }
      .qb-footer-link {
        color: rgba(255, 255, 255, 0.82);
        font-weight: 800;
      }
      .qb-green-button {
        min-height: 3rem;
        padding: 0 1.4rem;
        border-radius: 999px;
        background: #2ca01c;
        color: #fff;
        font-weight: 900;
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
      }
      .qb-po-form {
        min-height: calc(100vh - 6rem);
        background: #f4f6f8;
        color: #1f2933;
      }
      .qb-po-titlebar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem 1.7rem 0.7rem;
        background: #f4f6f8;
      }
      .qb-po-title {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-width: 0;
      }
      .qb-po-title h1 {
        margin: 0;
        color: #1f2933;
        font-size: clamp(1.45rem, 2.2vw, 2rem);
        font-weight: 850;
        line-height: 1.15;
      }
      .qb-po-title-actions {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        color: #6b7280;
      }
      .qb-po-feedback,
      .qb-po-icon-button,
      .qb-po-close-button {
        border: 0;
        background: transparent;
        color: #6b7280;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        font-weight: 750;
      }
      .qb-po-feedback:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .qb-po-icon-button,
      .qb-po-close-button {
        width: 2.2rem;
        height: 2.2rem;
      }
      .qb-po-close-button {
        color: #374151;
      }
      .qb-po-header {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(17rem, auto);
        gap: 1.5rem;
        padding: 1.1rem 1.7rem 1.2rem;
        background: #f4f6f8;
        border-bottom: 1px solid #d9e2ea;
      }
      .qb-po-header-left {
        display: grid;
        gap: 0.8rem;
        max-width: 76rem;
      }
      .qb-po-header label,
      .qb-po-lower label {
        display: block;
        margin-bottom: 0.32rem;
        color: #6b7280;
        font-size: 0.86rem;
        font-weight: 760;
      }
      .qb-po-top-grid {
        display: grid;
        grid-template-columns: 45rem 20rem;
        gap: 1.5rem;
        align-items: end;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-trigger {
        min-height: 42px;
        border-radius: 0.25rem;
        padding: 0.68rem 0.85rem !important;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-trigger-label {
        color: #0f172a;
        font-size: 16px;
        font-weight: 500;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-panel {
        gap: 0;
        border-radius: 0.35rem;
        border-color: #cbd5e1;
        padding: 0.35rem;
        overflow: hidden;
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.18);
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-input {
        min-height: 2.25rem;
        border-radius: 0.25rem;
        margin-bottom: 0.35rem;
        padding: 0.4rem 0.6rem !important;
        font-size: 0.86rem;
        font-weight: 500;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-input::placeholder {
        color: #94a3b8;
        font-size: 0.86rem;
        font-weight: 500;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-list {
        max-height: min(15.5rem, calc(100vh - 8rem));
        gap: 0;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-option {
        min-height: 2.25rem;
        border-radius: 0;
        border-bottom: 1px solid #edf2f7;
        padding: 0.35rem 0.6rem;
        color: #334155;
        font-size: 0.86rem;
        font-weight: 650;
        line-height: 1.2;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-option:hover:not(:disabled),
      :host ::ng-deep .qb-po-vendor-select .search-select-option-selected {
        background: #158a10;
        color: #ffffff;
      }
      :host ::ng-deep .qb-po-vendor-select .search-select-meta {
        border-radius: 0.25rem;
        background: #eef6f2;
        color: #537369;
        padding: 0.16rem 0.45rem;
        font-size: 0.66rem;
        font-weight: 850;
        line-height: 1.1;
        text-transform: uppercase;
      }
      :host
        ::ng-deep
        .qb-po-vendor-select
        .search-select-option:hover:not(:disabled)
        .search-select-meta,
      :host ::ng-deep .qb-po-vendor-select .search-select-option-selected .search-select-meta {
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
      }
      .qb-po-label-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .qb-po-input,
      .qb-po-textarea,
      .qb-po-line-input {
        width: 100%;
        border: 1px solid #b9c4cc;
        border-radius: 0.2rem;
        background: #fff;
        color: #1f2933;
        font-weight: 650;
        outline: none;
      }
      .qb-po-input {
        min-height: 2.5rem;
        padding: 0.45rem 0.7rem;
      }
      :host ::ng-deep .qb-po-date-stack .search-select-trigger {
        min-height: 2.5rem;
        border-radius: 0.2rem;
        border-color: #b9c4cc;
        padding: 0.45rem 0.7rem !important;
        background: #fff;
        color: #1f2933;
        font-weight: 650;
      }
      :host ::ng-deep .qb-po-date-stack .search-select-trigger-label {
        color: #1f2933;
        font-size: 1rem;
        font-weight: 650;
      }
      .qb-po-input:focus,
      .qb-po-textarea:focus,
      .qb-po-line-input:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .qb-po-status-row {
        display: grid;
        grid-template-columns: auto minmax(13rem, 17rem);
        align-items: start;
        justify-content: start;
        gap: 0.8rem;
      }
      .qb-po-status-row label {
        margin: 0;
        padding-top: 0.45rem;
      }
      .qb-po-status-control {
        min-height: 2.35rem;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        border: 1px solid #b9c4cc;
        border-radius: 0.2rem;
        background: #fff;
        color: #1f2933;
        padding: 0.45rem 0.75rem;
        font-size: 1rem;
        font-weight: 800;
      }
      .qb-po-status-dot {
        width: 0.55rem;
        height: 0.55rem;
        border-radius: 999px;
        background: currentColor;
      }
      .qb-po-status-control.purchase-order-status-draft {
        color: #475569;
        background: #f8fafc;
        border-color: #cbd5e1;
      }
      .qb-po-status-control.purchase-order-status-submitted {
        color: #9a5b00;
        background: #fff8ea;
        border-color: #f1c879;
      }
      .qb-po-status-control.purchase-order-status-approved {
        color: #116149;
        background: #eef8f1;
        border-color: #98d6a6;
      }
      .qb-po-status-control.purchase-order-status-partial {
        color: #075985;
        background: #eff6ff;
        border-color: #93c5fd;
      }
      .qb-po-status-control.purchase-order-status-received,
      .qb-po-status-control.purchase-order-status-closed {
        color: #334155;
        background: #f1f5f9;
        border-color: #cbd5e1;
      }
      .qb-po-status-control.purchase-order-status-cancelled {
        color: #991b1b;
        background: #fff1f2;
        border-color: #fecdd3;
      }
      .qb-po-status-help {
        margin-top: 0.25rem;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 650;
      }
      .qb-po-address-grid {
        display: grid;
        grid-template-columns: minmax(16rem, 24rem) minmax(16rem, 24rem) minmax(13rem, 16rem);
        gap: 1.5rem;
        align-items: start;
      }
      .qb-po-textarea {
        min-height: 7.2rem;
        padding: 0.65rem 0.75rem;
        resize: vertical;
      }
      .qb-po-nested-label {
        margin-top: 0.8rem;
      }
      .qb-po-date-stack {
        display: grid;
        gap: 0.8rem;
      }
      .qb-po-tags-row {
        display: grid;
        grid-template-columns: minmax(18rem, 1fr) auto;
        gap: 0.75rem;
        align-items: end;
        max-width: 48rem;
        margin-top: 0.15rem;
      }
      .qb-po-link {
        border: 0;
        background: transparent;
        color: #0f6c81;
        padding: 0;
        font-size: 0.82rem;
        font-weight: 850;
      }
      .qb-po-manage-tags {
        min-height: 2.5rem;
        white-space: nowrap;
      }
      .qb-po-amount-panel {
        display: grid;
        justify-items: end;
        align-content: start;
        gap: 0.35rem;
        min-width: 16rem;
        padding-top: 1.7rem;
        text-align: right;
      }
      .qb-po-amount-panel span {
        color: #4b5563;
        font-size: 0.82rem;
        font-weight: 900;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .qb-po-amount-panel strong {
        color: #111827;
        font-size: clamp(2.65rem, 4.4vw, 4.15rem);
        line-height: 0.98;
        font-weight: 850;
      }
      .qb-po-lines {
        background: #fff;
        padding-top: 1.45rem;
      }
      :host ::ng-deep .qb-po-lines app-search-select {
        display: block;
        width: 100%;
      }
      :host ::ng-deep .qb-po-lines .search-select-trigger {
        min-height: 40px;
        padding: 0.58rem 0.74rem !important;
        border-radius: 0.25rem;
      }
      :host ::ng-deep .qb-po-lines .search-select-trigger-label {
        color: #0f172a;
        font-size: 0.88rem;
        font-weight: 500;
      }
      .qb-po-section-title {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        margin: 0 1.7rem 1rem;
        border: 0;
        background: transparent;
        color: #1f2933;
        padding: 0;
        font-size: clamp(1.25rem, 1.8vw, 1.75rem);
        font-weight: 850;
      }
      .qb-po-line-table-wrap {
        margin: 0 1.7rem;
        overflow-x: auto;
        border: 1px solid #d7dee8;
        border-radius: 0;
        background: #fff;
      }
      .qb-po-line-header,
      .qb-po-line-row {
        display: grid;
        grid-template-columns: 2.4rem 2.6rem minmax(15rem, 1.45fr) minmax(
            16rem,
            1.3fr
          ) 6.4rem 7.2rem 8.4rem minmax(8.5rem, 0.7fr) 5.8rem 5.8rem 2.8rem;
        min-width: 1120px;
        align-items: stretch;
        border-bottom: 1px solid #d7dee8;
      }
      .qb-po-line-header {
        color: #1f2933;
        min-height: 2.55rem;
        background: #fbfcfd;
        font-size: 0.68rem;
        font-weight: 900;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .qb-po-line-header > div {
        min-height: inherit;
        display: flex;
        align-items: center;
        padding: 0.45rem 0.5rem;
        border-right: 1px solid #d7dee8;
      }
      .qb-po-line-row {
        min-height: 3.1rem;
        background: #fff;
      }
      .qb-po-line-row > * {
        display: flex;
        align-items: center;
        min-height: inherit;
        padding: 0.45rem 0.5rem;
        border-right: 1px solid #d7dee8;
      }
      .qb-po-line-header > div:last-child,
      .qb-po-line-row > *:last-child {
        border-right: 0;
      }
      .qb-po-line-input {
        min-height: 40px;
        border: 1px solid transparent;
        border-radius: 0.25rem;
        padding: 0.58rem 0.74rem;
        font-size: 0.88rem;
        font-weight: 500;
      }
      .qb-po-line-amount,
      .qb-po-line-muted,
      .qb-po-checkbox-cell {
        display: flex;
        align-items: center;
        min-height: inherit;
        padding: 0.45rem 0.5rem;
      }
      .qb-po-line-amount {
        justify-content: flex-end;
        color: #111827;
        font-weight: 850;
      }
      .qb-po-line-muted {
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 650;
      }
      .qb-po-checkbox-cell {
        justify-content: center;
      }
      .qb-po-empty-line {
        min-width: 1120px;
        padding: 1rem;
        color: #94a3b8;
        text-align: center;
        border-bottom: 1px solid #cfd6dd;
      }
      .qb-po-line-actions {
        display: flex;
        gap: 0.65rem;
        margin: 0 1.7rem;
        padding: 0.55rem 0.85rem;
        border: 1px solid #d7dee8;
        border-top: 2px solid #8b8f94;
        background: #fff;
      }
      .qb-po-lower {
        display: grid;
        grid-template-columns: minmax(20rem, 0.5fr) minmax(20rem, 0.38fr);
        gap: 2rem;
        justify-content: space-between;
        align-items: start;
        padding: 0 1.7rem 6.25rem;
        background: #fff;
      }
      .purchase-editor-shell {
        border: 1px solid rgba(23, 92, 77, 0.12);
        background:
          radial-gradient(circle at top right, rgba(214, 242, 228, 0.75), transparent 28%),
          linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(248, 252, 250, 0.98));
        box-shadow: 0 20px 48px rgba(17, 24, 39, 0.08);
      }
      .purchase-editor-shell.purchase-order-editor-shell {
        overflow: hidden;
        margin: 1rem -1rem 0;
        padding: 0;
        scroll-margin-top: 4rem;
        border: 0;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
      }
      .purchase-editor-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.5rem 1.5rem 1.25rem;
        border-bottom: 1px solid #e2e8f0;
      }
      .purchase-editor-body {
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }
      .purchase-editor-grid {
        display: grid;
        gap: 1.5rem;
      }
      .purchase-editor-grid-po {
        grid-template-columns: minmax(0, 1.35fr) minmax(18rem, 0.65fr);
        align-items: start;
      }
      .purchase-document-card {
        border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 1.25rem;
        background: rgba(255, 255, 255, 0.86);
        padding: 1rem;
      }
      .purchase-document-summary {
        position: sticky;
        top: 1rem;
      }
      .purchase-document-tabs {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        padding-top: 0.25rem;
      }
      .purchase-document-lines {
        grid-column: 1 / -1;
      }
      .purchase-line-table {
        display: grid;
        gap: 0.75rem;
        grid-template-columns: minmax(12rem, 1.8fr) minmax(5rem, 0.65fr) minmax(4rem, 0.5fr) minmax(
            6rem,
            0.7fr
          ) minmax(6rem, 0.7fr) auto;
        align-items: center;
      }
      .purchase-line-table-head {
        padding: 0 0.25rem;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: #64748b;
      }
      .purchase-line-table-row {
        border: 1px solid rgba(226, 232, 240, 1);
        border-radius: 1rem;
        background: rgba(255, 255, 255, 0.92);
        padding: 0.8rem;
      }
      .purchase-readonly-field,
      .purchase-readonly-inline {
        min-height: 3rem;
        display: flex;
        align-items: center;
        border-radius: 1rem;
        border: 1px solid rgba(226, 232, 240, 1);
        background: rgba(248, 250, 252, 0.92);
        padding: 0.85rem 1rem;
        color: #334155;
      }
      .purchase-readonly-inline {
        min-height: 2.95rem;
        justify-content: center;
        font-size: 0.82rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .purchase-summary-grid {
        display: grid;
        gap: 0.85rem;
      }
      .purchase-summary-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        color: #334155;
      }
      .purchase-summary-row-total {
        font-size: 1.05rem;
        color: #0f172a;
      }
      .purchase-summary-divider {
        height: 1px;
        background: rgba(148, 163, 184, 0.35);
      }
      .purchase-line-table-shell {
        display: grid;
        gap: 0.75rem;
      }
      .purchase-line-items-table-wrap {
        overflow-x: auto;
        border: 1px solid rgba(226, 232, 240, 1);
        border-radius: 1.25rem;
        background: rgba(255, 255, 255, 0.92);
      }
      .purchase-line-items-table {
        width: 100%;
        min-width: 880px;
        border-collapse: separate;
        border-spacing: 0;
      }
      .purchase-line-items-table th,
      .purchase-line-items-table td {
        padding: 0.8rem 0.85rem;
        vertical-align: middle;
      }
      .purchase-line-items-table thead th {
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: #64748b;
        background: rgba(248, 250, 252, 0.96);
        border-bottom: 1px solid rgba(226, 232, 240, 1);
        text-align: left;
      }
      .purchase-line-items-table tbody td {
        border-bottom: 1px solid rgba(241, 245, 249, 1);
      }
      .purchase-line-items-table tbody tr:last-child td {
        border-bottom: 0;
      }
      .purchase-line-items-table-product {
        min-width: 18rem;
      }
      .purchase-line-items-table-number {
        text-align: right;
        white-space: nowrap;
      }
      .purchase-line-items-table-action {
        width: 4.5rem;
        text-align: right;
      }
      .purchase-line-items-table-empty {
        padding: 1.1rem;
        text-align: center;
        color: #94a3b8;
        font-size: 0.875rem;
      }
      .purchase-line-items-table tfoot td {
        border-top: 1px solid rgba(226, 232, 240, 1);
        background: rgba(255, 255, 255, 0.98);
      }
      .purchase-line-items-table-meta-row td {
        border-top: 0 !important;
        padding-top: 1rem;
        padding-bottom: 0.7rem;
        background: rgba(248, 250, 252, 0.92);
      }
      .purchase-line-items-table-meta-cell {
        text-align: right;
      }
      .purchase-table-footer-count {
        font-size: 1.55rem;
        font-weight: 800;
        color: #64748b;
        line-height: 1;
      }
      .purchase-table-footer-hint {
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #94a3b8;
      }
      .purchase-line-items-table-footer-label-cell {
        text-align: right;
        color: #475569;
        font-weight: 600;
      }
      .purchase-line-items-table-footer-value-cell {
        text-align: right;
        color: #0f172a;
        font-size: 1rem;
        font-weight: 700;
        white-space: nowrap;
      }
      .purchase-line-items-table-accent-row td {
        color: #7c2d12;
      }
      .purchase-line-items-table-total-row td {
        background: linear-gradient(90deg, rgba(255, 247, 237, 0.92), rgba(255, 251, 235, 1));
        color: #92400e;
        border-top: 1px solid rgba(251, 191, 36, 0.55);
        border-bottom: 1px solid rgba(251, 191, 36, 0.55);
      }
      .purchase-line-items-table-total-row .purchase-line-items-table-footer-value-cell {
        font-size: 1.9rem;
        line-height: 1;
        color: #0f172a;
      }
      .drawer-section {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .drawer-section-title {
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #64748b;
        margin-bottom: 0.25rem;
      }
      @media (min-width: 1024px) {
        .purchase-editor-grid {
          grid-template-columns: minmax(18rem, 24rem) minmax(0, 1fr);
          align-items: start;
        }
        .purchase-editor-grid-po {
          grid-template-columns: minmax(0, 1.35fr) minmax(18rem, 0.65fr);
        }
        .purchase-editor-grid > .drawer-section:nth-child(3),
        .purchase-editor-grid > .mt-2 {
          grid-column: 1 / -1;
        }
      }
      @media (max-width: 1023px) {
        .qb-po-titlebar,
        .qb-po-header {
          padding-left: 1rem;
          padding-right: 1rem;
        }
        .qb-po-titlebar,
        .qb-po-header,
        .qb-po-top-grid,
        .qb-po-address-grid,
        .qb-po-tags-row,
        .qb-po-lower {
          grid-template-columns: 1fr;
        }
        .qb-po-titlebar {
          align-items: flex-start;
        }
        .qb-po-title-actions,
        .qb-po-amount-panel {
          justify-items: start;
          justify-content: flex-start;
          text-align: left;
        }
        .qb-po-line-table-wrap,
        .qb-po-line-actions,
        .qb-po-section-title {
          margin-left: 1rem;
          margin-right: 1rem;
        }
        .purchase-editor-grid-po {
          grid-template-columns: 1fr;
        }
        .purchase-document-summary,
        .purchase-document-tabs,
        .purchase-document-lines {
          grid-column: auto;
        }
        .purchase-line-table,
        .purchase-line-table-head {
          grid-template-columns: 1fr;
        }
        .purchase-line-table-head {
          display: none;
        }
        .purchase-line-items-table {
          min-width: 720px;
        }
        .purchase-line-items-table-total-row .purchase-line-items-table-footer-value-cell {
          font-size: 1.5rem;
        }
      }
    `,
  ],
})
export class PurchasesPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // Expose Number for template comparisons
  Number = Number;

  tab = signal<PurchasingTab>('PO');
  pageTab = signal<PurchasingTab | null>(null);
  paymentEntryMode = signal(false);
  drawerType = signal<PurchasingTab | null>(null);
  poEditorTab = signal<'LINES' | 'INFO' | 'NOTES' | 'ATTACHMENTS' | 'ACTIVITY'>('LINES');
  invoiceEditorTab = signal<'ITEMS' | 'NOTES' | 'ATTACHMENTS' | 'PAYMENTS'>('ITEMS');
  purchaseOrderMenuId = signal<number | null>(null);
  supplierBillActionMenuId = signal<number | null>(null);
  query = '';
  supplierFilterId: number | null = null;
  supplierBillStatusFilter = signal<'ALL' | 'OPEN' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'VOID'>(
    'ALL'
  );
  supplierBillDateFrom = signal(this.defaultDateFrom());
  supplierBillDateTo = signal(new Date().toISOString().slice(0, 10));
  supplierBillPageSize = signal(25);
  supplierBillCurrentPage = signal(1);
  supplierBillTotalElements = signal(0);
  supplierBillTotalPageCount = signal(1);
  purchaseOrderStatusFilter = signal<
    | 'ALL'
    | 'OPEN'
    | 'RECEIVING'
    | 'DRAFT'
    | 'SUBMITTED'
    | 'APPROVED'
    | 'PARTIALLY_RECEIVED'
    | 'RECEIVED'
    | 'CLOSED'
    | 'CANCELLED'
  >('ALL');
  purchaseOrderDateFrom = signal(this.defaultDateFrom());
  purchaseOrderDateTo = signal(new Date().toISOString().slice(0, 10));
  purchaseOrderPageSize = signal(25);
  purchaseOrderCurrentPage = signal(1);
  purchaseOrderTotalElements = signal(0);
  purchaseOrderTotalPageCount = signal(1);
  supplierPaymentTotalElements = signal(0);
  supplierPaymentDateFrom = signal(this.defaultDateFrom());
  supplierPaymentDateTo = signal(new Date().toISOString().slice(0, 10));
  suppliers = signal<any[]>([]);
  stores = signal<any[]>([]);
  users = signal<any[]>([]);
  purchasableProducts = signal<Product[]>([]);
  inventoryProducts = signal<Product[]>([]);
  rfqs = signal<any[]>([]);
  purchaseOrders = signal<any[]>([]);
  purchaseOrderLoading = signal(false);
  purchaseOrderLoadError = signal('');
  receipts = signal<any[]>([]);
  invoices = signal<any[]>([]);
  supplierBillLoading = signal(false);
  supplierBillLoadError = signal('');
  payments = signal<any[]>([]);
  returns = signal<any[]>([]);
  apSummary = signal<any>({
    totalOutstanding: 0,
    totalOpenInvoices: 0,
    invoiceCount: 0,
    aging: [],
  });
  dashboard = signal<any>({
    openRfqs: 0,
    pendingApprovals: 0,
    pendingReceipts: 0,
    unpaidVendorBills: 0,
    overdueAp: 0,
    lowStockItems: [],
    queues: [],
  });
  paymentInvoicePreview = signal<any | null>(null);
  poActivities = signal<any[]>([]);
  poAttachments = signal<any[]>([]);
  invoiceAttachments = signal<any[]>([]);
  invoiceSavedWarnings = signal<string[]>([]);
  receiptAttachments = signal<any[]>([]);
  paymentAttachments = signal<any[]>([]);
  returnAttachments = signal<any[]>([]);
  invoiceById = computed(() => new Map(this.invoices().map(invoice => [invoice.id, invoice])));
  payableInvoices = computed(() =>
    this.invoices().filter(invoice => Number(invoice.outstandingAmount || 0) > 0)
  );
  filteredRfqs = computed(() =>
    this.filterDocuments(
      this.rfqs(),
      ['id', 'supplierName', 'status', 'requestReference', 'notes'],
      ['productNameEn']
    )
  );
  filteredPurchaseOrders = computed(() =>
    this.filterDocuments(
      this.purchaseOrders(),
      ['id', 'supplierName', 'status', 'notes'],
      ['productNameEn']
    )
  );
  filteredReceipts = computed(() =>
    this.filterDocuments(
      this.receipts(),
      ['id', 'purchaseOrderId', 'supplierName', 'storeName', 'status', 'notes'],
      ['productNameEn']
    )
  );
  filteredInvoices = computed(() =>
    this.filterDocuments(
      this.invoices(),
      ['id', 'invoiceNumber', 'supplierName', 'status', 'notes'],
      ['productNameEn']
    )
  );
  filteredPayments = computed(() =>
    this.filterDocuments(this.payments(), [
      'id',
      'invoiceNumber',
      'supplierName',
      'reference',
      'paymentMethod',
      'status',
      'notes',
    ])
  );
  filteredReturns = computed(() =>
    this.filterDocuments(this.returns(), ['id', 'supplierName', 'status', 'storeName', 'notes'])
  );

  rfqForm: any = this.emptyRfqForm();
  poForm: any = this.emptyPoForm();
  receiptForm: any = this.emptyReceiptForm();
  invoiceForm: any = this.emptyInvoiceForm();
  paymentForm: any = this.emptyPaymentForm();
  returnForm: any = this.emptyReturnForm();
  private loadingPurchaseOrderId: number | null = null;
  private loadingSupplierPaymentId: number | null = null;

  constructor() {
    const routeTab = this.route.snapshot.data?.['purchaseTab'];
    const routeEntry = Boolean(this.route.snapshot.data?.['purchaseEntry']);
    this.paymentEntryMode.set(routeEntry);
    if (this.isPurchasingTab(routeTab)) {
      this.pageTab.set(routeTab);
      this.tab.set(routeTab);
    }
    if (routeEntry && this.isPurchasingTab(routeTab)) {
      this.pageTab.set(routeTab);
      this.tab.set(routeTab);
      this.drawerType.set(routeTab);
      if (routeTab === 'PAYMENT') {
        this.seedPaymentEntryFromRoute();
      }
    }
    const requestedTab = this.route.snapshot.queryParamMap.get('tab');
    if (!this.pageTab() && this.isPurchasingTab(requestedTab)) {
      this.tab.set(requestedTab);
    }
    this.loadSharedResources();
    this.loadTabResources(this.tab());
    this.route.data?.subscribe?.(data => {
      const entryPage = Boolean(data['purchaseEntry']);
      this.paymentEntryMode.set(entryPage);
      const nextPageTab = data['purchaseTab'];
      if (entryPage && this.isPurchasingTab(nextPageTab)) {
        this.pageTab.set(nextPageTab);
        if (this.tab() !== nextPageTab) {
          this.tab.set(nextPageTab);
        }
        this.drawerType.set(nextPageTab);
        this.loadTabResources(nextPageTab);
        if (nextPageTab === 'PAYMENT') {
          this.seedPaymentEntryFromRoute();
          this.hydratePaymentEntryFromRoute();
        } else if (nextPageTab === 'PO') {
          this.hydratePurchaseOrderEntryFromRoute();
        }
        return;
      }
      if (this.isPurchasingTab(nextPageTab)) {
        this.pageTab.set(nextPageTab);
        if (this.tab() !== nextPageTab) {
          this.tab.set(nextPageTab);
          this.loadTabResources(nextPageTab);
        }
        return;
      }
      this.pageTab.set(null);
    });
    this.route.queryParamMap?.subscribe?.(params => {
      const supplierId = this.toNullableNumber(params.get('supplierId'));
      if (this.supplierFilterId !== supplierId) {
        this.supplierFilterId = supplierId;
      }
      if (this.isPaymentEntryPage()) {
        this.seedPaymentEntryFromRoute();
        this.hydratePaymentEntryFromRoute();
        return;
      }
      const requestedCreateTab = params.get('tab');
      if (
        !this.pageTab() &&
        this.isPurchasingTab(requestedCreateTab) &&
        this.tab() !== requestedCreateTab
      ) {
        this.tab.set(requestedCreateTab);
        this.loadTabResources(requestedCreateTab);
      }
      const createTab = this.isPurchasingTab(requestedCreateTab)
        ? requestedCreateTab
        : this.pageTab();
      if (params.get('create') === '1' && createTab === 'INVOICE') {
        this.router.navigate(['/purchases/bills/new'], {
          queryParams: supplierId ? { supplierId } : {},
        });
        return;
      }
      if (params.get('create') === '1' && createTab === 'PO') {
        this.router.navigate(['/purchases/orders/new'], {
          queryParams: supplierId ? { supplierId } : {},
        });
        return;
      }
      if (params.get('create') === '1' && createTab && this.drawerType() !== createTab) {
        if (createTab === 'PAYMENT') {
          const supplierInvoiceId = this.toNullableNumber(params.get('supplierInvoiceId'));
          if (supplierInvoiceId) {
            this.router.navigate(['/purchases/payments/new'], {
              queryParams: { supplierInvoiceId },
            });
            return;
          }
        }
        this.openDrawer(createTab);
      }
    });
  }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (
      !target.closest('.purchase-action-menu') &&
      !target.closest('.purchase-more-trigger') &&
      !target.closest('.purchase-order-row-actions')
    ) {
      this.purchaseOrderMenuId.set(null);
    }
    if (!target.closest('.supplier-bill-actions-menu')) {
      this.supplierBillActionMenuId.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  handleEscape() {
    if (this.drawerType() !== null) {
      this.closeDrawer();
    } else {
      this.purchaseOrderMenuId.set(null);
    }
  }

  openDrawer(tab: PurchasingTab) {
    this.loadTabResources(tab);
    if (tab === 'RFQ') {
      if (!this.rfqForm.storeId && this.stores().length) {
        this.rfqForm = { ...this.rfqForm, storeId: this.stores()[0].id };
      }
    } else if (tab === 'PO') {
      this.poEditorTab.set('LINES');
      if (!this.poForm.storeId && this.stores().length) {
        this.poForm = { ...this.poForm, storeId: this.stores()[0].id };
      }
    } else if (tab === 'INVOICE') {
      this.invoiceEditorTab.set('ITEMS');
      this.ensureInvoiceDefaults();
      if (!this.invoiceForm.storeId && this.stores().length) {
        this.invoiceForm = { ...this.invoiceForm, storeId: this.stores()[0].id };
      }
    } else if (tab === 'PAYMENT') {
      this.loadPayments();
    }
    this.drawerType.set(tab);
    this.scrollEditorIntoView();
  }

  private scrollEditorIntoView() {
    setTimeout(() => {
      document
        .querySelector('.purchase-editor-shell')
        ?.scrollIntoView({ block: 'start', behavior: 'auto' });
    }, 0);
  }

  closeDrawer() {
    const type = this.drawerType();
    this.drawerType.set(null);
    if (type === 'RFQ') {
      this.resetRfqForm();
    } else if (type === 'PO') {
      this.poEditorTab.set('LINES');
      this.resetPoForm();
      this.poActivities.set([]);
      this.poAttachments.set([]);
    } else if (type === 'INVOICE') {
      this.invoiceEditorTab.set('ITEMS');
      this.resetInvoiceForm();
      this.invoiceAttachments.set([]);
      this.invoiceSavedWarnings.set([]);
    } else if (type === 'PAYMENT') {
      this.paymentInvoicePreview.set(null);
      this.resetPaymentForm();
      this.paymentAttachments.set([]);
    } else if (type === 'GRN') {
      this.resetReceiptForm();
      this.receiptAttachments.set([]);
    } else if (type === 'RETURN') {
      this.resetReturnForm();
      this.returnAttachments.set([]);
    }
    if (this.isPaymentEntryPage()) {
      this.router.navigate(['/purchases/payments']);
    } else if (this.isPurchaseOrderEntryPage()) {
      this.router.navigate(['/purchases/orders']);
    }
  }

  private isPurchasingTab(value: string | null): value is PurchasingTab {
    return (
      value === 'RFQ' ||
      value === 'PO' ||
      value === 'GRN' ||
      value === 'INVOICE' ||
      value === 'PAYMENT' ||
      value === 'RETURN'
    );
  }

  loadAll() {
    this.loadSharedResources();
    this.loadTabResources(this.tab(), true);
  }

  selectTab(nextTab: PurchasingTab) {
    if (this.tab() === nextTab) return;
    this.tab.set(nextTab);
    this.loadTabResources(nextTab);
    if (this.pageTab()) {
      this.navigateToTab(nextTab);
      return;
    }
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: nextTab },
      queryParamsHandling: 'merge',
    });
  }

  isStandalonePage() {
    return this.pageTab() !== null;
  }

  isPaymentEntryPage() {
    return this.paymentEntryMode() && this.tab() === 'PAYMENT';
  }

  isPurchaseOrderEntryPage() {
    return this.paymentEntryMode() && this.tab() === 'PO';
  }

  navigateToTab(nextTab: PurchasingTab) {
    const target = this.routeForTab(nextTab);
    if (!target) {
      return;
    }
    this.router.navigate([target]);
  }

  private routeForTab(tab: PurchasingTab): string {
    switch (tab) {
      case 'RFQ':
        return '/purchases/rfqs';
      case 'PO':
        return '/purchases/orders';
      case 'GRN':
        return '/purchases/receipts';
      case 'INVOICE':
        return '/purchases/bills';
      case 'PAYMENT':
        return '/purchases/payments';
      case 'RETURN':
        return '/purchases/returns';
    }
  }

  headerTitle() {
    if (!this.isStandalonePage()) {
      return this.t('purchases.title');
    }
    return this.currentPageMeta().title;
  }

  headerSubtitle() {
    if (!this.isStandalonePage()) {
      return this.t('purchases.subtitle');
    }
    return this.currentPageMeta().subtitle;
  }

  currentDocumentCount() {
    switch (this.tab()) {
      case 'RFQ':
        return this.filteredRfqs().length;
      case 'PO':
        return this.filteredPurchaseOrders().length;
      case 'GRN':
        return this.filteredReceipts().length;
      case 'INVOICE':
        return this.supplierBillRows().length;
      case 'PAYMENT':
        return this.filteredPayments().length;
      case 'RETURN':
        return this.filteredReturns().length;
    }
  }

  currentDocumentLabel() {
    return this.currentPageMeta().countLabel;
  }

  currentCreateLabel() {
    return this.currentPageMeta().createLabel;
  }

  workspaceCards() {
    return [
      {
        tab: 'RFQ' as PurchasingTab,
        kicker: 'Plan',
        title: 'RFQs',
        subtitle: 'Collect vendor quotes before ordering.',
        count: this.filteredRfqs().length,
      },
      {
        tab: 'PO' as PurchasingTab,
        kicker: 'Order',
        title: 'Purchase Orders',
        subtitle: 'Approve and send supplier orders.',
        count: this.filteredPurchaseOrders().length,
      },
      {
        tab: 'GRN' as PurchasingTab,
        kicker: 'Receive',
        title: 'Goods Receipts',
        subtitle: 'Post incoming stock accurately.',
        count: this.filteredReceipts().length,
      },
      {
        tab: 'INVOICE' as PurchasingTab,
        kicker: 'Bill',
        title: 'Supplier Bills',
        subtitle: 'Record AP and direct-bill stock intake.',
        count: this.filteredInvoices().length,
      },
      {
        tab: 'PAYMENT' as PurchasingTab,
        kicker: 'Pay',
        title: 'Bill Payments',
        subtitle: 'Settle supplier balances and references.',
        count: this.filteredPayments().length,
      },
      {
        tab: 'RETURN' as PurchasingTab,
        kicker: 'Return',
        title: 'Purchase Returns',
        subtitle: 'Send stock back to vendors cleanly.',
        count: this.filteredReturns().length,
      },
    ];
  }

  private currentPageMeta(): {
    title: string;
    subtitle: string;
    countLabel: string;
    createLabel: string;
  } {
    switch (this.tab()) {
      case 'RFQ':
        return {
          title: 'Request for Quotation',
          subtitle: 'Create, review, and convert supplier quote requests.',
          countLabel: 'RFQs',
          createLabel: this.t('purchases.rfq.new'),
        };
      case 'PO':
        return {
          title: 'Purchase Orders',
          subtitle: 'Manage ordered quantities, approvals, and receiving readiness.',
          countLabel: this.t('purchases.po.count'),
          createLabel: this.t('purchases.po.new'),
        };
      case 'GRN':
        return {
          title: 'Goods Receipt Notes',
          subtitle: 'Post received stock and verify incoming quantities.',
          countLabel: this.t('purchases.grn.count'),
          createLabel: this.t('purchases.grn.new'),
        };
      case 'INVOICE':
        return {
          title: 'Supplier Bills',
          subtitle: 'Record supplier bills and receive stock immediately for direct bills.',
          countLabel: this.t('purchases.invoice.count'),
          createLabel: this.t('purchases.invoice.new'),
        };
      case 'PAYMENT':
        return {
          title: 'Bill Payments',
          subtitle: 'Track supplier bill settlements and open balances.',
          countLabel: this.t('purchases.payment.count'),
          createLabel: this.t('purchases.payment.new'),
        };
      case 'RETURN':
        return {
          title: 'Purchase Returns',
          subtitle: 'Send damaged or excess stock back to suppliers.',
          countLabel: 'returns',
          createLabel: this.t('purchases.return.new'),
        };
    }
  }

  togglePurchaseOrderMenu(id: number) {
    this.purchaseOrderMenuId.update(current => (current === id ? null : id));
  }

  clearFilters() {
    this.query = '';
    this.supplierFilterId = null;
    this.resetSupplierBillPage();
    this.resetPurchaseOrderPage();
    this.loadTabResources(this.tab(), true);
  }

  setSupplierFilter(value: number | null) {
    this.supplierFilterId = this.toNullableNumber(value);
    this.resetSupplierBillPage();
    this.resetPurchaseOrderPage();
    this.loadTabResources(this.tab(), true);
  }

  onDocumentSearchChange() {
    this.resetSupplierBillPage();
    this.resetPurchaseOrderPage();
    this.loadTabResources(this.tab(), true);
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  supplierFilterOptions(): SearchSelectOption[] {
    return [{ value: null, label: this.t('purchases.all_suppliers') }, ...this.supplierOptions()];
  }

  supplierOptions(): SearchSelectOption[] {
    return this.suppliers().map(supplier => ({
      value: supplier.id,
      label: supplier.name,
      searchText: `${supplier.name} ${supplier.phone || ''} ${supplier.email || ''}`,
    }));
  }

  poSupplierOptions(): SearchSelectOption[] {
    return this.suppliers().map(supplier => ({
      value: supplier.id,
      label: supplier.name,
      meta: supplier.phone || supplier.email || undefined,
      searchText: `${supplier.name || ''} ${supplier.phone || ''} ${supplier.email || ''} ${supplier.address || ''}`,
    }));
  }

  storeOptions(): SearchSelectOption[] {
    return this.stores().map(store => ({
      value: store.id,
      label: store.name,
      searchText: `${store.name || ''} ${store.address || ''} ${store.phone || ''}`,
    }));
  }

  userOptions(): SearchSelectOption[] {
    return this.users().map(user => ({
      value: user.id,
      label: user.fullName,
      meta: user.email,
      searchText: `${user.fullName || ''} ${user.email || ''} ${(user.roles || []).join(' ')}`,
    }));
  }

  purchasableProductOptions(): SearchSelectOption[] {
    return this.purchasableProducts().map(product => ({
      value: product.id,
      label: product.nameEn,
      meta: product.purchaseUnitCode || 'EACH',
      searchText: `${product.nameEn || ''} ${product.sku || ''} ${product.barcode || ''}`,
    }));
  }

  inventoryProductOptions(): SearchSelectOption[] {
    return this.inventoryProducts().map(product => ({
      value: product.id,
      label: product.nameEn,
      meta: product.purchaseUnitCode || 'ITEM',
      searchText: `${product.nameEn || ''} ${product.sku || ''} ${product.barcode || ''}`,
    }));
  }

  purchaseOrderOptions(): SearchSelectOption[] {
    return this.purchaseOrders().map(po => ({
      value: po.id,
      label: `PO #${po.id}`,
      meta: po.status,
      searchText: `PO ${po.id} ${po.supplierName || ''} ${po.status || ''}`,
    }));
  }

  payableInvoiceOptions(): SearchSelectOption[] {
    return this.payableInvoices().map(invoice => ({
      value: invoice.id,
      label: invoice.invoiceNumber,
      meta: String(invoice.outstandingAmount ?? 0),
      searchText: `${invoice.invoiceNumber || ''} ${invoice.supplierName || ''} ${invoice.outstandingAmount || ''}`,
    }));
  }

  purchasableProductEmptyMessage() {
    return this.purchasableProducts().length
      ? 'No matching products.'
      : 'No purchasable products are configured. Mark products as purchasable in Item List first.';
  }

  inventoryProductEmptyMessage() {
    return this.inventoryProducts().length
      ? 'No matching products.'
      : 'No inventory products are available.';
  }

  emptyPoForm() {
    return {
      id: null,
      supplierId: null,
      storeId: null,
      orderDeadline: new Date().toISOString().slice(0, 10),
      expectedArrival: '',
      purchaseRepresentativeId: null,
      status: 'DRAFT',
      notes: '',
      taxRate: 0,
      lines: [] as any[],
    };
  }

  emptyRfqForm() {
    return {
      id: null,
      supplierId: null,
      storeId: null,
      targetDate: '',
      requestReference: '',
      notes: '',
      lines: [] as any[],
    };
  }

  emptyReceiptForm() {
    return { id: null, purchaseOrderId: null, notes: '', lines: [] as any[] };
  }

  emptyInvoiceForm() {
    const invoiceDate = new Date();
    const dueDate = new Date(invoiceDate);
    dueDate.setDate(dueDate.getDate() + 30);
    return {
      id: null,
      supplierId: null,
      purchaseOrderId: null,
      goodsReceiptId: null,
      storeId: null,
      invoiceNumber: '',
      invoiceDate: invoiceDate.toISOString().slice(0, 10),
      dueDate: dueDate.toISOString().slice(0, 10),
      taxAmount: 0,
      notes: '',
      lines: [] as any[],
    };
  }

  emptyPaymentForm() {
    return {
      id: null,
      supplierInvoiceId: null,
      amount: 0,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'Cash',
      reference: '',
      notes: '',
    };
  }

  emptyReturnForm() {
    return {
      id: null,
      supplierId: null,
      goodsReceiptId: null,
      supplierInvoiceId: null,
      returnDate: new Date().toISOString().slice(0, 10),
      notes: '',
      lines: [] as any[],
    };
  }

  loadSharedResources() {
    this.loadSuppliers();
    this.loadStores();
    this.loadUsers();
    this.loadInventoryProducts();
  }

  loadSuppliers() {
    if (this.suppliers().length) return;
    this.api.get<any[]>('/api/suppliers').subscribe({
      next: res => this.suppliers.set(res || []),
      error: () => this.suppliers.set([]),
    });
  }

  loadInventoryProducts() {
    if (this.inventoryProducts().length) return;
    this.api.get<Product[]>('/api/products/inventory-catalog').subscribe({
      next: res => this.inventoryProducts.set(res || []),
      error: () => this.inventoryProducts.set([]),
    });
  }

  loadStores() {
    if (this.stores().length) return;
    this.api.get<any[]>('/api/stores').subscribe({
      next: res => {
        const stores = res || [];
        this.stores.set(stores);
        const defaultStoreId = stores[0]?.id ?? null;
        if (
          defaultStoreId &&
          !this.invoiceForm.storeId &&
          !this.invoiceForm.purchaseOrderId &&
          !this.invoiceForm.goodsReceiptId
        ) {
          this.invoiceForm = { ...this.invoiceForm, storeId: defaultStoreId };
        }
      },
      error: () => this.stores.set([]),
    });
  }

  loadUsers() {
    if (this.users().length) return;
    this.api.get<any[]>('/api/users').subscribe({
      next: res => this.users.set((res || []).filter(user => user.active !== false)),
      error: () => this.users.set([]),
    });
  }

  loadPurchasableProducts(force = false) {
    if (!force && this.purchasableProducts().length) return;
    this.api.get<Product[]>('/api/products/purchasable-catalog').subscribe({
      next: res => this.purchasableProducts.set(res || []),
      error: () => this.purchasableProducts.set([]),
    });
  }

  loadTabResources(tab: PurchasingTab, force = false) {
    this.loadApSummary(force);
    this.loadDashboard(force);
    switch (tab) {
      case 'RFQ':
        this.loadPurchasableProducts(force);
        this.loadRfqs(force);
        break;
      case 'PO':
        this.loadPurchasableProducts(force);
        this.loadPurchaseOrders(force);
        break;
      case 'GRN':
        this.loadPurchaseOrders(force);
        this.loadReceipts(force);
        break;
      case 'INVOICE':
        this.loadPurchasableProducts(force);
        this.loadReceipts(force);
        this.loadInvoices(force);
        break;
      case 'PAYMENT':
        this.loadInvoices(force);
        this.loadPayments(force);
        break;
      case 'RETURN':
        this.loadReceipts(force);
        this.loadInvoices(force);
        this.loadReturns(force);
        break;
    }
  }

  loadDashboard(force = false) {
    if (!force && this.dashboard().queues?.length) return;
    this.api.get<any>('/api/purchasing/dashboard').subscribe({
      next: res =>
        this.dashboard.set(
          res || {
            openRfqs: 0,
            pendingApprovals: 0,
            pendingReceipts: 0,
            unpaidVendorBills: 0,
            overdueAp: 0,
            lowStockItems: [],
            queues: [],
          }
        ),
      error: () =>
        this.dashboard.set({
          openRfqs: 0,
          pendingApprovals: 0,
          pendingReceipts: 0,
          unpaidVendorBills: 0,
          overdueAp: 0,
          lowStockItems: [],
          queues: [],
        }),
    });
  }

  loadRfqs(force = false) {
    if (!force && this.rfqs().length) return;
    this.api.get<any[]>('/api/purchase-rfqs').subscribe({
      next: res => this.rfqs.set(res || []),
      error: () => this.rfqs.set([]),
    });
  }

  loadPurchaseOrders(force = false) {
    if (!force && this.purchaseOrders().length) return;
    this.purchaseOrderLoading.set(true);
    this.purchaseOrderLoadError.set('');
    this.api.get<any>(`/api/purchase-orders?${this.purchaseOrderListQueryParams()}`).subscribe({
      next: res => {
        const rows = this.pageContent<any>(res);
        this.purchaseOrders.set(rows);
        this.purchaseOrderTotalElements.set(this.pageTotalElements(res, rows.length));
        this.purchaseOrderTotalPageCount.set(
          this.pageTotalPages(res, rows.length, this.purchaseOrderPageSize())
        );
        this.purchaseOrderLoading.set(false);
        this.hydratePurchaseOrderEntryFromRoute();
      },
      error: () => {
        this.purchaseOrders.set([]);
        this.purchaseOrderTotalElements.set(0);
        this.purchaseOrderTotalPageCount.set(1);
        this.purchaseOrderLoading.set(false);
        this.purchaseOrderLoadError.set('Unable to load purchase orders. Please retry.');
      },
    });
  }

  loadReceipts(force = false) {
    if (!force && this.receipts().length) return;
    this.api.get<any[]>('/api/goods-receipts').subscribe({
      next: res => this.receipts.set(res || []),
      error: () => this.receipts.set([]),
    });
  }

  loadInvoices(force = false) {
    if (!force && this.invoices().length) return;
    this.supplierBillLoading.set(true);
    this.supplierBillLoadError.set('');
    this.api.get<any>(`/api/supplier-invoices?${this.supplierBillListQueryParams()}`).subscribe({
      next: res => {
        const rows = this.pageContent<any>(res);
        this.invoices.set(rows);
        this.supplierBillTotalElements.set(this.pageTotalElements(res, rows.length));
        this.supplierBillTotalPageCount.set(
          this.pageTotalPages(res, rows.length, this.supplierBillPageSize())
        );
        this.supplierBillLoading.set(false);
        if (this.paymentForm.supplierInvoiceId && !this.paymentInvoicePreview()) {
          this.selectInvoiceForPayment(this.paymentForm.supplierInvoiceId);
        }
        this.hydratePaymentEntryFromRoute();
      },
      error: () => {
        this.invoices.set([]);
        this.supplierBillTotalElements.set(0);
        this.supplierBillTotalPageCount.set(1);
        this.supplierBillLoading.set(false);
        this.supplierBillLoadError.set('Unable to load supplier bills. Please retry.');
      },
    });
  }

  loadPayments(force = false) {
    if (!force && this.payments().length) return;
    this.api.get<any>(`/api/supplier-payments?${this.supplierPaymentListQueryParams()}`).subscribe({
      next: res => {
        const rows = this.pageContent<any>(res);
        this.payments.set(rows);
        this.supplierPaymentTotalElements.set(this.pageTotalElements(res, rows.length));
        this.hydratePaymentEntryFromRoute();
      },
      error: () => {
        this.payments.set([]);
        this.supplierPaymentTotalElements.set(0);
      },
    });
  }

  loadReturns(force = false) {
    if (!force && this.returns().length) return;
    this.api.get<any[]>('/api/purchase-returns').subscribe({
      next: res => this.returns.set(res || []),
      error: () => this.returns.set([]),
    });
  }

  loadApSummary(force = false) {
    if (!force && this.apSummary().invoiceCount) return;
    this.api.get<any>('/api/finance/ap-summary').subscribe({
      next: res =>
        this.apSummary.set(
          res || { totalOutstanding: 0, totalOpenInvoices: 0, invoiceCount: 0, aging: [] }
        ),
      error: () =>
        this.apSummary.set({
          totalOutstanding: 0,
          totalOpenInvoices: 0,
          invoiceCount: 0,
          aging: [],
        }),
    });
  }

  private purchaseOrderListQueryParams() {
    const params = this.basePurchaseQueryParams(
      this.purchaseOrderCurrentPage(),
      this.purchaseOrderPageSize()
    );
    const status = this.purchaseOrderStatusFilter();
    if (status && status !== 'ALL') {
      params.set('status', status);
    }
    if (this.purchaseOrderDateFrom()) params.set('from', this.purchaseOrderDateFrom());
    if (this.purchaseOrderDateTo()) params.set('to', this.purchaseOrderDateTo());
    return params.toString();
  }

  private supplierBillListQueryParams() {
    const params = this.basePurchaseQueryParams(
      this.supplierBillCurrentPage(),
      this.supplierBillPageSize()
    );
    const status = this.supplierBillStatusFilter();
    if (status && status !== 'ALL' && status !== 'OVERDUE') {
      params.set('status', status);
    }
    if (this.supplierBillDateFrom()) params.set('from', this.supplierBillDateFrom());
    if (this.supplierBillDateTo()) params.set('to', this.supplierBillDateTo());
    return params.toString();
  }

  private supplierPaymentListQueryParams() {
    const params = this.basePurchaseQueryParams(1, 200);
    if (this.supplierPaymentDateFrom()) params.set('from', this.supplierPaymentDateFrom());
    if (this.supplierPaymentDateTo()) params.set('to', this.supplierPaymentDateTo());
    return params.toString();
  }

  private basePurchaseQueryParams(page: number, size: number) {
    const params = new URLSearchParams();
    params.set('page', String(Math.max(0, Number(page || 1) - 1)));
    params.set('size', String(this.pageRequestSize(size)));
    const query = this.query.trim();
    if (query) params.set('q', query);
    if (this.supplierFilterId != null) params.set('supplierId', String(this.supplierFilterId));
    return params;
  }

  private pageRequestSize(size: number) {
    const parsed = Number(size);
    if (!Number.isFinite(parsed) || parsed <= 0) return 200;
    return Math.min(Math.max(1, parsed), 200);
  }

  private pageContent<T>(response: any): T[] {
    if (Array.isArray(response)) return response;
    return Array.isArray(response?.content) ? response.content : [];
  }

  private pageTotalElements(response: any, fallback: number) {
    if (Array.isArray(response)) return fallback;
    const total = Number(response?.totalElements);
    return Number.isFinite(total) ? total : fallback;
  }

  private pageTotalPages(response: any, fallbackRows: number, size: number) {
    if (!Array.isArray(response)) {
      const totalPages = Number(response?.totalPages);
      return Math.max(1, Number.isFinite(totalPages) ? totalPages : 1);
    }
    const requestSize = this.pageRequestSize(size);
    return Math.max(1, Math.ceil(fallbackRows / requestSize));
  }

  resetRfqForm() {
    this.rfqForm = this.emptyRfqForm();
  }
  resetPoForm() {
    this.poForm = this.emptyPoForm();
  }
  resetReceiptForm() {
    this.receiptForm = this.emptyReceiptForm();
  }
  resetInvoiceForm() {
    this.invoiceForm = this.emptyInvoiceForm();
  }
  resetPaymentForm() {
    this.paymentForm = this.emptyPaymentForm();
    this.paymentInvoicePreview.set(null);
  }
  resetReturnForm() {
    this.returnForm = this.emptyReturnForm();
  }

  addRfqLine() {
    this.rfqForm.lines = [
      ...this.rfqForm.lines,
      { productId: null, quantity: 1, estimatedUnitCost: 0 },
    ];
  }
  updateRfqLine(index: number, field: string, value: any) {
    this.rfqForm.lines = this.rfqForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        return { ...line, productId: this.toNullableNumber(value) };
      }
      if (field === 'quantity' || field === 'estimatedUnitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }
  removeRfqLine(index: number) {
    this.rfqForm.lines = this.rfqForm.lines.filter((_: any, i: number) => i !== index);
  }

  addPoLine() {
    this.poForm.lines = [...this.poForm.lines, { productId: null, quantity: 1, unitCost: 0 }];
  }
  trackByPoLineIndex(index: number) {
    return index;
  }

  updatePoLine(index: number, field: string, value: any) {
    this.poForm.lines = this.poForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        const productId = this.toNullableNumber(value);
        const product = this.purchasableProducts().find(item => item.id === productId);
        return {
          ...line,
          productId,
          unitCost:
            product && (!line.unitCost || Number(line.unitCost) <= 0)
              ? Number(product.cost || 0)
              : line.unitCost,
        };
      }
      if (field === 'quantity' || field === 'unitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }
  removePoLine(index: number) {
    this.poForm.lines = this.poForm.lines.filter((_: any, i: number) => i !== index);
  }

  saveRfq(transitionAfterSave?: 'submit' | 'approve') {
    if (!this.rfqForm.storeId) {
      this.toast.error(this.t('purchases.toast.rfq_store_required'));
      return;
    }
    const payload = {
      supplierId: this.rfqForm.supplierId || null,
      storeId: this.rfqForm.storeId,
      targetDate: this.rfqForm.targetDate || null,
      requestReference: this.rfqForm.requestReference?.trim() || null,
      notes: this.rfqForm.notes?.trim() || null,
      lines: this.rfqForm.lines
        .filter((line: any) => line.productId && Number(line.quantity) > 0)
        .map((line: any) => ({
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          estimatedUnitCost: Number(line.estimatedUnitCost || 0),
        })),
    };
    if (!payload.lines.length) {
      this.toast.error(this.t('purchases.toast.rfq_line_required'));
      return;
    }
    const request = this.rfqForm.id
      ? this.api.put(`/api/purchase-rfqs/${this.rfqForm.id}`, payload)
      : this.api.post('/api/purchase-rfqs', payload);
    request.subscribe({
      next: (saved: any) => {
        const rfqId = saved?.id || this.rfqForm.id;
        if (transitionAfterSave && rfqId) {
          this.api.post(`/api/purchase-rfqs/${rfqId}/${transitionAfterSave}`, {}).subscribe({
            next: () => {
              this.toast.success(
                transitionAfterSave === 'approve'
                  ? this.t('purchases.toast.rfq_approved')
                  : this.t('purchases.toast.rfq_submitted')
              );
              this.closeDrawer();
              this.loadRfqs(true);
              this.loadDashboard(true);
            },
            error: err => {
              if (err.status !== 403)
                this.toast.error(err.error?.message || this.t('purchases.toast.rfq_failed_update'));
            },
          });
          return;
        }
        this.toast.success(
          this.rfqForm.id
            ? this.t('purchases.toast.rfq_updated')
            : this.t('purchases.toast.rfq_created')
        );
        this.closeDrawer();
        this.loadRfqs(true);
        this.loadDashboard(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.rfq_failed'));
      },
    });
  }

  editRfq(rfq: any) {
    this.rfqForm = {
      id: rfq.id,
      supplierId: rfq.supplierId,
      storeId: rfq.storeId,
      targetDate: rfq.targetDate || '',
      requestReference: rfq.requestReference || '',
      notes: rfq.notes || '',
      lines: (rfq.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.quantity,
        estimatedUnitCost: line.estimatedUnitCost,
      })),
    };
    this.openDrawer('RFQ');
  }

  transitionRfq(id: number, action: string) {
    this.api.post(`/api/purchase-rfqs/${id}/${action}`, {}).subscribe({
      next: () => {
        this.toast.success(
          action === 'submit'
            ? this.t('purchases.toast.rfq_submitted')
            : action === 'approve'
              ? this.t('purchases.toast.rfq_approved')
              : this.t('purchases.toast.rfq_updated')
        );
        this.loadRfqs(true);
        this.loadDashboard(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.rfq_failed_update'));
      },
    });
  }

  convertRfqToPo(id: number) {
    this.api.post(`/api/purchase-rfqs/${id}/convert-to-po`, {}).subscribe({
      next: () => {
        this.toast.success(this.t('purchases.toast.rfq_converted'));
        this.loadRfqs(true);
        this.loadPurchaseOrders(true);
        this.loadDashboard(true);
        this.selectTab('PO');
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.rfq_convert_failed'));
      },
    });
  }

  openRfqFromLowStock() {
    const lowStockItems = this.dashboard().lowStockItems || [];
    this.rfqForm = {
      ...this.emptyRfqForm(),
      storeId: lowStockItems[0]?.storeId || this.stores()[0]?.id || null,
      lines: lowStockItems.map((item: any) => ({
        productId: item.productId,
        quantity: Math.max(1, Number(item.lowStockThreshold || 0) - Number(item.quantity || 0) + 1),
        estimatedUnitCost: 0,
      })),
    };
    this.selectTab('RFQ');
    this.openDrawer('RFQ');
  }

  savePurchaseOrder(transitionAfterSave?: 'submit' | 'approve') {
    if (!this.poCanEdit()) {
      this.toast.error('Only draft or submitted purchase orders can be edited');
      return;
    }
    if (!this.poForm.supplierId) {
      this.toast.error(this.t('purchases.toast.po_supplier_required'));
      return;
    }
    if (!this.poForm.storeId) {
      this.toast.error(this.t('purchases.toast.po_store_required'));
      return;
    }
    const payload = {
      supplierId: this.poForm.supplierId,
      storeId: this.poForm.storeId,
      orderDeadline: this.poForm.orderDeadline || null,
      expectedArrival: this.poForm.expectedArrival || null,
      purchaseRepresentativeId: this.poForm.purchaseRepresentativeId || null,
      taxRate: Number(this.poForm.taxRate || 0),
      notes: this.poForm.notes?.trim() || null,
      lines: this.poForm.lines
        .filter((line: any) => line.productId && Number(line.quantity) > 0)
        .map((line: any) => ({
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
        })),
    };
    if (!payload.lines.length) {
      this.toast.error(this.t('purchases.toast.po_line_required'));
      return;
    }
    const request = this.poForm.id
      ? this.api.put(`/api/purchase-orders/${this.poForm.id}`, payload)
      : this.api.post('/api/purchase-orders', payload);
    request.subscribe({
      next: (saved: any) => {
        const action = transitionAfterSave || null;
        const purchaseOrderId = saved?.id || this.poForm.id;
        const complete = (message: string) => {
          this.toast.success(message);
          this.closeDrawer();
          this.loadPurchaseOrders(true);
        };
        if (action && purchaseOrderId) {
          this.api.post(`/api/purchase-orders/${purchaseOrderId}/${action}`, {}).subscribe({
            next: () =>
              complete(
                action === 'approve'
                  ? this.t('purchases.toast.po_approved')
                  : this.t('purchases.toast.po_confirmed')
              ),
            error: err => {
              if (err.status !== 403)
                this.toast.error(err.error?.message || this.t('purchases.toast.po_failed_confirm'));
            },
          });
          return;
        }
        complete(
          this.poForm.id
            ? this.t('purchases.toast.po_updated')
            : this.t('purchases.toast.po_created')
        );
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.po_failed'));
      },
    });
  }

  editPurchaseOrder(po: any) {
    if (po?.id && this.isStandalonePage() && !this.isPurchaseOrderEntryPage()) {
      this.router.navigate(['/purchases/orders', po.id, 'edit']);
      return;
    }
    this.populatePurchaseOrderForm(po);
    this.openDrawer('PO');
  }

  private populatePurchaseOrderForm(po: any) {
    this.poForm = {
      id: po.id,
      supplierId: po.supplierId,
      storeId: po.storeId,
      orderDeadline: po.orderDeadline || '',
      expectedArrival: po.expectedArrival || '',
      purchaseRepresentativeId: po.purchaseRepresentativeId || null,
      status: po.status || 'DRAFT',
      notes: po.notes || '',
      taxRate: po.taxRate || 0,
      lines: (po.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
      })),
    };
    this.poEditorTab.set('LINES');
    this.loadPoActivities(po.id);
    this.loadPoAttachments(po.id);
  }

  transitionPurchaseOrder(id: number, action: string) {
    this.purchaseOrderMenuId.set(null);
    this.api.post(`/api/purchase-orders/${id}/${action}`, {}).subscribe({
      next: () => {
        const actionLabel =
          action === 'submit'
            ? this.t('purchases.toast.rfq_submitted')
            : action === 'approve'
              ? this.t('purchases.toast.po_approved')
              : action === 'close'
                ? this.t('purchases.po.action.close')
                : action === 'cancel'
                  ? this.t('purchases.po.action.cancel')
                  : action === 'send'
                    ? this.t('purchases.po.action.send_email')
                    : action;
        this.toast.success(`${this.t('purchases.toast.po_action_prefix')} ${actionLabel}`);
        this.loadPurchaseOrders(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.po_failed_update'));
      },
    });
  }

  currentPurchaseOrder() {
    return this.poForm.id
      ? this.purchaseOrders().find(po => po.id === this.poForm.id) || null
      : null;
  }

  loadPoActivities(id: number) {
    this.api.get<any[]>(`/api/purchasing/activities/PO/${id}`).subscribe({
      next: res => this.poActivities.set(res || []),
      error: () => this.poActivities.set([]),
    });
  }

  loadPoAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=PO&documentId=${id}`).subscribe({
      next: res => this.poAttachments.set(res || []),
      error: () => this.poAttachments.set([]),
    });
  }

  uploadPoAttachment(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    if (!this.poForm.id) {
      this.toast.error(this.t('purchases.toast.po_attachment_save_first'));
      input!.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: upload => {
        this.api
          .post<any>('/api/purchase-attachments', {
            documentType: 'PO',
            documentId: this.poForm.id,
            fileName: file.name,
            fileUrl: upload.url,
            contentType: file.type || null,
          })
          .subscribe({
            next: () => {
              this.toast.success(this.t('purchases.toast.po_attachment_uploaded'));
              this.loadPoAttachments(this.poForm.id);
              this.loadPoActivities(this.poForm.id);
              this.loadPurchaseOrders(true);
              input!.value = '';
            },
            error: err => {
              input!.value = '';
              if (err.status !== 403)
                this.toast.error(err.error?.message || this.t('purchases.toast.attachment_failed'));
            },
          });
      },
      error: err => {
        input!.value = '';
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.upload_failed'));
      },
    });
  }

  rfqDocumentNumber() {
    if (!this.rfqForm.id) return 'RFQ Draft';
    return `RFQ${String(this.rfqForm.id).padStart(5, '0')}`;
  }

  rfqStatus() {
    return this.rfqForm.id
      ? this.rfqs().find(rfq => rfq.id === this.rfqForm.id)?.status || 'DRAFT'
      : 'DRAFT';
  }

  rfqConfirmLabel() {
    return this.rfqStatus() === 'SUBMITTED'
      ? this.t('purchases.rfq.form.confirm_approve')
      : this.t('purchases.rfq.form.confirm_submit');
  }

  rfqConfirmAction(): 'submit' | 'approve' {
    return this.rfqStatus() === 'SUBMITTED' ? 'approve' : 'submit';
  }

  rfqSelectedSupplier() {
    return this.suppliers().find(supplier => supplier.id === this.rfqForm.supplierId) || null;
  }

  rfqTotal() {
    return this.rfqForm.lines.reduce(
      (sum: number, line: any) =>
        sum + this.toNumber(line.quantity) * this.toNumber(line.estimatedUnitCost),
      0
    );
  }

  rfqLastCost(productId: number | null) {
    const product = this.purchasableProducts().find(item => item.id === productId);
    return Number(product?.cost || 0);
  }

  rfqApprovalHeadline() {
    return this.rfqStatus() === 'APPROVED'
      ? this.t('purchases.rfq.form.approval_approved')
      : this.rfqStatus() === 'SUBMITTED'
        ? this.t('purchases.rfq.form.approval_submitted')
        : this.t('purchases.rfq.form.approval_draft');
  }

  rfqApprovalMessage() {
    return this.rfqStatus() === 'APPROVED'
      ? this.t('purchases.rfq.form.approval_msg_approved')
      : this.rfqStatus() === 'SUBMITTED'
        ? this.t('purchases.rfq.form.approval_msg_submitted')
        : this.t('purchases.rfq.form.approval_msg_draft');
  }

  poDocumentNumber() {
    if (!this.poForm.id) return this.t('purchases.po.form.document_title');
    return `${this.t('purchases.po.form.document_title')} #${this.poForm.id}`;
  }

  poDocumentStatus() {
    return this.currentPurchaseOrder()?.status || this.poForm.status || 'DRAFT';
  }

  canEditPurchaseOrder(po: any) {
    return ['DRAFT', 'SUBMITTED'].includes(String(po?.status || 'DRAFT').toUpperCase());
  }

  canSubmitPurchaseOrder(po: any) {
    return String(po?.status || '').toUpperCase() === 'DRAFT';
  }

  canApprovePurchaseOrder(po: any) {
    return String(po?.status || '').toUpperCase() === 'SUBMITTED';
  }

  canSendPurchaseOrder(po: any) {
    return ['SUBMITTED', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(
      String(po?.status || '').toUpperCase()
    );
  }

  canClosePurchaseOrder(po: any) {
    return ['RECEIVED', 'PARTIALLY_RECEIVED'].includes(String(po?.status || '').toUpperCase());
  }

  canCancelPurchaseOrder(po: any) {
    return !['CANCELLED', 'CLOSED', 'RECEIVED', 'PARTIALLY_RECEIVED'].includes(
      String(po?.status || '').toUpperCase()
    );
  }

  canCopyPurchaseOrderToBill(po: any) {
    return Boolean(
      po?.id &&
      ['APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'].includes(
        String(po?.status || '').toUpperCase()
      )
    );
  }

  poCanEdit() {
    return (
      !this.poForm.id ||
      this.canEditPurchaseOrder(this.currentPurchaseOrder() || { status: this.poDocumentStatus() })
    );
  }

  poConfirmLabel() {
    const status = this.poDocumentStatus();
    return status === 'SUBMITTED'
      ? this.t('purchases.po.form.confirm_approve')
      : this.t('purchases.po.form.confirm_order');
  }

  poConfirmAction(): 'submit' | 'approve' {
    return this.poDocumentStatus() === 'SUBMITTED' ? 'approve' : 'submit';
  }

  poStatusHelpText() {
    switch (String(this.poDocumentStatus() || '').toUpperCase()) {
      case 'DRAFT':
        return this.t('purchases.po.status_help.draft');
      case 'SUBMITTED':
        return this.t('purchases.po.status_help.submitted');
      case 'APPROVED':
        return this.t('purchases.po.status_help.approved');
      case 'PARTIALLY_RECEIVED':
        return this.t('purchases.po.status_help.partial');
      case 'RECEIVED':
        return this.t('purchases.po.status_help.received');
      case 'CLOSED':
        return this.t('purchases.po.status_help.closed');
      case 'CANCELLED':
        return this.t('purchases.po.status_help.cancelled');
      default:
        return '';
    }
  }

  poSelectedSupplier() {
    return this.suppliers().find(supplier => supplier.id === this.poForm.supplierId) || null;
  }

  poSelectedStore() {
    return this.stores().find(store => store.id === this.poForm.storeId) || null;
  }

  poSupplierAddress() {
    const supplier = this.poSelectedSupplier();
    if (!supplier) return '';
    return [supplier.name, supplier.address, supplier.phone, supplier.email]
      .filter(Boolean)
      .join('\n');
  }

  poShippingAddress() {
    const store = this.poSelectedStore();
    if (!store) return '';
    return [store.name, store.address, store.phone].filter(Boolean).join('\n');
  }

  poSelectedRepresentative() {
    return this.users().find(user => user.id === this.poForm.purchaseRepresentativeId) || null;
  }

  poCanSend() {
    return Boolean(
      this.poForm.id &&
      this.poSelectedSupplier()?.email &&
      ['SUBMITTED', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(this.poDocumentStatus())
    );
  }

  poApprovalHeadline() {
    return this.poDocumentStatus() === 'APPROVED'
      ? this.t('purchases.po.form.approval_approved')
      : this.poDocumentStatus() === 'SUBMITTED'
        ? this.t('purchases.po.form.approval_submitted')
        : this.poDocumentStatus() === 'PARTIALLY_RECEIVED'
          ? this.t('purchases.po.form.approval_partial')
          : this.poDocumentStatus() === 'RECEIVED'
            ? this.t('purchases.po.form.approval_received')
            : this.poDocumentStatus() === 'CLOSED'
              ? this.t('purchases.po.form.approval_closed')
              : this.t('purchases.po.form.approval_draft');
  }

  poApprovalMessage() {
    return this.poDocumentStatus() === 'APPROVED'
      ? this.t('purchases.po.form.approval_msg_approved')
      : this.poDocumentStatus() === 'SUBMITTED'
        ? this.t('purchases.po.form.approval_msg_submitted')
        : this.poDocumentStatus() === 'PARTIALLY_RECEIVED'
          ? this.t('purchases.po.form.approval_msg_partial')
          : this.poDocumentStatus() === 'RECEIVED'
            ? this.t('purchases.po.form.approval_msg_received')
            : this.poDocumentStatus() === 'CLOSED'
              ? this.t('purchases.po.form.approval_msg_closed')
              : this.t('purchases.po.form.approval_msg_draft');
  }

  sendPurchaseOrderEmail() {
    if (!this.poForm.id) {
      this.toast.error(this.t('purchases.toast.po_email_save_first'));
      return;
    }
    this.api.post(`/api/purchase-orders/${this.poForm.id}/send`, {}).subscribe({
      next: () => {
        this.toast.success(this.t('purchases.toast.po_email_queued'));
        this.loadPurchaseOrders(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.po_email_failed'));
      },
    });
  }

  poLineUnit(productId: number | null) {
    const product = this.purchasableProducts().find(item => item.id === productId);
    return product?.purchaseUnitCode || 'EACH';
  }

  poLineProductName(productId: number | null) {
    if (!productId) return '';
    return this.productName(Number(productId));
  }

  clearPoLines() {
    this.poForm.lines = [];
  }

  poLineSubtotal(line: any) {
    return this.toNumber(line.quantity) * this.toNumber(line.unitCost);
  }

  poSubtotal() {
    return this.poForm.lines.reduce((sum: number, line: any) => sum + this.poLineSubtotal(line), 0);
  }

  poTaxAmount() {
    return this.poSubtotal() * (this.toNumber(this.poForm.taxRate) / 100);
  }

  poTotal() {
    return this.poSubtotal() + this.poTaxAmount();
  }

  prepareInvoiceFromPurchaseOrder() {
    if (!this.poForm.id) {
      this.toast.error('Save the purchase order before copying it to a bill.');
      return;
    }
    this.openPurchaseOrderBill({ id: this.poForm.id });
  }

  openPurchaseOrderBill(po: any) {
    if (!po?.id) return;
    this.purchaseOrderMenuId.set(null);
    this.router.navigate(['/purchases/bills/new'], {
      queryParams: { purchaseOrderId: po.id },
    });
  }

  printPurchaseOrder() {
    window.print();
  }

  prepareReceipt(po: any) {
    this.receiptForm = {
      id: null,
      purchaseOrderId: po.id,
      notes: '',
      lines: (po.lines || [])
        .filter((line: any) => Number(line.quantity) - Number(line.receivedQuantity || 0) > 0)
        .map((line: any) => ({
          purchaseOrderLineId: line.id,
          productId: line.productId,
          productNameEn: line.productNameEn,
          quantity: Number(line.quantity) - Number(line.receivedQuantity || 0),
          openQuantity: Number(line.quantity) - Number(line.receivedQuantity || 0),
          unitCost: line.unitCost,
        })),
    };
    this.selectTab('GRN');
    this.openDrawer('GRN');
  }

  markAllReceived() {
    this.receiptForm = {
      ...this.receiptForm,
      lines: (this.receiptForm.lines || []).map((line: any) => ({
        ...line,
        quantity: Number(line.openQuantity || line.quantity || 0),
      })),
    };
  }

  selectPurchaseOrderForReceipt(id: number) {
    const po = this.purchaseOrders().find(order => order.id === id);
    if (po) {
      this.receiptForm = {
        id: this.receiptForm.id || null,
        purchaseOrderId: po.id,
        notes: this.receiptForm.notes || '',
        lines: (po.lines || [])
          .filter((line: any) => Number(line.quantity) - Number(line.receivedQuantity || 0) > 0)
          .map((line: any) => ({
            purchaseOrderLineId: line.id,
            productId: line.productId,
            productNameEn: line.productNameEn,
            quantity: Number(line.quantity) - Number(line.receivedQuantity || 0),
            openQuantity: Number(line.quantity) - Number(line.receivedQuantity || 0),
            unitCost: line.unitCost,
          })),
      };
    }
  }

  updateReceiptLine(index: number, field: string, value: any) {
    this.receiptForm.lines = this.receiptForm.lines.map((line: any, i: number) =>
      i === index ? { ...line, [field]: Number(value) } : line
    );
  }

  saveGoodsReceipt() {
    if (!this.receiptForm.purchaseOrderId) {
      this.toast.error(this.t('purchases.toast.grn_po_required'));
      return;
    }
    const payload = {
      purchaseOrderId: this.receiptForm.purchaseOrderId,
      notes: this.receiptForm.notes?.trim() || null,
      lines: this.receiptForm.lines
        .filter((line: any) => Number(line.quantity) > 0)
        .map((line: any) => ({
          purchaseOrderLineId: Number(line.purchaseOrderLineId),
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
        })),
    };
    if (!payload.lines.length) {
      this.toast.error(this.t('purchases.toast.grn_line_required'));
      return;
    }
    this.api.post('/api/goods-receipts', payload).subscribe({
      next: () => {
        this.toast.success(this.t('purchases.toast.grn_posted'));
        this.closeDrawer();
        this.loadPurchaseOrders(true);
        this.loadReceipts(true);
        this.loadApSummary(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.grn_failed'));
      },
    });
  }

  addInvoiceLine() {
    this.invoiceForm.lines = [
      ...this.invoiceForm.lines,
      { productId: null, quantity: 1, unitCost: 0 },
    ];
  }
  clearInvoiceLines() {
    this.invoiceForm.lines = [];
  }
  updateInvoiceLine(index: number, field: string, value: any) {
    this.invoiceForm.lines = this.invoiceForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        const productId = this.toNullableNumber(value);
        const product = this.purchasableProducts().find(item => item.id === productId);
        return {
          ...line,
          productId,
          unitCost:
            product && (!line.unitCost || Number(line.unitCost) <= 0)
              ? Number(product.cost || 0)
              : line.unitCost,
        };
      }
      if (field === 'quantity' || field === 'unitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }
  removeInvoiceLine(index: number) {
    this.invoiceForm.lines = this.invoiceForm.lines.filter((_: any, i: number) => i !== index);
  }

  saveSupplierInvoice(postAction: 'close' | 'stay' | 'payment' = 'close') {
    if (!this.invoiceForm.supplierId) {
      this.toast.error(this.t('purchases.toast.invoice_supplier_required'));
      return;
    }
    if (
      !this.invoiceForm.storeId &&
      !this.invoiceForm.purchaseOrderId &&
      !this.invoiceForm.goodsReceiptId
    ) {
      this.toast.error('Store is required for direct supplier bills');
      return;
    }
    const editingExistingInvoice = Boolean(this.invoiceForm.id);
    const payload = {
      supplierId: this.invoiceForm.supplierId,
      purchaseOrderId: this.invoiceForm.purchaseOrderId || null,
      goodsReceiptId: this.invoiceForm.goodsReceiptId || null,
      storeId: this.invoiceForm.storeId || null,
      invoiceNumber: this.invoiceForm.invoiceNumber?.trim(),
      invoiceDate: this.invoiceForm.invoiceDate,
      dueDate: this.invoiceForm.dueDate || null,
      taxAmount: Number(this.invoiceForm.taxAmount || 0),
      notes: this.invoiceForm.notes?.trim() || null,
      lines: this.invoiceForm.lines
        .filter((line: any) => line.productId && Number(line.quantity) > 0)
        .map((line: any) => ({
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
        })),
    };
    if (!payload.invoiceNumber) {
      this.toast.error(this.t('purchases.toast.invoice_number_required'));
      return;
    }
    if (!payload.invoiceDate) {
      this.toast.error(this.t('purchases.toast.invoice_date_required'));
      return;
    }
    if (!payload.lines.length) {
      this.toast.error(this.t('purchases.toast.invoice_line_required'));
      return;
    }
    const request = editingExistingInvoice
      ? this.api.put(`/api/supplier-invoices/${this.invoiceForm.id}`, payload)
      : this.api.post('/api/supplier-invoices', payload);
    request.subscribe({
      next: (saved: any) => {
        this.toast.success(
          editingExistingInvoice
            ? this.t('purchases.toast.invoice_updated')
            : this.t('purchases.toast.invoice_created')
        );
        this.loadInvoices(true);
        this.loadApSummary(true);
        if (saved?.id) {
          this.invoiceForm.id = saved.id;
          this.loadInvoiceAttachments(saved.id);
          this.loadInvoiceMatchWarnings(saved.id);
        }
        this.paymentInvoicePreview.set(saved || null);
        if (postAction === 'payment' && saved) {
          this.preparePayment(saved);
          return;
        }
        if (postAction === 'close' && !editingExistingInvoice) {
          this.closeDrawer();
        }
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.invoice_failed'));
      },
    });
  }

  editInvoice(invoice: any) {
    if (invoice?.id) {
      this.router.navigate(['/purchases/bills', invoice.id, 'edit']);
      return;
    }
    this.invoiceForm = {
      id: invoice.id,
      supplierId: invoice.supplierId,
      purchaseOrderId: invoice.purchaseOrderId || null,
      goodsReceiptId: invoice.goodsReceiptId || null,
      storeId: invoice.storeId || null,
      invoiceNumber: invoice.invoiceNumber || '',
      invoiceDate: invoice.invoiceDate || '',
      dueDate: invoice.dueDate || '',
      taxAmount: invoice.taxAmount || 0,
      notes: invoice.notes || '',
      lines: (invoice.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
      })),
    };
    this.paymentInvoicePreview.set(invoice);
    this.invoiceEditorTab.set('ITEMS');
    this.loadInvoiceAttachments(invoice.id);
    this.loadInvoiceMatchWarnings(invoice.id);
    this.openDrawer('INVOICE');
  }

  preparePayment(invoice: any) {
    this.supplierBillActionMenuId.set(null);
    if (invoice?.id) {
      this.router.navigate(['/purchases/payments/new'], {
        queryParams: { supplierInvoiceId: invoice.id },
      });
      return;
    }
    this.paymentInvoicePreview.set(invoice);
    this.paymentForm = {
      id: null,
      supplierInvoiceId: invoice.id,
      amount: invoice.outstandingAmount || 0,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'Cash',
      reference: '',
      notes: '',
    };
    this.selectTab('PAYMENT');
    this.openDrawer('PAYMENT');
  }

  toggleSupplierBillMenu(invoiceId: number, event: MouseEvent) {
    event.stopPropagation();
    this.supplierBillActionMenuId.set(
      this.supplierBillActionMenuId() === invoiceId ? null : invoiceId
    );
  }

  voidSupplierBill(invoice: any) {
    this.supplierBillActionMenuId.set(null);
    if (
      !window.confirm(
        `Void supplier bill ${this.supplierBillNumber(invoice)}? This reverses direct bill stock when possible.`
      )
    )
      return;
    this.api.post(`/api/supplier-invoices/${invoice.id}/void`, {}).subscribe({
      next: () => {
        this.toast.success('Supplier bill voided');
        this.loadInvoices(true);
        this.loadPayments(true);
        this.loadApSummary(true);
        this.loadDashboard(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || 'Supplier bill could not be voided');
      },
    });
  }

  deleteSupplierBill(invoice: any) {
    this.supplierBillActionMenuId.set(null);
    if (
      !window.confirm(
        `Delete supplier bill ${this.supplierBillNumber(invoice)}? This cannot be undone.`
      )
    )
      return;
    this.api.delete(`/api/supplier-invoices/${invoice.id}`).subscribe({
      next: () => {
        this.toast.success('Supplier bill deleted');
        this.loadInvoices(true);
        this.loadPayments(true);
        this.loadApSummary(true);
        this.loadDashboard(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || 'Supplier bill could not be deleted');
      },
    });
  }

  selectInvoiceForPayment(invoiceId: number | null) {
    this.paymentForm.supplierInvoiceId = invoiceId;
    const invoice = this.invoices().find(row => row.id === invoiceId) || null;
    this.paymentInvoicePreview.set(invoice);
    if (invoice && (!this.paymentForm.amount || this.toNumber(this.paymentForm.amount) <= 0)) {
      this.paymentForm.amount = this.toNumber(invoice.outstandingAmount);
    }
  }

  invoiceSelectedSupplier() {
    return this.suppliers().find(supplier => supplier.id === this.invoiceForm.supplierId) || null;
  }

  ensureInvoiceDefaults() {
    if (!this.invoiceForm.invoiceDate) {
      const today = new Date();
      this.invoiceForm.invoiceDate = today.toISOString().slice(0, 10);
    }
    if (!this.invoiceForm.dueDate && this.invoiceForm.invoiceDate) {
      const due = new Date(`${this.invoiceForm.invoiceDate}T00:00:00`);
      due.setDate(due.getDate() + 30);
      this.invoiceForm.dueDate = due.toISOString().slice(0, 10);
    }
    if (!this.invoiceForm.lines.length) {
      this.addInvoiceLine();
    }
  }

  invoiceDocumentNumber() {
    return this.invoiceForm.invoiceNumber?.trim() || 'Draft Invoice';
  }

  invoiceLineProductName(productId: number | null) {
    const product = this.purchasableProducts().find(item => item.id === Number(productId));
    return product?.nameEn || product?.nameKm || '';
  }

  invoiceLineUnit(productId: number | null) {
    const product = this.purchasableProducts().find(item => item.id === productId);
    return product?.purchaseUnitCode || 'EACH';
  }

  invoiceLineAmount(line: any) {
    return this.toNumber(line.quantity) * this.toNumber(line.unitCost);
  }

  invoiceSubtotal() {
    return this.invoiceForm.lines.reduce(
      (sum: number, line: any) => sum + this.invoiceLineAmount(line),
      0
    );
  }

  invoiceTaxAmount() {
    return this.toNumber(this.invoiceForm.taxAmount);
  }

  invoiceTotal() {
    return this.invoiceSubtotal() + this.invoiceTaxAmount();
  }

  money(value: number | string | null | undefined) {
    const amount = Number(value || 0);
    return `${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  invoicePaidAmount() {
    return this.paymentInvoicePreview()?.paidAmount
      ? this.toNumber(this.paymentInvoicePreview()?.paidAmount)
      : 0;
  }

  invoiceRemainingAmount() {
    const preview = this.paymentInvoicePreview();
    if (preview) {
      return this.toNumber(preview.outstandingAmount);
    }
    return this.invoiceTotal() - this.invoicePaidAmount();
  }

  invoiceMatchWarnings() {
    if (this.invoiceForm.id) {
      return this.invoiceSavedWarnings();
    }
    const warnings: string[] = [];
    const receipt = this.receipts().find(row => row.id === this.invoiceForm.goodsReceiptId);
    const purchaseOrder = this.purchaseOrders().find(
      row => row.id === this.invoiceForm.purchaseOrderId
    );

    if (!this.invoiceForm.purchaseOrderId && !this.invoiceForm.goodsReceiptId) {
      warnings.push('This direct supplier bill will receive stock immediately when you submit it.');
    }
    if (this.invoiceForm.purchaseOrderId && !this.invoiceForm.goodsReceiptId) {
      warnings.push(
        'This bill is linked to a purchase order and will receive the billed stock without waiting for a goods receipt.'
      );
    }
    if (
      purchaseOrder &&
      !['PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'].includes(
        String(purchaseOrder.status || '').toUpperCase()
      )
    ) {
      warnings.push('The linked purchase order is not yet received, so this bill may be early.');
    }

    if (receipt) {
      const receiptQtyByProduct = new Map<number, number>();
      for (const line of receipt.lines || []) {
        receiptQtyByProduct.set(
          Number(line.productId),
          Number(line.receivedQuantity || line.quantity || 0)
        );
      }
      for (const line of this.invoiceForm.lines || []) {
        const productId = Number(line.productId || 0);
        if (!productId) continue;
        const receivedQty = receiptQtyByProduct.get(productId);
        if (receivedQty == null) {
          warnings.push(
            `${this.productName(productId)} is billed but not found on the linked receipt.`
          );
          continue;
        }
        if (this.toNumber(line.quantity) > receivedQty) {
          warnings.push(`${this.productName(productId)} is billed above the received quantity.`);
        }
      }
      for (const line of receipt.lines || []) {
        const billedLine = (this.invoiceForm.lines || []).find(
          (candidate: any) => Number(candidate.productId) === Number(line.productId)
        );
        if (!billedLine) {
          warnings.push(`${line.productNameEn} is on the receipt but not yet billed.`);
        }
      }
    }
    return warnings;
  }

  loadInvoiceAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=BILL&documentId=${id}`).subscribe({
      next: res => this.invoiceAttachments.set(res || []),
      error: () => this.invoiceAttachments.set([]),
    });
  }

  loadInvoiceMatchWarnings(id: number) {
    this.api.post<any>(`/api/supplier-invoices/${id}/match-check`, {}).subscribe({
      next: res => this.invoiceSavedWarnings.set(res?.warnings || []),
      error: () => this.invoiceSavedWarnings.set([]),
    });
  }

  uploadInvoiceAttachment(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    if (!this.invoiceForm.id) {
      this.toast.error(this.t('purchases.toast.invoice_attachment_save_first'));
      input!.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: upload => {
        this.api
          .post<any>('/api/purchase-attachments', {
            documentType: 'BILL',
            documentId: this.invoiceForm.id,
            fileName: file.name,
            fileUrl: upload.url,
            contentType: file.type || null,
          })
          .subscribe({
            next: () => {
              this.toast.success(this.t('purchases.toast.attachment_uploaded_invoice'));
              this.loadInvoiceAttachments(this.invoiceForm.id);
              input!.value = '';
            },
            error: err => {
              input!.value = '';
              if (err.status !== 403)
                this.toast.error(err.error?.message || this.t('purchases.toast.attachment_failed'));
            },
          });
      },
      error: err => {
        input!.value = '';
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.upload_failed'));
      },
    });
  }

  uploadReceiptAttachment(event: Event) {
    this.uploadPurchaseAttachment(
      event,
      'GRN',
      this.receiptForm.id,
      () => this.loadReceiptAttachments(this.receiptForm.id),
      this.t('purchases.toast.attachment_uploaded_grn'),
      this.t('purchases.toast.attachment_failed')
    );
  }

  uploadPaymentAttachment(event: Event) {
    this.uploadPurchaseAttachment(
      event,
      'PAYMENT',
      this.paymentForm.id,
      () => this.loadPaymentAttachments(this.paymentForm.id),
      this.t('purchases.toast.attachment_uploaded_payment'),
      this.t('purchases.toast.attachment_failed')
    );
  }

  uploadReturnAttachment(event: Event) {
    this.uploadPurchaseAttachment(
      event,
      'RETURN',
      this.returnForm.id,
      () => this.loadReturnAttachments(this.returnForm.id),
      this.t('purchases.toast.attachment_uploaded_return'),
      this.t('purchases.toast.attachment_failed')
    );
  }

  private uploadPurchaseAttachment(
    event: Event,
    documentType: string,
    documentId: number | null,
    reload: () => void,
    successMessage: string,
    failureMessage: string
  ) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    if (!documentId) {
      this.toast.error(this.t('purchases.toast.save_first'));
      input!.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: upload => {
        this.api
          .post<any>('/api/purchase-attachments', {
            documentType,
            documentId,
            fileName: file.name,
            fileUrl: upload.url,
            contentType: file.type || null,
          })
          .subscribe({
            next: () => {
              this.toast.success(successMessage);
              reload();
              input!.value = '';
            },
            error: err => {
              input!.value = '';
              if (err.status !== 403) this.toast.error(err.error?.message || failureMessage);
            },
          });
      },
      error: err => {
        input!.value = '';
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.upload_failed'));
      },
    });
  }

  productName(productId: number) {
    return (
      this.purchasableProducts().find(item => item.id === productId)?.nameEn ||
      this.inventoryProducts().find(item => item.id === productId)?.nameEn ||
      `Product #${productId}`
    );
  }

  paymentPreviewSupplierName() {
    return (
      this.paymentInvoicePreview()?.supplierName ||
      this.linkedInvoiceSupplierName(this.paymentForm.supplierInvoiceId) ||
      '—'
    );
  }

  paymentPreviewInvoiceDate() {
    return this.paymentInvoicePreview()?.invoiceDate || null;
  }

  payInvoiceBalance() {
    const preview = this.paymentInvoicePreview();
    if (preview) {
      this.paymentForm.amount = this.toNumber(preview.outstandingAmount);
    }
  }

  jumpToDocument(targetTab: PurchasingTab, query: string, supplierId?: number | null) {
    this.query = query;
    this.supplierFilterId = supplierId ?? null;
    this.selectTab(targetTab);
  }

  jumpToLinkedSource(invoice: any) {
    if (invoice.goodsReceiptId) {
      this.jumpToDocument('GRN', `GRN #${invoice.goodsReceiptId}`, invoice.supplierId);
      return;
    }
    if (invoice.purchaseOrderId) {
      this.jumpToDocument('PO', `PO #${invoice.purchaseOrderId}`, invoice.supplierId);
    }
  }

  jumpToInvoicePayment(invoiceId: number) {
    const invoice = this.invoiceById().get(invoiceId);
    this.jumpToDocument(
      'INVOICE',
      invoice?.invoiceNumber ? String(invoice.invoiceNumber) : `Invoice #${invoiceId}`,
      invoice?.supplierId
    );
  }

  jumpToReturnSource(purchaseReturn: any) {
    if (purchaseReturn.goodsReceiptId) {
      this.jumpToDocument(
        'GRN',
        `GRN #${purchaseReturn.goodsReceiptId}`,
        purchaseReturn.supplierId
      );
      return;
    }
    if (purchaseReturn.supplierInvoiceId) {
      this.jumpToDocument(
        'INVOICE',
        `Invoice #${purchaseReturn.supplierInvoiceId}`,
        purchaseReturn.supplierId
      );
    }
  }

  linkedInvoiceSupplierName(invoiceId: number) {
    return this.invoiceById().get(invoiceId)?.supplierName || '';
  }

  private toNumber(value: any) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private toNullableNumber(value: any) {
    if (value === '' || value === null || value === undefined) {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private seedPaymentEntryFromRoute() {
    if (!this.isPaymentEntryPage()) return;
    this.drawerType.set('PAYMENT');
    const supplierInvoiceId = this.toNullableNumber(
      this.route.snapshot.queryParamMap.get('supplierInvoiceId') ||
        this.route.snapshot.queryParamMap.get('invoiceId')
    );
    const paymentId = this.toNullableNumber(this.route.snapshot.paramMap.get('id'));
    if (
      !paymentId &&
      supplierInvoiceId &&
      this.paymentForm.supplierInvoiceId !== supplierInvoiceId
    ) {
      this.paymentForm = {
        ...this.emptyPaymentForm(),
        supplierInvoiceId,
        paymentDate: new Date().toISOString().slice(0, 10),
        paymentMethod: 'Cash',
      };
    }
  }

  private hydratePaymentEntryFromRoute() {
    if (!this.isPaymentEntryPage()) return;
    this.drawerType.set('PAYMENT');
    const paymentId = this.toNullableNumber(this.route.snapshot.paramMap.get('id'));
    if (paymentId) {
      const payment = this.payments().find(row => Number(row.id) === paymentId);
      if (payment && this.paymentForm.id !== payment.id) {
        this.populatePaymentForm(payment);
      }
      if (!payment && this.loadingSupplierPaymentId !== paymentId) {
        this.loadingSupplierPaymentId = paymentId;
        this.api.get<any>(`/api/supplier-payments/${paymentId}`).subscribe({
          next: res => {
            this.loadingSupplierPaymentId = null;
            if (!res) return;
            this.payments.update(rows =>
              rows.some(row => Number(row.id) === paymentId) ? rows : [res, ...rows]
            );
            this.populatePaymentForm(res);
          },
          error: () => {
            this.loadingSupplierPaymentId = null;
          },
        });
      }
      return;
    }
    const supplierInvoiceId = this.toNullableNumber(
      this.route.snapshot.queryParamMap.get('supplierInvoiceId') ||
        this.route.snapshot.queryParamMap.get('invoiceId')
    );
    if (supplierInvoiceId) {
      this.selectInvoiceForPayment(supplierInvoiceId);
    }
  }

  private hydratePurchaseOrderEntryFromRoute() {
    if (!this.isPurchaseOrderEntryPage()) return;
    this.drawerType.set('PO');
    const purchaseOrderId = this.toNullableNumber(this.route.snapshot.paramMap.get('id'));
    if (!purchaseOrderId) {
      const supplierId = this.toNullableNumber(this.route.snapshot.queryParamMap.get('supplierId'));
      if (supplierId && this.poForm.supplierId !== supplierId) {
        this.poForm = { ...this.poForm, supplierId };
      }
      if (!this.poForm.storeId && this.stores().length) {
        this.poForm = { ...this.poForm, storeId: this.stores()[0].id };
      }
      return;
    }
    const purchaseOrder = this.purchaseOrders().find(row => Number(row.id) === purchaseOrderId);
    if (purchaseOrder && this.poForm.id !== purchaseOrder.id) {
      this.populatePurchaseOrderForm(purchaseOrder);
    }
    if (!purchaseOrder && this.loadingPurchaseOrderId !== purchaseOrderId) {
      this.loadingPurchaseOrderId = purchaseOrderId;
      this.api.get<any>(`/api/purchase-orders/${purchaseOrderId}`).subscribe({
        next: res => {
          this.loadingPurchaseOrderId = null;
          if (!res) return;
          this.purchaseOrders.update(rows =>
            rows.some(row => Number(row.id) === purchaseOrderId) ? rows : [res, ...rows]
          );
          this.populatePurchaseOrderForm(res);
        },
        error: () => {
          this.loadingPurchaseOrderId = null;
        },
      });
    }
  }

  private populatePaymentForm(payment: any) {
    this.paymentForm = {
      id: payment.id,
      supplierInvoiceId: payment.supplierInvoiceId,
      amount: payment.amount,
      paymentDate: payment.paidAt
        ? this.dateOnly(payment.paidAt)
        : new Date().toISOString().slice(0, 10),
      paymentMethod: payment.paymentMethod || 'Cash',
      reference: payment.reference || '',
      notes: payment.notes || '',
    };
    this.paymentInvoicePreview.set(
      this.invoices().find(invoice => invoice.id === payment.supplierInvoiceId) || null
    );
    if (payment.id) {
      this.loadPaymentAttachments(payment.id);
    }
  }

  saveSupplierPayment(postAction: 'close' | 'stay' = 'close') {
    if (!this.paymentForm.supplierInvoiceId) {
      this.toast.error(this.t('purchases.toast.payment_invoice_required'));
      return;
    }
    if (Number(this.paymentForm.amount || 0) <= 0) {
      this.toast.error(this.t('purchases.toast.payment_amount_required'));
      return;
    }
    const payload = {
      supplierInvoiceId: this.paymentForm.supplierInvoiceId,
      amount: Number(this.paymentForm.amount || 0),
      paidAt: this.paymentForm.paymentDate
        ? new Date(`${this.paymentForm.paymentDate}T00:00:00`).toISOString()
        : null,
      reference: this.paymentForm.reference || null,
      paymentMethod: this.paymentForm.paymentMethod || null,
      notes: this.paymentForm.notes || null,
    };
    const request = this.paymentForm.id
      ? this.api.put(`/api/supplier-payments/${this.paymentForm.id}`, payload)
      : this.api.post('/api/supplier-payments', payload);
    request.subscribe({
      next: (saved: any) => {
        this.toast.success(this.t('purchases.toast.payment_recorded'));
        this.paymentForm = {
          ...this.paymentForm,
          id: saved?.id || this.paymentForm.id,
          supplierInvoiceId: saved?.supplierInvoiceId || this.paymentForm.supplierInvoiceId,
          amount: saved?.amount ?? this.paymentForm.amount,
          paymentDate: saved?.paidAt ? this.dateOnly(saved.paidAt) : this.paymentForm.paymentDate,
          paymentMethod: saved?.paymentMethod || this.paymentForm.paymentMethod,
          reference: saved?.reference || this.paymentForm.reference,
          notes: saved?.notes || this.paymentForm.notes,
        };
        if (postAction === 'close') {
          this.closeDrawer();
        }
        this.loadInvoices(true);
        this.loadPayments(true);
        this.loadApSummary(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.payment_failed'));
      },
    });
  }

  openReceipt(receipt: any) {
    this.receiptForm = {
      id: receipt.id,
      purchaseOrderId: receipt.purchaseOrderId,
      notes: receipt.notes || '',
      lines: (receipt.lines || []).map((line: any) => ({
        purchaseOrderLineId: line.purchaseOrderLineId || line.id,
        productId: line.productId,
        productNameEn: line.productNameEn,
        quantity: line.receivedQuantity || line.quantity,
        openQuantity: 0,
        unitCost: line.unitCost,
      })),
    };
    this.loadReceiptAttachments(receipt.id);
    this.selectTab('GRN');
    this.openDrawer('GRN');
  }

  openPayment(payment: any) {
    if (payment?.id && this.isStandalonePage() && !this.isPaymentEntryPage()) {
      this.router.navigate(['/purchases/payments', payment.id, 'edit']);
      return;
    }
    this.populatePaymentForm(payment);
    this.selectTab('PAYMENT');
    this.openDrawer('PAYMENT');
  }

  openReturn(purchaseReturn: any) {
    this.returnForm = {
      id: purchaseReturn.id,
      supplierId: purchaseReturn.supplierId,
      goodsReceiptId: purchaseReturn.goodsReceiptId || null,
      supplierInvoiceId: purchaseReturn.supplierInvoiceId || null,
      returnDate: purchaseReturn.returnDate || new Date().toISOString().slice(0, 10),
      notes: purchaseReturn.notes || '',
      lines: (purchaseReturn.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
      })),
    };
    this.loadReturnAttachments(purchaseReturn.id);
    this.selectTab('RETURN');
    this.openDrawer('RETURN');
  }

  receiptReadonly() {
    return Boolean(this.receiptForm.id);
  }

  paymentReadonly() {
    return false;
  }

  printSupplierPayment() {
    const preview = this.paymentInvoicePreview();
    const rows = [
      [
        'Payment #',
        this.paymentForm.id ? `PMT-${String(this.paymentForm.id).padStart(5, '0')}` : 'Draft',
      ],
      ['Supplier', this.paymentPreviewSupplierName()],
      ['Bill', preview?.invoiceNumber || '—'],
      ['Payment date', this.displayBillDate(this.paymentForm.paymentDate)],
      ['Method', this.paymentForm.paymentMethod || '—'],
      ['Reference', this.paymentForm.reference || '—'],
      ['Amount', this.billMoney(this.paymentForm.amount || 0)],
    ];
    const html = `
      <html><head><title>Supplier Payment</title>
      <style>
        body{font-family:Arial,'Noto Sans Khmer',sans-serif;color:#111827;margin:40px}
        h1{font-size:24px;margin:0 0 24px}
        table{border-collapse:collapse;width:100%;max-width:720px}
        td{border-bottom:1px solid #e5e7eb;padding:10px 8px;font-size:14px}
        td:first-child{color:#64748b;font-weight:700;width:180px}
        .amount{font-size:22px;font-weight:800;color:#0f766e}
      </style></head><body>
      <h1>Supplier Payment Receipt</h1>
      <table>${rows.map(([label, value]) => `<tr><td>${label}</td><td>${value}</td></tr>`).join('')}</table>
      <p class="amount">Paid: ${this.billMoney(this.paymentForm.amount || 0)}</p>
      </body></html>`;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  }

  returnReadonly() {
    return Boolean(this.returnForm.id);
  }

  loadReceiptAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=GRN&documentId=${id}`).subscribe({
      next: res => this.receiptAttachments.set(res || []),
      error: () => this.receiptAttachments.set([]),
    });
  }

  loadPaymentAttachments(id: number) {
    this.api
      .get<any[]>(`/api/purchase-attachments?documentType=PAYMENT&documentId=${id}`)
      .subscribe({
        next: res => this.paymentAttachments.set(res || []),
        error: () => this.paymentAttachments.set([]),
      });
  }

  loadReturnAttachments(id: number) {
    this.api
      .get<any[]>(`/api/purchase-attachments?documentType=RETURN&documentId=${id}`)
      .subscribe({
        next: res => this.returnAttachments.set(res || []),
        error: () => this.returnAttachments.set([]),
      });
  }

  addReturnLine() {
    this.returnForm.lines = [
      ...this.returnForm.lines,
      { productId: null, quantity: 1, unitCost: 0 },
    ];
  }
  updateReturnLine(index: number, field: string, value: any) {
    this.returnForm.lines = this.returnForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        return { ...line, productId: this.toNullableNumber(value) };
      }
      if (field === 'quantity' || field === 'unitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }
  removeReturnLine(index: number) {
    this.returnForm.lines = this.returnForm.lines.filter((_: any, i: number) => i !== index);
  }

  savePurchaseReturn() {
    if (!this.returnForm.supplierId) {
      this.toast.error(this.t('purchases.return.error_supplier_required'));
      return;
    }
    const payload = {
      supplierId: this.returnForm.supplierId,
      goodsReceiptId: this.returnForm.goodsReceiptId || null,
      supplierInvoiceId: this.returnForm.supplierInvoiceId || null,
      returnDate: this.returnForm.returnDate,
      notes: this.returnForm.notes?.trim() || null,
      lines: this.returnForm.lines
        .filter((line: any) => line.productId && Number(line.quantity) > 0)
        .map((line: any) => ({
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
        })),
    };
    if (!payload.returnDate) {
      this.toast.error(this.t('purchases.return.error_date_required'));
      return;
    }
    if (!payload.lines.length) {
      this.toast.error(this.t('purchases.return.error_line_required'));
      return;
    }
    this.api.post('/api/purchase-returns', payload).subscribe({
      next: () => {
        this.toast.success(this.t('purchases.return.saved'));
        this.closeDrawer();
        this.loadReturns(true);
        this.loadInvoices(true);
        this.loadApSummary(true);
      },
      error: err => {
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.return.error_save'));
      },
    });
  }

  prepareInvoiceFromReceipt(receipt: any) {
    this.invoiceForm = {
      supplierId: receipt.supplierId,
      purchaseOrderId: receipt.purchaseOrderId,
      goodsReceiptId: receipt.id,
      storeId: receipt.storeId || null,
      invoiceNumber: '',
      invoiceDate: new Date().toISOString().slice(0, 10),
      taxAmount: 0,
      notes: receipt.notes || '',
      lines: (receipt.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.receivedQuantity || line.quantity,
        unitCost: line.unitCost,
      })),
    };
    this.selectTab('INVOICE');
    this.openDrawer('INVOICE');
  }

  prepareReturnFromReceipt(receipt: any) {
    this.returnForm = {
      id: null,
      supplierId: receipt.supplierId,
      goodsReceiptId: receipt.id,
      supplierInvoiceId: null,
      returnDate: new Date().toISOString().slice(0, 10),
      notes: receipt.notes || '',
      lines: (receipt.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.receivedQuantity || line.quantity,
        unitCost: line.unitCost,
      })),
    };
    this.selectTab('RETURN');
    this.openDrawer('RETURN');
  }

  prepareReturnFromInvoice(invoice: any) {
    this.returnForm = {
      id: null,
      supplierId: invoice.supplierId,
      goodsReceiptId: invoice.goodsReceiptId || null,
      supplierInvoiceId: invoice.id,
      returnDate: new Date().toISOString().slice(0, 10),
      notes: invoice.notes || '',
      lines: (invoice.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
      })),
    };
    this.selectTab('RETURN');
    this.openDrawer('RETURN');
  }

  supplierBillStatusOptions(): {
    value: 'ALL' | 'OPEN' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'VOID';
    label: string;
  }[] {
    return [
      { value: 'ALL', label: 'All Status' },
      { value: 'OPEN', label: 'Open' },
      { value: 'PARTIAL', label: 'Partially Paid' },
      { value: 'PAID', label: 'Paid' },
      { value: 'OVERDUE', label: 'Overdue' },
      { value: 'VOID', label: 'Void' },
    ];
  }

  setSupplierBillStatusFilter(value: 'ALL' | 'OPEN' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'VOID') {
    this.supplierBillStatusFilter.set(value);
    this.resetSupplierBillPage();
    this.loadInvoices(true);
  }

  setSupplierBillDate(which: 'from' | 'to', value: string) {
    if (which === 'from') {
      this.supplierBillDateFrom.set(value || '');
    } else {
      this.supplierBillDateTo.set(value || '');
    }
    this.resetSupplierBillPage();
    this.loadInvoices(true);
  }

  clearSupplierBillDates() {
    this.supplierBillDateFrom.set('');
    this.supplierBillDateTo.set('');
    this.resetSupplierBillPage();
    this.loadInvoices(true);
  }

  resetSupplierBillPage() {
    this.supplierBillCurrentPage.set(1);
  }

  onSupplierBillSearchChange() {
    this.resetSupplierBillPage();
    this.loadInvoices(true);
  }

  clearSupplierBillSearch() {
    this.query = '';
    this.resetSupplierBillPage();
    this.loadInvoices(true);
  }

  supplierBillRows() {
    const status = this.supplierBillStatusFilter();
    const from = this.supplierBillDateFrom();
    const to = this.supplierBillDateTo();
    return this.filteredInvoices().filter(invoice => {
      const normalizedStatus = String(invoice.status || '').toUpperCase();
      if (status === 'OVERDUE') {
        if (!this.isOverdue(invoice)) return false;
      } else if (status !== 'ALL' && normalizedStatus !== status) {
        return false;
      }
      const dateValue = this.dateOnly(invoice.invoiceDate);
      if (from && (!dateValue || dateValue < from)) return false;
      if (to && (!dateValue || dateValue > to)) return false;
      return true;
    });
  }

  pagedSupplierBills() {
    return this.supplierBillRows();
  }

  supplierBillTotalPages() {
    return Math.max(1, this.supplierBillTotalPageCount());
  }

  boundedSupplierBillPage() {
    return Math.min(
      Math.max(1, Number(this.supplierBillCurrentPage()) || 1),
      this.supplierBillTotalPages()
    );
  }

  goToSupplierBillPage(page: number) {
    this.supplierBillCurrentPage.set(Math.min(Math.max(1, page), this.supplierBillTotalPages()));
    this.loadInvoices(true);
  }

  setSupplierBillPageSize(value: number) {
    this.supplierBillPageSize.set(Number(value));
    this.resetSupplierBillPage();
    this.loadInvoices(true);
  }

  supplierBillPageRangeLabel() {
    const total = this.supplierBillTotalElements();
    if (!total) return '0 bills';
    const size = this.pageRequestSize(this.supplierBillPageSize());
    const page = this.boundedSupplierBillPage();
    const start = (page - 1) * size + 1;
    const end = Math.min(total, page * size);
    return `${start}-${end} of ${total} bills`;
  }

  supplierBillNumber(invoice: any) {
    return invoice.invoiceNumber || `BILL-${String(invoice.id || '').padStart(5, '0')}`;
  }

  supplierBillPaid(invoice: any) {
    return Math.max(
      0,
      this.toNumber(invoice.totalAmount) - this.toNumber(invoice.outstandingAmount)
    );
  }

  supplierBillRemaining(invoice: any) {
    return this.toNumber(invoice.outstandingAmount);
  }

  supplierBillTotalAmount() {
    return this.supplierBillRows().reduce(
      (sum, invoice) => sum + this.toNumber(invoice.totalAmount),
      0
    );
  }

  supplierBillPaidAmount() {
    return this.supplierBillRows().reduce(
      (sum, invoice) => sum + this.supplierBillPaid(invoice),
      0
    );
  }

  supplierBillOutstandingAmount() {
    return this.supplierBillRows().reduce(
      (sum, invoice) => sum + this.supplierBillRemaining(invoice),
      0
    );
  }

  supplierBillOverdueCount() {
    return this.supplierBillRows().filter(invoice => this.isOverdue(invoice)).length;
  }

  supplierBillAgeText(invoice: any) {
    if (this.supplierBillRemaining(invoice) <= 0) return 'Settled';
    const due = this.dateOnly(invoice.dueDate);
    if (!due) return 'No due date';
    const days = this.daysBetween(due, new Date().toISOString().slice(0, 10));
    if (days > 0) return `${days}d overdue`;
    if (days === 0) return 'Due today';
    return 'Current';
  }

  supplierBillAgeClass(invoice: any) {
    if (this.supplierBillRemaining(invoice) <= 0) return 'supplier-bill-age-settled';
    const due = this.dateOnly(invoice.dueDate);
    if (!due) return 'supplier-bill-age-current';
    const days = this.daysBetween(due, new Date().toISOString().slice(0, 10));
    if (days > 0) return 'supplier-bill-age-overdue';
    if (days === 0) return 'supplier-bill-age-due';
    return 'supplier-bill-age-current';
  }

  supplierBillStatusLabel(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'OPEN':
        return 'Unpaid';
      case 'PARTIAL':
        return 'Partially Paid';
      case 'PAID':
        return 'Paid';
      case 'VOID':
        return 'Void';
      default:
        return status || 'Draft';
    }
  }

  supplierBillStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'OPEN':
        return 'supplier-bill-status-unpaid';
      case 'PARTIAL':
        return 'supplier-bill-status-partial';
      case 'PAID':
        return 'supplier-bill-status-paid';
      case 'VOID':
        return 'supplier-bill-status-void';
      default:
        return 'supplier-bill-status-draft';
    }
  }

  billMoney(value: number | string | null | undefined) {
    const amount = Number(value || 0);
    return `៛ ${amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  }

  displayBillDate(value: string | null | undefined) {
    const date = this.dateOnly(value);
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    return `${day}-${month}-${year}`;
  }

  exportSupplierBills() {
    const headers = ['Vendor', 'Bill #', 'Bill Date', 'Due Date', 'Status', 'Remaining', 'Amount'];
    const rows = this.supplierBillRows().map(invoice => [
      invoice.supplierName || '',
      this.supplierBillNumber(invoice),
      this.displayBillDate(invoice.invoiceDate),
      this.displayBillDate(invoice.dueDate),
      this.supplierBillStatusLabel(invoice.status),
      this.supplierBillRemaining(invoice),
      this.toNumber(invoice.totalAmount),
    ]);
    const csv = [headers, ...rows]
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'supplier-bills.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  supplierPaymentRows() {
    const from = this.supplierPaymentDateFrom();
    const to = this.supplierPaymentDateTo();
    return this.filteredPayments().filter(payment => {
      const dateValue = this.dateOnly(payment.paidAt || payment.createdAt);
      if (from && (!dateValue || dateValue < from)) return false;
      if (to && (!dateValue || dateValue > to)) return false;
      return true;
    });
  }

  supplierPaymentTotalAmount() {
    return this.supplierPaymentRows().reduce(
      (sum, payment) => sum + this.toNumber(payment.amount),
      0
    );
  }

  supplierPaymentUniqueSupplierCount() {
    return new Set(
      this.supplierPaymentRows().map(payment => payment.supplierName || payment.supplierInvoiceId)
    ).size;
  }

  supplierPaymentRef(payment: any) {
    return payment.reference || `PAY-${String(payment.id || '').padStart(5, '0')}`;
  }

  displaySupplierPaymentDate(payment: any) {
    const date = this.dateOnly(payment.paidAt || payment.createdAt);
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    const parsed = new Date(`${year}-${month}-${day}T00:00:00`);
    return parsed.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  supplierPaymentStatusLabel(status?: string) {
    return String(status || '').toUpperCase() === 'POSTED' ? 'COMPLETED' : status || 'DRAFT';
  }

  setSupplierPaymentPreset(preset: 'today' | 'week' | 'month') {
    const today = new Date();
    const start = new Date(today);
    if (preset === 'week') {
      start.setDate(today.getDate() - 6);
    } else if (preset === 'month') {
      start.setDate(today.getDate() - 30);
    }
    this.supplierPaymentDateFrom.set(start.toISOString().slice(0, 10));
    this.supplierPaymentDateTo.set(today.toISOString().slice(0, 10));
    this.loadPayments(true);
  }

  setSupplierPaymentDate(which: 'from' | 'to', value: string) {
    if (which === 'from') {
      this.supplierPaymentDateFrom.set(value || '');
    } else {
      this.supplierPaymentDateTo.set(value || '');
    }
    this.loadPayments(true);
  }

  clearSupplierPaymentDates() {
    this.supplierPaymentDateFrom.set('');
    this.supplierPaymentDateTo.set('');
    this.loadPayments(true);
  }

  clearPaymentSearch() {
    this.query = '';
    this.loadPayments(true);
  }

  agingAmount(bucket: string) {
    const match = (this.apSummary().aging || []).find((item: any) => item.bucket === bucket);
    return Number(match?.amount || 0);
  }

  purchaseOrderStatusOptions() {
    return [
      { value: 'ALL', label: 'All statuses' },
      { value: 'OPEN', label: 'Open' },
      { value: 'RECEIVING', label: 'To Receive' },
      { value: 'DRAFT', label: 'Draft' },
      { value: 'SUBMITTED', label: 'Pending Approval' },
      { value: 'APPROVED', label: 'Approved' },
      { value: 'PARTIALLY_RECEIVED', label: 'Partially Received' },
      { value: 'RECEIVED', label: 'Received' },
      { value: 'CLOSED', label: 'Closed' },
      { value: 'CANCELLED', label: 'Cancelled' },
    ] as const;
  }

  setPurchaseOrderStatusFilter(
    value:
      | 'ALL'
      | 'OPEN'
      | 'RECEIVING'
      | 'DRAFT'
      | 'SUBMITTED'
      | 'APPROVED'
      | 'PARTIALLY_RECEIVED'
      | 'RECEIVED'
      | 'CLOSED'
      | 'CANCELLED'
  ) {
    this.purchaseOrderStatusFilter.set(value);
    this.resetPurchaseOrderPage();
    this.loadPurchaseOrders(true);
  }

  setPurchaseOrderDate(which: 'from' | 'to', value: string) {
    if (which === 'from') {
      this.purchaseOrderDateFrom.set(value || '');
    } else {
      this.purchaseOrderDateTo.set(value || '');
    }
    this.resetPurchaseOrderPage();
    this.loadPurchaseOrders(true);
  }

  clearPurchaseOrderDates() {
    this.purchaseOrderDateFrom.set('');
    this.purchaseOrderDateTo.set('');
    this.resetPurchaseOrderPage();
    this.loadPurchaseOrders(true);
  }

  resetPurchaseOrderPage() {
    this.purchaseOrderCurrentPage.set(1);
  }

  onPurchaseOrderSearchChange() {
    this.resetPurchaseOrderPage();
    this.loadPurchaseOrders(true);
  }

  clearPurchaseOrderSearch() {
    this.query = '';
    this.resetPurchaseOrderPage();
    this.loadPurchaseOrders(true);
  }

  purchaseOrderRows() {
    const status = this.purchaseOrderStatusFilter();
    const from = this.purchaseOrderDateFrom();
    const to = this.purchaseOrderDateTo();
    return this.filteredPurchaseOrders().filter(po => {
      const normalizedStatus = String(po.status || '').toUpperCase();
      if (status === 'OPEN') {
        if (!this.isPurchaseOrderOpen(po)) return false;
      } else if (status === 'RECEIVING') {
        if (!this.canReceivePurchaseOrder(po)) return false;
      } else if (status !== 'ALL' && normalizedStatus !== status) {
        return false;
      }
      const dateValue = this.dateOnly(po.orderedAt || po.createdAt || po.orderDate);
      if (from && (!dateValue || dateValue < from)) return false;
      if (to && (!dateValue || dateValue > to)) return false;
      return true;
    });
  }

  pagedPurchaseOrders() {
    return this.purchaseOrderRows();
  }

  purchaseOrderTotalPages() {
    return Math.max(1, this.purchaseOrderTotalPageCount());
  }

  boundedPurchaseOrderPage() {
    return Math.min(
      Math.max(1, Number(this.purchaseOrderCurrentPage()) || 1),
      this.purchaseOrderTotalPages()
    );
  }

  goToPurchaseOrderPage(page: number) {
    this.purchaseOrderCurrentPage.set(Math.min(Math.max(1, page), this.purchaseOrderTotalPages()));
    this.loadPurchaseOrders(true);
  }

  setPurchaseOrderPageSize(value: number) {
    this.purchaseOrderPageSize.set(Number(value));
    this.resetPurchaseOrderPage();
    this.loadPurchaseOrders(true);
  }

  purchaseOrderPageRangeLabel() {
    const total = this.purchaseOrderTotalElements();
    if (!total) return '0 orders';
    const size = this.pageRequestSize(this.purchaseOrderPageSize());
    const page = this.boundedPurchaseOrderPage();
    const start = (page - 1) * size + 1;
    const end = Math.min(total, page * size);
    return `${start}-${end} of ${total} orders`;
  }

  purchaseOrderNumber(po: any) {
    return `PO-${String(po.id || '').padStart(5, '0')}`;
  }

  purchaseOrderReference(po: any) {
    return po.referenceNumber || this.purchaseOrderNumber(po);
  }

  purchaseOrderTotalAmount() {
    return this.purchaseOrderRows().reduce((sum, po) => sum + this.toNumber(po.totalAmount), 0);
  }

  purchaseOrderOpenCount() {
    return this.purchaseOrderRows().filter(po => this.isPurchaseOrderOpen(po)).length;
  }

  purchaseOrderPendingReceiptCount() {
    return this.purchaseOrderRows().filter(po => this.canReceivePurchaseOrder(po)).length;
  }

  purchaseOrderClosedCount() {
    return this.purchaseOrderRows().filter(po =>
      ['RECEIVED', 'CLOSED'].includes(String(po.status || '').toUpperCase())
    ).length;
  }

  isPurchaseOrderOpen(po: any) {
    return !['CANCELLED', 'CLOSED', 'RECEIVED'].includes(String(po.status || '').toUpperCase());
  }

  canReceivePurchaseOrder(po: any) {
    return ['APPROVED', 'PARTIALLY_RECEIVED'].includes(String(po.status || '').toUpperCase());
  }

  purchaseOrderDueSoon(po: any) {
    if (!this.isPurchaseOrderOpen(po)) return '';
    const target = this.dateOnly(po.expectedArrival || po.orderDeadline);
    if (!target) return '';
    const days = this.daysBetween(new Date().toISOString().slice(0, 10), target);
    if (days < 0) return `${Math.abs(days)}d late`;
    if (days === 0) return 'Due today';
    if (days <= 3) return `${days}d left`;
    return '';
  }

  purchaseOrderQbStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'DRAFT':
        return 'purchase-order-status-draft';
      case 'SUBMITTED':
        return 'purchase-order-status-submitted';
      case 'APPROVED':
        return 'purchase-order-status-approved';
      case 'PARTIALLY_RECEIVED':
        return 'purchase-order-status-partial';
      case 'RECEIVED':
        return 'purchase-order-status-received';
      case 'CLOSED':
        return 'purchase-order-status-closed';
      case 'CANCELLED':
        return 'purchase-order-status-cancelled';
      default:
        return 'purchase-order-status-draft';
    }
  }

  purchaseOrderPrimaryActionLabel(po: any) {
    const status = String(po.status || '').toUpperCase();
    if (status === 'DRAFT') return this.t('purchases.po.action.edit');
    if (status === 'SUBMITTED') return this.t('purchases.po.action.approve');
    if (this.canReceivePurchaseOrder(po)) return this.t('purchases.po.action.receive');
    return this.t('purchases.po.action.view');
  }

  purchaseOrderPrimaryAction(po: any) {
    const status = String(po.status || '').toUpperCase();
    if (status === 'DRAFT') {
      this.editPurchaseOrder(po);
      return;
    }
    if (status === 'SUBMITTED') {
      this.transitionPurchaseOrder(po.id, 'approve');
      return;
    }
    if (this.canReceivePurchaseOrder(po)) {
      this.prepareReceipt(po);
      return;
    }
    this.editPurchaseOrder(po);
  }

  displayPurchaseOrderDate(value: string | null | undefined) {
    return this.displayBillDate(value);
  }

  exportPurchaseOrders() {
    const headers = [
      'Vendor',
      'PO #',
      'Reference',
      'Order Date',
      'Expected',
      'Status',
      'Lines',
      'Amount',
    ];
    const rows = this.purchaseOrderRows().map(po => [
      po.supplierName || '',
      this.purchaseOrderNumber(po),
      po.referenceNumber || '',
      this.displayPurchaseOrderDate(po.orderedAt),
      this.displayPurchaseOrderDate(po.expectedArrival || po.orderDeadline),
      this.purchaseOrderStatusLabel(po.status),
      po.lines?.length || 0,
      this.toNumber(po.totalAmount),
    ]);
    const csv = [headers, ...rows]
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'purchase-orders.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  purchaseOrderStatusLabel(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'DRAFT':
        return this.t('purchases.po.status.draft');
      case 'SUBMITTED':
        return this.t('purchases.po.status.submitted');
      case 'APPROVED':
        return this.t('purchases.po.status.approved');
      case 'PARTIALLY_RECEIVED':
        return this.t('purchases.po.status.partial');
      case 'RECEIVED':
        return this.t('purchases.po.status.received');
      case 'CLOSED':
        return this.t('purchases.po.status.closed');
      case 'CANCELLED':
        return this.t('purchases.po.status.cancelled');
      default:
        return status || this.t('purchases.po.status.draft');
    }
  }

  purchaseOrderStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'DRAFT':
        return 'pos-pill-muted';
      case 'SUBMITTED':
      case 'APPROVED':
        return 'pos-pill-warning';
      case 'PARTIALLY_RECEIVED':
        return 'bg-sky-100 text-sky-800';
      case 'RECEIVED':
      case 'CLOSED':
        return 'pos-pill-success';
      case 'CANCELLED':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  invoiceStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'OPEN':
        return 'pos-pill-warning';
      case 'PARTIAL':
        return 'bg-sky-100 text-sky-800';
      case 'PAID':
        return 'pos-pill-success';
      default:
        return 'pos-pill-muted';
    }
  }

  isOverdue(invoice: { dueDate?: string | null; status?: string }): boolean {
    if (!invoice.dueDate || invoice.status === 'PAID' || invoice.status === 'VOID') return false;
    return new Date(invoice.dueDate) < new Date();
  }

  returnStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'PENDING':
        return 'pos-pill-warning';
      case 'APPROVED':
        return 'pos-pill-success';
      case 'CANCELLED':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  returnStatusLabel(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'PENDING':
        return this.t('purchases.return.status_pending');
      case 'APPROVED':
        return this.t('purchases.return.status_approved');
      case 'CANCELLED':
        return this.t('purchases.return.status_cancelled');
      default:
        return status || '—';
    }
  }

  private defaultDateFrom() {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().slice(0, 10);
  }

  private dateOnly(value: string | null | undefined) {
    if (!value) return '';
    return String(value).slice(0, 10);
  }

  private daysBetween(fromDate: string, toDate: string) {
    const from = new Date(`${fromDate}T00:00:00`).getTime();
    const to = new Date(`${toDate}T00:00:00`).getTime();
    if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
    return Math.floor((to - from) / 86400000);
  }

  private filterDocuments(rows: any[], fields: string[], lineFields: string[] = []) {
    const query = this.query.trim().toLowerCase();
    return rows.filter(row => {
      if (this.supplierFilterId != null && Number(row.supplierId) !== Number(this.supplierFilterId))
        return false;
      if (!query) return true;
      const fieldMatch = fields.some(field =>
        String(row?.[field] ?? '')
          .toLowerCase()
          .includes(query)
      );
      const lineMatch =
        Array.isArray(row?.lines) &&
        row.lines.some((line: any) =>
          lineFields.some(field =>
            String(line?.[field] ?? '')
              .toLowerCase()
              .includes(query)
          )
        );
      return fieldMatch || lineMatch;
    });
  }
}
