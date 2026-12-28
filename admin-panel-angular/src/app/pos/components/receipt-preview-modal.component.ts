import { Component, Input, Output, EventEmitter, inject } from '@angular/core';

import { CartItem } from '../models/cart-item.model';
import { OtherCharge } from '../services/order.service';
import { CurrencyService } from '../../core/services/currency.service';

@Component({
  selector: 'app-receipt-preview-modal',
  imports: [],
  template: `
    @if (open) {
      <div
        class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        (click)="onBackdropClick()"
      >
        <div
          class="bg-white rounded-xl shadow-2xl w-full max-w-md flex flex-col"
          style="max-height:min(90dvh,680px)"
        >
          <!-- Header -->
          <div
            class="bg-gradient-to-r from-slate-700 to-slate-800 text-white px-5 py-4 flex items-center justify-between rounded-t-xl flex-shrink-0"
          >
            <div>
              <div class="text-xs font-bold uppercase tracking-widest text-slate-300">
                Receipt Preview
              </div>
              <div class="text-lg font-bold mt-0.5">{{ receiptFormat }}</div>
            </div>
            <button
              (click)="closeModal()"
              class="text-white hover:bg-white/20 rounded-lg p-1.5 transition"
            >
              ✕
            </button>
          </div>
          <!-- Receipt paper -->
          <div class="flex-1 overflow-y-auto bg-gray-50 px-4 py-4">
            <div
              class="bg-white rounded-lg shadow-sm border border-gray-200 font-mono text-xs p-4 space-y-3"
            >
              <!-- Store header -->
              <div class="text-center space-y-0.5 border-b border-dashed border-gray-300 pb-3">
                <div class="font-bold text-base tracking-wide">KAKNNEA POS</div>
                <div class="text-gray-500 text-[11px]">{{ currentDate }}</div>
              </div>
              <!-- Delivery / Ship-to -->
              @if (deliveryInfo && (deliveryInfo.address || deliveryInfo.recipientName)) {
                <div class="border border-blue-200 rounded-lg bg-blue-50 p-2.5 space-y-1">
                  <div class="font-bold text-blue-700 text-[10px] uppercase tracking-wider mb-1">
                    ▶ Ship To
                  </div>
                  @if (deliveryInfo.recipientName) {
                    <div class="flex gap-2">
                      <span class="text-gray-500 w-16 shrink-0">Name</span>
                      <span class="font-semibold text-gray-800">{{
                        deliveryInfo.recipientName
                      }}</span>
                    </div>
                  }
                  @if (deliveryInfo.phone) {
                    <div class="flex gap-2">
                      <span class="text-gray-500 w-16 shrink-0">Phone</span>
                      <span class="font-semibold text-gray-800">{{ deliveryInfo.phone }}</span>
                    </div>
                  }
                  @if (deliveryInfo.address) {
                    <div class="flex gap-2">
                      <span class="text-gray-500 w-16 shrink-0">Address</span>
                      <span class="font-semibold text-gray-800">{{ deliveryInfo.address }}</span>
                    </div>
                  }
                  @if (deliveryInfo.landmark) {
                    <div class="flex gap-2">
                      <span class="text-gray-500 w-16 shrink-0">Landmark</span>
                      <span class="font-semibold text-gray-800">{{ deliveryInfo.landmark }}</span>
                    </div>
                  }
                  @if (deliveryInfo.note) {
                    <div class="flex gap-2">
                      <span class="text-gray-500 w-16 shrink-0">Note</span>
                      <span class="font-semibold text-gray-800">{{ deliveryInfo.note }}</span>
                    </div>
                  }
                </div>
              }
              <!-- Items -->
              <div class="space-y-2">
                <div
                  class="font-bold text-[10px] uppercase tracking-wider text-gray-400 border-b border-dashed border-gray-200 pb-1"
                >
                  Items
                </div>
                @for (item of items; track item; let i = $index) {
                  <div class="space-y-0.5">
                    <div class="flex justify-between gap-1">
                      <span class="flex-1 font-semibold text-gray-800">
                        {{ i + 1 }}. {{ getItemName(item) }}
                      </span>
                      <span class="text-right font-bold text-gray-900">{{
                        fmt(getItemSubtotal(item))
                      }}</span>
                    </div>
                    <div class="flex justify-between text-gray-400 pl-3">
                      <span>{{ fmt(getItemUnitPrice(item)) }} × {{ item.qty }}</span>
                      @if (item.discount && item.discount > 0) {
                        <span class="text-amber-600">-{{ fmt(item.discount) }}</span>
                      }
                    </div>
                    @if (item.modifiers?.summary) {
                      <div class="pl-3 text-gray-400">
                        {{ item.modifiers?.summary }}
                      </div>
                    }
                    @if (item.note) {
                      <div class="pl-3 text-gray-400 italic">✎ {{ item.note }}</div>
                    }
                  </div>
                }
              </div>
              <!-- Totals breakdown -->
              <div class="border-t border-dashed border-gray-300 pt-3 space-y-1">
                @if (customerName) {
                  <div class="flex justify-between text-gray-600">
                    <span>Customer</span>
                    <span class="font-semibold text-right">{{ customerName }}</span>
                  </div>
                }
                <div class="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>{{ fmt(calcSubtotal()) }}</span>
                </div>
                @if (discount > 0) {
                  <div class="flex justify-between text-amber-600">
                    <span>Discount</span>
                    <span>- {{ fmt(discount) }}</span>
                  </div>
                }
                @if (tax > 0) {
                  <div class="flex justify-between text-gray-600">
                    <span>Tax</span>
                    <span>+ {{ fmt(tax) }}</span>
                  </div>
                }
                @for (charge of otherCharges; track charge) {
                  <div class="flex justify-between text-gray-600">
                    <span>{{ charge.label }}</span>
                    <span>+ {{ fmt(charge.amount) }}</span>
                  </div>
                }
                <div
                  class="flex justify-between font-bold text-base border-t border-gray-300 pt-2 mt-1"
                >
                  <span>Total Due</span>
                  <span class="text-green-700">{{ fmt(total) }}</span>
                </div>
                <!-- USD equivalent (only when KHR) -->
                @if (currency === 'KHR') {
                  <div class="flex justify-between" style="margin-top:-2px; margin-bottom:4px;">
                    <span style="font-size:10px; font-style:italic; color:#6b7280;">≈ USD</span>
                    <span style="font-size:11px; font-weight:600; color:#374151;"
                      >{{ currencySymbol() }} {{ (total / usdToKhr).toFixed(2) }}</span
                    >
                  </div>
                }
                @if (customerName) {
                  <div class="flex justify-between text-gray-600">
                    <span>Old Balance</span>
                    <span>{{ fmt(oldBalance) }}</span>
                  </div>
                }
                @if (customerName) {
                  <div class="flex justify-between font-semibold text-amber-700">
                    <span>Total Balance</span>
                    <span>{{ fmt(totalBalance) }}</span>
                  </div>
                }
              </div>
              <!-- Footer -->
              <div
                class="text-center text-gray-400 text-[10px] border-t border-dashed border-gray-200 pt-2"
              >
                Thank you for your purchase!
              </div>
            </div>
          </div>
          <!-- Actions -->
          <div
            class="bg-gray-50 px-5 py-4 flex gap-3 justify-end border-t rounded-b-xl flex-shrink-0"
          >
            <button
              (click)="closeModal()"
              class="px-5 py-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 font-semibold transition text-sm"
            >
              Cancel
            </button>
            <button
              (click)="proceedPayment()"
              class="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition shadow-md text-sm"
            >
              Confirm & Proceed
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      --tw-bg-opacity: 1;
    }
  `,
})
export class ReceiptPreviewModalComponent {
  private currency_svc: CurrencyService = inject(CurrencyService);
  readonly currencySymbol = this.currency_svc.symbol;

