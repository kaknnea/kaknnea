import { Component, Input, Output, EventEmitter } from '@angular/core';

import { CartItem } from '../models/cart-item.model';

@Component({
  selector: 'app-receipt-preview-modal',
  imports: [],
  template: `
    @if (open) {
      <div
        class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        (click)="onBackdropClick()"
      >
        <div class="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-96 flex flex-col">
          <!-- Header -->
          <div
            class="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between"
          >
            <div>
              <h2 class="text-2xl font-bold">Receipt Preview</h2>
              <div class="text-xs text-blue-100">Format: {{ receiptFormat }}</div>
            </div>
            <button
              (click)="closeModal()"
              class="text-white hover:bg-white/20 rounded p-1 transition"
            >
              ✕
            </button>
          </div>
          <!-- Receipt Content (Scrollable) -->
          <div class="flex-1 overflow-y-auto px-6 py-6 bg-gray-50">
            <div class="font-mono text-sm space-y-3">
              <!-- Header Info -->
              <div class="text-center border-b pb-3">
                <p class="font-bold text-lg">KAKNNEA POS</p>
                <p class="text-xs text-gray-600">{{ currentDate }}</p>
              </div>
              <!-- Items -->
              <div class="space-y-2">
                <p class="font-bold text-gray-700 text-center border-b pb-2">Items Purchased</p>
                @for (item of items; track item) {
                  <div class="text-xs">
                    <div class="flex justify-between">
                      <span class="flex-1">{{ getItemName(item) }}</span>
                      <span class="w-12 text-center">{{ item.qty }}</span>
                      <span class="w-20 text-right">{{
                        formatCurrency(getItemSubtotal(item))
                      }}</span>
                    </div>
                    @if (getItemUnitPrice(item) > 0) {
                      <div class="flex justify-end text-gray-600 text-xs">
                        Price: {{ formatCurrency(getItemUnitPrice(item)) }} each
                      </div>
                    }
                    @if (item.modifiers?.summary) {
                      <div class="text-[10px] text-gray-500">
                        {{ item.modifiers?.summary }}
                      </div>
                    }
                  </div>
                }
              </div>
              <!-- Totals -->
              <div class="border-t pt-3 space-y-1">
                <div class="flex justify-between text-sm">
                  <span>Subtotal:</span>
                  <span>{{ formatCurrency(calcSubtotal()) }}</span>
                </div>
                <div class="flex justify-between font-bold text-base border-t pt-1 mt-2">
                  <span>Total Due:</span>
                  <span class="text-green-600">{{ formatCurrency(total) }}</span>
                </div>
              </div>
            </div>
          </div>
          <!-- Actions -->
          <div class="bg-gray-100 px-6 py-4 flex gap-3 justify-end border-t">
            <button
              (click)="closeModal()"
              class="px-6 py-2 rounded bg-gray-300 hover:bg-gray-400 text-gray-800 font-semibold transition"
            >
              Cancel
            </button>
            <button
              (click)="proceedPayment()"
              class="px-6 py-2 rounded bg-green-500 hover:bg-green-600 text-white font-semibold transition shadow-md"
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
  @Input() open = false;
  @Input() items: CartItem[] = [];
  @Input() total = 0;
  @Input() receiptFormat = 'THERMAL';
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

  onBackdropClick() {
    // Don't close on backdrop click - force explicit cancel
  }

  formatCurrency(amount: number | null | undefined): string {
    if (!amount) return '$0.00';
    return `$${amount.toFixed(2)}`;
  }

  getItemName(item: CartItem): string {
    return item.product.nameKm || item.product.nameEn || 'Item';
  }

  getItemUnitPrice(item: CartItem): number {
    return Number(item.unitPrice ?? item.product.price ?? 0);
  }

  getItemSubtotal(item: CartItem): number {
    const unitPrice = this.getItemUnitPrice(item);
    const discount = Number(item.discount ?? 0);
    return unitPrice * item.qty - discount;
  }

  calcSubtotal(): number {
    return this.items.reduce((sum, item) => sum + this.getItemSubtotal(item), 0);
  }

  formatDate(date: Date | null | undefined): string {
    if (!date) return '';
    try {
      return new Date(date).toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }
}
