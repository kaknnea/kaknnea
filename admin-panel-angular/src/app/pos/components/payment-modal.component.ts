import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { PaymentLine } from '../models/order.model';
import { CartItem } from '../models/cart-item.model';
import { OtherCharge } from '../services/order.service';
import { ReceiptPreviewModalComponent } from './receipt-preview-modal.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { PaymentCoordinationService } from '../services/payment-coordination.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';
import { ApiService } from '../../core/services/api.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from '../../features/settings/settings-data.service';
import { PaymentMethodSetting } from '../../features/settings/settings.models';
import { CurrencyService } from '../../core/services/currency.service';

@Component({
  selector: 'pos-payment-modal',
  imports: [FormsModule, ReceiptPreviewModalComponent, LoadingSpinnerComponent, IconComponent],
  styles: [
    `
      .business-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.65rem;
      }
      .business-btn {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.45rem;
        padding: 0.85rem 0.95rem;
        border-radius: 0.95rem;
        border: 1.5px solid rgba(39, 105, 92, 0.14);
        background: #fff;
        text-align: left;
        transition: all 160ms ease;
      }
      .business-btn:hover:not(:disabled) {
        border-color: rgba(39, 105, 92, 0.28);
        background: #f6fbf8;
      }
      .business-btn.active {
        border-color: #27695c;
        background: linear-gradient(135deg, rgba(39, 105, 92, 0.08), rgba(103, 194, 168, 0.12));
        box-shadow: 0 0 0 3px rgba(39, 105, 92, 0.08);
      }
      .business-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .business-name {
        font-size: 0.84rem;
        font-weight: 800;
        color: #16362d;
      }
      .business-sub {
        font-size: 0.7rem;
        color: #7a9a8e;
        font-weight: 600;
      }

      .method-btn {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.65rem 0.9rem;
        border-radius: 0.85rem;
        border: 1.5px solid rgba(39, 105, 92, 0.15);
        background: linear-gradient(180deg, #fff 0%, #f8fbfa 100%);
        cursor: pointer;
        transition: all 160ms ease;
        width: 100%;
        text-align: left;
      }
      .method-btn:hover {
        border-color: rgba(39, 105, 92, 0.3);
        background: #f3f9f6;
      }
      .method-btn.active {
        border-color: #27695c;
        background: linear-gradient(135deg, rgba(39, 105, 92, 0.08), rgba(103, 194, 168, 0.12));
        box-shadow: 0 0 0 3px rgba(39, 105, 92, 0.1);
      }
      .method-btn.active .method-name {
        color: #16362d;
      }
      .method-icon {
        width: 2.2rem;
        height: 2.2rem;
        border-radius: 0.6rem;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #edf6f2;
        color: #27695c;
        flex-shrink: 0;
      }
      .method-btn.active .method-icon {
        background: #27695c;
        color: #fff;
      }
      .method-name {
        font-size: 0.88rem;
        font-weight: 700;
        color: #2d3f38;
      }
      .method-sub {
        font-size: 0.72rem;
        color: #7a9a8e;
        font-weight: 500;
      }
      .method-check {
        margin-left: auto;
        width: 1.4rem;
        height: 1.4rem;
        border-radius: 50%;
        background: #27695c;
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.8rem;
        flex-shrink: 0;
      }

      .amount-input {
        width: 100%;
        border: 2px solid rgba(39, 105, 92, 0.2);
        border-radius: 0.85rem;
        padding: 0.75rem 1rem;
        font-size: 1.4rem;
        font-weight: 800;
        color: #142f27;
        background: #f8fdf9;
        outline: none;
        transition: border-color 160ms ease;
      }
      .amount-input:focus {
        border-color: #27695c;
        background: #fff;
      }

      .status-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.4rem 0.9rem;
        border-radius: 999px;
        font-size: 0.8rem;
        font-weight: 700;
      }
      .chip-ok {
        background: rgba(22, 101, 52, 0.1);
        color: #166534;
      }
      .chip-warn {
        background: rgba(180, 83, 9, 0.1);
        color: #92400e;
      }
      .chip-change {
        background: rgba(37, 99, 235, 0.1);
        color: #1e40af;
      }

      .confirm-btn {
        width: 100%;
        min-height: 3.5rem;
        border-radius: 1.1rem;
        border: none;
        background: linear-gradient(135deg, #27695c 0%, #16362d 100%);
        color: #fff;
        font-size: 1rem;
        font-weight: 800;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 1.2rem;
        gap: 0.75rem;
        box-shadow: 0 16px 32px rgba(39, 105, 92, 0.25);
        transition:
          filter 160ms ease,
          box-shadow 160ms ease;
      }
      .confirm-btn:hover:not(:disabled) {
        filter: brightness(1.06);
        box-shadow: 0 20px 36px rgba(39, 105, 92, 0.32);
      }
      .confirm-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .confirm-btn-print {
        width: 100%;
        min-height: 2.75rem;
        border-radius: 0.9rem;
        border: 1.5px solid rgba(39, 105, 92, 0.22);
        background: linear-gradient(180deg, #fff 0%, #f4faf7 100%);
        color: #27695c;
        font-size: 0.88rem;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        transition: background 160ms ease;
      }
      .confirm-btn-print:hover:not(:disabled) {
        background: #edf6f1;
      }
      .confirm-btn-print:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }

      .ship-card {
        border-radius: 0.85rem;
        border: 1.5px solid rgba(59, 130, 246, 0.22);
        background: linear-gradient(135deg, rgba(239, 246, 255, 0.95), rgba(219, 234, 254, 0.6));
        padding: 0.75rem 0.9rem;
      }
      .ship-row {
        display: flex;
        gap: 0.5rem;
        font-size: 0.75rem;
        margin-bottom: 0.2rem;
      }
      .ship-label {
        font-weight: 700;
        color: #6b7280;
        min-width: 56px;
        flex-shrink: 0;
      }
      .ship-value {
        font-weight: 600;
        color: #111827;
      }

      .breakdown-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.78rem;
        padding: 0.2rem 0;
      }
      .breakdown-label {
        color: #6b7280;
        font-weight: 600;
      }
      .breakdown-value {
        font-weight: 700;
        color: #1f2937;
      }
      .breakdown-total {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.5rem 0 0;
        margin-top: 0.35rem;
        border-top: 1.5px solid rgba(39, 105, 92, 0.15);
      }

      .qr-box {
        border-radius: 0.85rem;
        border: 1px solid rgba(39, 105, 92, 0.15);
        background: #f8fdf9;
        padding: 1rem;
        text-align: center;
      }

      .split-lines {
        display: grid;
        gap: 0.65rem;
      }
      .split-row {
        display: grid;
        grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.9fr) auto;
        gap: 0.55rem;
        align-items: center;
      }
      .split-remove-btn {
        width: 2.5rem;
        min-width: 2.5rem;
        min-height: 2.5rem;
        padding: 0;
        border-radius: 0.8rem;
        justify-content: center;
      }
      .split-status-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        flex-wrap: wrap;
        margin-top: 0.85rem;
      }
      .split-status-note {
        font-size: 0.76rem;
        font-weight: 700;
        color: #64748b;
      }

      @media (max-width: 640px) {
        .business-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.5rem;
        }
        .business-btn {
          padding: 0.7rem 0.75rem;
          border-radius: 0.85rem;
          gap: 0.3rem;
        }
        .business-name {
          font-size: 0.76rem;
        }
        .business-sub {
          font-size: 0.64rem;
          line-height: 1.25;
        }
        .split-row {
          grid-template-columns: minmax(0, 1fr) 6.5rem 2.5rem;
          gap: 0.45rem;
        }
        .split-status-row {
          align-items: flex-start;
          flex-direction: column;
        }
      }
    `,
  ],
  template: `
    @if (open) {
      <div class="pos-modal">
        <div class="pos-modal-card max-w-3xl !p-0 flex flex-col">
          <!-- Header -->
          <div
            class="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 flex-shrink-0 sticky top-0 bg-white/95 backdrop-blur-sm z-10 rounded-t-[inherit]"
          >
            <div>
              <div class="pos-label">ការទូទាត់</div>
              <div class="text-xl font-bold text-slate-900">Payment</div>
            </div>
            <div class="flex items-center gap-3">
              <div class="text-right">
                <div class="text-2xl font-black text-emerald-700">{{ fmt(total) }}</div>
                @if (currency === 'KHR') {
                  <div class="text-[11px] text-slate-400">
                    ≈ {{ currencySymbol() }} {{ (total / usdToKhr).toFixed(2) }}
                  </div>
                }
                @if (currency !== 'KHR') {
                  <div class="text-[11px] text-slate-400">≈ {{ fmtKhr(total) }} ៛</div>
                }
              </div>
              <button class="pos-secondary-button min-h-[40px] px-3" (click)="close.emit()">
                <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
          </div>
          <!-- Scrollable body -->
          <div class="flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-4">
            <app-loading-spinner [show]="processingPayment()"></app-loading-spinner>
            <div class="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
              <!-- LEFT: Method + Amount -->
              <div class="space-y-3">
                <div class="pos-section">
                  <div class="pos-label mb-2">Business Option</div>
                  <div class="business-grid">
                    <button
                      class="business-btn"
                      [class.active]="workflow === 'FULL'"
                      (click)="setWorkflow('FULL')"
                    >
                      <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
                      <div class="business-name">Full Payment</div>
                      <div class="business-sub">Single method, exact sale close</div>
                    </button>
                    <button
                      class="business-btn"
                      [class.active]="workflow === 'SPLIT'"
                      (click)="setWorkflow('SPLIT')"
                    >
                      <app-icon name="import_export" size="1.1rem" ariaHidden="true"></app-icon>
                      <div class="business-name">Partial / Split Pay</div>
                      <div class="business-sub">Mix cash, card, bank, wallet</div>
                    </button>
                    <button
                      class="business-btn"
                      [class.active]="workflow === 'CREDIT'"
                      [disabled]="!canCreditSale"
                      (click)="setWorkflow('CREDIT')"
                    >
                      <app-icon name="credit_card" size="1.1rem" ariaHidden="true"></app-icon>
                      <div class="business-name">Credit Sale</div>
                      <div class="business-sub">
                        {{
                          canCreditSale
                            ? selectedCustomerName || 'Save balance on customer credit'
                            : creditSaleReason
                        }}
                      </div>
                    </button>
                    <button
                      class="business-btn"
                      [class.active]="workflow === 'PARTIAL_CREDIT'"
                      [disabled]="!canCreditSale"
                      (click)="setWorkflow('PARTIAL_CREDIT')"
                    >
                      <app-icon name="account_balance" size="1.1rem" ariaHidden="true"></app-icon>
                      <div class="business-name">Pay + Credit Rest</div>
                      <div class="business-sub">Collect part now, carry remaining balance</div>
                    </button>
                  </div>
                </div>
                <!-- Payment methods -->
                @if (workflow === 'FULL') {
                  <div class="pos-section">
                    <div class="pos-label mb-2">វិធីទូទាត់ · Payment Method</div>
                    <div class="grid gap-1.5 sm:grid-cols-2">
                      @for (m of availablePaymentMethods; track m) {
                        <button
                          class="method-btn"
                          [class.active]="selectedMethod === m.code"
                          [disabled]="methodRequiresOnline(m.code) && !online"
                          (click)="selectConfiguredMethod(m.code)"
                        >
                          <div class="method-icon">
                            <app-icon
                              [name]="paymentMethodIcon(m.code)"
                              size="1.15rem"
                              ariaHidden="true"
                            ></app-icon>
                          </div>
                          <div>
                            <div class="method-name">{{ m.name }}</div>
                            <div class="method-sub">
                              {{
                                methodRequiresOnline(m.code) && !online
                                  ? 'Offline'
                                  : paymentMethodSubtitle(m.code)
                              }}
                            </div>
                          </div>
                          @if (selectedMethod === m.code) {
                            <div class="method-check">✓</div>
                          }
                        </button>
                      }
                    </div>
                  </div>
                }
                @if (workflow === 'SPLIT' || workflow === 'PARTIAL_CREDIT') {
                  <div class="pos-section">
                    <div class="pos-label mb-2">
                      {{
                        workflow === 'PARTIAL_CREDIT'
                          ? 'Payment Collected Now'
                          : 'Split Payment Lines'
                      }}
                    </div>
                    <div class="split-lines">
                      @for (line of payments; track line; let i = $index) {
                        <div class="split-row">
                          <select
                            class="pos-input"
                            [ngModel]="line.method"
                            (ngModelChange)="updatePaymentLineMethod(i, $event)"
                          >
                            @for (method of availablePaymentMethods; track method) {
                              <option
                                [ngValue]="method.code"
                                [disabled]="methodRequiresOnline(method.code) && !online"
                              >
                                {{ method.name }}
                              </option>
                            }
                          </select>
                          <input
                            class="pos-input"
                            type="number"
                            min="0"
                            step="0.01"
                            [ngModel]="line.amount"
                            (ngModelChange)="updatePaymentLineAmount(i, $event)"
                            placeholder="Amount"
                          />
                          <button
                            class="pos-secondary-button split-remove-btn"
                            [disabled]="payments.length === 1"
                            [attr.aria-label]="'Remove payment line ' + (i + 1)"
                            (click)="removeSplitLine(i)"
                          >
                            <app-icon name="close" size="0.9rem" ariaHidden="true"></app-icon>
                          </button>
                        </div>
                      }
                    </div>
                    <div class="split-status-row">
                      <div class="flex flex-wrap gap-2">
                        <span
                          class="status-chip"
                          [class.chip-ok]="remaining <= 0.009"
                          [class.chip-warn]="remaining > 0.009"
                        >
                          <app-icon
                            [name]="remaining > 0.009 ? 'schedule' : 'check_circle'"
                            size="0.85rem"
                            ariaHidden="true"
                          ></app-icon>
                          {{ remaining > 0.009 ? 'Remaining ' + fmt(remaining) : 'Fully covered' }}
                        </span>
                        @if (workflow === 'PARTIAL_CREDIT' && remaining > 0.009) {
                          <span class="status-chip chip-change">
                            <app-icon
                              name="credit_card"
                              size="0.85rem"
                              ariaHidden="true"
                            ></app-icon>
                            Credit later {{ fmt(remaining) }}
                          </span>
                        }
                      </div>
                      <div class="split-status-note">
                        {{
                          workflow === 'PARTIAL_CREDIT'
                            ? 'Collect only what the customer pays now.'
                            : 'Split payment must cover the full total.'
                        }}
                      </div>
                    </div>
                    <button
                      class="pos-secondary-button mt-3 text-sm"
                      [disabled]="payments.length >= 3"
                      (click)="addSplitLine()"
                    >
                      <app-icon name="add" size="0.9rem" ariaHidden="true"></app-icon>
                      Add payment line
                    </button>
                    @if (workflow === 'PARTIAL_CREDIT') {
                      <div
                        class="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"
                      >
                        <div class="font-bold">Remaining balance</div>
                        <div class="mt-1">
                          After collecting {{ fmt(paidTotal) }}, the remaining
                          {{ fmt(remaining) }} will be saved as customer credit.
                        </div>
                        @if (selectedCustomerName) {
                          <div class="mt-2 text-xs font-semibold text-blue-700">
                            Customer: {{ selectedCustomerName }}
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
                <!-- Cash received (cash only) -->
                @if (workflow === 'FULL' && isCash) {
                  <div class="pos-section">
                    <div class="pos-label mb-2">ប្រាក់បានទទួល · Cash Received</div>
                    <div class="flex items-center gap-2">
                      <span class="text-lg font-bold text-slate-500">{{ currencySymbol() }}</span>
                      <input
                        class="amount-input"
                        type="number"
                        min="0"
                        step="0.01"
                        [(ngModel)]="cashInput"
                        (ngModelChange)="onCashInput()"
                      />
                    </div>
                    <!-- Quick cash buttons -->
                    <div class="mt-2 flex flex-wrap gap-1.5">
                      @for (q of quickAmounts; track q) {
                        <button
                          class="pos-secondary-button px-3 py-1.5 text-sm"
                          (click)="applyQuickCash(q)"
                        >
                          {{ fmt(q) }}
                        </button>
                      }
                      <button
                        class="pos-secondary-button px-3 py-1.5 text-sm"
                        (click)="applyQuickCash(total)"
                      >
                        Exact
                      </button>
                    </div>
                    <!-- Remaining / Change chips -->
                    <div class="mt-3 flex flex-wrap gap-2">
                      @if (remaining > 0) {
                        <span class="status-chip chip-warn">
                          <app-icon
                            name="hourglass_empty"
                            size="0.85rem"
                            ariaHidden="true"
                          ></app-icon>
                          Remaining {{ fmt(remaining) }}
                        </span>
                      }
                      @if (remaining <= 0 && changeDue === 0) {
                        <span class="status-chip chip-ok">
                          <app-icon name="check_circle" size="0.85rem" ariaHidden="true"></app-icon>
                          Exact Amount
                        </span>
                      }
                      @if (changeDue > 0) {
                        <span class="status-chip chip-change">
                          <app-icon name="local_atm" size="0.85rem" ariaHidden="true"></app-icon>
                          Change {{ fmt(changeDue) }}
                        </span>
                      }
                    </div>
                  </div>
                }
                <!-- QR methods -->
                @if (workflow === 'FULL' && !isCash) {
                  <div class="pos-section">
                    <div class="qr-box">
                      <app-icon
                        name="qr_code"
                        size="3rem"
                        ariaHidden="true"
                        class="text-emerald-700"
                      ></app-icon>
                      <div class="mt-2 font-bold text-slate-700">
                        {{ selectedMethod }} · Scan to Pay
                      </div>
                      <div class="text-xs text-slate-400 mt-1">អតិថិជនស្កេនដើម្បីបង់ប្រាក់</div>
                      <div class="mt-3 text-2xl font-black text-emerald-700">{{ fmt(total) }}</div>
                    </div>
                  </div>
                }
                @if (workflow === 'CREDIT') {
                  <div class="pos-section">
                    <div
                      class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                      <div class="font-bold">Credit Sale</div>
                      <div class="mt-1">
                        Remaining total will be saved to the selected customer credit account.
                      </div>
                      @if (selectedCustomerName) {
                        <div class="mt-2 text-xs font-semibold text-amber-700">
                          Customer: {{ selectedCustomerName }}
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
              <!-- RIGHT: Delivery + Summary + Confirm -->
              <div class="space-y-3">
                <!-- Delivery / Ship-to -->
                @if (deliveryInfo && (deliveryInfo.address || deliveryInfo.recipientName)) {
                  <div class="ship-card">
                    <div class="flex items-center gap-1.5 mb-2">
                      <app-icon
                        name="local_shipping"
                        size="0.9rem"
                        ariaHidden="true"
                        class="text-blue-600"
                      ></app-icon>
                      <span class="text-[11px] font-bold text-blue-700 uppercase tracking-wider"
                        >Ship To</span
                      >
                    </div>
                    @if (deliveryInfo.recipientName) {
                      <div class="ship-row">
                        <span class="ship-label">Name</span>
                        <span class="ship-value">{{ deliveryInfo.recipientName }}</span>
                      </div>
                    }
                    @if (deliveryInfo.phone) {
                      <div class="ship-row">
                        <span class="ship-label">Phone</span>
                        <span class="ship-value">{{ deliveryInfo.phone }}</span>
                      </div>
                    }
                    @if (deliveryInfo.address) {
                      <div class="ship-row">
                        <span class="ship-label">Address</span>
                        <span class="ship-value">{{ deliveryInfo.address }}</span>
                      </div>
                    }
                    @if (deliveryInfo.landmark) {
                      <div class="ship-row">
                        <span class="ship-label">Landmark</span>
                        <span class="ship-value">{{ deliveryInfo.landmark }}</span>
                      </div>
                    }
                    @if (deliveryInfo.note) {
                      <div class="ship-row">
                        <span class="ship-label">Note</span>
                        <span class="ship-value">{{ deliveryInfo.note }}</span>
                      </div>
                    }
                  </div>
                }
                <!-- Order breakdown -->
                <div class="pos-section">
                  <div class="pos-label mb-2">Order Summary</div>
                  <div class="breakdown-row">
                    <span class="breakdown-label">Subtotal</span>
                    <span class="breakdown-value">{{ fmt(subtotal) }}</span>
                  </div>
                  @if (discount > 0) {
                    <div class="breakdown-row text-amber-600">
                      <span>Discount</span>
                      <span>- {{ fmt(discount) }}</span>
                    </div>
                  }
                  @if (tax > 0) {
                    <div class="breakdown-row">
                      <span class="breakdown-label">Tax</span>
                      <span class="breakdown-value">+ {{ fmt(tax) }}</span>
                    </div>
                  }
                  @for (c of otherCharges; track c) {
                    <div class="breakdown-row">
                      <span class="breakdown-label">{{ c.label }}</span>
                      <span class="breakdown-value">+ {{ fmt(c.amount) }}</span>
                    </div>
                  }
                  <div class="breakdown-total">
                    <span class="text-sm font-bold text-slate-800">Total Due</span>
                    <span class="text-xl font-black text-emerald-700">{{ fmt(total) }}</span>
                  </div>
                </div>
                <!-- Email receipt (optional) -->
                <div class="pos-section">
                  <label class="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" [(ngModel)]="sendEmail" />
                    <span class="font-semibold text-slate-600">Send receipt by email</span>
                  </label>
                  @if (sendEmail) {
                    <input
                      class="pos-input mt-2"
                      type="email"
                      placeholder="customer@example.com"
                      [(ngModel)]="customerEmail"
                    />
                  }
                </div>
                <!-- Error -->
                @if (paymentError) {
                  <div
                    class="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 flex items-center gap-2"
                  >
                    <app-icon name="error_outline" size="0.9rem" ariaHidden="true"></app-icon>
                    {{ paymentError }}
                  </div>
                }
                <!-- Confirm buttons -->
                <div class="grid gap-2">
                  <button class="confirm-btn" [disabled]="!canPay" (click)="doConfirm(false)">
                    <span class="flex items-center gap-2">
                      <app-icon name="check_circle" size="1.3rem" ariaHidden="true"></app-icon>
                      {{ confirmButtonLabel }}
                    </span>
                    <span class="text-lg">{{
                      workflow === 'SPLIT' || workflow === 'PARTIAL_CREDIT'
                        ? fmt(paidTotal)
                        : fmt(total)
                    }}</span>
                  </button>
                  @if (workflow !== 'CREDIT' && workflow !== 'PARTIAL_CREDIT') {
                    <button
                      class="confirm-btn-print"
                      [disabled]="!canPay"
                      (click)="doConfirm(true)"
                    >
                      <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
                      Confirm + Print Receipt
                    </button>
                  }
                  @if (workflow !== 'CREDIT' && workflow !== 'PARTIAL_CREDIT') {
                    <button class="pos-secondary-button w-full text-sm" (click)="previewReceipt()">
                      <app-icon name="visibility" size="0.9rem" ariaHidden="true"></app-icon>
                      Preview Receipt
                    </button>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Receipt Preview Modal -->
    <app-receipt-preview-modal
      [open]="showReceiptPreview()"
      [total]="total"
      [items]="items"
      [subtotal]="subtotal"
      [discount]="discount"
      [tax]="tax"
      [otherCharges]="otherCharges"
      [deliveryInfo]="deliveryInfo"
      [receiptFormat]="receiptFormatLabel"
      [currency]="currency"
      [usdToKhr]="usdToKhr"
      [customerName]="selectedCustomerName"
      [oldBalance]="selectedCustomerBalance"
      [totalBalance]="projectedCustomerBalance"
      (proceed)="submitPayment()"
      (close)="showReceiptPreview.set(false)"
    >
    </app-receipt-preview-modal>
  `,
})
export class PaymentModalComponent implements OnChanges {
  private settingsData = inject(SettingsDataService);
  private currencySvc: CurrencyService = inject(CurrencyService);
  readonly currencySymbol = this.currencySvc.symbol;

