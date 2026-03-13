import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PaymentLine } from '../models/order.model';
import { CartItem } from '../models/cart-item.model';
import { ReceiptPreviewModalComponent } from './receipt-preview-modal.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { PaymentCoordinationService } from '../services/payment-coordination.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';
import { ApiService } from '../../core/services/api.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from '../../features/settings/settings-data.service';
import { PaymentMethodSetting } from '../../features/settings/settings.models';

@Component({
  selector: 'pos-payment-modal',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, ReceiptPreviewModalComponent, LoadingSpinnerComponent, IconComponent],
  template: `
    <div class="pos-modal" *ngIf="open">
      <div class="pos-modal-card max-w-4xl">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">ការទូទាត់</div>
            <div class="text-lg font-semibold text-slate-900">Payment</div>
            <div class="mt-1 text-[11px] text-slate-500">Default receipt: {{ receiptFormatLabel }}</div>
          </div>
          <button class="pos-secondary-button min-h-[40px] px-3" (click)="close.emit()">Close</button>
        </div>

        <!-- Processing Overlay -->
        <app-loading-spinner [show]="processingPayment()"></app-loading-spinner>

        <div class="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]" *ngIf="!reviewStep">
          <div class="space-y-4">
            <div class="pos-section bg-gradient-to-br from-brand-50/50 to-white/50">
              <div class="pos-label">សរុប</div>
              <div class="mt-3 text-4xl font-bold text-brand-600">$ {{ total.toFixed(2) }}</div>
              <div class="mt-2 text-xs text-slate-500">≈ {{ (total * usdToKhr).toFixed(0) }} ៛</div>
            </div>

            <div class="pos-section">
              <div class="pos-label">វិធីទូទាត់</div>
              <div class="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  *ngFor="let method of availablePaymentMethods"
                  class="payment-method-btn"
                  [class.selected]="selectedMethod === method.code"
                  [disabled]="methodRequiresOnline(method.code) && !online"
                  (click)="selectConfiguredMethod(method.code)">
                  <div class="payment-icon"><app-icon [name]="paymentMethodIcon(method.code)" size="1.5rem" ariaHidden="true"></app-icon></div>
                  <div class="payment-text">
                    <div class="payment-title">{{ method.name }}</div>
                    <div class="payment-subtitle">{{ paymentMethodSubtitle(method.code) }}</div>
                  </div>
                  <div class="status-indicator" *ngIf="methodRequiresOnline(method.code) && !online">
                    <span class="status-dot offline"></span>
                    <span class="status-text">Offline</span>
                  </div>
                </button>
              </div>
            </div>

            <div class="pos-section">
              <div class="pos-label">Quick Cash</div>
              <div class="mt-3 grid grid-cols-5 gap-2">
                <button *ngFor="let amount of quickAmounts"
                        class="quick-cash-btn"
                        (click)="applyQuickCash(amount)">
                  <span class="cash-amount">$ {{ amount }}</span>
                  <app-icon name="attach_money" size="1.25rem" ariaHidden="true" class="cash-icon"></app-icon>
                </button>
              </div>
            </div>

            <div class="pos-section">
              <div class="pos-label">បង់បំបែក</div>
              <div class="mt-3 space-y-2">
                <div *ngFor="let p of payments; let i = index" class="flex flex-wrap items-center gap-2">
                  <select class="pos-input min-w-[180px]" [(ngModel)]="p.method">
                    <option *ngFor="let method of availablePaymentMethods" [value]="method.code">{{ method.name }}</option>
                  </select>
                  <input type="number" class="pos-input flex-1" [(ngModel)]="p.amount" (ngModelChange)="syncCashFromPayments()" />
                  <button class="pos-secondary-button min-h-[40px] px-3" (click)="removePayment(i)">Remove</button>
                </div>
                <button class="pos-secondary-button" (click)="addPayment()">បន្ថែមបង់</button>
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <div class="pos-section bg-gradient-to-br from-emerald-50/50 to-white/50">
              <div class="pos-label">ត្រូវបង់</div>
              <div class="mt-1 text-xs text-slate-500">Amount to pay</div>
              <div class="mt-2 text-3xl font-bold text-emerald-700">$ {{ total.toFixed(2) }}</div>

              <div class="mt-4">
                <div class="pos-label">ប្រាក់បានទទួល</div>
                <div class="mt-1 text-xs text-slate-500">Amount received</div>
                <input type="text" class="pos-input mt-2 payment-input" [(ngModel)]="cashInput" (ngModelChange)="onCashInput()" />
              </div>

              <div class="mt-4 space-y-3">
                <div class="payment-status-row">
                  <span class="status-label">Remaining</span>
                  <span class="status-value" [class]="remaining <= 0 ? 'paid' : 'pending'">
                    $ {{ remaining.toFixed(2) }}
                  </span>
                  <div class="status-indicator">
                    <span class="status-dot" [class]="remaining <= 0 ? 'paid' : 'pending'"></span>
                  </div>
                </div>
                <div class="payment-status-row">
                  <span class="status-label">Change</span>
                  <span class="status-value change-amount">$ {{ changeDue.toFixed(2) }}</span>
                  <div class="status-indicator" *ngIf="changeDue > 0">
                    <app-icon name="local_atm" size="1.25rem" ariaHidden="true" class="status-icon"></app-icon>
                  </div>
                </div>
              </div>
            </div>

            <div class="pos-section">
              <div class="pos-label">Numpad</div>
              <div class="mt-3 grid grid-cols-3 gap-2">
                <button *ngFor="let num of numpadKeys" class="numpad-btn" (click)="appendNumpad(num)">
                  <span class="numpad-number">{{ num }}</span>
                </button>
                <button class="numpad-btn backspace-btn" (click)="backspaceNumpad()">
                  <app-icon name="backspace" size="1.25rem" ariaHidden="true" class="numpad-icon"></app-icon>
                </button>
                <button class="numpad-btn clear-btn" (click)="clearNumpad()">
                  <span class="numpad-text">Clear</span>
                </button>
              </div>
            </div>

            <div class="pos-section" *ngIf="selectedMethod === 'KHQR' || selectedMethod === 'ABA' || selectedMethod === 'WING'">
              <div class="pos-label">{{ selectedMethod }} Payment</div>
              <div class="mt-3 qr-payment-card">
                <div class="qr-placeholder">
                  <div class="qr-icon"><app-icon name="qr_code" size="2rem" ariaHidden="true"></app-icon></div>
                  <div class="qr-text">Scan to Pay</div>
                  <div class="qr-subtitle">អតិថិជនស្កេនដើម្បីបង់ប្រាក់</div>
                </div>
                <div class="qr-instructions">
                  <div class="instruction-step">
                    <span class="step-number">1</span>
                    <span class="step-text">Open banking app</span>
                  </div>
                  <div class="instruction-step">
                    <span class="step-number">2</span>
                    <span class="step-text">Scan QR code</span>
                  </div>
                  <div class="instruction-step">
                    <span class="step-number">3</span>
                    <span class="step-text">Complete payment</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="grid gap-2">
              <button class="pos-button w-full" [disabled]="!canReview" (click)="reviewStep = true">Review Payment</button>
              <div class="text-xs text-rose-600" *ngIf="paymentError">{{ paymentError }}</div>
              <button class="pos-secondary-button w-full" (click)="printBill.emit()"><app-icon name="receipt_long" size="1.25rem" ariaHidden="true"></app-icon> Preview receipt ({{ receiptFormatLabel }})</button>
            </div>
          </div>
        </div>

        <div class="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]" *ngIf="reviewStep">
          <div class="space-y-4">
            <div class="pos-section bg-gradient-to-br from-slate-50 to-white">
              <div class="pos-label">Summary</div>
              <div class="mt-3 text-3xl font-bold text-slate-900">$ {{ total.toFixed(2) }}</div>
              <div class="mt-1 text-xs text-slate-500">Payments</div>
              <div class="mt-3 space-y-2">
                <div *ngFor="let p of payments" class="flex items-center justify-between text-sm">
                  <span class="font-semibold text-slate-700">{{ p.method }}</span>
                  <span class="font-bold text-slate-900">$ {{ toNumber(p.amount).toFixed(2) }}</span>
                </div>
              </div>
              <div class="mt-3 flex items-center justify-between text-sm">
                <span class="text-slate-600">Change</span>
                <span class="font-bold text-emerald-600">$ {{ changeDue.toFixed(2) }}</span>
              </div>
            </div>

            <div class="pos-section">
              <div class="pos-label">Email receipt</div>
              <label class="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" [(ngModel)]="sendEmail" />
                Send receipt to customer email
              </label>
              <input *ngIf="sendEmail"
                     class="pos-input mt-3"
                     type="email"
                     placeholder="customer@example.com"
                     [(ngModel)]="customerEmail" />
            </div>
          </div>

          <div class="space-y-4">
            <div class="pos-section">
              <div class="pos-label">Confirm</div>
              <div class="mt-2 text-xs text-slate-500">Please verify totals before confirming.</div>
              <div class="mt-4 grid gap-2">
                <button class="pos-button w-full" [disabled]="!canReview" (click)="confirmPayment()">Confirm payment</button>
                <button class="pos-secondary-button w-full" [disabled]="!canReview" (click)="confirmPayment(true)">Confirm + print receipt</button>
                <button class="pos-secondary-button w-full" (click)="reviewStep = false">Back to edit</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Receipt Preview Modal -->
    <app-receipt-preview-modal
      [open]="showReceiptPreview()"
      [total]="total"
      [items]="items"
      [receiptFormat]="receiptFormatLabel"
      (proceed)="submitPayment()"
      (close)="showReceiptPreview.set(false)">
    </app-receipt-preview-modal>
  `
})
export class PaymentModalComponent implements OnChanges {
  private settingsData = inject(SettingsDataService);
  @Input() open = false;
  @Input() total = 0;
  @Input() items: CartItem[] = [];
  @Input() online = true;
  @Input() usdToKhr = 4100;
  @Input() defaultReceiptFormat = 'THERMAL';
  @Output() close = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<any>();
  @Output() confirmPrint = new EventEmitter<any>();
  @Output() printBill = new EventEmitter<void>();