  constructor() {
    this.currency_svc.load();
  }

  @Input() open = false;
  @Input() items: CartItem[] = [];
  @Input() total = 0;
  @Input() subtotal = 0;
  @Input() discount = 0;
  @Input() tax = 0;
  @Input() otherCharges: OtherCharge[] = [];
  @Input() receiptFormat = 'THERMAL';
  @Input() currency = 'USD';
  @Input() usdToKhr = 4100;
  @Input() deliveryInfo: {
    recipientName: string;
    phone: string;
    address: string;
    landmark: string;
    note: string;
    fee: number;
  } | null = null;
  @Input() customerName = '';
  @Input() oldBalance = 0;
  @Input() totalBalance = 0;
  @Output() proceed = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  currentDate = new Date().toLocaleString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  closeModal() {
    this.close.emit();
  }
  proceedPayment() {
    this.proceed.emit();
  }
  onBackdropClick() {}

  fmt(amount: number | null | undefined): string {
    const n = Number(amount) || 0;
    return this.currency === 'KHR'
      ? `${Math.round(n).toLocaleString()} ${this.currencySymbol()}`
      : `${this.currencySymbol()} ${n.toFixed(2)}`;
  }

  getItemName(item: CartItem): string {
    return item.product.nameEn || item.product.nameKm || 'Item';
  }

  getItemUnitPrice(item: CartItem): number {
    return Number(item.unitPrice ?? item.product.price ?? 0);
  }

  getItemSubtotal(item: CartItem): number {
    return this.getItemUnitPrice(item) * item.qty - Number(item.discount ?? 0);
  }

  calcSubtotal(): number {
    if (this.subtotal > 0) return this.subtotal;
    return this.items.reduce((sum, item) => sum + this.getItemSubtotal(item), 0);
  }
}