  @Input() open = false;
  @Input() total = 0;
  @Input() subtotal = 0;
  @Input() discount = 0;
  @Input() tax = 0;
  @Input() otherCharges: OtherCharge[] = [];
  @Input() items: CartItem[] = [];
  @Input() online = true;
  @Input() usdToKhr = 4100;
  @Input() currency = 'USD';
  @Input() defaultReceiptFormat = 'THERMAL';
  @Input() deliveryInfo: {
    recipientName: string;
    phone: string;
    address: string;
    landmark: string;
    note: string;
    fee: number;
  } | null = null;
  @Input() canCreditSale = false;
  @Input() creditSaleReason = '';
  @Input() selectedCustomerName = '';
  @Input() selectedCustomerBalance = 0;

  @Output() close = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<any>();
  @Output() confirmPrint = new EventEmitter<any>();
  @Output() printBill = new EventEmitter<void>();
  @Output() confirmCredit = new EventEmitter<void>();

  processingPayment = signal(false);
  showReceiptPreview = signal(false);

  workflow: 'FULL' | 'SPLIT' | 'CREDIT' | 'PARTIAL_CREDIT' = 'FULL';
  selectedMethod: PaymentLine['method'] = 'CASH';
  payments: PaymentLine[] = [{ method: 'CASH', amount: 0 }];
  cashReceived = 0;
  cashInput: number | string = 0;
  sendEmail = false;
  customerEmail = '';
  pendingPrint = false;

