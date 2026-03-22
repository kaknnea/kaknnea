import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { buildSalesOrderPayload, toSalesOrderForm } from './sales-orders.shared';

type InvoiceFilter = 'ALL' | 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'VOID';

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
          <div class="invoice-search">
            <app-icon name="search" size="1.2rem" ariaHidden="true"></app-icon>
            <input
              class="invoice-search-input"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
              [placeholder]="t('sales_orders.toolbar.search_placeholder')"
            />
          </div>

          <select class="pos-input invoice-filter" [ngModel]="statusFilter()" (ngModelChange)="setStatusFilter($event)">
            <option *ngFor="let option of filterOptions" [value]="option.value">{{ option.label }}</option>
          </select>

          <button class="pos-secondary-button" (click)="exportInvoices()">
            <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            {{ t('sales_orders.toolbar.export') }}
          </button>
        </div>
      </section>

      <section class="pos-section">
        <div class="invoice-table-wrap">
          <table class="invoice-table">
            <thead>
              <tr>
                <th>{{ t('sales_orders.table.invoice_no') }}</th>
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
                    <button class="invoice-icon-button" (click)="viewInvoice(order)" title="View">
                      <app-icon name="visibility" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                    <button *ngIf="canEdit(order)" class="invoice-icon-button" (click)="editInvoice(order)" title="Edit">
                      <app-icon name="edit" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                    <button *ngIf="order.status === 'DRAFT'" class="invoice-icon-button" (click)="confirmExistingOrder(order)" [disabled]="processingId() === order.id" title="Send / Confirm">
                      <app-icon name="send" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                    <button *ngIf="order.status === 'HOLD'" class="invoice-icon-button" (click)="openOrderInPos(order.id)" title="Open in POS">
                      <app-icon name="point_of_sale" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                    <button *ngIf="order.status === 'HOLD'" class="invoice-icon-button" (click)="openDeliveryNote(order)" title="Delivery note">
                      <app-icon name="local_shipping" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                    <button *ngIf="canVoid(order)" class="invoice-icon-button invoice-icon-danger" (click)="voidOrder(order)" [disabled]="processingId() === order.id" title="Void">
                      <app-icon name="delete_outline" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!filteredOrders().length">
                <td colspan="8" class="invoice-empty">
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
      gap: 1rem;
      grid-template-columns: minmax(0, 1fr) 18rem auto;
      align-items: center;
    }

    .invoice-search {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-height: 3.5rem;
      border: 1px solid #cbd5e1;
      border-radius: 1rem;
      padding: 0 1rem;
      background: #fff;
      color: #94a3b8;
    }

    .invoice-search-input {
      border: 0;
      outline: 0;
      width: 100%;
      min-width: 0;
      font-size: 1rem;
      color: #0f172a;
      background: transparent;
    }

    .invoice-filter {
      min-width: 0;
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

    .invoice-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.55rem;
      flex-wrap: wrap;
    }

    .invoice-icon-button {
      width: 2.45rem;
      height: 2.45rem;
      border-radius: 0.85rem;
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: 120ms ease;
    }

    .invoice-icon-button:hover:not(:disabled) {
      background: #f8fafc;
      border-color: #94a3b8;
      color: #0f172a;
    }

    .invoice-icon-button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .invoice-icon-danger {
      color: #b91c1c;
      border-color: #fecaca;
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

      .invoice-toolbar {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (max-width: 640px) {
      .invoice-stats-grid {
        grid-template-columns: 1fr;
      }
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
      { value: 'VOID', label: this.t('sales_orders.filter.void') }
    ];
  }

  filteredOrders = computed(() => {
    const query = this.query().trim().toLowerCase();
    const filter = this.statusFilter();
    const customerId = this.customerFilterId();
    return this.orders().filter((order) => {
      if (customerId && Number(order.customerId || 0) !== customerId) return false;
      if (filter !== 'ALL' && this.invoiceState(order) !== filter) return false;
      if (!query) return true;
      const haystack = [
        this.invoiceNumber(order),
        this.customerName(order),
        order.paymentTerms,
        order.note,
        order.status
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
    forkJoin({
      drafts: this.api.get<any[]>('/api/pos/sales?status=DRAFT'),
      holds: this.api.get<any[]>('/api/pos/sales?status=HOLD'),
      voids: this.api.get<any[]>('/api/pos/sales?status=VOID')
    }).subscribe({
      next: (res) => {
        const orders = [...(res.drafts || []), ...(res.holds || []), ...(res.voids || [])]
          .sort((a, b) => this.timeValue(b.createdAt) - this.timeValue(a.createdAt));
        this.orders.set(orders);
      },
      error: (err) => this.toast.error(err?.error?.message || this.t('sales_orders.error_save')),
      complete: () => this.loading.set(false)
    });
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

  invoiceState(order: any): InvoiceFilter {
    if (order.status === 'VOID') return 'VOID';
    const total = this.totalAmount(order);
    const paid = this.paidAmount(order);
    const remaining = this.remainingAmount(order);
    if (order.status === 'DRAFT') return 'DRAFT';
    if (total > 0 && remaining <= 0) return 'PAID';
    if (this.dueDate(order) && remaining > 0 && (Date.parse(this.dueDate(order)) || 0) < Date.now()) return 'OVERDUE';
    if (paid > 0 && remaining > 0) return 'PARTIAL';
    return 'UNPAID';
  }

  invoiceStatusLabel(status: InvoiceFilter) {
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
      default:
        return this.t('sales_orders.filter.all_status');
    }
  }

  invoiceStatusClass(status: InvoiceFilter) {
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
      default:
        return 'invoice-status-draft';
    }
  }

  canEdit(order: any) {
    return order.status === 'DRAFT' || order.status === 'HOLD';
  }

  canVoid(order: any) {
    return order.status === 'DRAFT' || order.status === 'HOLD';
  }

  viewInvoice(order: any) {
    this.router.navigate(['/sales-orders', order.id, 'edit']);
  }

  editInvoice(order: any) {
    this.router.navigate(['/sales-orders', order.id, 'edit']);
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
