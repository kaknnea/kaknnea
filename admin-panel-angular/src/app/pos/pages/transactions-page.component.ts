import { Component, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIf } from '@angular/common';
import { NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ShiftService } from '../services/shift.service';
import { SaleService, Sale } from '../services/sale.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
  standalone: true,
  imports: [CommonModule, NgIf, NgFor, FormsModule, RouterLink, IconComponent, ManagerApprovalModalComponent],
  styleUrls: ['./transactions-page.component.css'],
  template: `
    <div class="transactions-page-container">
      <!-- Header Section -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-info">
            <h1 class="page-title"><app-icon name="receipt_long" size="1.5rem" ariaHidden="true"></app-icon> {{ t('transactions.title') }}</h1>
            <p class="page-subtitle">{{ t('transactions.subtitle') }}</p>
          </div>
          <div class="header-stats">
            <div class="stat-card">
              <div class="stat-icon"><app-icon name="receipt_long" size="1.5rem" ariaHidden="true"></app-icon></div>
              <div class="stat-info">
                <div class="stat-value">{{ filteredSales().length }}</div>
                <div class="stat-label">{{ t('transactions.filtered_transactions') }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Search and Filters -->
        <div class="search-section">
          <div class="search-input-wrapper">
            <div class="search-icon"><app-icon name="search" size="1.25rem" ariaHidden="true"></app-icon></div>
            <input
              type="text"
              class="search-input"
              [placeholder]="t('transactions.search_placeholder')"
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
            />
          </div>
          <div class="date-filter-group">
            <div class="date-field">
              <label class="date-label">{{ t('common.date_from') }}</label>
              <input
                type="date"
                class="date-input"
                [ngModel]="dateFrom()"
                (ngModelChange)="dateFrom.set($event || '')"
              />
            </div>
            <div class="date-field">
              <label class="date-label">{{ t('common.date_to') }}</label>
              <input
                type="date"
                class="date-input"
                [ngModel]="dateTo()"
                (ngModelChange)="dateTo.set($event || '')"
              />
            </div>
          </div>
          <div class="view-controls">
            <button class="filter-btn" [class.active]="viewMode() === 'list'" (click)="viewMode.set('list')">
              <app-icon name="view_list" size="1rem" ariaHidden="true"></app-icon>
              {{ t('transactions.list') }}
            </button>
            <button class="filter-btn" [class.active]="viewMode() === 'grid'" (click)="viewMode.set('grid')">
              <app-icon name="grid_view" size="1rem" ariaHidden="true"></app-icon>
              {{ t('transactions.grid') }}
            </button>
            <button class="filter-btn" (click)="clearFilters()">
              <app-icon name="clear" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.clear') }}
            </button>
          </div>
        </div>

        <div *ngIf="hasCustomerFilter()" class="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {{ t('transactions.filtered_for_customer') }}
          <strong>{{ customerFilterLabel() || ('#' + customerFilterId()) }}</strong>.
          {{ t('transactions.filtered_for_customer_hint') }}
        </div>
      </div>

      <div class="transactions-list" *ngIf="filteredSales().length > 0 && viewMode() === 'list'">
        <div class="transactions-list-header">
          <div>{{ t('transactions.invoice') }}</div>
          <div>{{ t('transactions.date_cashier_customer') }}</div>
          <div>{{ t('sales_orders.total') }}</div>
          <div>{{ t('transactions.paid') }}</div>
          <div>{{ t('common.balance') }}</div>
          <div>{{ t('transactions.status') }}</div>
          <div>{{ t('transactions.actions') }}</div>
        </div>
        <a
          *ngFor="let sale of pagedSales(); trackBy: trackBySaleId"
          class="transaction-list-row"
          [routerLink]="['/invoice', sale.id]"
        >
          <div class="invoice-number">{{ sale.invoiceNumber }}</div>
          <div class="list-main">
            <div class="list-meta">
              <span>{{ sale.createdAt | date:'medium' }}</span>
              <span>{{ sale.cashierName || t('transactions.unknown_cashier') }}</span>
              <span>{{ sale.customerName || t('transactions.walk_in_customer') }}</span>
            </div>
          </div>
          <div class="list-cell amount-value total">៛ {{ sale.grandTotal | number }}</div>
          <div class="list-cell amount-value paid">៛ {{ sale.paidAmount | number }}</div>
          <div class="list-cell amount-value balance">
            <span *ngIf="sale.grandTotal - sale.paidAmount > 0; else noBalance">
              ៛ {{ (sale.grandTotal - sale.paidAmount) | number }}
            </span>
            <ng-template #noBalance>៛ 0</ng-template>
          </div>
          <div class="status-badge" [ngClass]="getStatusClass(sale.status)">
            <span class="status-icon">{{ getStatusIcon(sale.status) }}</span>
            <span class="status-text">{{ sale.status }}</span>
          </div>
          <div class="list-actions">
            <button class="action-btn primary" [routerLink]="['/invoice', sale.id]" (click)="$event.stopPropagation()">
              <app-icon name="receipt_long" size="1.05rem" ariaHidden="true" class="btn-icon"></app-icon>
              {{ t('common.view') }}
            </button>
            <button *ngIf="canRefundSale(sale.status, sale.paidAmount)" class="action-btn secondary" (click)="openRefundModal(sale); $event.preventDefault(); $event.stopPropagation()">
              <app-icon name="undo" size="1.05rem" ariaHidden="true" class="btn-icon"></app-icon>
              {{ t('pos.cashier.refund_sale') }}
            </button>
          </div>
        </a>
      </div>

      <!-- Transactions Grid -->
      <div class="transactions-grid" *ngIf="filteredSales().length > 0 && viewMode() === 'grid'">
        <div
          *ngFor="let sale of pagedSales(); let i = index; trackBy: trackBySaleId"
          class="transaction-card"
          [routerLink]="['/invoice', sale.id]"
        >
          <div class="card-header">
            <div class="invoice-info">
              <div class="invoice-number">{{ sale.invoiceNumber }}</div>
              <div class="transaction-date">{{ sale.createdAt | date:'short' }}</div>
            </div>
            <div class="status-badge" [ngClass]="getStatusClass(sale.status)">
              <span class="status-icon">{{ getStatusIcon(sale.status) }}</span>
              <span class="status-text">{{ sale.status }}</span>
            </div>
          </div>

          <div class="card-content">
            <div class="customer-info">
              <div class="customer-label">{{ t('customers.title') }}</div>
              <div class="customer-name">{{ sale.customerName || t('transactions.walk_in_customer') }}</div>
            </div>

            <div class="amount-section">
              <div class="amount-row">
                <span class="amount-label">{{ t('sales_orders.total') }}:</span>
                <span class="amount-value total">៛ {{ sale.grandTotal | number }}</span>
              </div>
              <div class="amount-row">
                <span class="amount-label">{{ t('transactions.paid') }}:</span>
                <span class="amount-value paid">៛ {{ sale.paidAmount | number }}</span>
              </div>
              <div class="amount-row" *ngIf="sale.grandTotal - sale.paidAmount > 0">
                <span class="amount-label">{{ t('common.balance') }}:</span>
                <span class="amount-value balance">៛ {{ (sale.grandTotal - sale.paidAmount) | number }}</span>
              </div>
            </div>
          </div>

          <div class="card-actions">
            <button class="action-btn primary" [routerLink]="['/invoice', sale.id]">
              <app-icon name="receipt_long" size="1.25rem" ariaHidden="true" class="btn-icon"></app-icon>
              {{ t('transactions.view_receipt') }}
            </button>
            <button *ngIf="canRefundSale(sale.status, sale.paidAmount)" class="action-btn secondary" (click)="openRefundModal(sale); $event.preventDefault(); $event.stopPropagation()">
              <app-icon name="undo" size="1.25rem" ariaHidden="true" class="btn-icon"></app-icon>
              {{ t('pos.cashier.refund_sale') }}
            </button>
            <button class="action-btn secondary">
              <app-icon name="smartphone" size="1.25rem" ariaHidden="true" class="btn-icon"></app-icon>
              {{ t('transactions.send_receipt') }}
            </button>
          </div>
        </div>
      </div>

      <div class="transactions-pagination" *ngIf="filteredSales().length > 0">
        <div class="pagination-meta">
          {{ t('transactions.showing') }} {{ pageStart() + 1 }}-{{ pageEnd() }} {{ t('transactions.of') }} {{ filteredSales().length }}
        </div>
        <div class="pagination-controls">
          <button class="filter-btn" [disabled]="currentPage() === 1" (click)="goToPreviousPage()">{{ t('common.previous') }}</button>
          <span class="pagination-page">{{ t('common.page') }} {{ currentPage() }} {{ t('transactions.of') }} {{ totalPages() }}</span>
          <button class="filter-btn" [disabled]="currentPage() === totalPages()" (click)="goToNextPage()">{{ t('common.next') }}</button>
        </div>
      </div>

      <!-- Empty State -->
      <div class="empty-state" *ngIf="filteredSales().length === 0 && !transactionsLoading()">
        <div class="empty-icon"><app-icon name="receipt_long" size="3rem" ariaHidden="true"></app-icon></div>
        <h3 class="empty-title">{{ t('transactions.empty_title') }}</h3>
        <p class="empty-subtitle">{{ t('transactions.empty_subtitle') }}</p>
        <button class="reset-btn" (click)="clearFilters()">{{ t('transactions.clear_filters') }}</button>
      </div>

      <div class="empty-state" *ngIf="transactionsLoading()">
        <div class="empty-icon"><app-icon name="sync" size="3rem" ariaHidden="true"></app-icon></div>
        <h3 class="empty-title">{{ t('transactions.loading_title') }}</h3>
        <p class="empty-subtitle">{{ t('transactions.loading_subtitle') }}</p>
      </div>

      <!-- Receipt Preview Modal (if needed) -->
      <div *ngIf="receipt()" class="receipt-preview-modal">
        <div class="modal-content">
          <div class="modal-header">
            <h3>{{ t('transactions.receipt_preview') }}</h3>
            <button class="close-btn" (click)="receipt.set(null)">×</button>
          </div>
          <div class="receipt-content">
            <div class="text-sm font-semibold">{{ receipt()?.businessName }}</div>
            <div class="mt-2 text-sm">{{ t('transactions.sale_number') }} #{{ receipt()?.saleId }}</div>
            <div class="mt-2 text-sm">{{ t('sales_orders.total') }}: {{ receipt()?.grandTotal }}</div>
            <div class="mt-2 text-xs text-slate-500">{{ receipt()?.footer }}</div>
          </div>
        </div>
      </div>

      <div *ngIf="showRefundModal()" class="receipt-preview-modal" (click)="closeRefundModal()">
        <div class="modal-content max-w-2xl" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ t('transactions.refund_sale_title') }} #{{ refundForm().saleId }}</h3>
            <button class="close-btn" (click)="closeRefundModal()">×</button>
          </div>
          <div class="receipt-content">
            <div *ngIf="!shiftService.currentShift()" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {{ t('transactions.open_shift_for_refund') }}
            </div>
            <div *ngIf="refundPreviewLoading()" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
              {{ t('transactions.loading_sale_lines') }}
            </div>
            <div *ngIf="!refundPreviewLoading() && refundLines().length" class="space-y-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                {{ t('transactions.select_return_quantities') }}
              </div>
              <div *ngFor="let line of refundLines(); let i = index" class="rounded-xl border border-slate-200 bg-white px-3 py-3">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="font-semibold text-slate-900">{{ line.name }}</div>
                    <div class="text-xs text-slate-500">
                      {{ t('transactions.sold') }}: {{ line.soldQty }} • {{ t('transactions.refunded') }}: {{ line.refundedQty }} • {{ t('common.available') }}: {{ line.refundableQty }}
                    </div>
                  </div>
                  <div class="w-28">
                    <label class="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{{ t('transactions.return_qty') }}</label>
                    <input
                      class="search-input"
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
            </div>
            <div class="mt-4 grid gap-3">
              <div>
                <label class="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{{ t('transactions.amount_khr') }}</label>
                <input
                  class="search-input mt-1"
                  type="number"
                  [ngModel]="refundForm().amount"
                  (ngModelChange)="updateRefund('amount', $event)"
                  [readonly]="selectedRefundLines().length > 0"
                />
                <div class="mt-1 text-[11px] text-slate-400" *ngIf="selectedRefundLines().length > 0">{{ t('transactions.calculated_from_lines') }}</div>
                <div class="mt-1 text-[11px] text-amber-600" *ngIf="refundLines().length > 0 && selectedRefundLines().length === 0">{{ t('transactions.manual_refund_requires_manager') }}</div>
              </div>
              <div>
                <label class="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{{ t('transactions.method') }}</label>
                <select class="search-input mt-1" [ngModel]="refundForm().method" (ngModelChange)="updateRefund('method', $event)">
                  <option [ngValue]="'CASH'">{{ t('sales_orders.terms_cash') }}</option>
                  <option [ngValue]="'KHQR'">KHQR</option>
                  <option [ngValue]="'ABA'">ABA</option>
                  <option [ngValue]="'WING'">Wing</option>
                  <option [ngValue]="'CARD'">{{ t('sales_orders.method_card') }}</option>
                  <option [ngValue]="'BANK_TRANSFER'">{{ t('sales_orders.method_bank_transfer') }}</option>
                </select>
              </div>
              <div>
                <label class="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{{ t('transactions.reason') }}</label>
                <textarea class="search-input mt-1" rows="3" [ngModel]="refundForm().reason" (ngModelChange)="updateRefund('reason', $event)"></textarea>
              </div>
              <div *ngIf="refundRequiresApproval()" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {{ t('transactions.manager_approval_required') }}
              </div>
            </div>
            <div class="mt-4 flex justify-end gap-2">
              <button class="filter-btn" (click)="closeRefundModal()">{{ t('common.cancel') }}</button>
              <button class="action-btn primary" (click)="submitRefund()" [disabled]="refundLoading()">{{ t('pos.cashier.refund_sale') }}</button>
            </div>
          </div>
        </div>
      </div>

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
  `
})