  availablePaymentMethods: PaymentMethodSetting[] = [
    { code: 'CASH', name: 'Cash', displayOrder: 10, cash: true, active: true },
    { code: 'KHQR', name: 'KHQR', displayOrder: 20, cash: false, active: true },
    { code: 'ABA', name: 'ABA', displayOrder: 30, cash: false, active: true },
    { code: 'WING', name: 'Wing', displayOrder: 40, cash: false, active: true },
    { code: 'CARD', name: 'Card', displayOrder: 50, cash: false, active: true },
    { code: 'BANK_TRANSFER', name: 'Bank Transfer', displayOrder: 60, cash: false, active: true },
  ];

  constructor() {
    this.currencySvc.load();
    this.settingsData.listPaymentMethods().subscribe({
      next: result => {
        const next = (result.content || []).filter(m => m.active);
        if (next.length) {
          this.availablePaymentMethods = [...next].sort((a, b) => a.displayOrder - b.displayOrder);
        }
      },
    });
  }

  get receiptFormatLabel(): string {
    return this.defaultReceiptFormat || 'THERMAL';
  }

  get isCash(): boolean {
    return this.selectedMethod === 'CASH';
  }

  get quickAmounts(): number[] {
    return this.currency === 'KHR'
      ? [1000, 2000, 5000, 10000, 20000, 50000]
      : [1, 5, 10, 20, 50, 100];
  }

