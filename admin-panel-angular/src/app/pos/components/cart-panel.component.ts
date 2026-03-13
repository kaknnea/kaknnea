import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgFor, NgIf, NgClass } from '@angular/common';
import { CartItem } from '../models/cart-item.model';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

// Cart panel with quantity badge display
@Component({
  selector: 'pos-cart-panel',
  standalone: true,
  imports: [NgFor, NgIf, NgClass, ButtonComponent, IconComponent],
  styles: [`
    :host {
      display: block;
      min-height: 0;
    }

    .cart-summary-card {
      border: 1px solid rgba(39, 105, 92, 0.12);
      background:
        linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(238, 246, 242, 0.98));
      border-radius: 1.25rem;
      padding: 1rem 1.1rem;
      box-shadow: 0 14px 34px rgba(20, 46, 38, 0.07);
    }

    .summary-label,
    .summary-total-label {
      color: #5f736a;
      font-weight: 700;
      letter-spacing: 0.08em;
    }

    .summary-value {
      color: #142f27;
      font-weight: 800;
      font-size: 1rem;
    }

    .summary-divider {
      height: 1px;
      margin: 0.9rem 0 0.8rem;
      background: linear-gradient(90deg, rgba(160, 178, 171, 0.1), rgba(160, 178, 171, 0.75), rgba(160, 178, 171, 0.1));
    }

    .summary-total-label {
      font-size: 0.72rem;
      text-transform: uppercase;
    }

    .summary-total-value {
      color: #27695c;
      font-size: clamp(1.9rem, 4vw, 2.35rem);
      font-weight: 900;
      line-height: 1;
      letter-spacing: -0.04em;
    }

    .cart-item-card {
      border-radius: 1rem;
      border: 1px solid rgba(39, 105, 92, 0.12);
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(246, 250, 248, 0.96));
      padding: 0.7rem;
      transition: box-shadow 160ms ease, border-color 160ms ease;
    }

    .cart-item-card:hover {
      border-color: rgba(39, 105, 92, 0.18);
      box-shadow: 0 12px 28px rgba(20, 46, 38, 0.06);
    }

    .cart-item-card.cart-item-fresh {
      border-color: rgba(52, 129, 107, 0.34);
      box-shadow: 0 0 0 2px rgba(105, 170, 147, 0.16), 0 14px 28px rgba(20, 46, 38, 0.08);
    }

    .cart-qty-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 2rem;
      padding: 0.3rem 0.5rem;
      border-radius: 0.7rem;
      background: #2d7a69;
      color: #ffffff;
      font-size: 0.76rem;
      font-weight: 800;
      line-height: 1;
    }

    .cart-item-name {
      color: #14231d;
      font-size: 1rem;
      font-weight: 800;
      line-height: 1.25;
    }

    .cart-item-subtitle {
      color: #6a7d75;
      font-size: 0.76rem;
      font-weight: 600;
    }

    .cart-item-price {
      margin-top: 0.35rem;
      color: #9a4f12;
      font-size: 0.9rem;
      font-weight: 800;
    }

    .cart-media {
      width: 3.25rem;
      height: 3.25rem;
    }

    .cart-item-image {
      width: 3.25rem;
      height: 3.25rem;
      object-fit: cover;
      border-radius: 0.95rem;
      border: 1px solid rgba(39, 105, 92, 0.12);
      background: #fff;
      box-shadow: 0 8px 18px rgba(20, 46, 38, 0.08);
    }

    .cart-remove-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 9999px;
      border: 1px solid rgba(239, 68, 68, 0.22);
      background: rgba(254, 242, 242, 0.9);
      color: #dc2626;
    }

    .cart-remove-btn:hover {
      background: rgba(254, 226, 226, 0.95);
    }

    .cart-qty-controls {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }

    .cart-qty-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 0.7rem;
      border: 1px solid rgba(39, 105, 92, 0.16);
      background: #ffffff;
      color: #476257;
      transition: background 160ms ease, border-color 160ms ease, color 160ms ease;
    }

    .cart-qty-btn:hover {
      border-color: rgba(39, 105, 92, 0.28);
      background: #f3f8f5;
      color: #1f4f43;
    }

    .cart-qty-btn.cart-qty-plus {
      background: #2d7a69;
      border-color: #2d7a69;
      color: #ffffff;
      box-shadow: 0 10px 20px rgba(45, 122, 105, 0.18);
    }

    .cart-qty-btn.cart-qty-plus:hover {
      background: #256556;
      border-color: #256556;
      color: #ffffff;
    }

    .cart-qty-value {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 2.2rem;
      height: 2rem;
      border-radius: 0.7rem;
      background: #edf3f0;
      color: #14231d;
      font-size: 0.9rem;
      font-weight: 800;
    }

    .cart-note-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      min-height: 2rem;
      border-radius: 0.7rem;
      border: 1px solid rgba(39, 105, 92, 0.14);
      background: #f8fbf9;
      color: #52675f;
      padding: 0.45rem 0.8rem;
      font-size: 0.82rem;
      font-weight: 700;
    }

    .cart-note-btn:hover {
      border-color: rgba(39, 105, 92, 0.24);
      background: #f1f7f4;
      color: #1f4f43;
    }

    .cart-pay-btn {
      display: block;
      width: 100%;
    }

    .cart-pay-btn ::ng-deep .app-btn {
      width: 100%;
      min-height: 3.75rem;
      border: 0;
      border-radius: 1.2rem;
      background: linear-gradient(135deg, #2d7a69 0%, #18443a 100%);
      box-shadow: 0 18px 36px rgba(39, 105, 92, 0.26);
      justify-content: space-between;
      padding: 0.95rem 1rem 0.95rem 1.05rem;
    }

    .cart-pay-btn ::ng-deep .app-btn:hover:not(:disabled) {
      filter: brightness(1.02);
      box-shadow: 0 22px 40px rgba(39, 105, 92, 0.3);
    }

    .cart-action-shell {
      border-radius: 1.2rem;
      background: linear-gradient(180deg, rgba(247, 251, 249, 0.96), rgba(233, 242, 238, 0.96));
      border: 1px solid rgba(39, 105, 92, 0.1);
      box-shadow: 0 18px 38px rgba(20, 46, 38, 0.08);
      padding: 0.85rem;
    }

    .cart-action-caption {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-top: 0.7rem;
      color: #698076;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
    }

    .cart-action-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: 0.75rem;
    }

    .cart-action-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }

    .cart-action-btn {
      display: block;
      width: 100%;
    }

    .cart-action-btn ::ng-deep .app-btn {
      width: 100%;
      min-height: 3.35rem;
      border-radius: 1rem;
      border-color: rgba(39, 105, 92, 0.18);
      background: linear-gradient(180deg, #ffffff 0%, #f4faf7 100%);
      color: #27695c;
      box-shadow: 0 10px 24px rgba(20, 46, 38, 0.06);
      justify-content: center;
    }

    .cart-action-btn ::ng-deep .app-btn:hover:not(:disabled) {
      background: linear-gradient(180deg, #ffffff 0%, #eef7f3 100%);
      border-color: rgba(39, 105, 92, 0.28);
    }

    .cart-clear-btn ::ng-deep .app-btn {
      border: 0;
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      color: #ffffff;
      box-shadow: 0 14px 28px rgba(220, 38, 38, 0.2);
    }

    .cart-clear-btn ::ng-deep .app-btn:hover:not(:disabled) {
      box-shadow: 0 18px 32px rgba(220, 38, 38, 0.28);
    }

    @media (max-width: 640px) {
      .cart-summary-card {
        padding: 0.9rem 0.95rem;
      }

      .summary-total-value {
        font-size: 1.8rem;
      }

      .cart-action-row,
      .cart-action-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    <section class="pos-panel flex h-full flex-col relative w-full max-w-[420px] min-w-[320px]">
      <div class="flex items-center justify-between">
        <div class="pos-label text-xs">CART</div>
        <span class="text-xs font-bold" [ngClass]="items.length > 0 ? 'text-emerald-700' : 'text-slate-500'">{{ items.length }} {{ items.length === 1 ? 'item' : 'items' }}</span>
      </div>

      <div class="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1">
        <!-- Empty State -->
        <div *ngIf="items.length === 0" class="flex flex-col items-center justify-center py-8 text-center">
          <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <app-icon name="shopping_cart" size="2rem" ariaHidden="true"></app-icon>
          </div>
          <div class="mt-2 text-sm font-semibold text-slate-600">រទេះទំនិញទទេ</div>
          <div class="text-xs text-slate-400">Empty Cart</div>
          <div class="mt-1 text-xs text-slate-500">Add products to start</div>
        </div>
        
        <!-- Cart Items -->
        <div
          *ngFor="let item of items; trackBy: trackByItemId; let last = last"
          class="relative"
          (touchstart)="onTouchStart($event, item.id)"
          (touchmove)="onTouchMove($event, item.id)"
          (touchend)="onTouchEnd(item.id)"
        >
          <div class="absolute inset-0 flex items-center justify-end rounded-xl bg-rose-500/90 pr-6 text-white"
               [class.opacity-0]="getSwipeOffset(item.id) === 0">
            <div class="text-sm font-bold">Swipe to delete</div>
          </div>

          <div
            class="cart-item-card animate-scaleIn"
            [style.transform]="getSwipeTransform(item.id)"
            [style.transition]="getSwipeTransition(item.id)"
            [ngClass]="{
              'cart-item-fresh': item.id === lastAddedId
            }"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="cart-media flex-shrink-0 mr-2">
                <img *ngIf="item.product?.imageUrl; else cartIconFallback" class="cart-item-image" [src]="item.product.imageUrl" [alt]="item.product?.nameEn || 'Product image'" />
                <ng-template #cartIconFallback>
                  <div class="cart-icon-badge">
                    <app-icon [name]="getItemIcon(item)" size="1.2rem" ariaHidden="true"></app-icon>
                  </div>
                </ng-template>
              </div>
              <div class="flex-1">
                <div class="flex items-baseline gap-2">
                  <span class="cart-qty-badge">{{ (item.qty || item.quantity || 0) }}x</span>
                  <div class="flex-1">
                    <div class="cart-item-name line-clamp-1">{{ item.product?.nameKm || item.productNameKm || item.product?.nameEn || item.productNameEn || 'Item' }}</div>
                    <div class="cart-item-subtitle">{{ item.product?.nameEn || item.productNameEn || item.product?.nameKm || item.productNameKm || '' }}</div>
                  </div>
                </div>
                <div class="cart-item-price">
                  {{ formatMoney(item.unitPrice || item.product?.price || 0) }} × {{ (item.qty || item.quantity || 0) }} = {{ formatMoney(((item.unitPrice || item.product?.price || 0) * (item.qty || item.quantity || 0)) - (item.discount ?? item.discountAmount ?? 0)) }}
                </div>
                <div class="mt-0.5 text-[10px] text-slate-500" *ngIf="item.modifiers?.summary">
                  {{ item.modifiers.summary }}
                </div>
                <div *ngIf="item.note" class="mt-0.5 text-[10px] text-amber-700"><app-icon name="note" size="0.8rem" ariaHidden="true"></app-icon> {{ item.note }}</div>
              </div>
              <button class="cart-remove-btn"
                      (click)="remove.emit(item.id)"
                      title="Remove item">
                <app-icon name="delete" size="0.9rem" ariaHidden="true"></app-icon>
              </button>
            </div>

            <div class="mt-2 flex items-center justify-between gap-2">
              <div class="cart-qty-controls">
                <button class="cart-qty-btn" (click)="decrement.emit(item.id)">
                  <app-icon name="remove" size="0.9rem" ariaHidden="true"></app-icon>
                </button>
                <div class="cart-qty-value">{{ item.qty }}</div>
                <button class="cart-qty-btn cart-qty-plus" (click)="increment.emit(item.id)">
                  <app-icon name="add" size="0.9rem" ariaHidden="true"></app-icon>
                </button>
              </div>
              <button class="cart-note-btn" (click)="noteItem.emit(item.id)">
                <app-icon name="note" size="0.8rem" ariaHidden="true"></app-icon> Note
              </button>
            </div>

            
          </div>
          <div *ngIf="!last" class="my-2 h-px bg-slate-200/70"></div>
        </div>
      </div>

      <div class="cart-summary-card mt-3">
        <div class="space-y-1.5 text-xs">
          <div class="flex items-center justify-between">
            <div class="summary-label">សរុបរង</div>
            <div class="summary-value">{{ formatMoney(subtotal) }}</div>
          </div>
          <div *ngIf="discount > 0" class="flex items-center justify-between text-amber-700">
            <div class="inline-flex items-center gap-1 font-semibold">
              <app-icon name="local_offer" size="0.9rem" ariaHidden="true"></app-icon>
              បញ្ចុះតម្លៃ
            </div>
            <div class="font-bold">- {{ formatMoney(discount) }}</div>
          </div>
        </div>
        <div class="summary-divider"></div>
        <div class="flex items-end justify-between gap-2">
          <div class="summary-total-label">ត្រូវបង់</div>
          <div class="summary-total-value">{{ formatMoney(toNumber(total)) }}</div>
        </div>
      </div>

      <div *ngIf="items.length > 0" class="sticky-action-bar sticky bottom-0 left-0 right-0 z-10 mt-4 bg-gradient-to-t from-white/95 to-white/60 pt-2 pb-1 px-0">
        <div class="cart-action-shell">
          <app-button
            variant="primary"
            class="w-full cart-pay-btn"
            (click)="pay.emit()"
            [disabled]="total <= 0 || payDisabled"
            [ariaLabel]="payDisabled && payDisabledReason ? payDisabledReason : 'Pay Now (Enter)'"
          >
            <span class="inline-flex items-center gap-2">
              <app-icon name="credit_card" size="1.35rem" ariaHidden="true"></app-icon>
              <span>Pay Now</span>
            </span>
            <span class="text-lg font-bold">{{ formatMoney(toNumber(total)) }}</span>
          </app-button>
          <div class="cart-action-caption">
            <span>Quick actions</span>
            <span>Enter to pay</span>
          </div>
          <div class="cart-action-row mt-3">
            <div class="cart-action-grid">
              <app-button variant="outline" class="cart-action-btn" (click)="discountClick.emit()" ariaLabel="Add discount">
                <app-icon name="local_offer" size="1rem" ariaHidden="true"></app-icon>
                Disc
              </app-button>
              <app-button variant="outline" class="cart-action-btn" (click)="noteClick.emit()" ariaLabel="Add order note">
                <app-icon name="note" size="1rem" ariaHidden="true"></app-icon>
                Note
              </app-button>
            </div>
            <app-button variant="danger" class="cart-action-btn cart-clear-btn" (click)="discard.emit()" ariaLabel="Discard order">
              <app-icon name="clear" size="1rem" ariaHidden="true"></app-icon>
              Clear
            </app-button>
          </div>
        </div>
      </div>
    </section>
  `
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

  getItemIcon(item: CartItem): string {
    const fallbackName = (item as any).productNameEn || (item as any).productNameKm || '';
    const name = `${item.product?.nameEn || fallbackName} ${item.product?.nameKm || fallbackName}`.toLowerCase();
    if (name.includes('coffee') || name.includes('espresso') || name.includes('americano') || name.includes('latte')) return 'coffee';
    if (name.includes('tea')) return 'emoji_food_beverage';
    if (name.includes('cake') || name.includes('croissant') || name.includes('muffin')) return 'bakery_dining';
    if (name.includes('fries') || name.includes('snack')) return 'fastfood';
    return 'restaurant';
  }
}