export class TransactionsPageComponent {
  shiftService = inject(ShiftService);
  saleService = inject(SaleService);
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  apiBase = (window as any).__env?.apiUrl || 'http://localhost:8080';
  receipt = signal<any>(null);
  saleId = signal('');
  search = signal('');
  dateFrom = signal('');
  dateTo = signal('');
  viewMode = signal<'list' | 'grid'>('list');
  currentPage = signal(1);
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  pageSize = 12;
  transactionsLoading = signal(false);
  private transactionsSearchTimer: ReturnType<typeof setTimeout> | null = null;
  showRefundModal = signal(false);
  showRefundApprovalModal = signal(false);
  refundLoading = signal(false);
  refundPreviewLoading = signal(false);
  refundForm = signal({ saleId: 0, amount: 0, maxAmount: 0, method: 'CASH', reason: '' });
  refundLines = signal<RefundLineForm[]>([]);
  pendingRefundRequest = signal<any | null>(null);

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.search.set(params.get('q') || '');
      this.dateFrom.set(params.get('from') || '');
      this.dateTo.set(params.get('to') || '');
      this.viewMode.set(params.get('view') === 'grid' ? 'grid' : 'list');
      const customerId = Number(params.get('customerId') || 0);
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
    });

    this.loadTransactions();
    this.shiftService.loadCurrent();

    effect(() => {
      const totalPages = this.totalPages();
      const page = this.currentPage();
      this.viewMode();
      if (page > totalPages) {
        this.currentPage.set(totalPages);
      }
    }, { allowSignalWrites: true });

    effect(() => {
      this.search();
      this.dateFrom();
      this.dateTo();
      this.currentPage.set(1);
      this.scheduleTransactionsReload();
    }, { allowSignalWrites: true });
  }

  loadReceipt() {
    const id = this.saleId();
    if (!id) return;
    fetch(`/api/pos/sales/${id}/receipt`)
      .then(r => r.json())
      .then(res => this.receipt.set(res));
  }

  filteredSales = computed(() => {
    const customerId = this.customerFilterId();
    const sales = this.saleService.sales();
    if (!customerId) {
      return sales;
    }
    return sales.filter((sale: any) => Number(sale.customerId || 0) === customerId);
  });

  pagedSales = computed(() => {
    const page = this.currentPage();
    const start = (page - 1) * this.pageSize;
    return this.filteredSales().slice(start, start + this.pageSize);
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredSales().length / this.pageSize)));

  pageStart = computed(() => {
    if (!this.filteredSales().length) {
      return 0;
    }
    return (this.currentPage() - 1) * this.pageSize;
  });

  pageEnd = computed(() => Math.min(this.pageStart() + this.pageSize, this.filteredSales().length));

  clearFilters() {
    this.clearTransactionsSearchTimer();
    this.search.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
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
    this.currentPage.update((page) => Math.max(1, page - 1));
  }

  goToNextPage() {
    this.currentPage.update((page) => Math.min(this.totalPages(), page + 1));
  }

  canRefundSale(status: string, paidAmount: number): boolean {
    return ['PAID', 'PARTIALLY_REFUNDED'].includes(status) && Number(paidAmount || 0) > 0;
  }

  openRefundModal(sale: Sale) {
    if (!this.canRefundSale(sale.status, sale.paidAmount)) {
      this.toast.error(this.t('transactions.error_cannot_refund'));
      return;
    }
    if (!this.shiftService.currentShift()) {
      this.toast.error(this.t('transactions.error_open_shift'));
      return;
    }
    this.refundForm.set({ saleId: sale.id, amount: Number(sale.paidAmount || 0), maxAmount: Number(sale.paidAmount || 0), method: 'CASH', reason: '' });
    this.refundLines.set([]);
    this.pendingRefundRequest.set(null);
    this.showRefundModal.set(true);
    this.refundPreviewLoading.set(true);
    this.api.get<any>(`/api/pos/sales/${sale.id}/receipt`).subscribe({
      next: (receipt) => {
        const lines = (receipt?.lines || [])
          .map((line: any) => {
            const soldQty = Number(line.qty || 0);
            const refundedQty = Number(line.refundedQty || 0);
            const refundableQty = Math.max(0, soldQty - refundedQty);
            const lineTotal = Number(line.lineTotal);
            const unitPrice = Number(line.unitPrice || 0);
            const effectiveUnitPrice = soldQty > 0 && Number.isFinite(lineTotal) && lineTotal > 0
              ? Number((lineTotal / soldQty).toFixed(2))
              : unitPrice;
            return {
              saleLineId: Number(line.saleLineId || 0),
              name: line.nameKm || line.nameEn || this.t('transactions.item'),
              soldQty,
              refundedQty,
              refundableQty,
              unitPrice: effectiveUnitPrice,
              selectedQty: 0
            } satisfies RefundLineForm;
          })
          .filter((line: RefundLineForm) => line.saleLineId > 0 && line.refundableQty > 0);
        this.refundLines.set(lines);
      },
      error: () => {
        this.refundLines.set([]);
      },
      complete: () => this.refundPreviewLoading.set(false)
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
    const calculatedAmount = lines.reduce((sum, line) => sum + (line.selectedQty * line.unitPrice), 0);
    this.refundForm.set({ ...this.refundForm(), amount: Number(calculatedAmount.toFixed(2)) });
  }

  selectedRefundLines() {
    return this.refundLines()
      .filter(line => line.selectedQty > 0)
      .map(line => ({
        saleLineId: line.saleLineId,
        quantity: Number(line.selectedQty)
      }));
  }

  refundRequiresApproval() {
    const payload = this.refundForm();
    const amount = Number(payload.amount || 0);
    const maxAmount = Number(payload.maxAmount || 0);
    const selectedLines = this.selectedRefundLines();
    return selectedLines.length === 0
      || String(payload.method || '').toUpperCase() !== 'CASH'
      || amount >= maxAmount
      || amount >= 50;
  }

  submitRefund() {
    const payload = this.refundForm();
    if (!this.shiftService.currentShift()) {
      this.toast.error(this.t('transactions.error_open_shift'));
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
      reason: payload.reason
    };
    const selectedLines = this.selectedRefundLines();
    if (selectedLines.length > 0) {
      requestBody.lines = selectedLines;
    }
    if (this.refundRequiresApproval()) {
      this.pendingRefundRequest.set(requestBody);
      this.showRefundApprovalModal.set(true);
      return;
    }
    this.postRefund(requestBody);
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
      forceApproval: true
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
      error: (err) => this.toast.error(err.error?.message || this.t('transactions.error_failed_refund')),
      complete: () => this.refundLoading.set(false)
    });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'PAID': return 'status-paid';
      case 'CREDIT': return 'status-credit';
      case 'VOID': return 'status-void';
      case 'PARTIALLY_REFUNDED': return 'status-refunded';
      case 'REFUNDED': return 'status-refunded';
      default: return 'status-default';
    }
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'PAID': return '✅';
      case 'CREDIT': return '⏳';
      case 'VOID': return '❌';
      case 'PARTIALLY_REFUNDED': return '↩️';
      case 'REFUNDED': return '↩️';
      default: return '📄';
    }
  }

  trackBySaleId(index: number, sale: Sale): any {
    return sale.id;
  }

  private loadTransactions() {
    this.clearTransactionsSearchTimer();
    this.transactionsLoading.set(true);
    const filters: {
      query?: string;
      dateFrom?: string;
      dateTo?: string;
    } = {};
    const query = this.search().trim();
    if (query) {
      filters.query = query;
    }
    const from = this.dateFrom();
    if (from) {
      const start = new Date(from);
      start.setHours(0, 0, 0, 0);
      filters.dateFrom = start.toISOString();
    }
    const to = this.dateTo();
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filters.dateTo = end.toISOString();
    }
    this.saleService.searchSales(filters).subscribe({
      next: (sales: any) => {
        const content = Array.isArray(sales) ? sales : sales?.content || [];
        this.saleService.sales.set(content || []);
      },
      error: () => {
        this.saleService.sales.set([]);
      },
      complete: () => {
        this.transactionsLoading.set(false);
      }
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