  get paidTotal(): number {
    return this.payments.reduce((s, p) => s + this.toNum(p.amount), 0);
  }

  get remaining(): number {
    return Math.max(0, this.total - this.paidTotal);
  }
  get changeDue(): number {
    return Math.max(0, this.paidTotal - this.total);
  }
  get projectedCustomerBalance(): number {
    const current = this.toNum(this.selectedCustomerBalance);
    if (!this.selectedCustomerName) {
      return current;
    }
    if (this.workflow === 'CREDIT') {
      return current + this.total;
    }
    if (this.workflow === 'PARTIAL_CREDIT') {
      return current + this.remaining;
    }
    return current;
  }

  get paymentError(): string | null {
    if (this.workflow === 'CREDIT') {
      return this.canCreditSale ? null : this.creditSaleReason || 'Credit sale is not available';
    }
    if (this.workflow === 'PARTIAL_CREDIT') {
      if (!this.canCreditSale) return this.creditSaleReason || 'Credit sale is not available';
      if (!this.payments.length || this.paidTotal <= 0) return 'Enter an amount to collect now.';
      if (this.paidTotal >= this.total)
        return 'Use Full Payment when customer pays the full amount.';
      if (this.changeDue > 0) return 'Change is not allowed when crediting the remaining balance.';
      return null;
    }
    if (!this.payments.length || this.paidTotal <= 0) return 'Enter an amount received.';
    if (this.remaining > 0.009) {
      return this.workflow === 'SPLIT'
        ? `Split payment still needs ${this.fmt(this.remaining)}.`
        : 'Amount received does not cover the total.';
    }
    if (this.changeDue > 0 && !this.payments.some(p => p.method === 'CASH'))
      return 'Change only allowed with cash payment.';
    return null;
  }