  // Processing state
  processingPayment = signal(false);
  showReceiptPreview = signal(false);

  selectedMethod: PaymentLine['method'] = 'CASH';
  payments: PaymentLine[] = [{ method: 'CASH', amount: 0 }];
  cashReceived = 0;
  cashInput = '';
  reviewStep = false;
  sendEmail = false;
  customerEmail = '';
  pendingPrint = false;
  quickAmounts = [5, 10, 20, 50, 100];
  numpadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];
  availablePaymentMethods: PaymentMethodSetting[] = [
    { code: 'CASH', name: 'Cash', displayOrder: 10, cash: true, active: true },
    { code: 'KHQR', name: 'KHQR', displayOrder: 20, cash: false, active: true },
    { code: 'ABA', name: 'ABA', displayOrder: 30, cash: false, active: true },
    { code: 'WING', name: 'Wing', displayOrder: 40, cash: false, active: true },
    { code: 'CARD', name: 'Card', displayOrder: 50, cash: false, active: true },
    { code: 'BANK_TRANSFER', name: 'Bank Transfer', displayOrder: 60, cash: false, active: true }
  ];

  constructor() {
    this.settingsData.listPaymentMethods().subscribe({
      next: (result) => {
        const next = (result.content || []).filter((method) => method.active);
        if (next.length) {
          this.availablePaymentMethods = [...next].sort((a, b) => a.displayOrder - b.displayOrder);
        }
      }
    });
  }

  get receiptFormatLabel(): string {
    return this.defaultReceiptFormat || 'THERMAL';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) {
      this.resetState();
    }
    if (changes['total'] && this.open) {
      this.syncTotals();
    }
    if (changes['open'] && !this.open) {
      this.showReceiptPreview.set(false);
    }
  }

  get paidTotal() {
    return this.payments.reduce((sum, p) => sum + this.toNumber(p.amount), 0);
  }

  get remaining() {
    return Math.max(0, this.total - this.paidTotal);
  }

  get changeDue() {
    return Math.max(0, this.paidTotal - this.total);
  }

  get nonCashPaidTotal() {
    return this.payments
      .filter(payment => payment.method !== 'CASH')
      .reduce((sum, payment) => sum + this.toNumber(payment.amount), 0);
  }

  get paymentError(): string | null {
    if (!this.payments.length || this.paidTotal <= 0) {
      return 'Add at least one payment amount.';
    }
    if (this.remaining > 0) {
      return 'Payment total must cover the amount due.';
    }
    if (this.nonCashPaidTotal > this.total) {
      return 'Non-cash payment cannot exceed the total due.';
    }
    if (this.changeDue > 0 && !this.payments.some(payment => payment.method === 'CASH')) {
      return 'Change is only allowed when cash is included.';
    }
    return null;
  }

  get canReview() {
    return !this.paymentError;
  }

  selectMethod(method: PaymentLine['method']) {
    this.selectedMethod = method;
    if (method === 'CASH') {
      this.cashReceived = this.total;
      this.cashInput = this.total.toFixed(2);
      this.payments = [{ method: 'CASH', amount: this.cashReceived }];
      return;
    }
    this.cashReceived = 0;
    this.cashInput = '';
    this.payments = [{ method, amount: this.total }];
  }

  addPayment() {
    this.payments = [...this.payments, { method: 'CASH', amount: 0 }];
  }

  removePayment(index: number) {
    const list = [...this.payments];
    list.splice(index, 1);
    this.payments = list.length ? list : [{ method: 'CASH', amount: 0 }];
  }

  confirmPayment(print = false) {
    if (!this.canReview) {
      return;
    }
    this.pendingPrint = print;
    this.showReceiptPreview.set(true);
  }

  submitPayment() {
    if (!this.canReview) {
      return;
    }
    this.showReceiptPreview.set(false);
    const payload = this.buildPayload();
    if (this.pendingPrint) {
      this.confirmPrint.emit(payload);
      return;
    }
    this.confirm.emit(payload);
  }

  applyQuickCash(amount: number) {
    this.selectedMethod = 'CASH';
    this.cashReceived = amount;
    this.cashInput = amount.toFixed(2);
    if (this.payments.length === 1 && this.payments[0].method === 'CASH') {
      this.payments = [{ method: 'CASH', amount }];
      return;
    }
    this.payments = [...this.payments, { method: 'CASH', amount }];
  }

  onCashInput() {
    const parsed = Number(this.cashInput);
    this.cashReceived = Number.isFinite(parsed) ? parsed : 0;
    this.syncCashPayment();
  }

  appendNumpad(value: string) {
    if (value === '.' && this.cashInput.includes('.')) return;
    this.cashInput = `${this.cashInput}${value}`;
    this.onCashInput();
  }

  backspaceNumpad() {
    this.cashInput = this.cashInput.slice(0, -1);
    this.onCashInput();
  }

  clearNumpad() {
    this.cashInput = '';
    this.onCashInput();
  }

  syncCashFromPayments() {
    if (this.selectedMethod !== 'CASH') return;
    const cashLine = this.payments.find(p => p.method === 'CASH');
    if (!cashLine) return;
    this.cashReceived = this.toNumber(cashLine.amount);
    this.cashInput = this.cashReceived ? this.cashReceived.toFixed(2) : '';
  }

  private syncCashPayment() {
    if (this.selectedMethod !== 'CASH') return;
    if (this.payments.length === 1 && this.payments[0].method === 'CASH') {
      this.payments = [{ method: 'CASH', amount: this.cashReceived }];
    }
  }

  private syncTotals() {
    this.cashReceived = this.total;
    this.cashInput = this.total.toFixed(2);
    if (this.payments.length === 1) {
      this.payments = [{ ...this.payments[0], amount: this.total }];
    }
  }

  private resetState() {
    this.selectedMethod = 'CASH';
    this.payments = [{ method: 'CASH', amount: this.total }];
    this.cashReceived = this.total;
    this.cashInput = this.total.toFixed(2);
    this.reviewStep = false;
    this.sendEmail = false;
    this.customerEmail = '';
    this.pendingPrint = false;
    this.showReceiptPreview.set(false);
  }

  private buildPayload() {
    return {
      payments: this.payments.map(payment => ({ ...payment, amount: Number(payment.amount) })),
      sendEmail: this.sendEmail,
      customerEmail: this.customerEmail
    };
  }

  private toNumber(value: unknown): number {
    const num = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  paymentMethodIcon(code: string): string {
    switch (code) {
      case 'CASH':
        return 'attach_money';
      case 'KHQR':
        return 'smartphone';
      case 'ABA':
        return 'account_balance_wallet';
      case 'WING':
        return 'send_to_mobile';
      case 'CARD':
        return 'credit_card';
      case 'BANK_TRANSFER':
        return 'account_balance';
      default:
        return 'payments';
    }
  }

  paymentMethodSubtitle(code: string): string {
    switch (code) {
      case 'CASH':
        return 'សាច់ប្រាក់';
      case 'KHQR':
        return 'QR Payment';
      case 'ABA':
        return 'App Payment';
      case 'WING':
        return 'Mobile Wallet';
      case 'CARD':
        return 'កាត';
      case 'BANK_TRANSFER':
        return 'បង្វិលប្រាក់';
      default:
        return 'Payment Method';
    }
  }

  methodRequiresOnline(code: string): boolean {
    return ['KHQR', 'ABA', 'WING'].includes(code);
  }

  selectConfiguredMethod(code: string) {
    this.selectMethod(code as PaymentLine['method']);
  }
}
