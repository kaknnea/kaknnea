import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  SimpleChanges,
  signal,
  effect,
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { PaymentLine } from '../models/order.model';
import { CartItem } from '../models/cart-item.model';
import { ReceiptPreviewModalComponent } from './receipt-preview-modal.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { PaymentCoordinationService } from '../services/payment-coordination.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'pos-payment-modal',
  imports: [FormsModule, ReceiptPreviewModalComponent, LoadingSpinnerComponent],
  template: `
    @if (open) {
      <div class="pos-modal">
        <div class="pos-modal-card max-w-4xl">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">ការទូទាត់</div>
              <div class="text-lg font-semibold text-slate-900">Payment</div>
              <div class="mt-1 text-[11px] text-slate-500">
                Default receipt: {{ receiptFormatLabel }}
              </div>
            </div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="close.emit()">
              Close
            </button>
          </div>
          <!-- Processing Overlay -->
          <app-loading-spinner [show]="processingPayment()"></app-loading-spinner>
          @if (!reviewStep) {
            <div class="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div class="space-y-4">
                <div class="pos-section bg-gradient-to-br from-brand-50/50 to-white/50">
                  <div class="pos-label">សរុប</div>
                  <div class="mt-3 text-4xl font-bold text-brand-600">$ {{ total.toFixed(2) }}</div>
                  <div class="mt-2 text-xs text-slate-500">
                    ≈ {{ (total * usdToKhr).toFixed(0) }} ៛
                  </div>
                </div>
                <div class="pos-section">
                  <div class="pos-label">វិធីទូទាត់</div>
                  <div class="mt-3 grid gap-2 sm:grid-cols-2">
                    <button
                      class="payment-method-btn"
                      [class.selected]="selectedMethod === 'CASH'"
                      (click)="selectMethod('CASH')"
                    >
                      <div class="payment-icon">💵</div>
                      <div class="payment-text">
                        <div class="payment-title">Cash</div>
                        <div class="payment-subtitle">សាច់ប្រាក់</div>
                      </div>
                    </button>
                    <button
                      class="payment-method-btn"
                      [class.selected]="selectedMethod === 'KHQR'"
                      [disabled]="!online"
                      (click)="selectMethod('KHQR')"
                    >
                      <div class="payment-icon">📱</div>
                      <div class="payment-text">
                        <div class="payment-title">ABA KHQR</div>
                        <div class="payment-subtitle">QR Payment</div>
                      </div>
                      @if (!online) {
                        <div class="status-indicator">
                          <span class="status-dot offline"></span>
                          <span class="status-text">Offline</span>
                        </div>
                      }
                    </button>
                    <button
                      class="payment-method-btn"
                      [class.selected]="selectedMethod === 'CARD'"
                      (click)="selectMethod('CARD')"
                    >
                      <div class="payment-icon">💳</div>
                      <div class="payment-text">
                        <div class="payment-title">Card</div>
                        <div class="payment-subtitle">កាត</div>
                      </div>
                    </button>
                    <button
                      class="payment-method-btn"
                      [class.selected]="selectedMethod === 'BANK_TRANSFER'"
                      (click)="selectMethod('BANK_TRANSFER')"
                    >
                      <div class="payment-icon">🏦</div>
                      <div class="payment-text">
                        <div class="payment-title">Bank Transfer</div>
                        <div class="payment-subtitle">បង្វិលប្រាក់</div>
                      </div>
                    </button>
                  </div>
                </div>
                <!-- <div class="pos-section">
                <div class="pos-label">Quick Cash</div>
                <div class="mt-3 grid grid-cols-5 gap-2">
                  <button *ngFor="let amount of quickAmounts"
                    class="quick-cash-btn"
                    (click)="applyQuickCash(amount)">
                    <span class="cash-amount">$ {{ amount }}</span>
                    <span class="cash-icon">💵</span>
                  </button>
                </div>
              </div> -->
                <!-- <div class="pos-section">
              <div class="pos-label">បង់បំបែក</div>
              <div class="mt-3 space-y-2">
                <div *ngFor="let p of payments; let i = index" class="flex flex-wrap items-center gap-2">
                  <select class="pos-input min-w-[180px]" [(ngModel)]="p.method">
                    <option value="CASH">Cash</option>
                    <option value="KHQR">ABA KHQR</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                  <input type="number" class="pos-input flex-1" [(ngModel)]="p.amount" (ngModelChange)="syncCashFromPayments()" />
                  <button class="pos-secondary-button min-h-[40px] px-3" (click)="removePayment(i)">Remove</button>
                </div>
                <button class="pos-secondary-button" (click)="addPayment()">បន្ថែមបង់</button>
              </div>
            </div> -->
              </div>
              <div class="space-y-4">
                <div class="pos-section bg-gradient-to-br from-emerald-50/50 to-white/50">
                  <div class="pos-label">ត្រូវបង់</div>
                  <div class="mt-1 text-xs text-slate-500">Amount to pay</div>
                  <div class="mt-2 text-3xl font-bold text-emerald-700">
                    $ {{ total.toFixed(2) }}
                  </div>
                  <div class="mt-4">
                    <div class="pos-label">ប្រាក់បានទទួល</div>
                    <div class="mt-1 text-xs text-slate-500">Amount received</div>
                    <input
                      type="text"
                      class="pos-input mt-2 payment-input"
                      [(ngModel)]="cashInput"
                      (ngModelChange)="onCashInput()"
                    />
                  </div>
                  <div class="mt-4 space-y-3">
                    <div class="payment-status-row">
                      <span class="status-label">Remaining</span>
                      <span class="status-value" [class]="remaining <= 0 ? 'paid' : 'pending'">
                        $ {{ remaining.toFixed(2) }}
                      </span>
                      <div class="status-indicator">
                        <span
                          class="status-dot"
                          [class]="remaining <= 0 ? 'paid' : 'pending'"
                        ></span>
                      </div>
                    </div>
                    <div class="payment-status-row">
                      <span class="status-label">Change</span>
                      <span class="status-value change-amount">$ {{ changeDue.toFixed(2) }}</span>
                      @if (changeDue > 0) {
                        <div class="status-indicator">
                          <span class="status-icon">💰</span>
                        </div>
                      }
                    </div>
                  </div>
                </div>
                <!-- <div class="pos-section">
            <div class="pos-label">Numpad</div>
            <div class="mt-3 grid grid-cols-3 gap-2">
              <button *ngFor="let num of numpadKeys" class="numpad-btn" (click)="appendNumpad(num)">
                <span class="numpad-number">{{ num }}</span>
              </button>
              <button class="numpad-btn backspace-btn" (click)="backspaceNumpad()">
                <span class="numpad-icon">⌫</span>
              </button>
              <button class="numpad-btn clear-btn" (click)="clearNumpad()">
                <span class="numpad-text">Clear</span>
              </button>
            </div>
          </div> -->
                @if (selectedMethod === 'KHQR') {
                  <div class="pos-section">
                    <div class="pos-label">ABA KHQR Payment</div>
                    <div class="mt-3 qr-payment-card">
                      <div class="qr-placeholder">
                        <div class="qr-icon">📱</div>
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
                }
                <div class="grid gap-2">
                  <button
                    class="pos-button w-full"
                    [disabled]="remaining > 0"
                    (click)="reviewStep = true"
                  >
                    Review Payment
                  </button>
                  <button class="pos-secondary-button w-full" (click)="printBill.emit()">
                    🧾 Preview receipt ({{ receiptFormatLabel }})
                  </button>
                </div>
              </div>
            </div>
          }
          @if (reviewStep) {
            <div class="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div class="space-y-4">
                <div class="pos-section bg-gradient-to-br from-slate-50 to-white">
                  <div class="pos-label">Summary</div>
                  <div class="mt-3 text-3xl font-bold text-slate-900">$ {{ total.toFixed(2) }}</div>
                  <div class="mt-1 text-xs text-slate-500">Payments</div>
                  <div class="mt-3 space-y-2">
                    @for (p of payments; track p) {
                      <div class="flex items-center justify-between text-sm">
                        <span class="font-semibold text-slate-700">{{ p.method }}</span>
                        <span class="font-bold text-slate-900"
                          >$ {{ toNumber(p.amount).toFixed(2) }}</span
                        >
                      </div>
                    }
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
                  @if (sendEmail) {
                    <input
                      class="pos-input mt-3"
                      type="email"
                      placeholder="customer@example.com"
                      [(ngModel)]="customerEmail"
                    />
                  }
                </div>
              </div>
              <div class="space-y-4">
                <div class="pos-section">
                  <div class="pos-label">Confirm</div>
                  <div class="mt-2 text-xs text-slate-500">
                    Please verify totals before confirming.
                  </div>
                  <div class="mt-4 grid gap-2">
                    <button class="pos-button w-full" (click)="confirmPayment()">
                      Confirm payment
                    </button>
                    <button class="pos-secondary-button w-full" (click)="confirmPayment(true)">
                      Confirm + print receipt
                    </button>
                    <button class="pos-secondary-button w-full" (click)="reviewStep = false">
                      Back to edit
                    </button>
                  </div>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    }

    <!-- Receipt Preview Modal -->
    <app-receipt-preview-modal
      [open]="showReceiptPreview()"
      [total]="total"
      [items]="items"
      [receiptFormat]="receiptFormatLabel"
      (proceed)="confirmPayment()"
      (close)="showReceiptPreview.set(false)"
    >
    </app-receipt-preview-modal>
  `,
})
export class PaymentModalComponent implements OnChanges {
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
  quickAmounts = [5, 10, 20, 50, 100];
  numpadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];

  get receiptFormatLabel(): string {
    return this.defaultReceiptFormat || 'THERMAL';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) {
      this.syncTotals();
      this.reviewStep = false;
    }
    if (changes['total'] && this.open) {
      this.syncTotals();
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
    // First show receipt preview for customer review
    this.showReceiptPreview.set(true);

    const lines = this.payments.map(p => ({ ...p, amount: Number(p.amount) }));
    const payload = {
      payments: lines,
      sendEmail: this.sendEmail,
      customerEmail: this.customerEmail,
    };
    if (print) {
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

  private toNumber(value: unknown): number {
    const num = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(num) ? num : 0;
  }
}