  get canPay(): boolean {
    return !this.paymentError;
  }

  get confirmButtonLabel(): string {
    if (this.workflow === 'CREDIT') return 'Save as Credit Sale';
    if (this.workflow === 'PARTIAL_CREDIT') return 'Pay Now + Credit Balance';
    if (this.workflow === 'SPLIT') return 'Confirm Split Payment';
    return 'Confirm Payment';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) this.resetState();
    if (changes['total'] && this.open) this.syncTotals();
    if (changes['open'] && !this.open) this.showReceiptPreview.set(false);
  }

  fmt(amount: number): string {
    if (this.currency === 'KHR') {
      return `${Math.round(amount).toLocaleString()} ${this.currencySymbol()}`;
    }
    return `${this.currencySymbol()} ${(+amount).toFixed(2)}`;
  }

  fmtKhr(amount: number): string {
    return Math.round(amount * this.usdToKhr).toLocaleString();
  }

  selectConfiguredMethod(code: string) {
    this.workflow = 'FULL';
    this.selectedMethod = code as PaymentLine['method'];
    if (code === 'CASH') {
      this.cashReceived = this.total;
      this.cashInput = this.total;
      this.payments = [{ method: 'CASH', amount: this.total }];
    } else {
      this.cashReceived = 0;
      this.cashInput = 0;
      this.payments = [{ method: code as PaymentLine['method'], amount: this.total }];
    }
  }

  applyQuickCash(amount: number) {
    this.cashReceived = amount;
    this.cashInput = amount;
    this.payments = [{ method: 'CASH', amount }];
  }

  onCashInput() {
    const parsed = Number(this.cashInput);
    this.cashReceived = Number.isFinite(parsed) ? parsed : 0;
    this.payments = [{ method: 'CASH', amount: this.cashReceived }];
  }

  setWorkflow(next: 'FULL' | 'SPLIT' | 'CREDIT' | 'PARTIAL_CREDIT') {
    this.workflow = next;
    if (next === 'CREDIT') {
      this.payments = [];
      this.cashReceived = 0;
      this.cashInput = 0;
      return;
    }
    if (next === 'SPLIT' || next === 'PARTIAL_CREDIT') {
      this.selectedMethod = 'CASH';
      this.payments = [{ method: 'CASH', amount: this.total }];
      this.cashReceived = 0;
      this.cashInput = 0;
      return;
    }
    this.selectConfiguredMethod(this.selectedMethod || 'CASH');
  }

  addSplitLine() {
    if (this.workflow !== 'SPLIT' || this.payments.length >= 3) return;
    this.payments = [...this.payments, { method: 'CARD', amount: 0 }];
  }

  removeSplitLine(index: number) {
    if (this.workflow !== 'SPLIT' || this.payments.length <= 1) return;
    this.payments = this.payments.filter((_, i) => i !== index);
  }

  updatePaymentLineMethod(index: number, method: string) {
    const next = [...this.payments];
    next[index] = { ...next[index], method: method as PaymentLine['method'] };
    this.payments = next;
  }

  updatePaymentLineAmount(index: number, amount: any) {
    const parsed = Number(amount);
    const safeAmount = Number.isFinite(parsed) ? parsed : 0;
    const next = [...this.payments];
    next[index] = { ...next[index], amount: safeAmount };
    this.payments = next;
  }

  doConfirm(print: boolean) {
    if (!this.canPay) return;
    if (this.workflow === 'CREDIT') {
      this.confirmCredit.emit();
      return;
    }
    this.pendingPrint = print;
    this.showReceiptPreview.set(true);
  }

  previewReceipt() {
    this.printBill.emit();
  }

  submitPayment() {
    if (!this.canPay) return;
    this.showReceiptPreview.set(false);
    const payload = this.buildPayload();
    if (this.pendingPrint) {
      this.confirmPrint.emit(payload);
      return;
    }
    this.confirm.emit(payload);
  }

  private buildPayload() {
    return {
      workflow: this.workflow,
      payments: this.payments.map(p => ({ ...p, amount: Number(p.amount) })),
      sendEmail: this.sendEmail,
      customerEmail: this.customerEmail,
    };
  }

  private syncTotals() {
    if (this.workflow === 'CREDIT') {
      this.payments = [];
      this.cashReceived = 0;
      this.cashInput = 0;
      return;
    }
    if (this.workflow === 'SPLIT' || this.workflow === 'PARTIAL_CREDIT') {
      const next = [...this.payments];
      if (!next.length) {
        this.payments = [{ method: 'CASH', amount: this.total }];
        return;
      }
      const trailingTotal = next.slice(1).reduce((sum, line) => sum + this.toNum(line.amount), 0);
      next[0] = { ...next[0], amount: Math.max(0, this.total - trailingTotal) };
      this.payments = next;
      return;
    }
    this.cashReceived = this.total;
    this.cashInput = this.total;
    if (this.isCash) {
      this.payments = [{ method: 'CASH', amount: this.total }];
    } else {
      this.payments = [{ method: this.selectedMethod, amount: this.total }];
    }
  }

  private resetState() {
    this.workflow = 'FULL';
    this.selectedMethod = 'CASH';
    this.payments = [{ method: 'CASH', amount: this.total }];
    this.cashReceived = this.total;
    this.cashInput = this.total;
    this.sendEmail = false;
    this.customerEmail = '';
    this.pendingPrint = false;
    this.showReceiptPreview.set(false);
  }

  private toNum(v: unknown): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  paymentMethodIcon(code: string): string {
    const map: Record<string, string> = {
      CASH: 'attach_money',
      KHQR: 'smartphone',
      ABA: 'account_balance_wallet',
      WING: 'send_to_mobile',
      CARD: 'credit_card',
      BANK_TRANSFER: 'account_balance',
    };
    return map[code] ?? 'payments';
  }

  paymentMethodSubtitle(code: string): string {
    const map: Record<string, string> = {
      CASH: 'សាច់ប្រាក់',
      KHQR: 'QR Payment',
      ABA: 'App Payment',
      WING: 'Mobile Wallet',
      CARD: 'កាត',
      BANK_TRANSFER: 'Bank Transfer',
    };
    return map[code] ?? '';
  }

  methodRequiresOnline(code: string): boolean {
    return ['KHQR', 'ABA', 'WING'].includes(code);
  }
}
