import { Component, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

interface RepaymentForm {
  amount: number;
  paymentMethod: string;
  notes: string;
  saleId?: number | null;
  maxAmount?: number | null;
}

@Component({
  selector: 'app-customer-detail-page',
  imports: [NgClass, FormsModule, RouterLink],
  template: `
    <div class="pos-page animate-slideUp" (click)="closeActionMenu()">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">👤 Customer</div>
            <div class="pos-heading">{{ customerName() }}</div>
            <div class="pos-subtitle">Invoices, credit, and repayments</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="pos-badge">Default receipt: {{ getDefaultInvoiceFormat() }}</span>
            <a class="pos-secondary-button" routerLink="/customers">← Back</a>
            <button class="pos-secondary-button" (click)="openRepaymentModal()">
              ➕ Collect Repayment
            </button>
            <button class="pos-secondary-button" (click)="viewInPos()">POS</button>
            <button class="pos-secondary-button" (click)="deleteCustomer()">Delete</button>
            <button class="pos-secondary-button" (click)="reload()">🔄 Refresh</button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 lg:grid-cols-4">
        <div class="pos-section">
          <div class="text-xs text-slate-500">Credit Balance</div>
          <div class="text-2xl font-semibold text-slate-900">
            ៛ {{ formatMoney(customer()?.creditBalance) }}
          </div>
          <div class="text-xs text-slate-400">Outstanding credit</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Credit Limit</div>
          <div class="text-2xl font-semibold text-slate-900">
            ៛ {{ formatMoney(customer()?.creditLimit) }}
          </div>
          <div class="text-xs text-slate-400">Allowed credit</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Invoices</div>
          <div class="text-2xl font-semibold text-slate-900">{{ invoices().length }}</div>
          <div class="text-xs text-slate-400">Sales history</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Last Payment</div>
          <div class="text-2xl font-semibold text-slate-900">{{ lastPaymentAmount() }}</div>
          <div class="text-xs text-slate-400">{{ lastPaymentDate() }}</div>
        </div>
      </div>

      <div class="grid gap-4 lg:grid-cols-[1.2fr_0.9fr]">
        <div class="pos-section">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">🧾 Invoices</div>
              <div class="text-lg font-semibold text-slate-900">Customer sales</div>
            </div>
            <div class="pos-tag bg-amber-100 text-amber-700 border-amber-200">
              {{ filteredInvoices().length }} items
            </div>
          </div>

          <div class="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span class="pos-pill pos-pill-muted">DRAFT</span>
            <span class="pos-pill pos-pill-muted">HOLD</span>
            <span class="pos-pill pos-pill-warning">CREDIT</span>
            <span class="pos-pill pos-pill-success">PAID</span>
            <span class="pos-pill pos-pill-danger">VOID</span>
            <span class="pos-pill pos-pill-danger">REFUNDED</span>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <input
              class="pos-input flex-1"
              placeholder="Search invoices"
              [ngModel]="invoiceQuery()"
              (ngModelChange)="updateInvoiceQuery($event)"
            />
            <div class="pos-tag">{{ filteredInvoices().length }} results</div>
          </div>

          @if (filteredInvoices().length === 0) {
            <div class="mt-6 text-sm text-slate-500">No invoices found.</div>
          }

          <div class="mt-4 overflow-hidden rounded-2xl border border-slate-200/70">
            <div
              class="grid grid-cols-[0.6fr_1fr_1fr_0.9fr_0.9fr_1.2fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500"
            >
              <div>Sale #</div>
              <div>Status</div>
              <div>Date</div>
              <div>Total</div>
              <div>Paid</div>
              <div>Actions</div>
            </div>
            <div class="max-h-96 divide-y divide-slate-200/70 overflow-y-auto bg-white/70">
              @for (sale of pagedInvoices(); track sale) {
                <div
                  class="grid grid-cols-[0.6fr_1fr_1fr_0.9fr_0.9fr_1.2fr] items-center gap-3 px-4 py-3"
                >
                  <div class="text-sm font-semibold text-slate-700">#{{ sale.saleId }}</div>
                  <div>
                    <span class="pos-pill" [ngClass]="saleStatusClass(sale.status)">
                      {{ sale.status }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-500">{{ formatDate(sale.createdAt) }}</div>
                  <div class="text-sm font-semibold text-slate-700">
                    ៛ {{ formatMoney(sale.grandTotal) }}
                  </div>
                  <div class="text-sm font-semibold text-slate-700">
                    ៛ {{ formatMoney(sale.paidAmount) }}
                  </div>
                  <div class="relative flex items-center justify-end">
                    <button
                      class="pos-secondary-button px-2 py-1 text-xs"
                      (click)="toggleActionMenu(sale.saleId); $event.stopPropagation()"
                    >
                      ⋯
                    </button>
                    @if (actionMenuOpen() === sale.saleId) {
                      <div
                        class="absolute right-0 top-10 z-10 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
                        (click)="$event.stopPropagation()"
                      >
                        <button
                          class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          (click)="openInvoicePdf(sale.saleId)"
                        >
                          Invoice PDF
                        </button>
                        <button
                          class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          (click)="openInvoicePdf(sale.saleId, true)"
                        >
                          Thermal Print
                        </button>
                        <button
                          class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          (click)="openReceiptModal(sale.saleId)"
                        >
                          Receipt (Default)
                        </button>
                        <div class="px-2 pt-1 text-[10px] text-slate-400">
                          Default format: {{ getDefaultInvoiceFormat() }}
                        </div>
                        <button
                          class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          (click)="viewInPos()"
                        >
                          Open in POS
                        </button>
                        <button
                          class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          (click)="voidSale(sale.saleId)"
                          [disabled]="!canVoidSale(sale.status)"
                        >
                          Void
                        </button>
                        <button
                          class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          (click)="openRefundModal(sale)"
                          [disabled]="!canRefundSale(sale.status, sale.paidAmount)"
                        >
                          Refund
                        </button>
                        @if (sale.status === 'CREDIT') {
                          <button
                            class="w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            (click)="openRepaymentForSale(sale)"
                          >
                            Collect Repayment
                          </button>
                        }
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          </div>

          @if (filteredInvoices().length) {
            <div class="mt-4 flex items-center justify-between text-xs text-slate-400">
              <div>Page {{ invoicePage() + 1 }} of {{ invoiceTotalPages() || 1 }}</div>
              <div class="flex gap-2">
                <button
                  class="pos-secondary-button"
                  (click)="previousInvoicePage()"
                  [disabled]="invoicePage() === 0"
                >
                  Prev
                </button>
                <button
                  class="pos-secondary-button"
                  (click)="nextInvoicePage()"
                  [disabled]="invoicePage() + 1 >= invoiceTotalPages()"
                >
                  Next
                </button>
              </div>
            </div>
          }
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">💳 Credit Ledger</div>
              <div class="text-lg font-semibold text-slate-900">Repayments</div>
            </div>
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">
              {{ filteredPayments().length }} payments
            </div>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <input
              class="pos-input flex-1"
              placeholder="Search payments"
              [ngModel]="paymentQuery()"
              (ngModelChange)="updatePaymentQuery($event)"
            />
            <div class="pos-tag">{{ filteredPayments().length }} results</div>
          </div>

          @if (filteredPayments().length === 0) {
            <div class="mt-6 text-sm text-slate-500">No payments found.</div>
          }

          <div class="mt-4 space-y-2">
            @for (payment of pagedPayments(); track payment) {
              <div class="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <div class="flex items-center justify-between">
                  <div>
                    <div class="font-semibold text-slate-900">
                      ៛ {{ formatMoney(payment.amount) }}
                    </div>
                    <div class="text-xs text-slate-500">
                      {{ payment.paymentMethod }} • {{ formatDate(payment.createdAt) }}
                    </div>
                  </div>
                  <span
                    class="pos-pill"
                    [ngClass]="
                      payment.status === 'COMPLETED' ? 'pos-pill-success' : 'pos-pill-danger'
                    "
                  >
                    {{ payment.status }}
                  </span>
                </div>
                <div class="mt-1 text-[11px] text-slate-400">
                  Ref: {{ payment.referenceNumber || '—' }}
                </div>
              </div>
            }
          </div>

          @if (filteredPayments().length) {
            <div class="mt-4 flex items-center justify-between text-xs text-slate-400">
              <div>Page {{ paymentPage() + 1 }} of {{ paymentTotalPages() || 1 }}</div>
              <div class="flex gap-2">
                <button
                  class="pos-secondary-button"
                  (click)="previousPaymentPage()"
                  [disabled]="paymentPage() === 0"
                >
                  Prev
                </button>
                <button
                  class="pos-secondary-button"
                  (click)="nextPaymentPage()"
                  [disabled]="paymentPage() + 1 >= paymentTotalPages()"
                >
                  Next
                </button>
              </div>
            </div>
          }
        </div>
      </div>

      @if (showRepaymentModal()) {
        <div class="pos-modal" (click)="closeRepaymentModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Collect Repayment</div>
                <div class="text-lg font-semibold text-slate-900">Customer payment</div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="closeRepaymentModal()"
              >
                Close
              </button>
            </div>
            <div class="mt-4 grid grid-cols-3 gap-2">
              <button
                class="pos-secondary-button"
                [ngClass]="
                  repaymentMode() === 'CREDIT' ? 'border-amber-300 bg-amber-50 text-amber-800' : ''
                "
                (click)="setRepaymentMode('CREDIT')"
              >
                Credit
              </button>
              <button
                class="pos-secondary-button"
                [ngClass]="
                  repaymentMode() === 'PARTIAL' ? 'border-blue-300 bg-blue-50 text-blue-800' : ''
                "
                (click)="setRepaymentMode('PARTIAL')"
              >
                Partial
              </button>
              <button
                class="pos-secondary-button"
                [ngClass]="
                  repaymentMode() === 'FULL'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : ''
                "
                (click)="setRepaymentMode('FULL')"
              >
                Full Paid
              </button>
            </div>
            @if (repaymentMode() === 'CREDIT') {
              <div
                class="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
              >
                No payment collected. Tap "Open POS" to create a credit sale for this customer.
              </div>
            }
            <div class="mt-4 grid gap-3">
              <div>
                <label class="pos-label">Amount (KHR)</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="0"
                  [ngModel]="repaymentForm().amount"
                  (ngModelChange)="updateRepayment('amount', $event)"
                  [disabled]="repaymentMode() === 'CREDIT'"
                />
              </div>
              <div>
                <label class="pos-label">Payment Method</label>
                <select
                  class="pos-input"
                  [ngModel]="repaymentForm().paymentMethod"
                  (ngModelChange)="updateRepayment('paymentMethod', $event)"
                >
                  <option [ngValue]="'CASH'">Cash</option>
                  <option [ngValue]="'MOBILE_WALLET'">Mobile Wallet</option>
                  <option [ngValue]="'BANK_TRANSFER'">Bank Transfer</option>
                  <option [ngValue]="'DEBIT_CARD'">Debit Card</option>
                  <option [ngValue]="'CREDIT_CARD'">Credit Card</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Notes</label>
                <textarea
                  class="pos-input min-h-[80px]"
                  placeholder="Optional notes"
                  [ngModel]="repaymentForm().notes"
                  (ngModelChange)="updateRepayment('notes', $event)"
                ></textarea>
              </div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeRepaymentModal()">Cancel</button>
              @if (repaymentMode() === 'CREDIT') {
                <button class="pos-secondary-button" (click)="openPosCredit()">Open POS</button>
              }
              <button
                class="pos-button"
                (click)="submitRepayment()"
                [disabled]="repaymentLoading() || repaymentMode() === 'CREDIT'"
              >
                Collect
              </button>
            </div>
          </div>
        </div>
      }

      @if (showRefundModal()) {
        <div class="pos-modal" (click)="closeRefundModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Refund Sale</div>
                <div class="text-lg font-semibold text-slate-900">Refund payment</div>
              </div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeRefundModal()">
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              <div>
                <label class="pos-label">Amount (KHR)</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="0"
                  [ngModel]="refundForm().amount"
                  (ngModelChange)="updateRefund('amount', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Method</label>
                <select
                  class="pos-input"
                  [ngModel]="refundForm().method"
                  (ngModelChange)="updateRefund('method', $event)"
                >
                  <option [ngValue]="'CASH'">Cash</option>
                  <option [ngValue]="'MOBILE_WALLET'">Mobile Wallet</option>
                  <option [ngValue]="'BANK_TRANSFER'">Bank Transfer</option>
                  <option [ngValue]="'DEBIT_CARD'">Debit Card</option>
                  <option [ngValue]="'CREDIT_CARD'">Credit Card</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Reason</label>
                <textarea
                  class="pos-input min-h-[80px]"
                  placeholder="Optional reason"
                  [ngModel]="refundForm().reason"
                  (ngModelChange)="updateRefund('reason', $event)"
                ></textarea>
              </div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeRefundModal()">Cancel</button>
              <button class="pos-button" (click)="submitRefund()" [disabled]="refundLoading()">
                Refund
              </button>
            </div>
          </div>
        </div>
      }

      @if (showReceiptModal()) {
        <div class="pos-modal" (click)="closeReceiptModal()">
          <div class="pos-modal-card max-w-2xl" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Receipt</div>
                <div class="text-lg font-semibold text-slate-900">
                  Sale #{{ receiptData()?.saleId || '—' }}
                </div>
              </div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeReceiptModal()">
                Close
              </button>
            </div>
            @if (receiptLoading()) {
              <div class="mt-4 text-sm text-slate-500">Loading receipt...</div>
            }
            @if (!receiptLoading() && receiptData()) {
              <div class="mt-4 grid gap-3">
                <div class="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
                  <div class="font-semibold text-slate-900">{{ receiptData()?.businessName }}</div>
                  <div>{{ receiptData()?.address }}</div>
                  <div>{{ receiptData()?.phone }}</div>
                  <div class="mt-2">Date: {{ formatDate(receiptData()?.createdAt) }}</div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white">
                  <div
                    class="grid grid-cols-[1.4fr_0.4fr_0.6fr_0.6fr] gap-2 border-b border-slate-200 px-4 py-2 text-[11px] font-semibold uppercase text-slate-500"
                  >
                    <div>Item</div>
                    <div>Qty</div>
                    <div>Price</div>
                    <div>Total</div>
                  </div>
                  <div class="max-h-64 overflow-y-auto">
                    @for (line of receiptData()?.lines; track line) {
                      <div
                        class="grid grid-cols-[1.4fr_0.4fr_0.6fr_0.6fr] gap-2 px-4 py-2 text-xs text-slate-700"
                      >
                        <div>{{ line.nameKm || line.nameEn }}</div>
                        <div>{{ line.qty }}</div>
                        <div>៛ {{ formatMoney(line.unitPrice) }}</div>
                        <div>៛ {{ formatMoney(line.lineTotal) }}</div>
                      </div>
                    }
                  </div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
                  <div class="flex items-center justify-between">
                    <span>Subtotal</span><span>៛ {{ formatMoney(receiptData()?.subtotal) }}</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span>Tax</span><span>៛ {{ formatMoney(receiptData()?.taxAmount) }}</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span>Discount</span
                    ><span>៛ {{ formatMoney(receiptData()?.discountAmount) }}</span>
                  </div>
                  <div class="mt-2 flex items-center justify-between text-sm font-semibold">
                    <span>Total</span><span>៛ {{ formatMoney(receiptData()?.total) }}</span>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class CustomerDetailPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  repaymentLoading = signal(false);
  refundLoading = signal(false);
  customer = signal<any | null>(null);
  invoices = signal<any[]>([]);
  payments = signal<any[]>([]);
  invoiceSettings = signal<any>({
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL',
  });

  invoiceQuery = signal('');
  paymentQuery = signal('');
  invoicePage = signal(0);
  paymentPage = signal(0);
  invoicePageSize = 6;
  paymentPageSize = 6;

  showRepaymentModal = signal(false);
  showRefundModal = signal(false);
  showReceiptModal = signal(false);
  actionMenuOpen = signal<number | null>(null);
  repaymentMode = signal<'CREDIT' | 'PARTIAL' | 'FULL'>('PARTIAL');
  repaymentForm = signal<RepaymentForm>({
    amount: 0,
    paymentMethod: 'CASH',
    notes: '',
    saleId: null,
    maxAmount: null,
  });
  refundForm = signal({ saleId: 0, amount: 0, maxAmount: 0, method: 'CASH', reason: '' });
  receiptLoading = signal(false);
  receiptData = signal<any | null>(null);

  customerId = computed(() => Number(this.route.snapshot.paramMap.get('id')) || 0);
  customerName = computed(() => {
    const current = this.customer();
    return current ? `${current.nameEn} / ${current.nameKm}` : 'Customer Details';
  });

  lastPaymentAmount = computed(() => {
    const payment = this.payments()[0];
    return payment ? `៛ ${payment.amount}` : '—';
  });

  lastPaymentDate = computed(() => {
    const payment = this.payments()[0];
    return payment ? this.formatDate(payment.createdAt) : 'No payments yet';
  });

  filteredInvoices = computed(() => {
    const query = this.invoiceQuery().trim().toLowerCase();
    const list = this.invoices();
    const filtered = query
      ? list.filter(sale => {
          return (
            String(sale.saleId || '').includes(query) ||
            String(sale.status || '')
              .toLowerCase()
              .includes(query) ||
            String(sale.createdAt || '')
              .toLowerCase()
              .includes(query)
          );
        })
      : list;
    return [...filtered].sort((a, b) => {
      const aTime = Date.parse(a.createdAt || '') || 0;
      const bTime = Date.parse(b.createdAt || '') || 0;
      return bTime - aTime;
    });
  });

  invoiceTotalPages = computed(() =>
    Math.ceil(this.filteredInvoices().length / this.invoicePageSize)
  );
  pagedInvoices = computed(() => {
    const start = this.invoicePage() * this.invoicePageSize;
    return this.filteredInvoices().slice(start, start + this.invoicePageSize);
  });

  filteredPayments = computed(() => {
    const query = this.paymentQuery().trim().toLowerCase();
    const list = this.payments();
    const filtered = query
      ? list.filter(payment => {
          return (
            String(payment.paymentMethod || '')
              .toLowerCase()
              .includes(query) ||
            String(payment.status || '')
              .toLowerCase()
              .includes(query) ||
            String(payment.referenceNumber || '')
              .toLowerCase()
              .includes(query) ||
            String(payment.createdAt || '')
              .toLowerCase()
              .includes(query)
          );
        })
      : list;
    return [...filtered].sort((a, b) => {
      const aTime = Date.parse(a.createdAt || '') || 0;
      const bTime = Date.parse(b.createdAt || '') || 0;
      return bTime - aTime;
    });
  });

  paymentTotalPages = computed(() =>
    Math.ceil(this.filteredPayments().length / this.paymentPageSize)
  );
  pagedPayments = computed(() => {
    const start = this.paymentPage() * this.paymentPageSize;
    return this.filteredPayments().slice(start, start + this.paymentPageSize);
  });

  constructor() {
    this.loadInvoiceSettings();
    this.reload();
  }

  loadInvoiceSettings() {
    this.api.get<any>('/api/settings/invoice').subscribe({
      next: res => {
        if (res) this.invoiceSettings.set(res);
      },
    });
  }

  reload() {
    const id = this.customerId();
    if (!id) {
      this.toast.error('Invalid customer');
      return;
    }
    this.api.get<any>(`/api/customers/${id}`).subscribe({
      next: res => this.customer.set(res),
      error: err => this.toast.error(err.error?.message || 'Failed to load customer'),
    });
    this.api.get<any[]>(`/api/customers/${id}/history`).subscribe({
      next: res => {
        this.invoices.set(res || []);
        this.invoicePage.set(0);
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load invoices'),
    });
    this.api.get<any>(`/api/payments/customer/${id}`).subscribe({
      next: res => {
        this.payments.set(res?.payments || []);
        this.paymentPage.set(0);
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load payments'),
    });
  }

  updateInvoiceQuery(value: string) {
    this.invoiceQuery.set(value);
    this.invoicePage.set(0);
  }

  updatePaymentQuery(value: string) {
    this.paymentQuery.set(value);
    this.paymentPage.set(0);
  }

  nextInvoicePage() {
    if (this.invoicePage() + 1 < this.invoiceTotalPages()) {
      this.invoicePage.set(this.invoicePage() + 1);
    }
  }

  previousInvoicePage() {
    if (this.invoicePage() > 0) {
      this.invoicePage.set(this.invoicePage() - 1);
    }
  }

  nextPaymentPage() {
    if (this.paymentPage() + 1 < this.paymentTotalPages()) {
      this.paymentPage.set(this.paymentPage() + 1);
    }
  }

  previousPaymentPage() {
    if (this.paymentPage() > 0) {
      this.paymentPage.set(this.paymentPage() - 1);
    }
  }

  viewInPos() {
    const id = this.customerId();
    this.router.navigate(['/pos'], { queryParams: { customerId: id } });
  }

  openInvoicePdf(saleId: number, thermal?: boolean) {
    const useThermal = thermal != null ? thermal : this.getDefaultInvoiceFormat() === 'THERMAL';
    const url = `/api/pos/sales/${saleId}/invoice.pdf?thermal=${useThermal ? 'true' : 'false'}`;
    const popup = window.open('', '_blank');
    if (!popup) {
      this.toast.error('Popup blocked. Allow popups to print.');
      return;
    }
    popup.document.title = 'Loading invoice...';
    this.api.getBlob(url).subscribe({
      next: blob => {
        const blobUrl = window.URL.createObjectURL(blob);
        popup.location.href = blobUrl;
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      },
      error: () => {
        popup.close();
        this.toast.error('Failed to open invoice PDF');
      },
    });
    this.actionMenuOpen.set(null);
  }

  getDefaultInvoiceFormat(): string {
    return this.invoiceSettings()?.defaultInvoiceFormat || 'STANDARD';
  }

  toggleActionMenu(saleId: number) {
    this.actionMenuOpen.set(this.actionMenuOpen() === saleId ? null : saleId);
  }

  closeActionMenu() {
    this.actionMenuOpen.set(null);
  }

  canVoidSale(status: string): boolean {
    return !['PAID', 'VOID', 'REFUNDED', 'CREDIT'].includes(status);
  }

  canRefundSale(status: string, paidAmount: number): boolean {
    return ['PAID'].includes(status) && Number(paidAmount || 0) > 0;
  }

  voidSale(saleId: number) {
    const reason = prompt('Reason for void (optional)') || '';
    this.api.put(`/api/pos/sales/${saleId}/void`, { reason }).subscribe({
      next: () => {
        this.toast.success('Sale voided');
        this.reload();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to void sale'),
    });
    this.actionMenuOpen.set(null);
  }

  openRefundModal(sale: any) {
    const maxAmount = Number(sale.paidAmount || 0);
    this.refundForm.set({
      saleId: sale.saleId || sale.id,
      amount: maxAmount,
      maxAmount,
      method: 'CASH',
      reason: '',
    });
    this.showRefundModal.set(true);
    this.actionMenuOpen.set(null);
  }

  closeRefundModal() {
    this.showRefundModal.set(false);
  }

  updateRefund(field: 'amount' | 'method' | 'reason', value: any) {
    this.refundForm.set({ ...this.refundForm(), [field]: value });
  }

  submitRefund() {
    const payload = this.refundForm();
    if (!payload.saleId) {
      this.toast.error('Invalid sale');
      return;
    }
    if (!payload.amount || Number(payload.amount) <= 0) {
      this.toast.error('Enter refund amount');
      return;
    }
    if (Number(payload.amount) > Number(payload.maxAmount || 0)) {
      this.toast.error('Refund exceeds paid amount');
      return;
    }
    this.refundLoading.set(true);
    this.api
      .post(`/api/pos/sales/${payload.saleId}/refund`, {
        amount: Number(payload.amount),
        method: payload.method,
        reason: payload.reason,
      })
      .subscribe({
        next: () => {
          this.toast.success('Refund processed');
          this.showRefundModal.set(false);
          this.reload();
        },
        error: err => this.toast.error(err.error?.message || 'Failed to refund sale'),
        complete: () => this.refundLoading.set(false),
      });
  }

  saleStatusClass(status: string): string {
    switch (status) {
      case 'PAID':
        return 'pos-pill-success';
      case 'CREDIT':
        return 'pos-pill-warning';
      case 'HOLD':
      case 'DRAFT':
        return 'pos-pill-muted';
      case 'VOID':
      case 'REFUNDED':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  deleteCustomer() {
    const current = this.customer();
    if (!current) return;
    if (!confirm(`Delete customer ${current.nameEn}?`)) return;
    this.api.delete(`/api/customers/${current.id}`).subscribe({
      next: () => {
        this.toast.success('Customer deleted');
        this.router.navigate(['/customers']);
      },
      error: err => this.toast.error(err.error?.message || 'Failed to delete customer'),
    });
  }

  openRepaymentModal() {
    this.repaymentForm.set({
      amount: 0,
      paymentMethod: 'CASH',
      notes: '',
      saleId: null,
      maxAmount: null,
    });
    this.repaymentMode.set('PARTIAL');
    this.showRepaymentModal.set(true);
  }

  openReceiptModal(saleId: number) {
    this.actionMenuOpen.set(null);
    if (this.getDefaultInvoiceFormat() === 'THERMAL') {
      this.openInvoicePdf(saleId, true);
      return;
    }
    if (this.getDefaultInvoiceFormat() === 'STANDARD') {
      this.openInvoicePdf(saleId, false);
      return;
    }
    this.showReceiptModal.set(true);
    this.receiptLoading.set(true);
    this.api.get<any>(`/api/pos/sales/${saleId}/receipt`).subscribe({
      next: res => this.receiptData.set(res),
      error: err => this.toast.error(err.error?.message || 'Failed to load receipt'),
      complete: () => this.receiptLoading.set(false),
    });
  }

  closeReceiptModal() {
    this.showReceiptModal.set(false);
    this.receiptData.set(null);
  }

  openRepaymentForSale(sale: any) {
    const amount = Number(sale.grandTotal || 0) - Number(sale.paidAmount || 0);
    this.repaymentForm.set({
      amount: Math.max(0, amount),
      paymentMethod: 'CASH',
      notes: `Repayment for Sale #${sale.saleId}`,
      saleId: sale.saleId || sale.id,
      maxAmount: Math.max(0, amount),
    });
    this.repaymentMode.set('FULL');
    this.showRepaymentModal.set(true);
    this.actionMenuOpen.set(null);
  }

  setRepaymentMode(mode: 'CREDIT' | 'PARTIAL' | 'FULL') {
    this.repaymentMode.set(mode);
    if (mode === 'FULL') {
      const max = this.repaymentForm().maxAmount;
      if (max != null) {
        this.repaymentForm.set({ ...this.repaymentForm(), amount: max });
      }
      return;
    }
    if (mode === 'PARTIAL') {
      const current = this.repaymentForm().amount;
      this.repaymentForm.set({ ...this.repaymentForm(), amount: current || 0 });
    }
  }

  closeRepaymentModal() {
    this.showRepaymentModal.set(false);
  }

  updateRepayment(field: keyof RepaymentForm, value: any) {
    this.repaymentForm.set({ ...this.repaymentForm(), [field]: value });
  }

  submitRepayment() {
    if (this.repaymentMode() === 'CREDIT') {
      this.openPosCredit();
      return;
    }
    const id = this.customerId();
    const payload = this.repaymentForm();
    if (!payload.amount || Number(payload.amount) <= 0) {
      this.toast.error('Enter repayment amount');
      return;
    }
    if (
      payload.saleId &&
      payload.maxAmount != null &&
      Number(payload.amount) > Number(payload.maxAmount)
    ) {
      this.toast.error('Repayment exceeds remaining balance');
      return;
    }
    this.repaymentLoading.set(true);
    const request = {
      amount: Number(payload.amount),
      method: payload.paymentMethod,
      notes: payload.notes,
    };
    const endpoint = payload.saleId
      ? `/api/pos/sales/${payload.saleId}/repayments`
      : `/api/customers/${id}/repayments`;
    const body = payload.saleId
      ? request
      : { amount: request.amount, paymentMethod: payload.paymentMethod, notes: payload.notes };
    this.api.post(endpoint, body).subscribe({
      next: () => {
        this.toast.success('Repayment recorded');
        this.showRepaymentModal.set(false);
        this.reload();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to record repayment'),
      complete: () => this.repaymentLoading.set(false),
    });
  }

  formatDate(value: any): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString();
  }

  formatMoney(value: any): string {
    const num = Number(value ?? 0);
    if (!Number.isFinite(num)) return '0';
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(num);
  }

  openPosCredit() {
    this.showRepaymentModal.set(false);
    const id = this.customerId();
    this.router.navigate(['/pos'], { queryParams: { customerId: id, mode: 'credit' } });
  }
}
