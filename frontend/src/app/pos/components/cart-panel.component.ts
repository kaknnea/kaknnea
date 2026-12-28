import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgClass } from '@angular/common';
import { CartItem } from '../models/cart-item.model';

// Cart panel with quantity badge display
@Component({
  selector: 'pos-cart-panel',
  imports: [NgClass],
  template: `
    <section class="pos-panel flex h-full flex-col relative w-full max-w-[420px] min-w-[320px]">
      <div class="flex items-center justify-between">
        <div class="pos-label text-xs">CART</div>
        <span
          class="text-xs font-bold"
          [ngClass]="items.length > 0 ? 'text-blue-600' : 'text-slate-500'"
          >{{ items.length }} {{ items.length === 1 ? 'item' : 'items' }}</span
        >
      </div>

      <div class="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1">
        <!-- Empty State -->
        @if (items.length === 0) {
          <div class="flex flex-col items-center justify-center py-8 text-center">
            <div class="text-4xl opacity-20 animate-pulse">🛒</div>
            <div class="mt-2 text-sm font-semibold text-slate-600">រទេះទំនិញទទេ</div>
            <div class="text-xs text-slate-400">Empty Cart</div>
            <div class="mt-1 text-xs text-slate-500">Add products to start</div>
          </div>
        }

        <!-- Cart Items -->
        @for (item of items; track trackByItemId($index, item); let last = $last) {
          <div
            class="relative"
            (touchstart)="onTouchStart($event, item.id)"
            (touchmove)="onTouchMove($event, item.id)"
            (touchend)="onTouchEnd(item.id)"
          >
            <div
              class="absolute inset-0 flex items-center justify-end rounded-xl bg-rose-500/90 pr-6 text-white"
              [class.opacity-0]="getSwipeOffset(item.id) === 0"
            >
              <div class="text-sm font-bold">Swipe to delete</div>
            </div>
            <div
              class="animate-scaleIn rounded-lg border border-slate-200 bg-white p-2 transition-all hover:shadow-sm"
              [style.transform]="getSwipeTransform(item.id)"
              [style.transition]="getSwipeTransition(item.id)"
              [ngClass]="{
                'ring-2 ring-blue-300 shadow-md': item.id === lastAddedId,
              }"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="flex-shrink-0 mr-2">
                  @if (item.product?.imageUrl) {
                    <img
                      [src]="item.product.imageUrl"
                      alt="thumb"
                      class="cart-thumbnail h-12 w-12 rounded-lg object-cover border border-slate-200 bg-slate-100"
                    />
                  }
                </div>
                <div class="flex-1">
                  <div class="flex items-baseline gap-2">
                    <span
                      class="inline-flex items-center justify-center rounded-md bg-blue-600 px-1.5 py-0.5 text-xs font-bold text-white"
                      >{{ item.qty || item.quantity || 0 }}x</span
                    >
                    <div class="flex-1">
                      <div class="text-sm font-bold text-slate-900 line-clamp-1">
                        {{
                          item.product?.nameKm ||
                            item.productNameKm ||
                            item.product?.nameEn ||
                            item.productNameEn ||
                            'Item'
                        }}
                      </div>
                      <div class="text-[10px] text-slate-500">
                        {{
                          item.product?.nameEn ||
                            item.productNameEn ||
                            item.product?.nameKm ||
                            item.productNameKm ||
                            ''
                        }}
                      </div>
                    </div>
                  </div>
                  <div class="mt-1 text-xs font-semibold text-amber-700">
                    {{ formatMoney(item.unitPrice || item.product?.price || 0) }} ×
                    {{ item.qty || item.quantity || 0 }} =
                    {{
                      formatMoney(
                        (item.unitPrice || item.product?.price || 0) *
                          (item.qty || item.quantity || 0) -
                          (item.discount ?? item.discountAmount ?? 0)
                      )
                    }}
                  </div>
                  @if (item.modifiers?.summary) {
                    <div class="mt-0.5 text-[10px] text-slate-500">
                      {{ item.modifiers.summary }}
                    </div>
                  }
                  @if (item.note) {
                    <div class="mt-0.5 text-[10px] text-amber-700">📝 {{ item.note }}</div>
                  }
                </div>
                <button
                  class="flex h-6 w-6 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                  (click)="remove.emit(item.id)"
                  title="Remove item"
                >
                  🗑️
                </button>
              </div>
              <div class="mt-2 flex items-center justify-between gap-2">
                <div class="flex items-center gap-1">
                  <button
                    class="flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
                    (click)="decrement.emit(item.id)"
                  >
                    −
                  </button>
                  <div
                    class="flex h-7 w-8 items-center justify-center rounded bg-slate-100 text-sm font-bold text-slate-900"
                  >
                    {{ item.qty }}
                  </div>
                  <button
                    class="flex h-7 w-7 items-center justify-center rounded bg-orange-500 text-sm font-bold text-white hover:bg-orange-600"
                    (click)="increment.emit(item.id)"
                  >
                    +
                  </button>
                </div>
                <button
                  class="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  (click)="noteItem.emit(item.id)"
                >
                  📝 Note
                </button>
              </div>
            </div>
            @if (!last) {
              <div class="my-2 h-px bg-slate-200/70"></div>
            }
          </div>
        }
      </div>

      <div class="mt-3 space-y-2 rounded-xl border border-slate-200/50 bg-white/80 px-3 py-3">
        <div class="space-y-1.5 text-xs">
          <div class="flex items-center justify-between">
            <div class="text-slate-600">សរុបរង</div>
            <div class="font-semibold text-slate-900">{{ formatMoney(subtotal) }}</div>
          </div>
          @if (discount > 0) {
            <div class="flex items-center justify-between text-amber-700">
              <div class="font-semibold">🏷️ បញ្ចុះតម្លៃ</div>
              <div class="font-bold">- {{ formatMoney(discount) }}</div>
            </div>
          }
        </div>
        <div class="h-px bg-slate-200"></div>
        <div class="flex items-end justify-between gap-2">
          <div class="text-[10px] font-bold uppercase text-slate-500">ត្រូវបង់</div>
          <div class="text-2xl font-black text-brand-600">{{ formatMoney(toNumber(total)) }}</div>
        </div>
      </div>

      @if (items.length > 0) {
        <div
          class="sticky-action-bar sticky bottom-0 left-0 right-0 z-10 mt-4 bg-gradient-to-t from-white/95 to-white/60 pt-2 pb-1 px-0"
        >
          <div class="grid gap-2">
            <button
              class="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 px-4 py-4 text-lg font-extrabold text-white shadow-xl transition hover:shadow-2xl active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed tracking-wide border-4 border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-300"
              (click)="pay.emit()"
              [disabled]="total <= 0 || payDisabled"
              [title]="payDisabled && payDisabledReason ? payDisabledReason : 'Pay Now (Enter)'"
            >
              <span class="flex items-center justify-center gap-2">
                <span class="text-2xl">💳</span>
                <span>Pay Now</span>
                <span class="ml-2 text-lg font-bold">{{ formatMoney(toNumber(total)) }}</span>
              </span>
            </button>
            <div class="grid grid-cols-3 gap-2">
              <button
                class="min-h-[48px] rounded-xl border-2 border-yellow-400 bg-yellow-50 px-3 text-base font-bold text-yellow-900 shadow-md transition hover:bg-yellow-100 active:scale-95 focus:outline-none focus:ring-2 focus:ring-yellow-300"
                (click)="discountClick.emit()"
                title="Add discount"
              >
                🏷️ Disc
              </button>
              <button
                class="min-h-[48px] rounded-xl border-2 border-blue-400 bg-blue-50 px-3 text-base font-bold text-blue-900 shadow-md transition hover:bg-blue-100 active:scale-95 focus:outline-none focus:ring-2 focus:ring-blue-300"
                (click)="noteClick.emit()"
                title="Add order note"
              >
                📝 Note
              </button>
              <button
                class="min-h-[48px] rounded-xl border-2 border-red-400 bg-red-50 px-3 text-base font-bold text-red-900 shadow-md transition hover:bg-red-100 active:scale-95 focus:outline-none focus:ring-2 focus:ring-red-300"
                (click)="discard.emit()"
                title="Discard order (Esc)"
              >
                ❌ Clear
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class CartPanelComponent {
  @Input() items: CartItem[] = [];
  @Input() subtotal = 0;
  @Input() discount = 0;
  @Input() tax = 0;
  @Input() total = 0;
  @Input() currency = 'KHR';
  @Input() lastAddedId: string | null = null;
  @Input() payDisabled = false;
  @Input() payDisabledReason = '';

  @Output() increment = new EventEmitter<string>();
  @Output() decrement = new EventEmitter<string>();
  @Output() remove = new EventEmitter<string>();
  @Output() noteItem = new EventEmitter<string>();
  @Output() pay = new EventEmitter<void>();
  @Output() discountClick = new EventEmitter<void>();
  @Output() noteClick = new EventEmitter<void>();
  @Output() discard = new EventEmitter<void>();
  @Output() hold = new EventEmitter<void>();

  private swipeStartX: Record<string, number> = {};
  private swipeOffset: Record<string, number> = {};
  private swipeTransition: Record<string, boolean> = {};

  trackByItemId(index: number, item: CartItem): string {
    return item.id;
  }

  onTouchStart(event: TouchEvent, id: string) {
    this.swipeStartX[id] = event.touches[0].clientX;
    this.swipeTransition[id] = false;
  }

  onTouchMove(event: TouchEvent, id: string) {
    const startX = this.swipeStartX[id] ?? event.touches[0].clientX;
    const diff = event.touches[0].clientX - startX;
    if (diff < 0) {
      this.swipeOffset[id] = Math.max(diff, -120);
    }
  }

  onTouchEnd(id: string) {
    const offset = this.swipeOffset[id] ?? 0;
    this.swipeTransition[id] = true;
    if (offset < -80) {
      this.swipeOffset[id] = -320;
      setTimeout(() => this.remove.emit(id), 150);
    } else {
      this.swipeOffset[id] = 0;
    }
  }

  getSwipeOffset(id: string): number {
    return this.swipeOffset[id] ?? 0;
  }

  getSwipeTransform(id: string): string {
    return `translateX(${this.getSwipeOffset(id)}px)`;
  }

  getSwipeTransition(id: string): string {
    return this.swipeTransition[id] ? 'transform 180ms ease' : 'none';
  }

  setQuickQty(id: string, qty: number) {
    const item = this.items.find(i => i.id === id);
    if (!item) return;
    const current = item.qty || 0;
    const diff = qty - current;
    if (diff === 0) return;
    if (diff > 0) {
      for (let i = 0; i < diff; i++) this.increment.emit(id);
      return;
    }
    for (let i = diff; i < 0; i++) this.decrement.emit(id);
  }

  toNumber(value: unknown): number {
    const num = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  formatMoney(value: number): string {
    if (this.currency === 'KHR') {
      return `៛ ${Math.round(value).toLocaleString('en-US')}`;
    }
    return `$ ${value.toFixed(2)}`;
  }
}
