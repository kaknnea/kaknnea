import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type FinanceTab = 'AP' | 'AR';

@Component({
  selector: 'app-finance-page',
  imports: [NgClass, DecimalPipe, DatePipe, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="account_balance_wallet" size="1.2rem" ariaHidden="true"></app-icon>
              Finance
            </div>
            <div class="pos-heading">AR / AP Workspace</div>
            <div class="pos-subtitle">
              Track open supplier payables and customer credit receivables with aging buckets and
              linked documents.
            </div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ activeInvoiceCount() }} open documents</div>
            <button class="pos-secondary-button" (click)="load()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
          </div>
        </div>
        <div class="workspace-switch mt-4">
          <button
            class="workspace-switch-button"
            [class.workspace-switch-button-active]="tab() === 'AP'"
            (click)="tab.set('AP')"
          >
            Accounts Payable
          </button>
          <button
            class="workspace-switch-button"
            [class.workspace-switch-button-active]="tab() === 'AR'"
            (click)="tab.set('AR')"
          >
            Accounts Receivable
          </button>
        </div>
        @if (hasCustomerFilter()) {
          <div
            class="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            Accounts receivable is filtered for customer
            <strong>{{ customerFilterLabel() || '#' + customerFilterId() }}</strong
            >.
          </div>
        }
      </div>

      @if (tab() === 'AP') {
        <div class="grid gap-4 md:grid-cols-4">
          <div class="pos-section">
            <div class="text-xs text-slate-500">Outstanding AP</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ apSummary().totalOutstanding | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">{{ apSummary().invoiceCount }} open invoices</div>
          </div>
          <div class="pos-section">
            <div class="text-xs text-slate-500">Current Bucket</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ agingAmount(apSummary().aging, 'Current') | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">Not yet overdue</div>
          </div>
          <div class="pos-section">
            <div class="text-xs text-slate-500">31-60 Days</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ agingAmount(apSummary().aging, '31-60 days') | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">Watch list</div>
          </div>
          <div class="pos-section">
            <div class="text-xs text-slate-500">61+ Days</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ agingAmount(apSummary().aging, '61+ days') | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">Oldest liabilities</div>
          </div>
        </div>
      }

      @if (tab() === 'AR') {
        <div class="grid gap-4 md:grid-cols-4">
          <div class="pos-section">
            <div class="text-xs text-slate-500">Outstanding AR</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{
                (hasCustomerFilter() ? filteredArOutstanding() : arSummary().totalOutstanding)
                  | number: '1.2-2'
              }}
            </div>
            <div class="text-xs text-slate-400">
              {{ filteredArInvoices().length }} credit invoices
            </div>
          </div>
          <div class="pos-section">
            <div class="text-xs text-slate-500">Credit Limit Pool</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ arSummary().totalCreditLimit | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">Approved credit limits</div>
          </div>
          <div class="pos-section">
            <div class="text-xs text-slate-500">1-30 Days</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ agingAmount(arSummary().aging, '1-30 days') | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">Fresh overdue balance</div>
          </div>
          <div class="pos-section">
            <div class="text-xs text-slate-500">61+ Days</div>
            <div class="text-2xl font-semibold text-slate-900">
              {{ agingAmount(arSummary().aging, '61+ days') | number: '1.2-2' }}
            </div>
            <div class="text-xs text-slate-400">Oldest receivables</div>
          </div>
        </div>
      }

      <div class="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <div class="pos-section">
          <div class="pos-label">{{ tab() === 'AP' ? 'Aging Buckets' : 'Receivable Aging' }}</div>
          <div class="mt-4 space-y-3">
            @for (bucket of activeAging(); track bucket) {
              <div class="rounded-2xl border border-slate-200 bg-white/80 p-4">
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="font-semibold text-slate-900">{{ bucket.bucket }}</div>
                    <div class="text-xs text-slate-500">{{ bucket.count }} documents</div>
                  </div>
                  <div class="text-right">
                    <div class="text-lg font-semibold text-slate-900">
                      {{ bucket.amount | number: '1.2-2' }}
                    </div>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">
                {{ tab() === 'AP' ? 'Supplier Invoices' : 'Credit Sales' }}
              </div>
              <div class="text-lg font-semibold text-slate-900">
                {{ tab() === 'AP' ? 'Open payables' : 'Open receivables' }}
              </div>
            </div>
            <a
              class="pos-secondary-button"
              [routerLink]="tab() === 'AP' ? '/purchases' : '/customers'"
              [queryParams]="tab() === 'AP' ? { tab: 'PAYMENT' } : null"
            >
              {{ tab() === 'AP' ? 'Open Purchases' : 'Open Customers' }}
            </a>
          </div>

          @if (tab() === 'AP') {
            <div class="mt-4 space-y-3">
              @for (invoice of apSummary().invoices; track invoice) {
                <div class="rounded-2xl border border-slate-200 bg-white/80 p-4">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div class="font-semibold text-slate-900">{{ invoice.invoiceNumber }}</div>
                      <div class="text-xs text-slate-500">
                        {{ invoice.supplierName }} • {{ invoice.invoiceDate || 'No date' }}
                      </div>
                      <div class="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500">
                        <span class="pos-pill pos-pill-muted">{{ invoice.status }}</span>
                        <span>Total {{ invoice.totalAmount | number: '1.2-2' }}</span>
                        <span>Paid {{ invoice.paidAmount | number: '1.2-2' }}</span>
                        <span>Outstanding {{ invoice.outstandingAmount | number: '1.2-2' }}</span>
                      </div>
                    </div>
                    <div class="text-right">
                      <div class="text-sm font-semibold text-slate-900">
                        {{ invoice.ageDays }} days
                      </div>
                      <div class="text-xs text-slate-400">Aging</div>
                      <a
                        class="mt-2 inline-flex text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                        [routerLink]="['/purchases']"
                        [queryParams]="{ tab: 'PAYMENT' }"
                      >
                        Record payment
                      </a>
                    </div>
                  </div>
                </div>
              }
              @if (apSummary().invoices.length === 0) {
                <div class="text-sm text-slate-400">No open payables.</div>
              }
            </div>
          }

          @if (tab() === 'AR') {
            <div class="mt-4 space-y-3">
              @for (invoice of filteredArInvoices(); track invoice) {
                <div class="rounded-2xl border border-slate-200 bg-white/80 p-4">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div class="font-semibold text-slate-900">
                        {{ invoice.invoiceNumber || 'Sale #' + invoice.saleId }}
                      </div>
                      <div class="text-xs text-slate-500">
                        {{ invoice.customerName || 'Walk-in' }} •
                        {{ invoice.createdAt || 'No date' }}
                      </div>
                      <div class="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500">
                        <span
                          class="pos-pill"
                          [ngClass]="
                            invoice.status === 'CREDIT' ? 'pos-pill-warning' : 'pos-pill-muted'
                          "
                          >{{ invoice.status }}</span
                        >
                        <span>Total {{ invoice.grandTotal | number: '1.2-2' }}</span>
                        <span>Paid {{ invoice.paidAmount | number: '1.2-2' }}</span>
                        <span>Outstanding {{ invoice.outstandingAmount | number: '1.2-2' }}</span>
                      </div>
                    </div>
                    <div class="text-right">
                      <div class="text-sm font-semibold text-slate-900">
                        {{ invoice.ageDays }} days
                      </div>
                      @if (invoice.customerId) {
                        <a
                          class="mt-2 inline-flex text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                          [routerLink]="['/customers', invoice.customerId]"
                        >
                          Open customer
                        </a>
                      }
                    </div>
                  </div>
                </div>
              }
              @if (filteredArInvoices().length === 0) {
                <div class="text-sm text-slate-400">No open receivables.</div>
              }
            </div>
          }
        </div>
      </div>

      @if (tab() === 'AP') {
        <div class="pos-section mt-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">AP Ledger</div>
              <div class="text-lg font-semibold text-slate-900">
                Bills, payments, and purchase return impacts
              </div>
            </div>
            <div class="text-sm text-slate-500">{{ apLedger().length }} entries</div>
          </div>
          <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Document</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Type</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Supplier</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Date</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Debit</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Credit</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Impact</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (entry of apLedger(); track entry) {
                  <tr>
                    <td class="px-4 py-3 font-medium text-slate-900">{{ entry.documentNumber }}</td>
                    <td class="px-4 py-3">
                      <span class="pos-pill pos-pill-muted">{{ entry.entryType }}</span>
                    </td>
                    <td class="px-4 py-3 text-slate-700">{{ entry.supplierName }}</td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ entry.occurredAt | date: 'mediumDate' }}
                    </td>
                    <td class="px-4 py-3 text-right">{{ entry.debit | number: '1.2-2' }}</td>
                    <td class="px-4 py-3 text-right">{{ entry.credit | number: '1.2-2' }}</td>
                    <td
                      class="px-4 py-3 text-right font-semibold"
                      [ngClass]="entry.balanceImpact > 0 ? 'text-amber-700' : 'text-emerald-700'"
                    >
                      {{ entry.balanceImpact | number: '1.2-2' }}
                    </td>
                  </tr>
                }
                @if (!apLedger().length) {
                  <tr>
                    <td colspan="7" class="px-4 py-8 text-center text-sm text-slate-400">
                      No AP ledger activity yet.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class FinancePageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);

  tab = signal<FinanceTab>('AP');
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  apSummary = signal<any>({
    totalOutstanding: 0,
    totalOpenInvoices: 0,
    invoiceCount: 0,
    aging: [],
    invoices: [],
  });
  arSummary = signal<any>({
    totalOutstanding: 0,
    totalCreditLimit: 0,
    invoiceCount: 0,
    aging: [],
    invoices: [],
  });
  apLedger = signal<any[]>([]);

  activeAging = computed(() =>
    this.tab() === 'AP' ? this.apSummary().aging || [] : this.arSummary().aging || []
  );
  filteredArInvoices = computed(() => {
    const customerId = this.customerFilterId();
    const invoices = this.arSummary().invoices || [];
    if (!customerId) {
      return invoices;
    }
    return invoices.filter((invoice: any) => Number(invoice.customerId || 0) === customerId);
  });
  filteredArOutstanding = computed(() =>
    this.filteredArInvoices().reduce(
      (sum: number, invoice: any) => sum + Number(invoice.outstandingAmount || 0),
      0
    )
  );
  activeInvoiceCount = computed(() =>
    this.tab() === 'AP'
      ? Number(this.apSummary().invoiceCount || 0)
      : this.filteredArInvoices().length
  );

  constructor() {
    (this.route.queryParamMap || of(this.route.snapshot.queryParamMap)).subscribe(params => {
      const requestedTab = params.get('tab');
      if (this.isFinanceTab(requestedTab)) {
        this.tab.set(requestedTab);
      }
      const customerId = Number(params.get('customerId') || 0);
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
    });
    this.load();
  }

  load() {
    this.api.get<any>('/api/finance/ap-summary').subscribe({
      next: res =>
        this.apSummary.set(
          res || {
            totalOutstanding: 0,
            totalOpenInvoices: 0,
            invoiceCount: 0,
            aging: [],
            invoices: [],
          }
        ),
      error: err => this.toast.error(err.error?.message || 'Failed to load accounts payable'),
    });
    this.api.get<any[]>('/api/finance/ap-ledger').subscribe({
      next: res => this.apLedger.set(res || []),
      error: err => this.toast.error(err.error?.message || 'Failed to load AP ledger'),
    });
    this.api.get<any>('/api/finance/ar-summary').subscribe({
      next: res =>
        this.arSummary.set(
          res || {
            totalOutstanding: 0,
            totalCreditLimit: 0,
            invoiceCount: 0,
            aging: [],
            invoices: [],
          }
        ),
      error: err => this.toast.error(err.error?.message || 'Failed to load accounts receivable'),
    });
  }

  agingAmount(aging: any[], bucket: string): number {
    return Number((aging || []).find((entry: any) => entry.bucket === bucket)?.amount || 0);
  }

  hasCustomerFilter() {
    return this.tab() === 'AR' && this.customerFilterId() !== null;
  }

  private isFinanceTab(value: string | null): value is FinanceTab {
    return value === 'AP' || value === 'AR';
  }
}
