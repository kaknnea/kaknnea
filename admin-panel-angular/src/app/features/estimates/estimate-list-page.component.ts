import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { CurrencyService } from '../../core/services/currency.service';
import { ToastService } from '../../core/services/toast.service';
import { CommonModule, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/components/icon/icon.component';

type EstimateStatus =
  | 'ESTIMATE'
  | 'ESTIMATE_SENT'
  | 'ESTIMATE_ACCEPTED'
  | 'ESTIMATE_DECLINED'
  | 'ESTIMATE_CONVERTED'
  | 'VOID';

@Component({
  selector: 'app-estimate-list-page',
  imports: [CommonModule, FormsModule, NgClass, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp invoice-list-page">
      <!-- Header -->
      <div class="invoice-qb-head">
        <div class="invoice-qb-head-left">
          <div class="invoice-qb-breadcrumb">Sales · Estimates</div>
          <h1 class="invoice-qb-title">Estimates</h1>
        </div>
        <div class="invoice-qb-head-right">
          <a class="invoice-qb-primary" routerLink="/estimates/new" queryParamsHandling="preserve">
            <app-icon name="add" size="1.15rem" ariaHidden="true"></app-icon>
            <span>New Estimate</span>
          </a>
          <button class="invoice-qb-refresh" (click)="loadAll()" [disabled]="loading()">
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
          </button>
        </div>
      </div>

      <!-- Summary -->
      <div class="invoice-qb-summary" aria-label="Estimate summary">
        <div>
          <strong>{{ formatCurrency(totalAmount()) }}</strong>
          <span>{{ filteredEstimates().length }} estimates</span>
        </div>
        <div>
          <strong>{{ formatCurrency(sentAmount()) }}</strong>
          <span>Sent to customer</span>
        </div>
        <div>
          <strong>{{ sentCount() }}</strong>
          <span>pending response</span>
        </div>
      </div>

      <!-- Filters -->
      <div class="invoice-qb-toolbar">
        <div class="invoice-qb-toolbar-left">
          <div class="invoice-qb-search">
            <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
            <input
              type="text"
              [placeholder]="'Search estimates, customers, notes'"
              [(ngModel)]="query"
              (input)="onFilterChange()"
            />
          </div>
          <select
            [(ngModel)]="statusFilter"
            (change)="onFilterChange()"
            class="invoice-qb-filter-select"
          >
            <option value="ALL">All Status</option>
            <option value="ESTIMATE">Draft</option>
            <option value="ESTIMATE_SENT">Sent</option>
            <option value="ESTIMATE_ACCEPTED">Accepted</option>
            <option value="ESTIMATE_DECLINED">Declined</option>
            <option value="ESTIMATE_CONVERTED">Converted</option>
            <option value="VOID">Void</option>
          </select>
        </div>
        <div class="invoice-qb-toolbar-right">
          <div class="invoice-qb-date-range">
            <input type="date" [(ngModel)]="dateFrom" (change)="onFilterChange()" />
            <span>to</span>
            <input type="date" [(ngModel)]="dateTo" (change)="onFilterChange()" />
          </div>
        </div>
      </div>

      <!-- Table -->
      <div class="invoice-qb-table-wrap">
        <div class="invoice-qb-pagination-info">{{ pageInfo() }}</div>
        <table class="invoice-qb-table">
          <thead>
            <tr>
              <th class="invoice-check-col">
                <input type="checkbox" aria-label="Select all estimates" />
              </th>
              <th>Customer</th>
              <th>Estimate #</th>
              <th>Estimate Date</th>
              <th>Expiry Date</th>
              <th>Status</th>
              <th class="text-right">Amount</th>
              <th class="invoice-action-col">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (est of pagedEstimates(); track trackById($index, est)) {
              <tr>
                <td class="invoice-check-col">
                  <input type="checkbox" [attr.aria-label]="'Select ' + estimateNumber(est)" />
                </td>
                <td>
                  <div class="invoice-customer-name">{{ customerName(est) }}</div>
                  <div class="invoice-line-count">{{ (est.lines?.length || 0) + ' lines' }}</div>
                </td>
                <td>
                  <button class="invoice-number-link" (click)="editEstimate(est)">
                    {{ estimateNumber(est) }}
                  </button>
                  <span class="invoice-source-badge invoice-source-badge-est">Estimate</span>
                </td>
                <td>{{ formatDate(est.orderDate) }}</td>
                <td>
                  <div>{{ formatDate(est.estimateExpiryDate) }}</div>
                </td>
                <td>
                  <span class="invoice-status-pill" [ngClass]="statusClass(est.status)">{{
                    statusLabel(est.status)
                  }}</span>
                </td>
                <td class="text-right">{{ formatCurrency(grandTotal(est)) }}</td>
                <td class="invoice-action-col">
                  <div class="invoice-row-actions">
                    <button
                      class="invoice-row-action-btn"
                      (click)="openActions(est)"
                      title="Options"
                    >
                      <app-icon name="more_vert" size="1.15rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                </td>
              </tr>
            }
            @if (filteredEstimates().length === 0) {
              <tr>
                <td [attr.colspan]="8" class="invoice-empty">
                  No estimates match the current search or filter.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Action Modal -->
      @if (actionEstimate()) {
        <div class="invoice-modal-backdrop" (click)="closeActions()">
          <div class="invoice-modal" (click)="$event.stopPropagation()">
            <div class="invoice-modal-head">
              <div>
                <div class="invoice-modal-label">Estimate</div>
                <div class="invoice-modal-title">{{ estimateNumber(actionEstimate()) }}</div>
              </div>
              <button type="button" class="invoice-modal-close" (click)="closeActions()">
                <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="invoice-modal-body">
              <button type="button" class="invoice-modal-action" (click)="runAction('view')">
                <app-icon name="visibility" size="1rem" ariaHidden="true"></app-icon>
                <span>View Estimate</span>
              </button>
              <button type="button" class="invoice-modal-action" (click)="runAction('print')">
                <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
                <span>Print Estimate</span>
              </button>
              <button type="button" class="invoice-modal-action" (click)="runAction('edit')">
                <app-icon name="edit" size="1rem" ariaHidden="true"></app-icon>
                <span>Edit Estimate</span>
              </button>
              <button
                type="button"
                class="invoice-modal-action invoice-modal-action-danger"
                (click)="runAction('void')"
                [disabled]="processingId() === actionEstimate()?.id"
              >
                <app-icon name="cancel" size="1rem" ariaHidden="true"></app-icon>
                <span>Void Estimate</span>
              </button>
              @if (actionEstimate()?.status === 'ESTIMATE') {
                <button
                  type="button"
                  class="invoice-modal-action invoice-modal-action-danger"
                  (click)="runAction('delete')"
                  [disabled]="processingId() === actionEstimate()?.id"
                >
                  <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                  <span>Delete</span>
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
      :host {
        display: block;
      }
      .invoice-list-page {
        padding: 1.5rem 2rem;
        max-width: 1400px;
        margin: 0 auto;
      }
      .invoice-qb-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.25rem;
        flex-wrap: wrap;
        gap: 0.75rem;
      }
      .invoice-qb-head-left {
      }
      .invoice-qb-breadcrumb {
        font-size: 0.78rem;
        color: #64748b;
        margin-bottom: 0.15rem;
        font-weight: 500;
      }
      .invoice-qb-title {
        font-size: 1.65rem;
        font-weight: 800;
        color: #0f172a;
        letter-spacing: -0.02em;
        line-height: 1.2;
      }
      .invoice-qb-head-right {
        display: flex;
        align-items: center;
        gap: 0.65rem;
      }
      .invoice-qb-primary {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.5rem 1rem;
        border-radius: 0.5rem;
        background: #1e4a6b;
        color: #fff;
        font-weight: 600;
        font-size: 0.85rem;
        cursor: pointer;
        text-decoration: none;
        border: none;
        transition: background 0.15s;
      }
      .invoice-qb-primary:hover {
        background: #153a55;
      }
      .invoice-qb-refresh {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.2rem;
        height: 2.2rem;
        border: 1px solid #d1d5db;
        border-radius: 0.5rem;
        background: #fff;
        cursor: pointer;
        color: #374151;
        transition:
          background 0.12s,
          border-color 0.12s;
      }
      .invoice-qb-refresh:hover {
        background: #f8fafc;
        border-color: #9ca3af;
      }
      .invoice-qb-refresh:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .invoice-qb-summary {
        display: flex;
        gap: 2rem;
        padding: 1rem 1.5rem;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 1rem;
        margin-bottom: 1rem;
      }
      .invoice-qb-summary > div {
      }
      .invoice-qb-summary strong {
        display: block;
        font-size: 1.35rem;
        font-weight: 800;
        color: #0f172a;
      }
      .invoice-qb-summary span {
        font-size: 0.78rem;
        color: #64748b;
        font-weight: 500;
      }
      .invoice-qb-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 0.75rem;
        flex-wrap: wrap;
      }
      .invoice-qb-toolbar-left {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .invoice-qb-toolbar-right {
        display: flex;
        align-items: center;
      }
      .invoice-qb-search {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        border: 1px solid #d1d5db;
        border-radius: 0.4rem;
        padding: 0.35rem 0.65rem;
        background: #fff;
        transition: border-color 0.12s;
      }
      .invoice-qb-search:focus-within {
        border-color: #1e4a6b;
      }
      .invoice-qb-search input {
        border: none;
        outline: none;
        background: transparent;
        min-width: 200px;
        font-size: 0.85rem;
      }
      .invoice-qb-filter-select {
        border: 1px solid #d1d5db;
        border-radius: 0.4rem;
        padding: 0.35rem 0.5rem;
        font-size: 0.85rem;
        background: #fff;
        cursor: pointer;
      }
      .invoice-qb-filter-select:focus {
        border-color: #1e4a6b;
        outline: none;
      }
      .invoice-qb-date-range {
        display: flex;
        align-items: center;
        gap: 0.4rem;
      }
      .invoice-qb-date-range input[type='date'] {
        border: 1px solid #d1d5db;
        border-radius: 0.4rem;
        padding: 0.3rem 0.5rem;
        font-size: 0.82rem;
        background: #fff;
        cursor: pointer;
      }
      .invoice-qb-date-range input[type='date']:focus {
        border-color: #1e4a6b;
        outline: none;
      }
      .invoice-qb-date-range span {
        color: #6b7280;
        font-size: 0.82rem;
      }
      .invoice-qb-table-wrap {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 1.5rem;
        overflow: hidden;
        box-shadow: 0 1px 3px #00000008;
      }
      .invoice-qb-pagination-info {
        padding: 0.5rem 1.25rem;
        font-size: 0.8rem;
        color: #6b7280;
        border-bottom: 1px solid #f1f5f9;
      }
      .invoice-qb-table {
        width: 100%;
        border-collapse: collapse;
      }
      .invoice-qb-table th {
        text-align: left;
        padding: 0.7rem 0.85rem;
        font-size: 0.75rem;
        font-weight: 700;
        color: #475569;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        white-space: nowrap;
      }
      .invoice-qb-table td {
        padding: 0.7rem 0.85rem;
        font-size: 0.85rem;
        color: #1e293b;
        border-bottom: 1px solid #f1f5f9;
        vertical-align: middle;
      }
      .invoice-qb-table tbody tr {
        transition: background 0.1s;
      }
      .invoice-qb-table tbody tr:hover {
        background: #f8fafc;
      }
      .invoice-qb-table tr:last-child td {
        border-bottom: none;
      }
      .invoice-check-col {
        width: 36px;
        text-align: center;
      }
      .invoice-customer-name {
        font-weight: 600;
        font-size: 0.85rem;
      }
      .invoice-line-count {
        font-size: 0.73rem;
        color: #94a3b8;
        margin-top: 2px;
      }
      .invoice-number-link {
        background: none;
        border: none;
        color: #1e4a6b;
        font-weight: 700;
        font-size: 0.85rem;
        cursor: pointer;
        padding: 0;
        text-decoration: none;
        display: inline;
      }
      .invoice-number-link:hover {
        text-decoration: underline;
      }
      .invoice-source-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        font-size: 0.68rem;
        font-weight: 800;
        letter-spacing: 0.04em;
        white-space: nowrap;
        margin-left: 0.4rem;
        vertical-align: middle;
      }
      .invoice-source-badge-est {
        background: #f0fdf4;
        color: #166534;
        border: 1px solid #bbf7d0;
      }
      .invoice-status-pill {
        display: inline-block;
        font-size: 0.72rem;
        font-weight: 600;
        padding: 0.2rem 0.6rem;
        border-radius: 999px;
        white-space: nowrap;
      }
      .invoice-status-pill-estimate {
        background: #f1f5f9;
        color: #475569;
      }
      .invoice-status-pill-sent {
        background: #dbeafe;
        color: #1e40af;
      }
      .invoice-status-pill-accepted {
        background: #dcfce7;
        color: #166534;
      }
      .invoice-status-pill-declined {
        background: #fee2e2;
        color: #991b1b;
      }
      .invoice-status-pill-converted {
        background: #f3e8ff;
        color: #6b21a8;
      }
      .invoice-status-pill-void {
        background: #fef3c7;
        color: #92400e;
      }
      .text-right {
        text-align: right;
      }
      .invoice-action-col {
        width: 60px;
        text-align: center;
      }
      .invoice-row-actions {
        display: flex;
        justify-content: center;
      }
      .invoice-row-action-btn {
        background: none;
        border: 1px solid transparent;
        border-radius: 0.35rem;
        padding: 0.25rem 0.4rem;
        cursor: pointer;
        color: #64748b;
        display: inline-flex;
        align-items: center;
        transition: all 0.12s;
      }
      .invoice-row-action-btn:hover {
        border-color: #d1d5db;
        background: #f8fafc;
        color: #334155;
      }
      .invoice-empty {
        text-align: center;
        padding: 2.5rem 1rem;
        color: #94a3b8;
        font-size: 0.9rem;
      }
      .invoice-modal-backdrop {
        position: fixed;
        inset: 0;
        background: #0f172a52;
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        z-index: 80;
      }
      .invoice-modal {
        background: #fff;
        border-radius: 0.75rem;
        width: 100%;
        max-width: 340px;
        box-shadow: 0 20px 60px #0f172a29;
        overflow: hidden;
      }
      .invoice-modal-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        padding: 1rem 1.25rem 0.5rem;
      }
      .invoice-modal-label {
        font-size: 0.72rem;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        margin-bottom: 0.15rem;
      }
      .invoice-modal-title {
        font-size: 1.05rem;
        font-weight: 800;
        color: #0f172a;
      }
      .invoice-modal-close {
        background: none;
        border: none;
        cursor: pointer;
        color: #94a3b8;
        padding: 0.25rem;
        border-radius: 0.25rem;
      }
      .invoice-modal-close:hover {
        background: #f1f5f9;
        color: #64748b;
      }
      .invoice-modal-body {
        padding: 0.25rem 0.75rem 0.85rem;
      }
      .invoice-modal-action {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        width: 100%;
        padding: 0.65rem 0.75rem;
        border: none;
        border-radius: 0.4rem;
        background: transparent;
        color: #1e293b;
        font-size: 0.88rem;
        cursor: pointer;
        text-align: left;
        transition: background 0.1s;
      }
      .invoice-modal-action:hover {
        background: #f1f5f9;
      }
      .invoice-modal-action-danger {
        color: #dc2626;
      }
      .invoice-modal-action-danger:hover {
        background: #fef2f2;
      }
      .invoice-modal-action:disabled {
        opacity: 0.4;
        cursor: default;
      }
    `,
  ],
})
export class EstimateListPageComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  private toast = inject(ToastService);

  estimates = signal<any[]>([]);
  loading = signal(false);
  processingId = signal<number | null>(null);
  query = signal('');
  statusFilter = signal<string>('ALL');
  dateFrom = signal(this.defaultFromDate());
  dateTo = signal(this.defaultToDate());
  actionEstimate = signal<any | null>(null);
  currentPage = signal(1);
  pageSize = signal(20);

  filteredEstimates = computed(() => {
    const items = this.estimates();
    const q = this.query().trim().toLowerCase();
    const filter = this.statusFilter();
    const from = this.dateFrom();
    const to = this.dateTo();

    return items.filter(est => {
      if (filter !== 'ALL' && est.status !== filter) return false;
      if (from && est.orderDate && est.orderDate < from) return false;
      if (to && est.orderDate && est.orderDate > to) return false;
      if (!q) return true;
      const haystack = [this.estimateNumber(est), this.customerName(est), est.note, est.status]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  });

  totalAmount = computed(() =>
    this.filteredEstimates().reduce((sum, est) => sum + this.grandTotal(est), 0)
  );
  sentAmount = computed(() =>
    this.filteredEstimates()
      .filter(e => e.status === 'ESTIMATE_SENT')
      .reduce((sum, est) => sum + this.grandTotal(est), 0)
  );
  sentCount = computed(
    () => this.filteredEstimates().filter(e => e.status === 'ESTIMATE_SENT').length
  );

  pagedEstimates = computed(() => {
    const all = this.filteredEstimates();
    const size = this.pageSize();
    const page = this.currentPage();
    const start = (page - 1) * size;
    return all.slice(start, start + size);
  });

  pageInfo = computed(() => {
    const total = this.filteredEstimates().length;
    const size = this.pageSize();
    if (total <= size) return `1-${total} of ${total} estimates`;
    const start = (this.currentPage() - 1) * size + 1;
    const end = Math.min(total, start + size - 1);
    return `${start}-${end} of ${total} estimates`;
  });

  readonly currencySymbol = this.currency.symbol;

  constructor() {
    this.currency.load();
    this.loadAll();
  }

  loadAll() {
    this.loading.set(true);
    this.api.get<any[]>('/api/pos/sales/estimates').subscribe({
      next: data => {
        this.estimates.set(data || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onFilterChange() {
    this.currentPage.set(1);
  }

  estimateNumber(est: any): string {
    const raw = est.invoiceNumber || `${est.id}`;
    return `EST-${raw.replace(/^(?:INV|SALE|SO|SR|EST)-/, '')}`;
  }

  customerName(est: any): string {
    return est.customerName || 'Walk-in customer';
  }

  grandTotal(est: any): number {
    return Number(est.grandTotal || 0);
  }

  formatCurrency(value: number): string {
    const sym = this.currencySymbol();
    return `${sym} ${value.toFixed(2)}`;
  }

  formatDate(date: string): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'ESTIMATE':
        return 'Draft';
      case 'ESTIMATE_SENT':
        return 'Sent';
      case 'ESTIMATE_ACCEPTED':
        return 'Accepted';
      case 'ESTIMATE_DECLINED':
        return 'Declined';
      case 'ESTIMATE_CONVERTED':
        return 'Converted';
      case 'VOID':
        return 'Void';
      default:
        return status;
    }
  }

  statusClass(status: string): string {
    switch (status) {
      case 'ESTIMATE':
        return 'invoice-status-pill-estimate';
      case 'ESTIMATE_SENT':
        return 'invoice-status-pill-sent';
      case 'ESTIMATE_ACCEPTED':
        return 'invoice-status-pill-accepted';
      case 'ESTIMATE_DECLINED':
        return 'invoice-status-pill-declined';
      case 'ESTIMATE_CONVERTED':
        return 'invoice-status-pill-converted';
      case 'VOID':
        return 'invoice-status-pill-void';
      default:
        return '';
    }
  }

  trackById(_: number, item: any): number {
    return item.id;
  }

  editEstimate(est: any) {
    this.router.navigate(['/estimates', est.id, 'edit']);
  }

  openActions(est: any) {
    this.actionEstimate.set(est);
  }

  closeActions() {
    this.actionEstimate.set(null);
  }

  runAction(action: string) {
    const est = this.actionEstimate();
    if (!est) return;
    this.closeActions();
    switch (action) {
      case 'view':
      case 'edit':
        this.router.navigate(['/estimates', est.id, 'edit']);
        break;
      case 'print':
        window.open(`/api/pos/sales/${est.id}/estimate.pdf`, '_blank');
        break;
      case 'void':
        this.voidEstimate(est);
        break;
      case 'delete':
        this.deleteEstimate(est);
        break;
    }
  }

  private voidEstimate(est: any) {
    const reason = prompt('Reason for void (required for audit):');
    if (!reason?.trim()) return;
    this.processingId.set(est.id);
    this.api.put<any>(`/api/pos/sales/${est.id}/void`, { reason }).subscribe({
      next: () => {
        this.toast.success('Estimate voided');
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to void estimate'),
      complete: () => this.processingId.set(null),
    });
  }

  private deleteEstimate(est: any) {
    const reason = prompt('Reason for delete (required for audit):');
    if (!reason?.trim()) return;
    this.processingId.set(est.id);
    this.api
      .delete<any>(`/api/pos/sales/${est.id}?reason=${encodeURIComponent(reason)}`)
      .subscribe({
        next: () => {
          this.toast.success('Estimate deleted');
          this.loadAll();
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to delete estimate'),
        complete: () => this.processingId.set(null),
      });
  }

  private defaultFromDate(): string {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  }

  private defaultToDate(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
