import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { Product } from '../../pos/models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SearchSelectComponent, SearchSelectOption } from '../../shared/components/search-select/search-select.component';

type PurchasingTab = 'RFQ' | 'PO' | 'GRN' | 'INVOICE' | 'PAYMENT' | 'RETURN';

@Component({
  selector: 'app-purchases-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, NgClass, RouterLink, IconComponent, SearchSelectComponent, DecimalPipe, DatePipe],
  template: `
    <div class="pos-page animate-slideUp">

      <!-- Header + tabs + search -->
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="local_shipping" size="1.2rem" ariaHidden="true"></app-icon> {{ t('purchases.label') }}</div>
            <div class="pos-heading">{{ t('purchases.title') }}</div>
            <div class="pos-subtitle">{{ t('purchases.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ purchaseOrders().length }} {{ t('purchases.po_short') }}</div>
            <button class="pos-secondary-button" (click)="loadAll()"><app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.refresh') }}</button>
          </div>
        </div>
        <div class="workspace-switch mt-4">
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'RFQ'" (click)="selectTab('RFQ')">{{ t('purchases.tabs.rfq') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'PO'" (click)="selectTab('PO')">{{ t('purchases.tabs.po') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'GRN'" (click)="selectTab('GRN')">{{ t('purchases.tabs.grn') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'INVOICE'" (click)="selectTab('INVOICE')">{{ t('purchases.tabs.invoice') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'PAYMENT'" (click)="selectTab('PAYMENT')">{{ t('purchases.tabs.payment') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'RETURN'" (click)="selectTab('RETURN')">{{ t('purchases.tabs.return') }}</button>
        </div>
        <div class="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px_auto]">
          <input class="pos-input" [(ngModel)]="query" [placeholder]="t('purchases.search_placeholder')" />
          <app-search-select
            [(ngModel)]="supplierFilterId"
            [options]="supplierFilterOptions()"
            [placeholder]="t('purchases.all_suppliers')"
            [emptyMessage]="t('purchases.no_suppliers')"
            [searchPlaceholder]="t('purchases.search_supplier')" />
          <button class="pos-secondary-button" (click)="clearFilters()">{{ t('purchases.clear_filters') }}</button>
        </div>
      </div>

      <div class="grid gap-4 md:grid-cols-5">
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.dashboard.open_rfqs') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ dashboard().openRfqs || 0 }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.dashboard.needs_follow_up') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.dashboard.pending_approvals') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ dashboard().pendingApprovals || 0 }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.dashboard.rfqs_pos_awaiting') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.dashboard.pending_receipts') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ dashboard().pendingReceipts || 0 }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.dashboard.with_approved_docs') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.dashboard.unpaid_bills') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ dashboard().unpaidVendorBills || 0 }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.dashboard.vendor_bills_to_settle') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.dashboard.overdue_ap') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ dashboard().overdueAp | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.dashboard.amount_past_bill_date') }}</div>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">{{ t('purchases.queues.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('purchases.queues.subtitle') }}</div>
            </div>
          </div>
          <div class="mt-4 grid gap-3">
            <button *ngFor="let queue of dashboard().queues || []" class="queue-card" (click)="selectTab(queue.actionTab)">
              <div>
                <div class="font-semibold text-slate-900">{{ queue.label }}</div>
                <div class="text-xs text-slate-500">{{ t('purchases.queues.open_lane') }} {{ queue.actionTab }}</div>
              </div>
              <div class="queue-card-count">{{ queue.count }}</div>
            </button>
          </div>
        </div>
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">{{ t('purchases.low_stock.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('purchases.low_stock.subtitle') }}</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="openRfqFromLowStock()">{{ t('purchases.low_stock.create_rfq') }}</button>
          </div>
          <div class="mt-4 grid gap-3">
            <div *ngFor="let item of dashboard().lowStockItems || []" class="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="font-semibold text-slate-900">{{ item.productNameEn }}</div>
                  <div class="text-xs text-slate-500">{{ item.storeName }}<span *ngIf="item.stockUnitCode"> • {{ item.stockUnitCode }}</span></div>
                </div>
                <div class="text-right text-sm">
                  <div class="font-semibold text-rose-700">{{ item.quantity | number:'1.2-2' }}</div>
                  <div class="text-xs text-slate-400">{{ t('purchases.low_stock.threshold') }} {{ item.lowStockThreshold | number:'1.2-2' }}</div>
                </div>
              </div>
            </div>
            <div *ngIf="!(dashboard().lowStockItems || []).length" class="text-sm text-slate-400">{{ t('purchases.low_stock.empty') }}</div>
          </div>
        </div>
      </div>

      <!-- AP summary cards -->
      <div class="grid gap-4 md:grid-cols-4">
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.ap_outstanding') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ apSummary().totalOutstanding | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">{{ apSummary().invoiceCount }} {{ t('purchases.open_invoices') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.open_invoice_value') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ apSummary().totalOpenInvoices | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.supplier_bill_total') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.ap.current') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ agingAmount('Current') | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.ap.not_yet_overdue') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('purchases.ap.61_days') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ agingAmount('61+ days') | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">{{ t('purchases.ap.oldest_payable') }}</div>
        </div>
      </div>

      <!-- ── RFQ TABLE ── -->
      <div class="pos-section" *ngIf="tab() === 'RFQ'">
        <div class="section-head">
          <div>
            <div class="pos-label">{{ t('purchases.rfq.label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('purchases.rfq.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ filteredRfqs().length }} {{ t('purchases.rfq.count') }}</div>
            <button class="pos-button" (click)="openDrawer('RFQ')"><app-icon name="add" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.rfq.new') }}</button>
          </div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.rfq.table.num') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.rfq.table.supplier') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.rfq.table.status') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.rfq.table.target') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.rfq.table.total') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.rfq.table.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let rfq of filteredRfqs()" class="align-middle hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">RFQ&nbsp;#{{ rfq.id }}</td>
                <td class="px-4 py-3 text-slate-700">{{ rfq.supplierName || t('purchases.rfq.unassigned_supplier') }}</td>
                <td class="px-4 py-3"><span class="pos-pill" [ngClass]="purchaseOrderStatusClass(rfq.status)">{{ rfq.status }}</span></td>
                <td class="px-4 py-3 text-slate-500">{{ rfq.targetDate || t('purchases.rfq.no_target_date') }}</td>
                <td class="px-4 py-3 text-right font-medium text-slate-900">{{ rfq.totalAmount | number:'1.2-2' }}</td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="editRfq(rfq)" *ngIf="rfq.status === 'DRAFT' || rfq.status === 'SUBMITTED'">{{ t('purchases.rfq.action.edit') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="transitionRfq(rfq.id, 'submit')" *ngIf="rfq.status === 'DRAFT'">{{ t('purchases.rfq.action.submit') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="transitionRfq(rfq.id, 'approve')" *ngIf="rfq.status === 'SUBMITTED'">{{ t('purchases.rfq.action.approve') }}</button>
                    <button class="pos-button min-h-0 px-3 py-1.5 text-xs" (click)="convertRfqToPo(rfq.id)" *ngIf="rfq.status === 'APPROVED'">{{ t('purchases.rfq.action.convert_to_po') }}</button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredRfqs().length">
                <td colspan="6" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('purchases.rfq.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── PURCHASE ORDERS TABLE ── -->
      <div class="pos-section" *ngIf="tab() === 'PO'">
        <div class="section-head">
          <div>
            <div class="pos-label">{{ t('purchases.po.label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('purchases.po.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ filteredPurchaseOrders().length }} {{ t('purchases.po.count') }}</div>
            <button class="pos-button" (click)="openDrawer('PO')"><app-icon name="add" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.po.new') }}</button>
          </div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.po.table.num') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.po.table.ref') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.po.table.supplier') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.po.table.status') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.po.table.lines') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.po.table.total') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.po.table.date') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.po.table.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let po of filteredPurchaseOrders()" class="align-middle hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">PO&nbsp;#{{ po.id }}</td>
                <td class="px-4 py-3 font-mono text-xs text-slate-500">{{ po.referenceNumber || '—' }}</td>
                <td class="px-4 py-3">
                  <a class="font-semibold text-emerald-700 hover:text-emerald-800" [routerLink]="['/suppliers', po.supplierId]">{{ po.supplierName }}</a>
                </td>
                <td class="px-4 py-3">
                  <span class="pos-pill" [ngClass]="purchaseOrderStatusClass(po.status)">{{ purchaseOrderStatusLabel(po.status) }}</span>
                </td>
                <td class="px-4 py-3 text-slate-500">{{ po.lines?.length || 0 }} {{ t('purchases.po.lines_count') }}</td>
                <td class="px-4 py-3 text-right font-medium text-slate-900">{{ po.totalAmount | number:'1.2-2' }}</td>
                <td class="px-4 py-3 text-slate-500">{{ po.orderedAt | date:'mediumDate' }}</td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="editPurchaseOrder(po)" *ngIf="po.status === 'DRAFT'">{{ t('purchases.po.action.edit') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="prepareReceipt(po)" *ngIf="po.status !== 'CANCELLED' && po.status !== 'CLOSED' && po.status !== 'RECEIVED'">{{ t('purchases.po.action.receive') }}</button>
                    <div class="relative">
                      <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs purchase-more-trigger" [attr.data-po-id]="po.id" (click)="togglePurchaseOrderMenu(po.id)">
                        <app-icon name="more_vert" size="1rem" ariaHidden="true"></app-icon>
                      </button>
                      <div *ngIf="purchaseOrderMenuId() === po.id" class="purchase-action-menu">
                        <button class="purchase-action-menu-item" (click)="transitionPurchaseOrder(po.id, 'submit')" *ngIf="po.status === 'DRAFT'">{{ t('purchases.po.action.mark_pending') }}</button>
                        <button class="purchase-action-menu-item" (click)="transitionPurchaseOrder(po.id, 'approve')" *ngIf="po.status === 'SUBMITTED'">{{ t('purchases.po.action.approve') }}</button>
                        <button class="purchase-action-menu-item" (click)="transitionPurchaseOrder(po.id, 'send')" *ngIf="po.supplierEmail && (po.status === 'SUBMITTED' || po.status === 'APPROVED' || po.status === 'PARTIALLY_RECEIVED' || po.status === 'RECEIVED')">{{ t('purchases.po.action.send_email') }}</button>
                        <button class="purchase-action-menu-item" (click)="transitionPurchaseOrder(po.id, 'close')" *ngIf="po.status === 'RECEIVED' || po.status === 'PARTIALLY_RECEIVED'">{{ t('purchases.po.action.close') }}</button>
                        <button class="purchase-action-menu-item purchase-action-menu-item-danger" (click)="transitionPurchaseOrder(po.id, 'cancel')" *ngIf="po.status !== 'CANCELLED' && po.status !== 'CLOSED' && po.status !== 'RECEIVED'">{{ t('purchases.po.action.cancel') }}</button>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredPurchaseOrders().length">
                <td colspan="8" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('purchases.po.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── GOODS RECEIPTS TABLE ── -->
      <div class="pos-section" *ngIf="tab() === 'GRN'">
        <div class="section-head">
          <div>
            <div class="pos-label">{{ t('purchases.grn.label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('purchases.grn.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ filteredReceipts().length }} {{ t('purchases.grn.count') }}</div>
            <button class="pos-button" (click)="openDrawer('GRN')"><app-icon name="add" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.grn.new') }}</button>
          </div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.grn.table.num') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.grn.table.ref') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.grn.table.po_ref') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.grn.table.supplier') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.grn.table.store') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.grn.table.total') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.grn.table.received') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.grn.table.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let receipt of filteredReceipts()" class="align-middle hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">GRN&nbsp;#{{ receipt.id }}</td>
                <td class="px-4 py-3 font-mono text-xs text-slate-500">{{ receipt.referenceNumber || '—' }}</td>
                <td class="px-4 py-3 font-mono text-xs text-slate-500">{{ receipt.poReferenceNumber || ('PO\u00a0#' + receipt.purchaseOrderId) }}</td>
                <td class="px-4 py-3">
                  <a class="font-semibold text-emerald-700 hover:text-emerald-800" [routerLink]="['/suppliers', receipt.supplierId]">{{ receipt.supplierName }}</a>
                </td>
                <td class="px-4 py-3 text-slate-500">{{ receipt.storeName }}</td>
                <td class="px-4 py-3 text-right font-medium text-slate-900">{{ receipt.totalAmount | number:'1.2-2' }}</td>
                <td class="px-4 py-3 text-slate-500">{{ receipt.receivedAt | date:'mediumDate' }}</td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="openReceipt(receipt)">{{ t('purchases.grn.action.open') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="jumpToDocument('PO', 'PO #' + receipt.purchaseOrderId, receipt.supplierId)">{{ t('purchases.grn.action.source_po') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="prepareInvoiceFromReceipt(receipt)">{{ t('purchases.grn.action.invoice') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="prepareReturnFromReceipt(receipt)">{{ t('purchases.grn.action.return') }}</button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredReceipts().length">
                <td colspan="8" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('purchases.grn.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── SUPPLIER INVOICES TABLE ── -->
      <div class="pos-section" *ngIf="tab() === 'INVOICE'">
        <div class="section-head">
          <div>
            <div class="pos-label">{{ t('purchases.invoice.label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('purchases.invoice.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ filteredInvoices().length }} {{ t('purchases.invoice.count') }}</div>
            <button class="pos-button" (click)="openDrawer('INVOICE')"><app-icon name="add" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.invoice.new') }}</button>
          </div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.invoice.table.num') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.invoice.table.invoice_no') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.invoice.table.supplier') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.invoice.table.status') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.invoice.table.total') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.invoice.table.outstanding') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.invoice.table.invoice_date') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.invoice.table.due_date') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.invoice.table.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let invoice of filteredInvoices()" class="align-middle hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">INV&nbsp;#{{ invoice.id }}</td>
                <td class="px-4 py-3 font-medium text-slate-900">{{ invoice.invoiceNumber }}</td>
                <td class="px-4 py-3">
                  <a class="font-semibold text-emerald-700 hover:text-emerald-800" [routerLink]="['/suppliers', invoice.supplierId]">{{ invoice.supplierName }}</a>
                </td>
                <td class="px-4 py-3">
                  <span class="pos-pill" [ngClass]="invoiceStatusClass(invoice.status)">{{ invoice.status }}</span>
                </td>
                <td class="px-4 py-3 text-right font-medium text-slate-900">{{ invoice.totalAmount | number:'1.2-2' }}</td>
                <td class="px-4 py-3 text-right" [ngClass]="Number(invoice.outstandingAmount) > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'">{{ invoice.outstandingAmount | number:'1.2-2' }}</td>
                <td class="px-4 py-3 text-slate-500">{{ invoice.invoiceDate | date:'mediumDate' }}</td>
                <td class="px-4 py-3 text-sm" [ngClass]="isOverdue(invoice) ? 'font-semibold text-rose-700' : 'text-slate-500'">
                  {{ invoice.dueDate ? (invoice.dueDate | date:'mediumDate') : '—' }}
                  <span *ngIf="isOverdue(invoice)" class="ml-1 rounded-full bg-rose-100 px-1.5 py-0.5 text-xs text-rose-700">{{ t('purchases.invoice.overdue') }}</span>
                </td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="editInvoice(invoice)">{{ t('purchases.invoice.action.open') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="jumpToLinkedSource(invoice)">{{ t('purchases.invoice.action.source') }}</button>
                    <a class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" [routerLink]="['/finance']" [queryParams]="{ tab: 'AP' }">{{ t('purchases.invoice.action.ap') }}</a>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="preparePayment(invoice)" *ngIf="Number(invoice.outstandingAmount) > 0">{{ t('purchases.invoice.action.pay') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="prepareReturnFromInvoice(invoice)">{{ t('purchases.invoice.action.return') }}</button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredInvoices().length">
                <td colspan="9" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('purchases.invoice.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── PAYMENTS TABLE ── -->
      <div class="pos-section" *ngIf="tab() === 'PAYMENT'">
        <div class="section-head">
          <div>
            <div class="pos-label">{{ t('purchases.payment.label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('purchases.payment.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ filteredPayments().length }} {{ t('purchases.payment.count') }}</div>
            <button class="pos-button" (click)="openDrawer('PAYMENT')"><app-icon name="add" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.payment.new') }}</button>
          </div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.num') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.invoice_no') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.supplier') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.payment.table.amount') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.reference') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.method') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.status') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.payment.table.paid') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.payment.table.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let payment of filteredPayments()" class="align-middle hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">PMT&nbsp;#{{ payment.id }}</td>
                <td class="px-4 py-3 font-medium text-slate-900">{{ payment.invoiceNumber }}</td>
                <td class="px-4 py-3 text-slate-600">{{ payment.supplierName || '—' }}</td>
                <td class="px-4 py-3 text-right font-semibold text-slate-900">{{ payment.amount | number:'1.2-2' }}</td>
                <td class="px-4 py-3 text-slate-500">{{ payment.reference || '—' }}</td>
                <td class="px-4 py-3 text-slate-500">{{ payment.paymentMethod || '—' }}</td>
                <td class="px-4 py-3">
                  <span class="pos-pill pos-pill-success">{{ payment.status }}</span>
                </td>
                <td class="px-4 py-3 text-slate-500">{{ payment.paidAt | date:'mediumDate' }}</td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="openPayment(payment)">{{ t('purchases.payment.action.open') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="jumpToInvoicePayment(payment.supplierInvoiceId)">{{ t('purchases.payment.action.invoice') }}</button>
                    <a class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" [routerLink]="['/finance']" [queryParams]="{ tab: 'AP' }">{{ t('purchases.payment.action.ap') }}</a>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredPayments().length">
                <td colspan="9" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('purchases.payment.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── PURCHASE RETURNS TABLE ── -->
      <div class="pos-section" *ngIf="tab() === 'RETURN'">
        <div class="section-head">
          <div>
            <div class="pos-label">{{ t('purchases.return.label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('purchases.return.title') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ filteredReturns().length }} {{ t('purchases.return.items') }}</div>
            <button class="pos-button" (click)="openDrawer('RETURN')"><app-icon name="add" size="1rem" ariaHidden="true"></app-icon> {{ t('purchases.return.new') }}</button>
          </div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">#</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.common.supplier') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.return.return_date') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.common.total') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.common.status') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('purchases.return.source') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('purchases.common.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let purchaseReturn of filteredReturns()" class="align-middle hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">RET&nbsp;#{{ purchaseReturn.id }}</td>
                <td class="px-4 py-3">
                  <a class="font-semibold text-emerald-700 hover:text-emerald-800" [routerLink]="['/suppliers', purchaseReturn.supplierId]">{{ purchaseReturn.supplierName }}</a>
                </td>
                <td class="px-4 py-3 text-slate-500">{{ purchaseReturn.returnDate | date:'mediumDate' }}</td>
                <td class="px-4 py-3 text-right font-medium text-slate-900">{{ purchaseReturn.totalAmount | number:'1.2-2' }}</td>
                <td class="px-4 py-3">
                  <span class="pos-pill" [ngClass]="returnStatusClass(purchaseReturn.status)">{{ returnStatusLabel(purchaseReturn.status) }}</span>
                </td>
                <td class="px-4 py-3 text-[11px] text-slate-500">
                  <span *ngIf="purchaseReturn.goodsReceiptId">GRN #{{ purchaseReturn.goodsReceiptId }}</span>
                  <span *ngIf="purchaseReturn.goodsReceiptId && purchaseReturn.supplierInvoiceId"> · </span>
                  <span *ngIf="purchaseReturn.supplierInvoiceId">INV #{{ purchaseReturn.supplierInvoiceId }}</span>
                  <span *ngIf="!purchaseReturn.goodsReceiptId && !purchaseReturn.supplierInvoiceId">—</span>
                </td>
                <td class="px-4 py-3">
                  <div class="flex justify-end">
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="openReturn(purchaseReturn)">{{ t('purchases.return.open') }}</button>
                    <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs" (click)="jumpToReturnSource(purchaseReturn)">{{ t('purchases.return.source') }}</button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredReturns().length">
                <td colspan="7" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('purchases.return.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ── INLINE EDITOR ── -->
      <section *ngIf="drawerType() !== null" class="pos-section purchase-editor-shell">

        <!-- RFQ FORM -->
        <ng-container *ngIf="drawerType() === 'RFQ'">
          <div class="purchase-editor-header">
            <div>
              <div class="pos-label">{{ t('purchases.rfq.form.label') }}</div>
              <div class="text-2xl font-semibold text-slate-900">{{ rfqDocumentNumber() }}</div>
              <div class="text-sm text-slate-500">{{ t('purchases.rfq.form.subtitle') }}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="saveRfq()">{{ t('purchases.rfq.form.save') }}</button>
              <button class="pos-button min-h-0 px-3 py-2" (click)="saveRfq(rfqConfirmAction())">{{ rfqConfirmLabel() }}</button>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">{{ t('purchases.rfq.form.close') }}</button>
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
                      [searchPlaceholder]="t('purchases.rfq.form.search_supplier')" />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.rfq.form.store') }}</label>
                    <app-search-select
                      [(ngModel)]="rfqForm.storeId"
                      [options]="storeOptions()"
                      [placeholder]="t('purchases.rfq.form.select_store')"
                      emptyMessage="No stores found."
                      [searchPlaceholder]="t('purchases.rfq.form.search_store')" />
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
                <div class="drawer-section-title">{{ t('purchases.rfq.form.summary_title') }}</div>
                <div class="purchase-summary-grid">
                  <div class="purchase-summary-row">
                    <span>{{ t('purchases.rfq.form.estimated_total') }}</span>
                    <strong>{{ rfqTotal() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>{{ t('purchases.rfq.form.status') }}</span>
                    <strong>{{ rfqStatus() }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>{{ t('purchases.rfq.form.supplier_label') }}</span>
                    <strong>{{ rfqSelectedSupplier()?.name || t('purchases.rfq.form.not_chosen') }}</strong>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" style="grid-column: 1 / -1;">
                <div class="rounded-2xl border px-4 py-3"
                  [ngClass]="rfqStatus() === 'APPROVED'
                    ? 'border-emerald-200 bg-emerald-50'
                    : rfqStatus() === 'SUBMITTED'
                      ? 'border-amber-200 bg-amber-50'
                      : 'border-slate-200 bg-slate-50'">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div class="text-sm font-semibold text-slate-900">{{ rfqApprovalHeadline() }}</div>
                      <div class="text-xs text-slate-600">{{ rfqApprovalMessage() }}</div>
                    </div>
                    <span class="pos-pill" [ngClass]="purchaseOrderStatusClass(rfqStatus())">{{ rfqStatus() }}</span>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-lines" style="grid-column: 1 / -1;">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">{{ t('purchases.rfq.form.lines_title') }}</div>
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addRfqLine()">{{ t('purchases.rfq.form.add_line') }}</button>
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
                  <div *ngFor="let line of rfqForm.lines; let i = index" class="purchase-line-table purchase-line-table-row">
                    <app-search-select
                      [ngModel]="line.productId"
                      (ngModelChange)="updateRfqLine(i, 'productId', $event)"
                      [options]="purchasableProductOptions()"
                      [placeholder]="t('purchases.rfq.form.select_product')"
                      [emptyMessage]="purchasableProductEmptyMessage()"
                      [searchPlaceholder]="t('purchases.rfq.form.search_product')" />
                    <div class="purchase-readonly-inline">{{ poLineUnit(line.productId) }}</div>
                    <input class="pos-input" type="number" [ngModel]="line.quantity" (ngModelChange)="updateRfqLine(i, 'quantity', $event)" />
                    <input class="pos-input" type="number" [ngModel]="line.estimatedUnitCost" (ngModelChange)="updateRfqLine(i, 'estimatedUnitCost', $event)" />
                    <div class="purchase-readonly-inline font-semibold">{{ rfqLastCost(line.productId) | number:'1.2-2' }}</div>
                    <button class="pos-secondary-button" (click)="removeRfqLine(i)"><app-icon name="close" size="1rem" ariaHidden="true"></app-icon></button>
                  </div>
                  <div *ngIf="!rfqForm.lines.length" class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">{{ t('purchases.rfq.form.empty_lines') }}</div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" style="grid-column: 1 / -1;">
                <div class="drawer-section-title">{{ t('purchases.rfq.form.notes') }}</div>
                <textarea class="pos-input min-h-[120px]" [(ngModel)]="rfqForm.notes" [placeholder]="t('purchases.rfq.form.notes_placeholder')"></textarea>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- PO FORM -->
        <ng-container *ngIf="drawerType() === 'PO'">
          <div class="purchase-editor-header">
            <div>
              <div class="pos-label">{{ t('purchases.po.form.label') }}</div>
              <div class="flex flex-wrap items-center gap-3">
                <div class="text-2xl font-semibold text-slate-900">{{ poDocumentNumber() }}</div>
                <span class="pos-pill" [ngClass]="purchaseOrderStatusClass(poDocumentStatus())">{{ t('purchases.po.form.status_prefix') }} {{ purchaseOrderStatusLabel(poDocumentStatus()) }}</span>
              </div>
              <div class="text-sm text-slate-500">{{ t('purchases.po.form.subtitle') }}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="savePurchaseOrder()">{{ t('purchases.po.form.save') }}</button>
              <button class="pos-button min-h-0 px-3 py-2" (click)="savePurchaseOrder(poConfirmAction())">{{ poConfirmLabel() }}</button>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="sendPurchaseOrderEmail()" [disabled]="!poCanSend()">{{ t('purchases.po.form.send_email') }}</button>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">{{ t('purchases.po.form.close') }}</button>
            </div>
          </div>
          <div class="purchase-editor-body">
            <div class="purchase-editor-grid purchase-editor-grid-po">
              <div class="drawer-section purchase-document-card">
                <div class="drawer-section-title">{{ t('purchases.po.form.header') }}</div>
                <div class="grid gap-4 md:grid-cols-2">
                  <div class="md:col-span-2">
                    <div class="flex items-center justify-between gap-3 mb-2">
                      <label class="pos-label !mb-0">{{ t('purchases.po.form.vendor') }}</label>
                      <a class="text-xs font-semibold text-emerald-700 hover:text-emerald-800" routerLink="/suppliers">{{ t('purchases.po.form.manage_suppliers') }}</a>
                    </div>
                    <app-search-select
                      [(ngModel)]="poForm.supplierId"
                      [options]="supplierOptions()"
                      placeholder="Select vendor"
                      emptyMessage="No suppliers found."
                      searchPlaceholder="Search supplier" />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.receiving_store') }}</label>
                    <app-search-select
                      [(ngModel)]="poForm.storeId"
                      [options]="storeOptions()"
                      placeholder="Select store"
                      emptyMessage="No stores found."
                      searchPlaceholder="Search store" />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.order_deadline') }}</label>
                    <input class="pos-input" type="date" [(ngModel)]="poForm.orderDeadline" />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.expected_arrival') }}</label>
                    <input class="pos-input" type="date" [(ngModel)]="poForm.expectedArrival" />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.purchase_rep') }}</label>
                    <app-search-select
                      [(ngModel)]="poForm.purchaseRepresentativeId"
                      [options]="userOptions()"
                      placeholder="Assign representative"
                      emptyMessage="No staff found."
                      searchPlaceholder="Search staff" />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.tax_rate') }}</label>
                    <input class="pos-input" type="number" [(ngModel)]="poForm.taxRate" />
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-summary">
                <div class="drawer-section-title">{{ t('purchases.po.form.summary_title') }}</div>
                <div class="purchase-summary-grid">
                  <div class="purchase-summary-row">
                    <span>{{ t('purchases.po.form.untaxed') }}</span>
                    <strong>{{ poSubtotal() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>{{ t('purchases.po.form.taxes') }}</span>
                    <strong>{{ poTaxAmount() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-divider"></div>
                  <div class="purchase-summary-row purchase-summary-row-total">
                    <span>{{ t('purchases.po.form.total') }}</span>
                    <strong>{{ poTotal() | number:'1.2-2' }}</strong>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" style="grid-column: 1 / -1;">
                <div class="rounded-2xl border px-4 py-3"
                  [ngClass]="poDocumentStatus() === 'APPROVED' || poDocumentStatus() === 'RECEIVED' || poDocumentStatus() === 'PARTIALLY_RECEIVED' || poDocumentStatus() === 'CLOSED'
                    ? 'border-emerald-200 bg-emerald-50'
                    : poDocumentStatus() === 'SUBMITTED'
                      ? 'border-amber-200 bg-amber-50'
                      : 'border-slate-200 bg-slate-50'">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div class="text-sm font-semibold text-slate-900">{{ poApprovalHeadline() }}</div>
                      <div class="text-xs text-slate-600">{{ poApprovalMessage() }}</div>
                    </div>
                    <span class="pos-pill" [ngClass]="purchaseOrderStatusClass(poDocumentStatus())">{{ purchaseOrderStatusLabel(poDocumentStatus()) }}</span>
                  </div>
                </div>
              </div>

              <div class="purchase-document-tabs">
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="poEditorTab() === 'LINES'" (click)="poEditorTab.set('LINES')">{{ t('purchases.po.form.tab_lines') }}</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="poEditorTab() === 'INFO'" (click)="poEditorTab.set('INFO')">{{ t('purchases.po.form.tab_info') }}</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="poEditorTab() === 'NOTES'" (click)="poEditorTab.set('NOTES')">{{ t('purchases.po.form.tab_notes') }}</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="poEditorTab() === 'ATTACHMENTS'" (click)="poEditorTab.set('ATTACHMENTS')" *ngIf="poForm.id">{{ t('purchases.po.form.tab_attachments') }}</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="poEditorTab() === 'ACTIVITY'" (click)="poEditorTab.set('ACTIVITY')" *ngIf="poForm.id">{{ t('purchases.po.form.tab_activity') }}</button>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-lines" *ngIf="poEditorTab() === 'LINES'">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">{{ t('purchases.po.form.lines_title') }}</div>
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addPoLine()">{{ t('purchases.po.form.add_line') }}</button>
                </div>
                <div class="mt-3 grid gap-3">
                  <div class="purchase-line-table purchase-line-table-head">
                    <div>{{ t('purchases.po.form.col_product') }}</div>
                    <div>{{ t('purchases.po.form.col_unit') }}</div>
                    <div>{{ t('purchases.po.form.col_qty') }}</div>
                    <div>{{ t('purchases.po.form.col_unit_price') }}</div>
                    <div>{{ t('purchases.po.form.col_subtotal') }}</div>
                    <div></div>
                  </div>
                  <div *ngFor="let line of poForm.lines; let i = index" class="purchase-line-table purchase-line-table-row">
                    <app-search-select
                      [ngModel]="line.productId"
                      (ngModelChange)="updatePoLine(i, 'productId', $event)"
                      [options]="purchasableProductOptions()"
                      placeholder="Select product"
                      [emptyMessage]="purchasableProductEmptyMessage()"
                      searchPlaceholder="Search product" />
                    <div class="purchase-readonly-inline">{{ poLineUnit(line.productId) }}</div>
                    <input class="pos-input" type="number" [placeholder]="t('purchases.common.qty')" [ngModel]="line.quantity" (ngModelChange)="updatePoLine(i, 'quantity', $event)" />
                    <input class="pos-input" type="number" placeholder="Unit cost" [ngModel]="line.unitCost" (ngModelChange)="updatePoLine(i, 'unitCost', $event)" />
                    <div class="purchase-readonly-inline font-semibold">{{ poLineSubtotal(line) | number:'1.2-2' }}</div>
                    <button class="pos-secondary-button" (click)="removePoLine(i)"><app-icon name="close" size="1rem" ariaHidden="true"></app-icon></button>
                  </div>
                  <div *ngIf="!poForm.lines.length" class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">{{ t('purchases.po.form.empty_lines') }}</div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="poEditorTab() === 'INFO'">
                <div class="drawer-section-title">{{ t('purchases.po.form.info_title') }}</div>
                <div class="grid gap-4 md:grid-cols-2">
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.vendor') }}</label>
                    <div class="purchase-readonly-field">{{ poSelectedSupplier()?.name || t('purchases.po.form.no_vendor') }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.vendor_phone') }}</label>
                    <div class="purchase-readonly-field">{{ poSelectedSupplier()?.phone || '—' }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.vendor_email') }}</label>
                    <div class="purchase-readonly-field">{{ poSelectedSupplier()?.email || '—' }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.status_label') }}</label>
                    <div class="purchase-readonly-field">{{ purchaseOrderStatusLabel(poDocumentStatus()) }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.purchase_rep') }}</label>
                    <div class="purchase-readonly-field">{{ poSelectedRepresentative()?.fullName || t('purchases.po.form.not_assigned') }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.order_date') }}</label>
                    <div class="purchase-readonly-field">{{ currentPurchaseOrder()?.orderedAt ? (currentPurchaseOrder()?.orderedAt | date:'dd MMM yyyy') : t('purchases.po.form.draft_not_posted') }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.sent_by_email') }}</label>
                    <div class="purchase-readonly-field">{{ currentPurchaseOrder()?.sentAt ? (currentPurchaseOrder()?.sentAt | date:'dd MMM yyyy, HH:mm') : t('purchases.po.form.not_sent') }}</div>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('purchases.po.form.expected_arrival') }}</label>
                    <div class="purchase-readonly-field">{{ poForm.expectedArrival || '—' }}</div>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="poEditorTab() === 'NOTES'">
                <div class="drawer-section-title">{{ t('purchases.po.form.notes_title') }}</div>
                <textarea class="pos-input min-h-[140px]" [(ngModel)]="poForm.notes" [placeholder]="t('purchases.po.form.notes_placeholder')"></textarea>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="poEditorTab() === 'ATTACHMENTS'">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">{{ t('purchases.po.form.attachments_title') }}</div>
                  <div class="flex items-center gap-2">
                    <div class="pos-tag">{{ poAttachments().length }} file(s)</div>
                    <input #poAttachmentInput type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" (change)="uploadPoAttachment($event)" />
                    <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="poAttachmentInput.click()">{{ t('purchases.po.form.upload_image') }}</button>
                  </div>
                </div>
                <div class="mt-3 grid gap-3">
                  <a *ngFor="let attachment of poAttachments()" class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300" [href]="attachment.fileUrl" target="_blank" rel="noreferrer">
                    <div class="flex items-center justify-between gap-3">
                      <div>
                        <div class="font-semibold text-slate-900">{{ attachment.fileName }}</div>
                        <div class="text-xs text-slate-500">{{ attachment.contentType || t('purchases.attachment.file_label') }}<span *ngIf="attachment.createdByEmail"> • {{ attachment.createdByEmail }}</span></div>
                      </div>
                      <div class="text-xs text-slate-400">{{ attachment.createdAt | date:'dd MMM y, HH:mm' }}</div>
                    </div>
                  </a>
                  <div *ngIf="!poAttachments().length" class="text-sm text-slate-400">{{ t('purchases.po.form.no_attachments') }}</div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="poEditorTab() === 'ACTIVITY'">
                <div class="drawer-section-title">{{ t('purchases.po.form.activity_title') }}</div>
                <div class="grid gap-3">
                  <div *ngFor="let activity of poActivities()" class="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <div class="flex items-center justify-between gap-3">
                      <div>
                        <div class="font-semibold text-slate-900">{{ activity.summary }}</div>
                        <div class="text-xs text-slate-500">{{ activity.action }}<span *ngIf="activity.actorEmail"> • {{ activity.actorEmail }}</span></div>
                      </div>
                      <div class="text-xs text-slate-400">{{ activity.createdAt | date:'dd MMM y, HH:mm' }}</div>
                    </div>
                  </div>
                  <div *ngIf="!poActivities().length" class="text-sm text-slate-400">{{ t('purchases.po.form.no_activity') }}</div>
                </div>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- GRN FORM -->
        <ng-container *ngIf="drawerType() === 'GRN'">
          <div class="purchase-editor-header">
            <div>
              <div class="pos-label">Goods Receipt Workspace</div>
              <div class="text-2xl font-semibold text-slate-900">{{ receiptForm.id ? ('GRN #' + receiptForm.id) : 'Receive against purchase order' }}</div>
              <div class="text-sm text-slate-500">Select the purchase order header, then confirm the quantities received line by line.</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">Close Editor</button>
          </div>
          <div class="purchase-editor-body">
            <div class="drawer-section">
              <div class="drawer-section-title">Purchase Order</div>
              <app-search-select
                [(ngModel)]="receiptForm.purchaseOrderId"
                (ngModelChange)="selectPurchaseOrderForReceipt($event)"
                [options]="purchaseOrderOptions()"
                placeholder="Select approved or open PO"
                emptyMessage="No purchase orders available."
                searchPlaceholder="Search purchase order"
                [disabled]="receiptReadonly()" />
            </div>
            <div class="drawer-section">
              <label class="pos-label">Notes</label>
              <textarea class="pos-input min-h-[80px]" [(ngModel)]="receiptForm.notes" placeholder="Receiving note" [disabled]="receiptReadonly()"></textarea>
            </div>
            <div class="drawer-section">
              <div class="flex items-center justify-between">
                <div class="drawer-section-title !mb-0">Lines to Receive</div>
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="markAllReceived()" [disabled]="receiptReadonly() || !receiptForm.lines.length">Mark All</button>
              </div>
              <div class="mt-3 grid gap-3">
                <div *ngFor="let line of receiptForm.lines; let i = index" class="rounded-2xl border border-slate-200 bg-white/80 p-3">
                  <div class="grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr]">
                    <div class="pos-input bg-slate-50">{{ line.productNameEn }}</div>
                    <input class="pos-input" type="number" placeholder="Qty" [ngModel]="line.quantity" (ngModelChange)="updateReceiptLine(i, 'quantity', $event)" [disabled]="receiptReadonly()" />
                    <input class="pos-input" type="number" placeholder="Unit cost" [ngModel]="line.unitCost" (ngModelChange)="updateReceiptLine(i, 'unitCost', $event)" [disabled]="receiptReadonly()" />
                  </div>
                  <div class="mt-1.5 text-xs text-slate-500">PO line #{{ line.purchaseOrderLineId }} · open qty {{ line.openQuantity }}</div>
                </div>
                <div *ngIf="!receiptForm.lines.length" class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">Select a PO to load receipt lines.</div>
              </div>
            </div>
            <div class="drawer-section purchase-document-card" *ngIf="receiptForm.id">
              <div class="flex items-center justify-between">
                <div class="drawer-section-title !mb-0">Attachments</div>
                <div class="flex items-center gap-2">
                  <div class="pos-tag">{{ receiptAttachments().length }} file(s)</div>
                  <input #receiptAttachmentInput type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" (change)="uploadReceiptAttachment($event)" />
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="receiptAttachmentInput.click()">Upload Image</button>
                </div>
              </div>
              <div class="mt-3 grid gap-3">
                <a *ngFor="let attachment of receiptAttachments()" class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300" [href]="attachment.fileUrl" target="_blank" rel="noreferrer">
                  <div class="flex items-center justify-between gap-3">
                    <div>
                      <div class="font-semibold text-slate-900">{{ attachment.fileName }}</div>
                      <div class="text-xs text-slate-500">{{ attachment.contentType || 'File' }}<span *ngIf="attachment.createdByEmail"> • {{ attachment.createdByEmail }}</span></div>
                    </div>
                    <div class="text-xs text-slate-400">{{ attachment.createdAt | date:'dd MMM y, HH:mm' }}</div>
                  </div>
                </a>
                <div *ngIf="!receiptAttachments().length" class="text-sm text-slate-400">No receiving attachments uploaded yet. Add delivery slips or receiving proof here.</div>
              </div>
            </div>
            <div class="mt-2" *ngIf="!receiptReadonly()">
              <button class="pos-button w-full" (click)="saveGoodsReceipt()">Post Goods Receipt</button>
            </div>
          </div>
        </ng-container>

        <!-- INVOICE FORM -->
        <ng-container *ngIf="drawerType() === 'INVOICE'">
          <div class="purchase-editor-header">
            <div>
              <div class="pos-label">Purchase Invoice</div>
              <div class="text-2xl font-semibold text-slate-900">{{ invoiceDocumentNumber() }}</div>
              <div class="text-sm text-slate-500">Capture the supplier invoice header, billed item lines, and payable totals in one document.</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="pos-button min-h-0 px-3 py-2" (click)="saveSupplierInvoice()">Save Supplier Invoice</button>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">Close Editor</button>
            </div>
          </div>
          <div class="purchase-editor-body">
            <div class="purchase-editor-grid purchase-editor-grid-po">
              <div class="drawer-section purchase-document-card">
                <div class="drawer-section-title">Header</div>
                <div class="grid gap-4 md:grid-cols-2">
                  <div class="md:col-span-2">
                    <label class="pos-label">Supplier</label>
                    <app-search-select
                      [(ngModel)]="invoiceForm.supplierId"
                      [options]="supplierOptions()"
                      placeholder="Select supplier"
                      emptyMessage="No suppliers found."
                      searchPlaceholder="Search supplier" />
                  </div>
                  <div>
                    <label class="pos-label">Invoice No</label>
                    <input class="pos-input" [(ngModel)]="invoiceForm.invoiceNumber" />
                  </div>
                  <div>
                    <label class="pos-label">Invoice Date</label>
                    <input class="pos-input" type="date" [(ngModel)]="invoiceForm.invoiceDate" />
                  </div>
                  <div>
                    <label class="pos-label">Linked PO</label>
                    <div class="purchase-readonly-field">{{ invoiceForm.purchaseOrderId ? ('PO #' + invoiceForm.purchaseOrderId) : 'Not linked' }}</div>
                  </div>
                  <div>
                    <label class="pos-label">Linked GRN</label>
                    <div class="purchase-readonly-field">{{ invoiceForm.goodsReceiptId ? ('GRN #' + invoiceForm.goodsReceiptId) : 'Not linked' }}</div>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-summary">
                <div class="drawer-section-title">Totals</div>
                <div class="purchase-summary-grid">
                  <div class="purchase-summary-row">
                    <span>Subtotal</span>
                    <strong>{{ invoiceSubtotal() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Tax</span>
                    <strong>{{ invoiceTaxAmount() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-divider"></div>
                  <div class="purchase-summary-row purchase-summary-row-total">
                    <span>Total</span>
                    <strong>{{ invoiceTotal() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-divider"></div>
                  <div class="purchase-summary-row">
                    <span>Total Paid</span>
                    <strong>{{ invoicePaidAmount() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Remaining</span>
                    <strong>{{ invoiceRemainingAmount() | number:'1.2-2' }}</strong>
                  </div>
                </div>
              </div>

              <div class="purchase-document-tabs">
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="invoiceEditorTab() === 'ITEMS'" (click)="invoiceEditorTab.set('ITEMS')">Items</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="invoiceEditorTab() === 'NOTES'" (click)="invoiceEditorTab.set('NOTES')">Notes</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="invoiceEditorTab() === 'ATTACHMENTS'" (click)="invoiceEditorTab.set('ATTACHMENTS')" *ngIf="invoiceForm.id">Attachments</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="invoiceEditorTab() === 'PAYMENTS'" (click)="invoiceEditorTab.set('PAYMENTS')">Payments</button>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-lines" *ngIf="invoiceEditorTab() === 'ITEMS'">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">Items</div>
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addInvoiceLine()">Add line</button>
                </div>
                <div class="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3" *ngIf="invoiceMatchWarnings().length">
                  <div class="text-sm font-semibold text-slate-900">Match Warnings</div>
                  <div class="mt-2 grid gap-2">
                    <div *ngFor="let warning of invoiceMatchWarnings()" class="text-xs text-amber-900">{{ warning }}</div>
                  </div>
                </div>
                <div class="mt-3 grid gap-3">
                  <div class="purchase-line-table purchase-line-table-head">
                    <div>Product</div>
                    <div>Unit</div>
                    <div>Qty</div>
                    <div>Price</div>
                    <div>Amount</div>
                    <div></div>
                  </div>
                  <div *ngFor="let line of invoiceForm.lines; let i = index" class="purchase-line-table purchase-line-table-row">
                    <app-search-select
                      [ngModel]="line.productId"
                      (ngModelChange)="updateInvoiceLine(i, 'productId', $event)"
                      [options]="purchasableProductOptions()"
                      placeholder="Select product"
                      [emptyMessage]="purchasableProductEmptyMessage()"
                      searchPlaceholder="Search product" />
                    <div class="purchase-readonly-inline">{{ invoiceLineUnit(line.productId) }}</div>
                    <input class="pos-input" type="number" placeholder="Qty" [ngModel]="line.quantity" (ngModelChange)="updateInvoiceLine(i, 'quantity', $event)" />
                    <input class="pos-input" type="number" placeholder="Unit cost" [ngModel]="line.unitCost" (ngModelChange)="updateInvoiceLine(i, 'unitCost', $event)" />
                    <div class="purchase-readonly-inline font-semibold">{{ invoiceLineAmount(line) | number:'1.2-2' }}</div>
                    <button class="pos-secondary-button" (click)="removeInvoiceLine(i)"><app-icon name="close" size="1rem" ariaHidden="true"></app-icon></button>
                  </div>
                  <div *ngIf="!invoiceForm.lines.length" class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">No lines yet. Click "Add line" to start.</div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="invoiceEditorTab() === 'NOTES'">
                <div class="grid gap-4 md:grid-cols-2">
                  <div>
                    <label class="pos-label">Tax Amount</label>
                    <input class="pos-input" type="number" [(ngModel)]="invoiceForm.taxAmount" />
                  </div>
                  <div>
                    <label class="pos-label">Supplier Contact</label>
                    <div class="purchase-readonly-field">{{ invoiceSelectedSupplier()?.contactPerson || '—' }}</div>
                  </div>
                  <div class="md:col-span-2">
                    <label class="pos-label">Notes</label>
                    <textarea class="pos-input min-h-[140px]" [(ngModel)]="invoiceForm.notes" placeholder="Optional invoice note"></textarea>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="invoiceEditorTab() === 'ATTACHMENTS'">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">Attachments</div>
                  <div class="flex items-center gap-2">
                    <div class="pos-tag">{{ invoiceAttachments().length }} file(s)</div>
                    <input #invoiceAttachmentInput type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" (change)="uploadInvoiceAttachment($event)" />
                    <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="invoiceAttachmentInput.click()">Upload Image</button>
                  </div>
                </div>
                <div class="mt-3 grid gap-3">
                  <a *ngFor="let attachment of invoiceAttachments()" class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300" [href]="attachment.fileUrl" target="_blank" rel="noreferrer">
                    <div class="flex items-center justify-between gap-3">
                      <div>
                        <div class="font-semibold text-slate-900">{{ attachment.fileName }}</div>
                        <div class="text-xs text-slate-500">{{ attachment.contentType || 'File' }}<span *ngIf="attachment.createdByEmail"> • {{ attachment.createdByEmail }}</span></div>
                      </div>
                      <div class="text-xs text-slate-400">{{ attachment.createdAt | date:'dd MMM y, HH:mm' }}</div>
                    </div>
                  </a>
                  <div *ngIf="!invoiceAttachments().length" class="text-sm text-slate-400">No vendor bill attachments uploaded yet. Add supplier bill images or tax documents here.</div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card" *ngIf="invoiceEditorTab() === 'PAYMENTS'">
                <div class="drawer-section-title">Payments</div>
                <div class="purchase-summary-grid">
                  <div class="purchase-summary-row">
                    <span>Deposit Paid</span>
                    <strong>{{ invoicePaidAmount() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Total Paid</span>
                    <strong>{{ invoicePaidAmount() | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Remaining</span>
                    <strong>{{ invoiceRemainingAmount() | number:'1.2-2' }}</strong>
                  </div>
                </div>
                <div class="mt-4 flex flex-wrap gap-3">
                  <button class="pos-secondary-button" [disabled]="!paymentInvoicePreview()" (click)="preparePayment(paymentInvoicePreview())">Add Payment</button>
                  <button class="pos-button" [disabled]="!paymentInvoicePreview()" (click)="preparePayment(paymentInvoicePreview())">Pay Balance</button>
                </div>
                <div class="mt-3 text-xs text-slate-500" *ngIf="!paymentInvoicePreview()">Save the invoice first to unlock payment actions.</div>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- PAYMENT FORM -->
        <ng-container *ngIf="drawerType() === 'PAYMENT'">
          <div class="purchase-editor-header">
            <div>
              <div class="pos-label">Purchase Invoice Payment</div>
              <div class="text-2xl font-semibold text-slate-900">{{ paymentForm.id ? ('Payment #' + paymentForm.id) : (paymentInvoicePreview()?.invoiceNumber || 'Record AP payment') }}</div>
              <div class="text-sm text-slate-500">Review the supplier invoice totals, then post a payment against the remaining balance.</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="payInvoiceBalance()" [disabled]="paymentReadonly() || !paymentInvoicePreview()">Pay Balance</button>
              <button class="pos-button min-h-0 px-3 py-2" (click)="saveSupplierPayment()" *ngIf="!paymentReadonly()">Add Payment</button>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">Close Editor</button>
            </div>
          </div>
          <div class="purchase-editor-body">
            <div class="purchase-editor-grid purchase-editor-grid-po">
              <div class="drawer-section purchase-document-card">
                <div class="drawer-section-title">Invoice</div>
                <div class="grid gap-4 md:grid-cols-2">
                  <div class="md:col-span-2">
                    <app-search-select
                      [(ngModel)]="paymentForm.supplierInvoiceId"
                      (ngModelChange)="selectInvoiceForPayment($event)"
                      [options]="payableInvoiceOptions()"
                      placeholder="Select invoice"
                      emptyMessage="No open supplier invoices available."
                      searchPlaceholder="Search invoice"
                      [disabled]="paymentReadonly()" />
                  </div>
                  <div>
                    <label class="pos-label">Supplier</label>
                    <div class="purchase-readonly-field">{{ paymentPreviewSupplierName() }}</div>
                  </div>
                  <div>
                    <label class="pos-label">Invoice Date</label>
                    <div class="purchase-readonly-field">{{ paymentPreviewInvoiceDate() ? (paymentPreviewInvoiceDate() | date:'dd-MMM-yyyy') : '—' }}</div>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-summary">
                <div class="drawer-section-title">Payments</div>
                <div class="purchase-summary-grid">
                  <div class="purchase-summary-row">
                    <span>Subtotal</span>
                    <strong>{{ paymentInvoicePreview()?.subtotal | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Tax</span>
                    <strong>{{ paymentInvoicePreview()?.taxAmount | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Total</span>
                    <strong>{{ paymentInvoicePreview()?.totalAmount | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row">
                    <span>Total Paid</span>
                    <strong>{{ paymentInvoicePreview()?.paidAmount | number:'1.2-2' }}</strong>
                  </div>
                  <div class="purchase-summary-row purchase-summary-row-total">
                    <span>Remaining</span>
                    <strong>{{ paymentInvoicePreview()?.outstandingAmount | number:'1.2-2' }}</strong>
                  </div>
                </div>
              </div>

              <div class="drawer-section purchase-document-card purchase-document-lines">
                <div class="drawer-section-title">Payment Details</div>
                <div class="grid gap-3 md:grid-cols-2">
                  <div>
                    <label class="pos-label">Amount</label>
                    <input class="pos-input" type="number" [(ngModel)]="paymentForm.amount" [disabled]="paymentReadonly()" />
                  </div>
                  <div>
                    <label class="pos-label">Reference</label>
                    <input class="pos-input" [(ngModel)]="paymentForm.reference" [disabled]="paymentReadonly()" />
                  </div>
                  <div class="md:col-span-2">
                    <label class="pos-label">Notes</label>
                    <textarea class="pos-input min-h-[80px]" [(ngModel)]="paymentForm.notes" [disabled]="paymentReadonly()"></textarea>
                  </div>
                </div>
              </div>
              <div class="drawer-section purchase-document-card" *ngIf="paymentForm.id">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title !mb-0">Attachments</div>
                  <div class="flex items-center gap-2">
                    <div class="pos-tag">{{ paymentAttachments().length }} file(s)</div>
                    <input #paymentAttachmentInput type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" (change)="uploadPaymentAttachment($event)" />
                    <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="paymentAttachmentInput.click()">Upload Image</button>
                  </div>
                </div>
                <div class="mt-3 grid gap-3">
                  <a *ngFor="let attachment of paymentAttachments()" class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300" [href]="attachment.fileUrl" target="_blank" rel="noreferrer">
                    <div class="flex items-center justify-between gap-3">
                      <div>
                        <div class="font-semibold text-slate-900">{{ attachment.fileName }}</div>
                        <div class="text-xs text-slate-500">{{ attachment.contentType || 'File' }}<span *ngIf="attachment.createdByEmail"> • {{ attachment.createdByEmail }}</span></div>
                      </div>
                      <div class="text-xs text-slate-400">{{ attachment.createdAt | date:'dd MMM y, HH:mm' }}</div>
                    </div>
                  </a>
                  <div *ngIf="!paymentAttachments().length" class="text-sm text-slate-400">No payment proof uploaded yet. Add transfer slips or receipts here.</div>
                </div>
              </div>
              <div class="mt-2" *ngIf="!paymentReadonly()">
                <button class="pos-button w-full" (click)="saveSupplierPayment()">Post Supplier Payment</button>
              </div>
            </div>
          </div>
        </ng-container>

        <!-- RETURN FORM -->
        <ng-container *ngIf="drawerType() === 'RETURN'">
          <div class="purchase-editor-header">
            <div>
              <div class="pos-label">{{ t('purchases.return.workspace') }}</div>
              <div class="text-2xl font-semibold text-slate-900">{{ returnForm.id ? (t('purchases.return.document') + ' #' + returnForm.id) : t('purchases.return.return_stock') }}</div>
              <div class="text-sm text-slate-500">{{ t('purchases.return.workspace_subtitle') }}</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">{{ t('purchases.close_editor') }}</button>
          </div>
          <div class="purchase-editor-body">
            <div class="drawer-section">
              <div class="drawer-section-title">{{ t('purchases.return.supplier_and_date') }}</div>
              <div class="grid gap-3 md:grid-cols-2">
                <div>
                  <label class="pos-label">{{ t('purchases.common.supplier') }}</label>
                  <app-search-select
                    [(ngModel)]="returnForm.supplierId"
                    [options]="supplierOptions()"
                    [placeholder]="t('purchases.return.select_supplier')"
                    [emptyMessage]="t('purchases.no_suppliers')"
                    [searchPlaceholder]="t('purchases.search_supplier')"
                    [disabled]="returnReadonly()" />
                </div>
                <div>
                  <label class="pos-label">{{ t('purchases.return.return_date') }}</label>
                  <input class="pos-input" type="date" [(ngModel)]="returnForm.returnDate" [disabled]="returnReadonly()" />
                </div>
              </div>
            </div>
            <div class="drawer-section">
              <div class="flex items-center justify-between">
                <div class="drawer-section-title !mb-0">{{ t('purchases.return.lines') }}</div>
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addReturnLine()" *ngIf="!returnReadonly()">{{ t('purchases.return.add_line') }}</button>
              </div>
              <div class="mt-3 grid gap-3">
                <div *ngFor="let line of returnForm.lines; let i = index" class="rounded-2xl border border-slate-200 bg-white/80 p-3">
                  <div class="grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr_auto]">
                    <app-search-select
                      [ngModel]="line.productId"
                      (ngModelChange)="updateReturnLine(i, 'productId', $event)"
                      [options]="inventoryProductOptions()"
                      [placeholder]="t('purchases.return.select_product')"
                      [emptyMessage]="inventoryProductEmptyMessage()"
                      [searchPlaceholder]="t('purchases.return.search_product')"
                      [disabled]="returnReadonly()" />
                    <input class="pos-input" type="number" [placeholder]="t('purchases.common.qty')" [ngModel]="line.quantity" (ngModelChange)="updateReturnLine(i, 'quantity', $event)" [disabled]="returnReadonly()" />
                    <input class="pos-input" type="number" [placeholder]="t('purchases.return.unit_cost')" [ngModel]="line.unitCost" (ngModelChange)="updateReturnLine(i, 'unitCost', $event)" [disabled]="returnReadonly()" />
                    <button class="pos-secondary-button" (click)="removeReturnLine(i)" *ngIf="!returnReadonly()"><app-icon name="close" size="1rem" ariaHidden="true"></app-icon></button>
                  </div>
                </div>
                <div *ngIf="!returnForm.lines.length" class="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">{{ t('purchases.return.empty_lines') }}</div>
              </div>
            </div>
            <div class="drawer-section purchase-document-card" *ngIf="returnForm.id">
              <div class="flex items-center justify-between">
                <div class="drawer-section-title !mb-0">Attachments</div>
                <div class="flex items-center gap-2">
                  <div class="pos-tag">{{ returnAttachments().length }} file(s)</div>
                  <input #returnAttachmentInput type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" (change)="uploadReturnAttachment($event)" />
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="returnAttachmentInput.click()">Upload Image</button>
                </div>
              </div>
              <div class="mt-3 grid gap-3">
                <a *ngFor="let attachment of returnAttachments()" class="rounded-2xl border border-slate-200 bg-white px-4 py-3 block hover:border-emerald-300" [href]="attachment.fileUrl" target="_blank" rel="noreferrer">
                  <div class="flex items-center justify-between gap-3">
                    <div>
                      <div class="font-semibold text-slate-900">{{ attachment.fileName }}</div>
                      <div class="text-xs text-slate-500">{{ attachment.contentType || 'File' }}<span *ngIf="attachment.createdByEmail"> • {{ attachment.createdByEmail }}</span></div>
                    </div>
                    <div class="text-xs text-slate-400">{{ attachment.createdAt | date:'dd MMM y, HH:mm' }}</div>
                  </div>
                </a>
                <div *ngIf="!returnAttachments().length" class="text-sm text-slate-400">No return attachments uploaded yet. Add damaged-item photos or supplier return proof here.</div>
              </div>
            </div>
            <div class="mt-2" *ngIf="!returnReadonly()">
              <button class="pos-button w-full" (click)="savePurchaseReturn()">{{ t('purchases.return.save') }}</button>
            </div>
          </div>
        </ng-container>

      </section>
    </div>
  `,
  styles: [`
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
    .purchase-editor-shell {
      border: 1px solid rgba(23, 92, 77, 0.12);
      background:
        radial-gradient(circle at top right, rgba(214, 242, 228, 0.75), transparent 28%),
        linear-gradient(180deg, rgba(255,255,255,0.98), rgba(248,252,250,0.98));
      box-shadow: 0 20px 48px rgba(17, 24, 39, 0.08);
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
      grid-template-columns: minmax(12rem, 1.8fr) minmax(5rem, 0.65fr) minmax(4rem, 0.5fr) minmax(6rem, 0.7fr) minmax(6rem, 0.7fr) auto;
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
    }
  `]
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
  drawerType = signal<PurchasingTab | null>(null);
  poEditorTab = signal<'LINES' | 'INFO' | 'NOTES' | 'ATTACHMENTS' | 'ACTIVITY'>('LINES');
  invoiceEditorTab = signal<'ITEMS' | 'NOTES' | 'ATTACHMENTS' | 'PAYMENTS'>('ITEMS');
  purchaseOrderMenuId = signal<number | null>(null);
  query = '';
  supplierFilterId: number | null = null;
  suppliers = signal<any[]>([]);
  stores = signal<any[]>([]);
  users = signal<any[]>([]);
  purchasableProducts = signal<Product[]>([]);
  inventoryProducts = signal<Product[]>([]);
  rfqs = signal<any[]>([]);
  purchaseOrders = signal<any[]>([]);
  receipts = signal<any[]>([]);
  invoices = signal<any[]>([]);
  payments = signal<any[]>([]);
  returns = signal<any[]>([]);
  apSummary = signal<any>({ totalOutstanding: 0, totalOpenInvoices: 0, invoiceCount: 0, aging: [] });
  dashboard = signal<any>({ openRfqs: 0, pendingApprovals: 0, pendingReceipts: 0, unpaidVendorBills: 0, overdueAp: 0, lowStockItems: [], queues: [] });
  paymentInvoicePreview = signal<any | null>(null);
  poActivities = signal<any[]>([]);
  poAttachments = signal<any[]>([]);
  invoiceAttachments = signal<any[]>([]);
  invoiceSavedWarnings = signal<string[]>([]);
  receiptAttachments = signal<any[]>([]);
  paymentAttachments = signal<any[]>([]);
  returnAttachments = signal<any[]>([]);
  invoiceById = computed(() => new Map(this.invoices().map((invoice) => [invoice.id, invoice])));
  payableInvoices = computed(() => this.invoices().filter((invoice) => Number(invoice.outstandingAmount || 0) > 0));
  filteredRfqs = computed(() => this.filterDocuments(this.rfqs(), ['id', 'supplierName', 'status', 'requestReference', 'notes'], ['productNameEn']));
  filteredPurchaseOrders = computed(() => this.filterDocuments(this.purchaseOrders(), ['id', 'supplierName', 'status', 'notes'], ['productNameEn']));
  filteredReceipts = computed(() => this.filterDocuments(this.receipts(), ['id', 'purchaseOrderId', 'supplierName', 'storeName', 'status', 'notes'], ['productNameEn']));
  filteredInvoices = computed(() => this.filterDocuments(this.invoices(), ['id', 'invoiceNumber', 'supplierName', 'status', 'notes'], ['productNameEn']));
  filteredPayments = computed(() => this.filterDocuments(this.payments(), ['id', 'invoiceNumber', 'reference', 'status', 'notes']));
  filteredReturns = computed(() => this.filterDocuments(this.returns(), ['id', 'supplierName', 'status', 'storeName', 'notes']));

  rfqForm: any = this.emptyRfqForm();
  poForm: any = this.emptyPoForm();
  receiptForm: any = this.emptyReceiptForm();
  invoiceForm: any = this.emptyInvoiceForm();
  paymentForm: any = this.emptyPaymentForm();
  returnForm: any = this.emptyReturnForm();

  constructor() {
    const requestedTab = this.route.snapshot.queryParamMap.get('tab');
    if (this.isPurchasingTab(requestedTab)) {
      this.tab.set(requestedTab);
    }
    this.loadSharedResources();
    this.loadTabResources(this.tab());
    this.route.queryParamMap.subscribe((params) => {
      const requestedCreateTab = params.get('tab');
      if (this.isPurchasingTab(requestedCreateTab) && this.tab() !== requestedCreateTab) {
        this.tab.set(requestedCreateTab);
        this.loadTabResources(requestedCreateTab);
      }
      if (params.get('create') === '1' && this.isPurchasingTab(requestedCreateTab) && this.drawerType() !== requestedCreateTab) {
        this.openDrawer(requestedCreateTab);
      }
    });
  }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (!target.closest('.purchase-action-menu') && !target.closest('.purchase-more-trigger')) {
      this.purchaseOrderMenuId.set(null);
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
    } else if (tab === 'PAYMENT') {
      this.loadPayments();
    }
    this.drawerType.set(tab);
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
    }
    else if (type === 'GRN') {
      this.resetReceiptForm();
      this.receiptAttachments.set([]);
    }
    else if (type === 'RETURN') {
      this.resetReturnForm();
      this.returnAttachments.set([]);
    }
  }

  private isPurchasingTab(value: string | null): value is PurchasingTab {
    return value === 'RFQ' || value === 'PO' || value === 'GRN' || value === 'INVOICE' || value === 'PAYMENT' || value === 'RETURN';
  }

  loadAll() {
    this.loadSharedResources();
    this.loadTabResources(this.tab(), true);
  }

  selectTab(nextTab: PurchasingTab) {
    if (this.tab() === nextTab) return;
    this.tab.set(nextTab);
    this.loadTabResources(nextTab);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: nextTab },
      queryParamsHandling: 'merge'
    });
  }

  togglePurchaseOrderMenu(id: number) {
    this.purchaseOrderMenuId.update((current) => current === id ? null : id);
  }

  clearFilters() {
    this.query = '';
    this.supplierFilterId = null;
  }

  t(key: string) { return this.i18n.t(key); }

  supplierFilterOptions(): SearchSelectOption[] {
    return [{ value: null, label: this.t('purchases.all_suppliers') }, ...this.supplierOptions()];
  }

  supplierOptions(): SearchSelectOption[] {
    return this.suppliers().map((supplier) => ({
      value: supplier.id,
      label: supplier.name,
      searchText: `${supplier.name} ${supplier.phone || ''} ${supplier.email || ''}`
    }));
  }

  storeOptions(): SearchSelectOption[] {
    return this.stores().map((store) => ({
      value: store.id,
      label: store.name,
      searchText: `${store.name || ''} ${store.address || ''} ${store.phone || ''}`
    }));
  }

  userOptions(): SearchSelectOption[] {
    return this.users().map((user) => ({
      value: user.id,
      label: user.fullName,
      meta: user.email,
      searchText: `${user.fullName || ''} ${user.email || ''} ${(user.roles || []).join(' ')}`
    }));
  }

  purchasableProductOptions(): SearchSelectOption[] {
    return this.purchasableProducts().map((product) => ({
      value: product.id,
      label: product.nameEn,
      meta: product.purchaseUnitCode || 'EACH',
      searchText: `${product.nameEn || ''} ${product.sku || ''} ${product.barcode || ''}`
    }));
  }

  inventoryProductOptions(): SearchSelectOption[] {
    return this.inventoryProducts().map((product) => ({
      value: product.id,
      label: product.nameEn,
      meta: product.purchaseUnitCode || 'ITEM',
      searchText: `${product.nameEn || ''} ${product.sku || ''} ${product.barcode || ''}`
    }));
  }

  purchaseOrderOptions(): SearchSelectOption[] {
    return this.purchaseOrders().map((po) => ({
      value: po.id,
      label: `PO #${po.id}`,
      meta: po.status,
      searchText: `PO ${po.id} ${po.supplierName || ''} ${po.status || ''}`
    }));
  }

  payableInvoiceOptions(): SearchSelectOption[] {
    return this.payableInvoices().map((invoice) => ({
      value: invoice.id,
      label: invoice.invoiceNumber,
      meta: String(invoice.outstandingAmount ?? 0),
      searchText: `${invoice.invoiceNumber || ''} ${invoice.supplierName || ''} ${invoice.outstandingAmount || ''}`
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
      orderDeadline: '',
      expectedArrival: '',
      purchaseRepresentativeId: null,
      notes: '',
      taxRate: 0,
      lines: [] as any[]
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
      lines: [] as any[]
    };
  }

  emptyReceiptForm() {
    return { id: null, purchaseOrderId: null, notes: '', lines: [] as any[] };
  }

  emptyInvoiceForm() {
    return { id: null, supplierId: null, purchaseOrderId: null, goodsReceiptId: null, invoiceNumber: '', invoiceDate: '', taxAmount: 0, notes: '', lines: [] as any[] };
  }

  emptyPaymentForm() {
    return { id: null, supplierInvoiceId: null, amount: 0, reference: '', notes: '' };
  }

  emptyReturnForm() {
    return { id: null, supplierId: null, goodsReceiptId: null, supplierInvoiceId: null, returnDate: new Date().toISOString().slice(0, 10), notes: '', lines: [] as any[] };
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
      error: () => this.suppliers.set([])
    });
  }

  loadInventoryProducts() {
    if (this.inventoryProducts().length) return;
    this.api.get<Product[]>('/api/products/inventory-catalog').subscribe({
      next: res => this.inventoryProducts.set(res || []),
      error: () => this.inventoryProducts.set([])
    });
  }

  loadStores() {
    if (this.stores().length) return;
    this.api.get<any[]>('/api/stores').subscribe({
      next: res => this.stores.set(res || []),
      error: () => this.stores.set([])
    });
  }

  loadUsers() {
    if (this.users().length) return;
    this.api.get<any[]>('/api/users').subscribe({
      next: res => this.users.set((res || []).filter((user) => user.active !== false)),
      error: () => this.users.set([])
    });
  }

  loadPurchasableProducts(force = false) {
    if (!force && this.purchasableProducts().length) return;
    this.api.get<Product[]>('/api/products/purchasable-catalog').subscribe({
      next: res => this.purchasableProducts.set(res || []),
      error: () => this.purchasableProducts.set([])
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
      next: res => this.dashboard.set(res || { openRfqs: 0, pendingApprovals: 0, pendingReceipts: 0, unpaidVendorBills: 0, overdueAp: 0, lowStockItems: [], queues: [] }),
      error: () => this.dashboard.set({ openRfqs: 0, pendingApprovals: 0, pendingReceipts: 0, unpaidVendorBills: 0, overdueAp: 0, lowStockItems: [], queues: [] })
    });
  }

  loadRfqs(force = false) {
    if (!force && this.rfqs().length) return;
    this.api.get<any[]>('/api/purchase-rfqs').subscribe({
      next: res => this.rfqs.set(res || []),
      error: () => this.rfqs.set([])
    });
  }

  loadPurchaseOrders(force = false) {
    if (!force && this.purchaseOrders().length) return;
    this.api.get<any[]>('/api/purchase-orders').subscribe({
      next: res => this.purchaseOrders.set(res || []),
      error: () => this.purchaseOrders.set([])
    });
  }

  loadReceipts(force = false) {
    if (!force && this.receipts().length) return;
    this.api.get<any[]>('/api/goods-receipts').subscribe({
      next: res => this.receipts.set(res || []),
      error: () => this.receipts.set([])
    });
  }

  loadInvoices(force = false) {
    if (!force && this.invoices().length) return;
    this.api.get<any[]>('/api/supplier-invoices').subscribe({
      next: res => this.invoices.set(res || []),
      error: () => this.invoices.set([])
    });
  }

  loadPayments(force = false) {
    if (!force && this.payments().length) return;
    this.api.get<any[]>('/api/supplier-payments').subscribe({
      next: res => this.payments.set(res || []),
      error: () => this.payments.set([])
    });
  }

  loadReturns(force = false) {
    if (!force && this.returns().length) return;
    this.api.get<any[]>('/api/purchase-returns').subscribe({
      next: res => this.returns.set(res || []),
      error: () => this.returns.set([])
    });
  }

  loadApSummary(force = false) {
    if (!force && this.apSummary().invoiceCount) return;
    this.api.get<any>('/api/finance/ap-summary').subscribe({
      next: res => this.apSummary.set(res || { totalOutstanding: 0, totalOpenInvoices: 0, invoiceCount: 0, aging: [] }),
      error: () => this.apSummary.set({ totalOutstanding: 0, totalOpenInvoices: 0, invoiceCount: 0, aging: [] })
    });
  }

  resetRfqForm() { this.rfqForm = this.emptyRfqForm(); }
  resetPoForm() { this.poForm = this.emptyPoForm(); }
  resetReceiptForm() { this.receiptForm = this.emptyReceiptForm(); }
  resetInvoiceForm() { this.invoiceForm = this.emptyInvoiceForm(); }
  resetPaymentForm() { this.paymentForm = this.emptyPaymentForm(); }
  resetReturnForm() { this.returnForm = this.emptyReturnForm(); }

  addRfqLine() { this.rfqForm.lines = [...this.rfqForm.lines, { productId: null, quantity: 1, estimatedUnitCost: 0 }]; }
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
  removeRfqLine(index: number) { this.rfqForm.lines = this.rfqForm.lines.filter((_: any, i: number) => i !== index); }

  addPoLine() { this.poForm.lines = [...this.poForm.lines, { productId: null, quantity: 1, unitCost: 0 }]; }
  updatePoLine(index: number, field: string, value: any) {
    this.poForm.lines = this.poForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        const productId = this.toNullableNumber(value);
        const product = this.purchasableProducts().find((item) => item.id === productId);
        return {
          ...line,
          productId,
          unitCost: product && (!line.unitCost || Number(line.unitCost) <= 0)
            ? Number(product.cost || 0)
            : line.unitCost
        };
      }
      if (field === 'quantity' || field === 'unitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }
  removePoLine(index: number) { this.poForm.lines = this.poForm.lines.filter((_: any, i: number) => i !== index); }

  saveRfq(transitionAfterSave?: 'submit' | 'approve') {
    if (!this.rfqForm.storeId) { this.toast.error('Store is required'); return; }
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
          estimatedUnitCost: Number(line.estimatedUnitCost || 0)
        }))
    };
    if (!payload.lines.length) { this.toast.error('Add at least one RFQ line'); return; }
    const request = this.rfqForm.id
      ? this.api.put(`/api/purchase-rfqs/${this.rfqForm.id}`, payload)
      : this.api.post('/api/purchase-rfqs', payload);
    request.subscribe({
      next: (saved: any) => {
        const rfqId = saved?.id || this.rfqForm.id;
        if (transitionAfterSave && rfqId) {
          this.api.post(`/api/purchase-rfqs/${rfqId}/${transitionAfterSave}`, {}).subscribe({
            next: () => {
              this.toast.success(transitionAfterSave === 'approve' ? 'RFQ approved' : 'RFQ submitted');
              this.closeDrawer();
              this.loadRfqs(true);
              this.loadDashboard(true);
            },
            error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to update RFQ'); }
          });
          return;
        }
        this.toast.success(this.rfqForm.id ? 'RFQ updated' : 'RFQ created');
        this.closeDrawer();
        this.loadRfqs(true);
        this.loadDashboard(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to save RFQ'); }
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
        estimatedUnitCost: line.estimatedUnitCost
      }))
    };
    this.openDrawer('RFQ');
  }

  transitionRfq(id: number, action: string) {
    this.api.post(`/api/purchase-rfqs/${id}/${action}`, {}).subscribe({
      next: () => {
        this.toast.success(`RFQ ${action === 'submit' ? 'submitted' : action === 'approve' ? 'approved' : 'updated'}`);
        this.loadRfqs(true);
        this.loadDashboard(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to update RFQ'); }
    });
  }

  convertRfqToPo(id: number) {
    this.api.post(`/api/purchase-rfqs/${id}/convert-to-po`, {}).subscribe({
      next: () => {
        this.toast.success('RFQ converted to purchase order');
        this.loadRfqs(true);
        this.loadPurchaseOrders(true);
        this.loadDashboard(true);
        this.selectTab('PO');
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to convert RFQ'); }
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
        estimatedUnitCost: 0
      }))
    };
    this.selectTab('RFQ');
    this.openDrawer('RFQ');
  }

  savePurchaseOrder(transitionAfterSave?: 'submit' | 'approve') {
    if (!this.poForm.supplierId) { this.toast.error('Supplier is required'); return; }
    if (!this.poForm.storeId) { this.toast.error('Store is required'); return; }
    const payload = {
      supplierId: this.poForm.supplierId,
      storeId: this.poForm.storeId,
      orderDeadline: this.poForm.orderDeadline || null,
      expectedArrival: this.poForm.expectedArrival || null,
      purchaseRepresentativeId: this.poForm.purchaseRepresentativeId || null,
      taxRate: Number(this.poForm.taxRate || 0),
      notes: this.poForm.notes?.trim() || null,
      lines: this.poForm.lines.filter((line: any) => line.productId && Number(line.quantity) > 0).map((line: any) => ({
        productId: Number(line.productId),
        quantity: Number(line.quantity),
        unitCost: Number(line.unitCost)
      }))
    };
    if (!payload.lines.length) { this.toast.error('Add at least one valid purchase order line'); return; }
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
            next: () => complete(action === 'approve' ? 'Purchase order approved' : 'Purchase order confirmed'),
            error: err => {
              if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to confirm purchase order');
            }
          });
          return;
        }
        complete(this.poForm.id ? 'Purchase order updated' : 'Purchase order created');
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to save purchase order'); }
    });
  }

  editPurchaseOrder(po: any) {
    this.poForm = {
      id: po.id,
      supplierId: po.supplierId,
      storeId: po.storeId,
      orderDeadline: po.orderDeadline || '',
      expectedArrival: po.expectedArrival || '',
      purchaseRepresentativeId: po.purchaseRepresentativeId || null,
      notes: po.notes || '',
      taxRate: po.taxRate || 0,
      lines: (po.lines || []).map((line: any) => ({ productId: line.productId, quantity: line.quantity, unitCost: line.unitCost }))
    };
    this.poEditorTab.set('LINES');
    this.loadPoActivities(po.id);
    this.loadPoAttachments(po.id);
    this.openDrawer('PO');
  }

  transitionPurchaseOrder(id: number, action: string) {
    this.purchaseOrderMenuId.set(null);
    this.api.post(`/api/purchase-orders/${id}/${action}`, {}).subscribe({
      next: () => {
        const actionLabel = action === 'submit'
          ? 'submitted'
          : action === 'approve'
            ? 'approved'
            : action === 'close'
              ? 'closed'
              : action === 'cancel'
                ? 'cancelled'
                : action === 'send'
                  ? 'sent'
                  : action;
        this.toast.success(`Purchase order ${actionLabel}`);
        this.loadPurchaseOrders(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to update purchase order'); }
    });
  }

  currentPurchaseOrder() {
    return this.poForm.id ? this.purchaseOrders().find((po) => po.id === this.poForm.id) || null : null;
  }

  loadPoActivities(id: number) {
    this.api.get<any[]>(`/api/purchasing/activities/PO/${id}`).subscribe({
      next: res => this.poActivities.set(res || []),
      error: () => this.poActivities.set([])
    });
  }

  loadPoAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=PO&documentId=${id}`).subscribe({
      next: res => this.poAttachments.set(res || []),
      error: () => this.poAttachments.set([])
    });
  }

  uploadPoAttachment(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    if (!this.poForm.id) {
      this.toast.error('Save the purchase order before uploading attachments');
      input!.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: (upload) => {
        this.api.post<any>('/api/purchase-attachments', {
          documentType: 'PO',
          documentId: this.poForm.id,
          fileName: file.name,
          fileUrl: upload.url,
          contentType: file.type || null
        }).subscribe({
          next: () => {
            this.toast.success('Purchase attachment uploaded');
            this.loadPoAttachments(this.poForm.id);
            this.loadPoActivities(this.poForm.id);
            this.loadPurchaseOrders(true);
            input!.value = '';
          },
          error: err => {
            input!.value = '';
            if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to attach file to the purchase order');
          }
        });
      },
      error: err => {
        input!.value = '';
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to upload file');
      }
    });
  }

  rfqDocumentNumber() {
    if (!this.rfqForm.id) return 'RFQ Draft';
    return `RFQ${String(this.rfqForm.id).padStart(5, '0')}`;
  }

  rfqStatus() {
    return this.rfqForm.id ? (this.rfqs().find((rfq) => rfq.id === this.rfqForm.id)?.status || 'DRAFT') : 'DRAFT';
  }

  rfqConfirmLabel() {
    return this.rfqStatus() === 'SUBMITTED' ? 'Approve RFQ' : 'Submit RFQ';
  }

  rfqConfirmAction(): 'submit' | 'approve' {
    return this.rfqStatus() === 'SUBMITTED' ? 'approve' : 'submit';
  }

  rfqSelectedSupplier() {
    return this.suppliers().find((supplier) => supplier.id === this.rfqForm.supplierId) || null;
  }

  rfqTotal() {
    return this.rfqForm.lines.reduce((sum: number, line: any) => sum + (this.toNumber(line.quantity) * this.toNumber(line.estimatedUnitCost)), 0);
  }

  rfqLastCost(productId: number | null) {
    const product = this.purchasableProducts().find((item) => item.id === productId);
    return Number(product?.cost || 0);
  }

  rfqApprovalHeadline() {
    return this.rfqStatus() === 'APPROVED'
      ? 'RFQ approved'
      : this.rfqStatus() === 'SUBMITTED'
        ? 'RFQ awaiting approval'
        : 'RFQ still in draft';
  }

  rfqApprovalMessage() {
    return this.rfqStatus() === 'APPROVED'
      ? 'This quotation request can now be converted into a purchase order.'
      : this.rfqStatus() === 'SUBMITTED'
        ? 'A manager or buyer still needs to approve this RFQ before conversion.'
        : 'Review the supplier, target date, and requested lines before submitting.';
  }

  poDocumentNumber() {
    if (!this.poForm.id) return 'RFQ Draft';
    return `RFQ${String(this.poForm.id).padStart(5, '0')}`;
  }

  poDocumentStatus() {
    return this.currentPurchaseOrder()?.status || 'DRAFT';
  }

  poConfirmLabel() {
    const status = this.poDocumentStatus();
    return status === 'SUBMITTED' ? 'Approve Order' : 'Confirm Order';
  }

  poConfirmAction(): 'submit' | 'approve' {
    return this.poDocumentStatus() === 'SUBMITTED' ? 'approve' : 'submit';
  }

  poSelectedSupplier() {
    return this.suppliers().find((supplier) => supplier.id === this.poForm.supplierId) || null;
  }

  poSelectedRepresentative() {
    return this.users().find((user) => user.id === this.poForm.purchaseRepresentativeId) || null;
  }

  poCanSend() {
    return Boolean(this.poForm.id && this.poSelectedSupplier()?.email && ['SUBMITTED', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(this.poDocumentStatus()));
  }

  poApprovalHeadline() {
    return this.poDocumentStatus() === 'APPROVED'
      ? 'Purchase order approved'
      : this.poDocumentStatus() === 'SUBMITTED'
        ? 'Purchase order awaiting approval'
        : this.poDocumentStatus() === 'PARTIALLY_RECEIVED'
          ? 'Purchase order partially received'
          : this.poDocumentStatus() === 'RECEIVED'
            ? 'Purchase order fully received'
            : this.poDocumentStatus() === 'CLOSED'
              ? 'Purchase order closed'
              : 'Purchase order draft';
  }

  poApprovalMessage() {
    return this.poDocumentStatus() === 'APPROVED'
      ? 'Goods can now be received against this purchase order and it can be sent to the vendor.'
      : this.poDocumentStatus() === 'SUBMITTED'
        ? 'The order is waiting for approval before receiving can begin.'
        : this.poDocumentStatus() === 'PARTIALLY_RECEIVED'
          ? 'Some quantities have been received. Review open quantities before closing.'
          : this.poDocumentStatus() === 'RECEIVED'
            ? 'All ordered quantities are received. Review billing and close when complete.'
            : this.poDocumentStatus() === 'CLOSED'
              ? 'This procurement document is operationally complete.'
              : 'Finish the header and lines, then confirm the order.';
  }

  sendPurchaseOrderEmail() {
    if (!this.poForm.id) {
      this.toast.error('Save the purchase order before sending it');
      return;
    }
    this.api.post(`/api/purchase-orders/${this.poForm.id}/send`, {}).subscribe({
      next: () => {
        this.toast.success('Purchase order email queued');
        this.loadPurchaseOrders(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to send purchase order'); }
    });
  }

  poLineUnit(productId: number | null) {
    const product = this.purchasableProducts().find((item) => item.id === productId);
    return product?.purchaseUnitCode || 'EACH';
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
          unitCost: line.unitCost
        }))
    };
    this.selectTab('GRN');
    this.openDrawer('GRN');
  }

  markAllReceived() {
    this.receiptForm = {
      ...this.receiptForm,
      lines: (this.receiptForm.lines || []).map((line: any) => ({
        ...line,
        quantity: Number(line.openQuantity || line.quantity || 0)
      }))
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
            unitCost: line.unitCost
          }))
      };
    }
  }

  updateReceiptLine(index: number, field: string, value: any) {
    this.receiptForm.lines = this.receiptForm.lines.map((line: any, i: number) => i === index ? { ...line, [field]: Number(value) } : line);
  }

  saveGoodsReceipt() {
    if (!this.receiptForm.purchaseOrderId) { this.toast.error('Purchase order is required'); return; }
    const payload = {
      purchaseOrderId: this.receiptForm.purchaseOrderId,
      notes: this.receiptForm.notes?.trim() || null,
      lines: this.receiptForm.lines.filter((line: any) => Number(line.quantity) > 0).map((line: any) => ({
        purchaseOrderLineId: Number(line.purchaseOrderLineId),
        productId: Number(line.productId),
        quantity: Number(line.quantity),
        unitCost: Number(line.unitCost)
      }))
    };
    if (!payload.lines.length) { this.toast.error('Add at least one received line'); return; }
    this.api.post('/api/goods-receipts', payload).subscribe({
      next: () => {
        this.toast.success('Goods receipt posted');
        this.closeDrawer();
        this.loadPurchaseOrders(true);
        this.loadReceipts(true);
        this.loadApSummary(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to post goods receipt'); }
    });
  }

  addInvoiceLine() { this.invoiceForm.lines = [...this.invoiceForm.lines, { productId: null, quantity: 1, unitCost: 0 }]; }
  updateInvoiceLine(index: number, field: string, value: any) {
    this.invoiceForm.lines = this.invoiceForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        const productId = this.toNullableNumber(value);
        const product = this.purchasableProducts().find((item) => item.id === productId);
        return {
          ...line,
          productId,
          unitCost: product && (!line.unitCost || Number(line.unitCost) <= 0)
            ? Number(product.cost || 0)
            : line.unitCost
        };
      }
      if (field === 'quantity' || field === 'unitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }
  removeInvoiceLine(index: number) { this.invoiceForm.lines = this.invoiceForm.lines.filter((_: any, i: number) => i !== index); }

  saveSupplierInvoice() {
    if (!this.invoiceForm.supplierId) { this.toast.error('Supplier is required'); return; }
    const editingExistingInvoice = Boolean(this.invoiceForm.id);
    const payload = {
      supplierId: this.invoiceForm.supplierId,
      purchaseOrderId: this.invoiceForm.purchaseOrderId || null,
      goodsReceiptId: this.invoiceForm.goodsReceiptId || null,
      invoiceNumber: this.invoiceForm.invoiceNumber?.trim(),
      invoiceDate: this.invoiceForm.invoiceDate,
      taxAmount: Number(this.invoiceForm.taxAmount || 0),
      notes: this.invoiceForm.notes?.trim() || null,
      lines: this.invoiceForm.lines.filter((line: any) => line.productId && Number(line.quantity) > 0).map((line: any) => ({
        productId: Number(line.productId),
        quantity: Number(line.quantity),
        unitCost: Number(line.unitCost)
      }))
    };
    if (!payload.invoiceNumber) { this.toast.error('Invoice number is required'); return; }
    if (!payload.invoiceDate) { this.toast.error('Invoice date is required'); return; }
    if (!payload.lines.length) { this.toast.error('Add at least one valid invoice line'); return; }
    const request = editingExistingInvoice
      ? this.api.put(`/api/supplier-invoices/${this.invoiceForm.id}`, payload)
      : this.api.post('/api/supplier-invoices', payload);
    request.subscribe({
      next: (saved: any) => {
        this.toast.success(editingExistingInvoice ? 'Supplier invoice updated' : 'Supplier invoice created');
        this.loadInvoices(true);
        this.loadApSummary(true);
        if (saved?.id) {
          this.invoiceForm.id = saved.id;
          this.loadInvoiceAttachments(saved.id);
          this.loadInvoiceMatchWarnings(saved.id);
        }
        this.paymentInvoicePreview.set(saved || null);
        if (!editingExistingInvoice) {
          this.closeDrawer();
        }
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to save supplier invoice'); }
    });
  }

  editInvoice(invoice: any) {
    this.invoiceForm = {
      id: invoice.id,
      supplierId: invoice.supplierId,
      purchaseOrderId: invoice.purchaseOrderId || null,
      goodsReceiptId: invoice.goodsReceiptId || null,
      invoiceNumber: invoice.invoiceNumber || '',
      invoiceDate: invoice.invoiceDate || '',
      taxAmount: invoice.taxAmount || 0,
      notes: invoice.notes || '',
      lines: (invoice.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost
      }))
    };
    this.paymentInvoicePreview.set(invoice);
    this.invoiceEditorTab.set('ITEMS');
    this.loadInvoiceAttachments(invoice.id);
    this.loadInvoiceMatchWarnings(invoice.id);
    this.openDrawer('INVOICE');
  }

  preparePayment(invoice: any) {
    this.paymentInvoicePreview.set(invoice);
    this.paymentForm = {
      id: null,
      supplierInvoiceId: invoice.id,
      amount: invoice.outstandingAmount || 0,
      reference: '',
      notes: ''
    };
    this.selectTab('PAYMENT');
    this.openDrawer('PAYMENT');
  }

  selectInvoiceForPayment(invoiceId: number | null) {
    this.paymentForm.supplierInvoiceId = invoiceId;
    const invoice = this.invoices().find((row) => row.id === invoiceId) || null;
    this.paymentInvoicePreview.set(invoice);
    if (invoice && (!this.paymentForm.amount || this.toNumber(this.paymentForm.amount) <= 0)) {
      this.paymentForm.amount = this.toNumber(invoice.outstandingAmount);
    }
  }

  invoiceSelectedSupplier() {
    return this.suppliers().find((supplier) => supplier.id === this.invoiceForm.supplierId) || null;
  }

  invoiceDocumentNumber() {
    return this.invoiceForm.invoiceNumber?.trim() || 'Draft Invoice';
  }

  invoiceLineUnit(productId: number | null) {
    const product = this.purchasableProducts().find((item) => item.id === productId);
    return product?.purchaseUnitCode || 'EACH';
  }

  invoiceLineAmount(line: any) {
    return this.toNumber(line.quantity) * this.toNumber(line.unitCost);
  }

  invoiceSubtotal() {
    return this.invoiceForm.lines.reduce((sum: number, line: any) => sum + this.invoiceLineAmount(line), 0);
  }

  invoiceTaxAmount() {
    return this.toNumber(this.invoiceForm.taxAmount);
  }

  invoiceTotal() {
    return this.invoiceSubtotal() + this.invoiceTaxAmount();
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
    const receipt = this.receipts().find((row) => row.id === this.invoiceForm.goodsReceiptId);
    const purchaseOrder = this.purchaseOrders().find((row) => row.id === this.invoiceForm.purchaseOrderId);

    if (!this.invoiceForm.purchaseOrderId && !this.invoiceForm.goodsReceiptId) {
      warnings.push('This bill is not linked to a purchase order or goods receipt.');
    }
    if (this.invoiceForm.purchaseOrderId && !this.invoiceForm.goodsReceiptId) {
      warnings.push('This bill is linked to a purchase order but not to a goods receipt yet.');
    }
    if (purchaseOrder && !['PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'].includes(String(purchaseOrder.status || '').toUpperCase())) {
      warnings.push('The linked purchase order is not yet received, so this bill may be early.');
    }

    if (receipt) {
      const receiptQtyByProduct = new Map<number, number>();
      for (const line of receipt.lines || []) {
        receiptQtyByProduct.set(Number(line.productId), Number(line.receivedQuantity || line.quantity || 0));
      }
      for (const line of this.invoiceForm.lines || []) {
        const productId = Number(line.productId || 0);
        if (!productId) continue;
        const receivedQty = receiptQtyByProduct.get(productId);
        if (receivedQty == null) {
          warnings.push(`${this.productName(productId)} is billed but not found on the linked receipt.`);
          continue;
        }
        if (this.toNumber(line.quantity) > receivedQty) {
          warnings.push(`${this.productName(productId)} is billed above the received quantity.`);
        }
      }
      for (const line of receipt.lines || []) {
        const billedLine = (this.invoiceForm.lines || []).find((candidate: any) => Number(candidate.productId) === Number(line.productId));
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
      error: () => this.invoiceAttachments.set([])
    });
  }

  loadInvoiceMatchWarnings(id: number) {
    this.api.post<any>(`/api/supplier-invoices/${id}/match-check`, {}).subscribe({
      next: res => this.invoiceSavedWarnings.set(res?.warnings || []),
      error: () => this.invoiceSavedWarnings.set([])
    });
  }

  uploadInvoiceAttachment(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    if (!this.invoiceForm.id) {
      this.toast.error('Save the supplier invoice before uploading attachments');
      input!.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: (upload) => {
        this.api.post<any>('/api/purchase-attachments', {
          documentType: 'BILL',
          documentId: this.invoiceForm.id,
          fileName: file.name,
          fileUrl: upload.url,
          contentType: file.type || null
        }).subscribe({
          next: () => {
            this.toast.success('Supplier invoice attachment uploaded');
            this.loadInvoiceAttachments(this.invoiceForm.id);
            input!.value = '';
          },
          error: err => {
            input!.value = '';
            if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to attach file to the supplier invoice');
          }
        });
      },
      error: err => {
        input!.value = '';
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to upload file');
      }
    });
  }

  uploadReceiptAttachment(event: Event) {
    this.uploadPurchaseAttachment(event, 'GRN', this.receiptForm.id, () => this.loadReceiptAttachments(this.receiptForm.id), 'Goods receipt attachment uploaded', 'Failed to attach file to the goods receipt');
  }

  uploadPaymentAttachment(event: Event) {
    this.uploadPurchaseAttachment(event, 'PAYMENT', this.paymentForm.id, () => this.loadPaymentAttachments(this.paymentForm.id), 'Supplier payment attachment uploaded', 'Failed to attach file to the supplier payment');
  }

  uploadReturnAttachment(event: Event) {
    this.uploadPurchaseAttachment(event, 'RETURN', this.returnForm.id, () => this.loadReturnAttachments(this.returnForm.id), 'Purchase return attachment uploaded', 'Failed to attach file to the purchase return');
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
      this.toast.error('Save the document before uploading attachments');
      input!.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: (upload) => {
        this.api.post<any>('/api/purchase-attachments', {
          documentType,
          documentId,
          fileName: file.name,
          fileUrl: upload.url,
          contentType: file.type || null
        }).subscribe({
          next: () => {
            this.toast.success(successMessage);
            reload();
            input!.value = '';
          },
          error: err => {
            input!.value = '';
            if (err.status !== 403) this.toast.error(err.error?.message || failureMessage);
          }
        });
      },
      error: err => {
        input!.value = '';
        if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to upload file');
      }
    });
  }

  productName(productId: number) {
    return this.purchasableProducts().find((item) => item.id === productId)?.nameEn
      || this.inventoryProducts().find((item) => item.id === productId)?.nameEn
      || `Product #${productId}`;
  }

  paymentPreviewSupplierName() {
    return this.paymentInvoicePreview()?.supplierName || this.linkedInvoiceSupplierName(this.paymentForm.supplierInvoiceId) || '—';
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
    this.jumpToDocument('INVOICE', invoice?.invoiceNumber ? String(invoice.invoiceNumber) : `Invoice #${invoiceId}`, invoice?.supplierId);
  }

  jumpToReturnSource(purchaseReturn: any) {
    if (purchaseReturn.goodsReceiptId) {
      this.jumpToDocument('GRN', `GRN #${purchaseReturn.goodsReceiptId}`, purchaseReturn.supplierId);
      return;
    }
    if (purchaseReturn.supplierInvoiceId) {
      this.jumpToDocument('INVOICE', `Invoice #${purchaseReturn.supplierInvoiceId}`, purchaseReturn.supplierId);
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

  saveSupplierPayment() {
    if (!this.paymentForm.supplierInvoiceId) { this.toast.error('Invoice is required'); return; }
    if (Number(this.paymentForm.amount || 0) <= 0) { this.toast.error('Payment amount must be greater than zero'); return; }
    this.api.post('/api/supplier-payments', this.paymentForm).subscribe({
      next: () => {
        this.toast.success('Supplier payment recorded');
        this.closeDrawer();
        this.loadInvoices(true);
        this.loadPayments(true);
        this.loadApSummary(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || 'Failed to save supplier payment'); }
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
        unitCost: line.unitCost
      }))
    };
    this.loadReceiptAttachments(receipt.id);
    this.selectTab('GRN');
    this.openDrawer('GRN');
  }

  openPayment(payment: any) {
    this.paymentForm = {
      id: payment.id,
      supplierInvoiceId: payment.supplierInvoiceId,
      amount: payment.amount,
      reference: payment.reference || '',
      notes: payment.notes || ''
    };
    this.paymentInvoicePreview.set(this.invoices().find((invoice) => invoice.id === payment.supplierInvoiceId) || null);
    this.loadPaymentAttachments(payment.id);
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
        unitCost: line.unitCost
      }))
    };
    this.loadReturnAttachments(purchaseReturn.id);
    this.selectTab('RETURN');
    this.openDrawer('RETURN');
  }

  receiptReadonly() {
    return Boolean(this.receiptForm.id);
  }

  paymentReadonly() {
    return Boolean(this.paymentForm.id);
  }

  returnReadonly() {
    return Boolean(this.returnForm.id);
  }

  loadReceiptAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=GRN&documentId=${id}`).subscribe({
      next: res => this.receiptAttachments.set(res || []),
      error: () => this.receiptAttachments.set([])
    });
  }

  loadPaymentAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=PAYMENT&documentId=${id}`).subscribe({
      next: res => this.paymentAttachments.set(res || []),
      error: () => this.paymentAttachments.set([])
    });
  }

  loadReturnAttachments(id: number) {
    this.api.get<any[]>(`/api/purchase-attachments?documentType=RETURN&documentId=${id}`).subscribe({
      next: res => this.returnAttachments.set(res || []),
      error: () => this.returnAttachments.set([])
    });
  }

  addReturnLine() { this.returnForm.lines = [...this.returnForm.lines, { productId: null, quantity: 1, unitCost: 0 }]; }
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
  removeReturnLine(index: number) { this.returnForm.lines = this.returnForm.lines.filter((_: any, i: number) => i !== index); }

  savePurchaseReturn() {
    if (!this.returnForm.supplierId) { this.toast.error(this.t('purchases.return.error_supplier_required')); return; }
    const payload = {
      supplierId: this.returnForm.supplierId,
      goodsReceiptId: this.returnForm.goodsReceiptId || null,
      supplierInvoiceId: this.returnForm.supplierInvoiceId || null,
      returnDate: this.returnForm.returnDate,
      notes: this.returnForm.notes?.trim() || null,
      lines: this.returnForm.lines.filter((line: any) => line.productId && Number(line.quantity) > 0).map((line: any) => ({
        productId: Number(line.productId),
        quantity: Number(line.quantity),
        unitCost: Number(line.unitCost)
      }))
    };
    if (!payload.returnDate) { this.toast.error(this.t('purchases.return.error_date_required')); return; }
    if (!payload.lines.length) { this.toast.error(this.t('purchases.return.error_line_required')); return; }
    this.api.post('/api/purchase-returns', payload).subscribe({
      next: () => {
        this.toast.success(this.t('purchases.return.saved'));
        this.closeDrawer();
        this.loadReturns(true);
        this.loadInvoices(true);
        this.loadApSummary(true);
      },
      error: err => { if (err.status !== 403) this.toast.error(err.error?.message || this.t('purchases.return.error_save')); }
    });
  }

  prepareInvoiceFromReceipt(receipt: any) {
    this.invoiceForm = {
      supplierId: receipt.supplierId,
      purchaseOrderId: receipt.purchaseOrderId,
      goodsReceiptId: receipt.id,
      invoiceNumber: '',
      invoiceDate: new Date().toISOString().slice(0, 10),
      taxAmount: 0,
      notes: receipt.notes || '',
      lines: (receipt.lines || []).map((line: any) => ({
        productId: line.productId,
        quantity: line.receivedQuantity || line.quantity,
        unitCost: line.unitCost
      }))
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
        unitCost: line.unitCost
      }))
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
        unitCost: line.unitCost
      }))
    };
    this.selectTab('RETURN');
    this.openDrawer('RETURN');
  }

  agingAmount(bucket: string) {
    const match = (this.apSummary().aging || []).find((item: any) => item.bucket === bucket);
    return Number(match?.amount || 0);
  }

  purchaseOrderStatusLabel(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'DRAFT': return 'Draft';
      case 'SUBMITTED':
      case 'APPROVED': return 'Pending';
      case 'PARTIALLY_RECEIVED': return 'Partial';
      case 'RECEIVED':
      case 'CLOSED': return 'Closed';
      case 'CANCELLED': return 'Cancelled';
      default: return status || 'Draft';
    }
  }

  purchaseOrderStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'DRAFT': return 'pos-pill-muted';
      case 'SUBMITTED':
      case 'APPROVED': return 'pos-pill-warning';
      case 'PARTIALLY_RECEIVED': return 'bg-sky-100 text-sky-800';
      case 'RECEIVED':
      case 'CLOSED': return 'pos-pill-success';
      case 'CANCELLED': return 'pos-pill-danger';
      default: return 'pos-pill-muted';
    }
  }

  invoiceStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'OPEN': return 'pos-pill-warning';
      case 'PARTIAL': return 'bg-sky-100 text-sky-800';
      case 'PAID': return 'pos-pill-success';
      default: return 'pos-pill-muted';
    }
  }

  isOverdue(invoice: { dueDate?: string | null; status?: string }): boolean {
    if (!invoice.dueDate || invoice.status === 'PAID' || invoice.status === 'VOID') return false;
    return new Date(invoice.dueDate) < new Date();
  }

  returnStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'PENDING': return 'pos-pill-warning';
      case 'APPROVED': return 'pos-pill-success';
      case 'CANCELLED': return 'pos-pill-danger';
      default: return 'pos-pill-muted';
    }
  }

  returnStatusLabel(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'PENDING': return this.t('purchases.return.status_pending');
      case 'APPROVED': return this.t('purchases.return.status_approved');
      case 'CANCELLED': return this.t('purchases.return.status_cancelled');
      default: return status || '—';
    }
  }

  private filterDocuments(rows: any[], fields: string[], lineFields: string[] = []) {
    const query = this.query.trim().toLowerCase();
    return rows.filter((row) => {
      if (this.supplierFilterId != null && Number(row.supplierId) !== Number(this.supplierFilterId)) return false;
      if (!query) return true;
      const fieldMatch = fields.some((field) => String(row?.[field] ?? '').toLowerCase().includes(query));
      const lineMatch = Array.isArray(row?.lines) && row.lines.some((line: any) =>
        lineFields.some((field) => String(line?.[field] ?? '').toLowerCase().includes(query))
      );
      return fieldMatch || lineMatch;
    });
  }
}
