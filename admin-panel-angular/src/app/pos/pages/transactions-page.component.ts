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
<div class="sh-page">

  <!-- ── Hero ─────────────────────────────────────────────── -->
  <div class="sh-hero">
    <div class="sh-hero-top">
      <a routerLink="/pos" class="sh-back">
        <app-icon name="arrow_back" size="0.95rem" ariaHidden="true"></app-icon>
        POS
      </a>
      <div class="sh-hero-title">
        <app-icon name="receipt_long" size="1.35rem" ariaHidden="true"></app-icon>
        <h1>{{ t('draftsale.sale_history') }}</h1>
      </div>
    </div>
    <div class="sh-hero-bottom">
      <div class="sh-stats">
        <div class="sh-stat">
          <span class="sh-stat-val">{{ filteredSales().length }}</span>
          <span class="sh-stat-lbl">{{ t('transactions.filtered_transactions') }}</span>
        </div>
        <div class="sh-stat-sep"></div>
        <div class="sh-stat">
          <span class="sh-stat-val sh-col-total">{{ totalAmount() | number:'1.0-0' }}</span>
          <span class="sh-stat-lbl">{{ t('transactions.total_khr') }}</span>
        </div>
        <div class="sh-stat-sep"></div>
        <div class="sh-stat">
          <span class="sh-stat-val sh-col-paid">{{ totalPaid() | number:'1.0-0' }}</span>
          <span class="sh-stat-lbl">{{ t('transactions.paid_khr') }}</span>
        </div>
        <ng-container *ngIf="totalBalance() > 0">
          <div class="sh-stat-sep"></div>
          <div class="sh-stat">
            <span class="sh-stat-val sh-col-bal">{{ totalBalance() | number:'1.0-0' }}</span>
            <span class="sh-stat-lbl">{{ t('transactions.balance_khr') }}</span>
          </div>
        </ng-container>
      </div>
      <button class="sh-refresh" (click)="refresh()" [title]="t('common.refresh')">
        <app-icon name="refresh" size="1.05rem" ariaHidden="true"></app-icon>
      </button>
    </div>
  </div>

  <!-- ── Filters ───────────────────────────────────────────── -->
  <div class="sh-filters">
    <div class="sh-search-wrap">
      <app-icon name="search" size="1rem" ariaHidden="true" class="sh-search-ico"></app-icon>
      <input
        class="sh-search"
        type="text"
        [placeholder]="t('transactions.search_placeholder')"
        [ngModel]="search()"
        (ngModelChange)="search.set($event)"
      />
    </div>
    <div class="sh-date-presets">
      <button class="sh-preset-chip" [class.sh-preset-on]="datePresetActive('today')" (click)="setDatePreset('today')">{{ t('transactions.today') }}</button>
      <button class="sh-preset-chip" [class.sh-preset-on]="datePresetActive('week')"  (click)="setDatePreset('week')">{{ t('transactions.this_week') }}</button>
      <button class="sh-preset-chip" [class.sh-preset-on]="datePresetActive('month')" (click)="setDatePreset('month')">{{ t('transactions.this_month') }}</button>
    </div>
    <div class="sh-dates">
      <input class="sh-date-in" type="date" [ngModel]="dateFrom()" (ngModelChange)="dateFrom.set($event || ''); currentPage.set(1); loadTransactions()" [title]="t('transactions.from')" />
      <span class="sh-date-arrow">→</span>
      <input class="sh-date-in" type="date" [ngModel]="dateTo()"   (ngModelChange)="dateTo.set($event || '');   currentPage.set(1); loadTransactions()" [title]="t('transactions.to')" />
    </div>
    <div class="sh-status-chips">
      <button
        *ngFor="let s of statusOptions"
        class="sh-chip"
        [class.sh-chip-on]="statusFilter() === s.value"
        (click)="statusFilter.set(s.value)"
      >{{ t(s.labelKey) }}</button>
    </div>
    <div class="sh-view-row">
      <button class="sh-view-btn" [class.sh-view-on]="viewMode() === 'list'" (click)="viewMode.set('list')" [title]="t('transactions.list')">
        <app-icon name="format_list_bulleted" size="1rem" ariaHidden="true"></app-icon>
      </button>
      <button class="sh-view-btn" [class.sh-view-on]="viewMode() === 'grid'" (click)="viewMode.set('grid')" [title]="t('transactions.grid')">
        <app-icon name="view_quilt" size="1rem" ariaHidden="true"></app-icon>
      </button>
      <button class="sh-clear" (click)="clearFilters()" [title]="t('transactions.clear_filters')">
        <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
      </button>
    </div>
  </div>

  <!-- Customer filter notice -->
  <div *ngIf="hasCustomerFilter()" class="sh-customer-notice">
    <app-icon name="person" size="1rem" ariaHidden="true"></app-icon>
    {{ t('transactions.filtered_for_customer') }} <strong>{{ customerFilterLabel() || ('#' + customerFilterId()) }}</strong>
    <button class="sh-notice-clear" (click)="clearFilters()">
      <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
    </button>
  </div>

  <!-- ── Loading ───────────────────────────────────────────── -->
  <div *ngIf="transactionsLoading()" class="sh-loading">
    <div class="sh-spinner"></div>
    <span>{{ t('transactions.loading_title') }}</span>
  </div>

  <!-- ── List View ─────────────────────────────────────────── -->
  <div *ngIf="!transactionsLoading() && filteredSales().length > 0 && viewMode() === 'list'" class="sh-list">
    <div class="sh-list-head">
      <div class="shc-inv">{{ t('transactions.invoice') }}</div>
      <div class="shc-cust">{{ t('customer') }}</div>
      <div class="shc-date">{{ t('common.date') }}</div>
      <div class="shc-num">{{ t('transactions.total') }}</div>
      <div class="shc-num">{{ t('transactions.paid') }}</div>
      <div class="shc-num">{{ t('common.balance') }}</div>
      <div class="shc-status">{{ t('transactions.status') }}</div>
      <div class="shc-act"></div>
    </div>
    <a
      *ngFor="let sale of pagedSales(); trackBy: trackBySaleId"
      class="sh-row"
      [routerLink]="['/invoice', sale.id]"
    >
      <div class="shc-inv sh-inv-num">#{{ sale.invoiceNumber }}</div>
      <div class="shc-cust">
        <span class="sh-cust-name">{{ sale.customerName || t('transactions.walk_in') }}</span>
        <span class="sh-cashier-name">{{ sale.cashierName || t('transactions.unknown_cashier') }}</span>
      </div>
      <div class="shc-date sh-date-text">{{ sale.createdAt | date:'dd MMM, HH:mm' }}</div>
      <div class="shc-num sh-col-total">{{ sale.grandTotal | number:'1.0-0' }}</div>
      <div class="shc-num sh-col-paid">{{ sale.paidAmount | number:'1.0-0' }}</div>
      <div class="shc-num">
        <span *ngIf="(sale.grandTotal - sale.paidAmount) > 0; else noBal" class="sh-col-bal">
          {{ (sale.grandTotal - sale.paidAmount) | number:'1.0-0' }}
        </span>
        <ng-template #noBal><span class="sh-zero">—</span></ng-template>
      </div>
      <div class="shc-status">
        <span class="sh-badge" [ngClass]="badgeClass(sale.status)">{{ statusLabel(sale.status) }}</span>
      </div>
      <div class="shc-act sh-row-acts" (click)="$event.preventDefault()">
        <a
          class="sh-icon-btn sh-icon-view"
          [routerLink]="['/invoice', sale.id]"
          (click)="$event.stopPropagation()"
          [title]="t('transactions.view_receipt')"
        >
          <app-icon name="visibility" size="0.95rem" ariaHidden="true"></app-icon>
        </a>
        <button
          *ngIf="canRefundSale(sale.status, sale.paidAmount)"
          class="sh-icon-btn sh-icon-refund"
          (click)="openRefundModal(sale); $event.stopPropagation()"
          [title]="t('transactions.refund')"
        >
          <app-icon name="undo" size="0.95rem" ariaHidden="true"></app-icon>
        </button>
      </div>
    </a>
  </div>

  <!-- ── Grid View ─────────────────────────────────────────── -->
  <div *ngIf="!transactionsLoading() && filteredSales().length > 0 && viewMode() === 'grid'" class="sh-grid">
    <a
      *ngFor="let sale of pagedSales(); trackBy: trackBySaleId"
      class="sh-card"
      [routerLink]="['/invoice', sale.id]"
    >
      <div class="sh-card-head">
        <div>
          <div class="sh-inv-num">#{{ sale.invoiceNumber }}</div>
          <div class="sh-date-text sh-card-date">{{ sale.createdAt | date:'dd MMM yyyy, HH:mm' }}</div>
        </div>
        <span class="sh-badge" [ngClass]="badgeClass(sale.status)">{{ statusLabel(sale.status) }}</span>
      </div>
      <div class="sh-card-cust">
        <app-icon name="person" size="0.85rem" ariaHidden="true"></app-icon>
        <span>{{ sale.customerName || t('transactions.walk_in_customer') }}</span>
      </div>
      <div class="sh-card-amounts">
        <div class="sh-ca-row">
          <span class="sh-ca-lbl">{{ t('transactions.total') }}</span>
          <span class="sh-col-total sh-ca-val">{{ sale.grandTotal | number:'1.0-0' }} ៛</span>
        </div>
        <div class="sh-ca-row">
          <span class="sh-ca-lbl">{{ t('transactions.paid') }}</span>
          <span class="sh-col-paid sh-ca-val">{{ sale.paidAmount | number:'1.0-0' }} ៛</span>
        </div>
        <div class="sh-ca-row" *ngIf="(sale.grandTotal - sale.paidAmount) > 0">
          <span class="sh-ca-lbl">{{ t('common.balance') }}</span>
          <span class="sh-col-bal sh-ca-val">{{ (sale.grandTotal - sale.paidAmount) | number:'1.0-0' }} ៛</span>
        </div>
      </div>
      <div class="sh-card-foot" (click)="$event.preventDefault()">
        <a class="sh-card-act sh-ca-view" [routerLink]="['/invoice', sale.id]" (click)="$event.stopPropagation()">
          <app-icon name="visibility" size="0.9rem" ariaHidden="true"></app-icon> {{ t('transactions.view') }}
        </a>
        <button
          *ngIf="canRefundSale(sale.status, sale.paidAmount)"
          class="sh-card-act sh-ca-refund"
          (click)="openRefundModal(sale); $event.stopPropagation()"
        >
          <app-icon name="undo" size="0.9rem" ariaHidden="true"></app-icon> {{ t('transactions.refund') }}
        </button>
      </div>
    </a>
  </div>

  <!-- ── Empty State ───────────────────────────────────────── -->
  <div *ngIf="!transactionsLoading() && filteredSales().length === 0" class="sh-empty">
    <div class="sh-empty-ico">
      <app-icon name="receipt_long" size="2.25rem" ariaHidden="true"></app-icon>
    </div>
    <h3>{{ t('transactions.empty_title') }}</h3>
    <p>{{ hasCustomerFilter() ? t('transactions.empty_customer_subtitle') : t('transactions.empty_subtitle') }}</p>
    <button class="sh-empty-btn" (click)="clearFilters()">{{ t('transactions.clear_filters') }}</button>
  </div>

  <!-- ── Pagination ────────────────────────────────────────── -->
  <div *ngIf="!transactionsLoading() && totalPages() > 1" class="sh-pager">
    <span class="sh-pager-info">{{ pageStart() + 1 }}–{{ pageEnd() }} {{ t('transactions.of') }} {{ filteredSales().length }}</span>
    <div class="sh-pager-btns">
      <button class="sh-pager-btn" [disabled]="currentPage() === 1" (click)="goToPreviousPage()">
        <app-icon name="keyboard_double_arrow_left" size="0.95rem" ariaHidden="true"></app-icon>
        {{ t('common.prev') }}
      </button>
      <span class="sh-pager-num">{{ currentPage() }} / {{ totalPages() }}</span>
      <button class="sh-pager-btn" [disabled]="currentPage() === totalPages()" (click)="goToNextPage()">
        {{ t('common.next') }}
        <app-icon name="keyboard_double_arrow_right" size="0.95rem" ariaHidden="true"></app-icon>
      </button>
    </div>
  </div>

  <!-- ── Refund Modal ──────────────────────────────────────── -->
  <div *ngIf="showRefundModal()" class="sh-modal-overlay" (click)="closeRefundModal()">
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
        <div *ngIf="!shiftService.currentShift()" class="sh-alert sh-alert-warn">
          <app-icon name="warning" size="1rem" ariaHidden="true"></app-icon>
          {{ t('transactions.open_shift_for_refund') }}
        </div>
        <div *ngIf="refundPreviewLoading()" class="sh-modal-loading">
          <div class="sh-spinner"></div> {{ t('transactions.loading_sale_lines') }}
        </div>
        <div *ngIf="!refundPreviewLoading() && refundLines().length" class="sh-refund-lines">
          <p class="sh-lines-hint">{{ t('transactions.select_return_quantities') }}</p>
          <div *ngFor="let line of refundLines(); let i = index" class="sh-refund-line">
            <div class="sh-line-info">
              <span class="sh-line-name">{{ line.name }}</span>
              <span class="sh-line-meta">{{ t('transactions.sold') }}: {{ line.soldQty }} · {{ t('transactions.refunded') }}: {{ line.refundedQty }} · {{ t('transactions.available') }}: {{ line.refundableQty }}</span>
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
        </div>
        <div class="sh-refund-fields">
          <div class="sh-field">
            <label class="sh-field-lbl">{{ t('transactions.amount_khr') }}</label>
            <input class="sh-field-in" type="number" [ngModel]="refundForm().amount" (ngModelChange)="updateRefund('amount', $event)" [readonly]="selectedRefundLines().length > 0" />
            <span *ngIf="selectedRefundLines().length > 0" class="sh-field-hint">{{ t('transactions.calculated_from_lines') }}</span>
            <span *ngIf="refundLines().length > 0 && selectedRefundLines().length === 0" class="sh-field-hint sh-field-warn">{{ t('transactions.manual_refund_requires_manager') }}</span>
          </div>
          <div class="sh-field">
            <label class="sh-field-lbl">{{ t('transactions.method') }}</label>
            <select class="sh-field-in" [ngModel]="refundForm().method" (ngModelChange)="updateRefund('method', $event)">
              <option ngValue="CASH">{{ paymentMethodLabel('CASH') }}</option>
              <option ngValue="KHQR">{{ paymentMethodLabel('KHQR') }}</option>
              <option ngValue="ABA">{{ paymentMethodLabel('ABA') }}</option>
              <option ngValue="WING">{{ paymentMethodLabel('WING') }}</option>
              <option ngValue="CARD">{{ paymentMethodLabel('CARD') }}</option>
              <option ngValue="BANK_TRANSFER">{{ paymentMethodLabel('BANK_TRANSFER') }}</option>
            </select>
          </div>
          <div class="sh-field">
            <label class="sh-field-lbl">{{ t('transactions.reason') }}</label>
            <textarea class="sh-field-in sh-field-ta" rows="3" [ngModel]="refundForm().reason" (ngModelChange)="updateRefund('reason', $event)"></textarea>
          </div>
          <div *ngIf="refundRequiresApproval()" class="sh-alert sh-alert-warn">
            <app-icon name="warning" size="1rem" ariaHidden="true"></app-icon>
            {{ t('transactions.manager_approval_required') }}
          </div>
        </div>
        <div class="sh-modal-foot">
          <button class="sh-modal-cancel" (click)="closeRefundModal()">{{ t('common.cancel') }}</button>
          <button class="sh-modal-submit" (click)="submitRefund()" [disabled]="refundLoading()">
            <app-icon name="undo" size="0.95rem" ariaHidden="true"></app-icon>
            {{ refundLoading() ? t('transactions.processing') : t('transactions.process_refund') }}
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Receipt Preview Modal -->
  <div *ngIf="receipt()" class="sh-modal-overlay" (click)="receipt.set(null)">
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
          <div class="mt-2 text-sm">{{ t('transactions.sale_number') }} #{{ receipt()?.saleId }}</div>
          <div class="mt-1 text-sm">{{ t('transactions.total') }}: {{ receipt()?.grandTotal }}</div>
          <div class="mt-2 text-xs text-slate-500">{{ receipt()?.footer }}</div>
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

  statusOptions = [
    { value: 'ALL',                labelKey: 'common.all' },
    { value: 'PAID',               labelKey: 'transactions.status_paid' },
    { value: 'CREDIT',             labelKey: 'transactions.status_credit' },
    { value: 'PARTIALLY_REFUNDED', labelKey: 'transactions.status_partially_refunded' },
    { value: 'REFUNDED',           labelKey: 'transactions.status_refunded' },
    { value: 'VOID',               labelKey: 'transactions.status_void' },
    { value: 'DRAFT',              labelKey: 'transactions.status_draft' },
  ];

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

  filteredSales = computed(() => {
    const customerId = this.customerFilterId();
    const status = this.statusFilter();
    let sales = this.saleService.sales();
    if (customerId) {
      sales = sales.filter((sale: any) => Number(sale.customerId || 0) === customerId);
    }
    if (status !== 'ALL') {
      sales = sales.filter((sale: any) => sale.status === status);
    }
    return sales;
  });

  pagedSales = computed(() => {
    const page = this.currentPage();
    const start = (page - 1) * this.pageSize;
    return this.filteredSales().slice(start, start + this.pageSize);
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredSales().length / this.pageSize)));
  pageStart = computed(() => this.filteredSales().length ? (this.currentPage() - 1) * this.pageSize : 0);
  pageEnd   = computed(() => Math.min(this.pageStart() + this.pageSize, this.filteredSales().length));

  totalAmount  = computed(() => this.filteredSales().reduce((s: number, x: any) => s + Number(x.grandTotal  || 0), 0));
  totalPaid    = computed(() => this.filteredSales().reduce((s: number, x: any) => s + Number(x.paidAmount  || 0), 0));
  totalBalance = computed(() => this.filteredSales().reduce((s: number, x: any) => s + Math.max(0, Number(x.grandTotal || 0) - Number(x.paidAmount || 0)), 0));

  refresh() {
    this.loadTransactions();
  }

  setDatePreset(preset: 'today' | 'week' | 'month') {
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
    } else {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      this.dateFrom.set(toStr(start));
      this.dateTo.set(todayStr);
    }
    this.currentPage.set(1);
    this.loadTransactions();
  }

  datePresetActive(preset: 'today' | 'week' | 'month'): boolean {
    const from = this.dateFrom();
    const to   = this.dateTo();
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
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return from === toStr(start) && to === todayStr;
  }

  clearFilters() {
    this.clearTransactionsSearchTimer();
    this.search.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.statusFilter.set('ALL');
    this.customerFilterId.set(null);
    this.customerFilterLabel.set('');
    this.viewMode.set('list');
    this.currentPage.set(1);
    this.loadTransactions();
  }

  hasCustomerFilter() { return this.customerFilterId() !== null; }
  goToPreviousPage()  { this.currentPage.update(p => Math.max(1, p - 1)); }
  goToNextPage()      { this.currentPage.update(p => Math.min(this.totalPages(), p + 1)); }

  badgeClass(status: string): string {
    const map: Record<string, string> = {
      'PAID':               'sh-badge-paid',
      'CREDIT':             'sh-badge-credit',
      'VOID':               'sh-badge-void',
      'REFUNDED':           'sh-badge-refunded',
      'PARTIALLY_REFUNDED': 'sh-badge-partial',
      'DRAFT':              'sh-badge-draft',
    };
    return map[status] || 'sh-badge-draft';
  }

  statusLabel(status: string): string {
    const keyMap: Record<string, string> = {
      PAID: 'transactions.status_paid',
      CREDIT: 'transactions.status_credit',
      VOID: 'transactions.status_void',
      REFUNDED: 'transactions.status_refunded',
      PARTIALLY_REFUNDED: 'transactions.status_partially_refunded',
      DRAFT: 'transactions.status_draft',
    };
    return this.t(keyMap[status] || 'transactions.status');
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
            const soldQty      = Number(line.qty || 0);
            const refundedQty  = Number(line.refundedQty || 0);
            const refundableQty = Math.max(0, soldQty - refundedQty);
            const lineTotal    = Number(line.lineTotal);
            const unitPrice    = Number(line.unitPrice || 0);
            const effectiveUnitPrice = soldQty > 0 && Number.isFinite(lineTotal) && lineTotal > 0
              ? Number((lineTotal / soldQty).toFixed(2)) : unitPrice;
            return {
              saleLineId: Number(line.saleLineId || 0),
              name: line.nameKm || line.nameEn || this.t('transactions.item'),
              soldQty, refundedQty, refundableQty,
              unitPrice: effectiveUnitPrice,
              selectedQty: 0
            } satisfies RefundLineForm;
          })
          .filter((line: RefundLineForm) => line.saleLineId > 0 && line.refundableQty > 0);
        this.refundLines.set(lines);
      },
      error:    () => this.refundLines.set([]),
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
    current.selectedQty = Number.isFinite(numeric) ? Math.min(Math.max(0, numeric), current.refundableQty) : 0;
    this.refundLines.set(lines);
    const calculatedAmount = lines.reduce((sum, line) => sum + (line.selectedQty * line.unitPrice), 0);
    this.refundForm.set({ ...this.refundForm(), amount: Number(calculatedAmount.toFixed(2)) });
  }

  selectedRefundLines() {
    return this.refundLines()
      .filter(line => line.selectedQty > 0)
      .map(line => ({ saleLineId: line.saleLineId, quantity: Number(line.selectedQty) }));
  }

  refundRequiresApproval() {
    const payload = this.refundForm();
    const amount   = Number(payload.amount  || 0);
    const maxAmount = Number(payload.maxAmount || 0);
    const selectedLines = this.selectedRefundLines();
    return selectedLines.length === 0
      || String(payload.method || '').toUpperCase() !== 'CASH'
      || amount >= maxAmount
      || amount >= 50;
  }

  submitRefund() {
    const payload = this.refundForm();
    if (!this.shiftService.currentShift())          { this.toast.error(this.t('transactions.error_open_shift'));           return; }
    if (!payload.saleId)                            { this.toast.error(this.t('transactions.error_invalid_sale'));         return; }
    if (!payload.amount || Number(payload.amount) <= 0) { this.toast.error(this.t('transactions.error_enter_refund_amount')); return; }
    if (!payload.reason?.trim())                    { this.toast.error(this.t('transactions.error_refund_reason_required')); return; }
    if (Number(payload.amount) > Number(payload.maxAmount || 0)) { this.toast.error(this.t('transactions.error_refund_exceeds_paid')); return; }

    const requestBody: any = { amount: Number(payload.amount), method: payload.method, reason: payload.reason };
    const selectedLines = this.selectedRefundLines();
    if (selectedLines.length > 0) requestBody.lines = selectedLines;
    if (this.refundRequiresApproval()) {
      this.pendingRefundRequest.set(requestBody);
      this.showRefundApprovalModal.set(true);
      return;
    }
    this.postRefund(requestBody);
  }

  submitApprovedRefund(approval: { email: string; password: string; note: string }) {
    const requestBody = this.pendingRefundRequest();
    if (!requestBody) { this.toast.error(this.t('transactions.error_refund_request_expired')); return; }
    this.showRefundApprovalModal.set(false);
    this.postRefund({ ...requestBody, managerEmail: approval.email, managerPassword: approval.password, approvalReason: approval.note, forceApproval: true });
  }

  closeRefundApprovalModal() {
    this.showRefundApprovalModal.set(false);
    this.pendingRefundRequest.set(null);
  }

  private postRefund(requestBody: any) {
    this.refundLoading.set(true);
    this.api.post(`/api/pos/sales/${this.refundForm().saleId}/refund`, requestBody).subscribe({
      next:     () => { this.toast.success(this.t('transactions.refund_processed')); this.closeRefundModal(); this.saleService.loadAll(); },
      error:    (err) => this.toast.error(err.error?.message || this.t('transactions.error_failed_refund')),
      complete: () => this.refundLoading.set(false)
    });
  }

  loadReceipt() {
    const id = this.saleId();
    if (!id) return;
    fetch(`/api/pos/sales/${id}/receipt`).then(r => r.json()).then(res => this.receipt.set(res));
  }

  trackBySaleId(index: number, sale: Sale): any { return sale.id; }

  loadTransactions() {
    this.clearTransactionsSearchTimer();
    this.transactionsLoading.set(true);
    const filters: { query?: string; dateFrom?: string; dateTo?: string } = {};
    const query = this.search().trim();
    if (query) filters.query = query;
    const from = this.dateFrom();
    if (from) { const s = new Date(from); s.setHours(0,0,0,0); filters.dateFrom = s.toISOString(); }
    const to = this.dateTo();
    if (to)   { const e = new Date(to);   e.setHours(23,59,59,999); filters.dateTo = e.toISOString(); }
    this.saleService.searchSales(filters).subscribe({
      next:     (sales: any) => { const c = Array.isArray(sales) ? sales : sales?.content || []; this.saleService.sales.set(c); },
      error:    () => this.saleService.sales.set([]),
      complete: () => this.transactionsLoading.set(false)
    });
  }

  private scheduleTransactionsReload() {
    this.clearTransactionsSearchTimer();
    this.transactionsSearchTimer = setTimeout(() => { this.transactionsSearchTimer = null; this.loadTransactions(); }, 250);
  }

  private clearTransactionsSearchTimer() {
    if (this.transactionsSearchTimer) { clearTimeout(this.transactionsSearchTimer); this.transactionsSearchTimer = null; }
  }

  t(key: string): string { return this.i18n.t(key); }
}
