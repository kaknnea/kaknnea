import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartItem } from '../models/cart-item.model';
import { OtherCharge } from '../services/order.service';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';

export interface CartActionConfig {
  id: string;
  label: string;
  icon: string;
  enabled: boolean;
}

@Component({
  selector: 'pos-cart-panel',
  imports: [NgClass, FormsModule, ButtonComponent, IconComponent],
  styles: [
    `
      :host {
        display: block;
        min-height: 0;
        width: 100%;
      }

      .cart-panel-shell {
        width: 100%;
        max-width: 420px;
      }

      /* ── Summary card ── */
      .cart-summary-card {
        border: 1px solid rgba(39, 105, 92, 0.1);
        background: #fff;
        border-radius: 1.25rem;
        padding: 1rem 1.1rem;
        box-shadow:
          0 1px 3px rgba(20, 46, 38, 0.04),
          0 6px 18px rgba(20, 46, 38, 0.06);
      }

      .summary-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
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
        background: linear-gradient(
          90deg,
          rgba(160, 178, 171, 0.1),
          rgba(160, 178, 171, 0.75),
          rgba(160, 178, 171, 0.1)
        );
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

      .summary-dual {
        color: #6a8c80;
        font-size: 0.75rem;
        font-weight: 600;
        text-align: right;
        margin-top: 0.2rem;
      }

      .summary-savings {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        font-size: 0.72rem;
        font-weight: 700;
        color: #b45309;
        background: rgba(251, 191, 36, 0.12);
        border: 1px solid rgba(251, 191, 36, 0.3);
        border-radius: 999px;
        padding: 0.15rem 0.55rem;
      }

      /* ── Item card ── */
      .cart-item-card {
        border-radius: 1rem;
        border: 1px solid rgba(39, 105, 92, 0.09);
        background: #fff;
        padding: 0.7rem;
        transition:
          box-shadow 160ms ease,
          border-color 160ms ease;
      }
      .cart-item-card:hover {
        border-color: rgba(39, 105, 92, 0.16);
        box-shadow: 0 4px 14px rgba(20, 46, 38, 0.06);
      }
      .cart-item-card.cart-item-fresh {
        border-color: rgba(52, 129, 107, 0.34);
        box-shadow:
          0 0 0 2px rgba(105, 170, 147, 0.16),
          0 14px 28px rgba(20, 46, 38, 0.08);
      }

      /* line number badge */
      .cart-line-no {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 1.4rem;
        height: 1.4rem;
        border-radius: 0.4rem;
        background: rgba(39, 105, 92, 0.08);
        color: #476257;
        font-size: 0.65rem;
        font-weight: 800;
        flex-shrink: 0;
      }

      .cart-qty-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 2rem;
        padding: 0.3rem 0.5rem;
        border-radius: 0.7rem;
        background: #2d7a69;
        color: #fff;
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

      /* ── Price row ── */
      .cart-calc-row {
        margin-top: 0.4rem;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem;
      }

      .cart-item-price {
        color: #9a4f12;
        font-size: 0.88rem;
        font-weight: 800;
        cursor: pointer;
        border-radius: 0.4rem;
        padding: 1px 4px;
        transition: background 0.15s;
        display: inline-block;
      }
      .cart-item-price:hover {
        background: rgba(154, 79, 18, 0.08);
      }

      .cart-calc-sep {
        color: #9ab0a8;
        font-size: 0.82rem;
        font-weight: 700;
      }

      .cart-calc-subtotal {
        color: #14231d;
        font-size: 0.88rem;
        font-weight: 800;
        padding: 1px 4px;
      }

      .cart-item-disc-row {
        margin-top: 0.15rem;
        display: flex;
        align-items: center;
        gap: 0.35rem;
        font-size: 0.72rem;
        font-weight: 700;
        color: #b45309;
      }

      .cart-customer-card {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        padding: 0.7rem 0.8rem;
        border-radius: 1rem;
        border: 1px solid rgba(39, 105, 92, 0.12);
        background: linear-gradient(135deg, #ffffff, #f6fbf8);
        box-shadow: 0 1px 3px rgba(20, 46, 38, 0.04);
        cursor: pointer;
        transition:
          border-color 150ms ease,
          box-shadow 150ms ease;
      }
      .cart-customer-card:hover {
        border-color: rgba(39, 105, 92, 0.24);
        box-shadow: 0 6px 16px rgba(20, 46, 38, 0.08);
      }
      .cart-customer-avatar {
        width: 2.5rem;
        height: 2.5rem;
        border-radius: 0.8rem;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, rgba(39, 105, 92, 0.14), rgba(103, 194, 168, 0.2));
        color: #27695c;
        font-size: 0.82rem;
        font-weight: 800;
        flex-shrink: 0;
      }
      .cart-customer-avatar.walkin {
        background: #eef3f1;
        color: #64756d;
      }
      .cart-customer-meta {
        flex: 1;
        min-width: 0;
      }
      .cart-customer-label {
        font-size: 0.66rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #6b8278;
      }
      .cart-customer-name {
        margin-top: 0.1rem;
        font-size: 0.9rem;
        font-weight: 800;
        color: #16362d;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .cart-customer-sub {
        margin-top: 0.05rem;
        font-size: 0.72rem;
        color: #6b7280;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .cart-customer-change {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        color: #27695c;
        font-size: 0.74rem;
        font-weight: 800;
        flex-shrink: 0;
      }

      .cart-price-edit-shell {
        display: inline-flex;
        align-items: baseline;
        gap: 3px;
        margin-top: 0.35rem;
        background: rgba(39, 105, 92, 0.07);
        border: 1.5px solid #27695c;
        border-radius: 0.45rem;
        padding: 2px 6px;
      }
      .cart-price-currency {
        color: #27695c;
        font-size: 0.8rem;
        font-weight: 700;
      }
      .cart-price-input {
        width: 80px;
        border: none;
        background: transparent;
        font-size: 0.9rem;
        font-weight: 800;
        color: #14231d;
        outline: none;
        text-align: right;
        padding: 0;
        -moz-appearance: textfield;
      }
      .cart-price-input::-webkit-inner-spin-button,
      .cart-price-input::-webkit-outer-spin-button {
        -webkit-appearance: none;
      }

      /* ── Image / icon ── */
      .cart-media {
        width: 3.25rem;
        height: 3.25rem;
        flex-shrink: 0;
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
      .cart-icon-badge {
        width: 3.25rem;
        height: 3.25rem;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.95rem;
        background: linear-gradient(135deg, rgba(39, 105, 92, 0.1), rgba(103, 194, 168, 0.18));
        border: 1px solid rgba(39, 105, 92, 0.14);
        color: #2d7a69;
      }

      /* ── Controls ── */
      .cart-remove-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.75rem;
        height: 2.75rem;
        border-radius: 9999px; /* ≥44px touch target */
        border: 1px solid rgba(239, 68, 68, 0.22);
        background: rgba(254, 242, 242, 0.9);
        color: #dc2626;
        flex-shrink: 0;
        touch-action: manipulation;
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
        width: 2.75rem;
        height: 2.75rem;
        border-radius: 0.7rem; /* ≥44px touch target */
        border: 1px solid rgba(39, 105, 92, 0.18);
        background: #eef6f2;
        color: #27695c;
        touch-action: manipulation;
        transition:
          background 160ms ease,
          border-color 160ms ease,
          color 160ms ease;
      }
      .cart-qty-btn:hover {
        border-color: rgba(39, 105, 92, 0.32);
        background: #d9ede6;
        color: #16362d;
      }
      .cart-qty-btn.cart-qty-minus {
        background: #fff0ee;
        border-color: rgba(239, 68, 68, 0.2);
        color: #c0392b;
      }
      .cart-qty-btn.cart-qty-minus:hover {
        background: #fde4e1;
        border-color: rgba(239, 68, 68, 0.35);
      }

      .cart-qty-btn.cart-qty-plus {
        width: 2.75rem;
        height: 2.75rem;
        border-radius: 50%; /* ≥44px touch target */
        background: linear-gradient(135deg, #2d7a69 0%, #18443a 100%);
        border-color: #2d7a69;
        color: #fff;
        box-shadow: 0 8px 20px rgba(45, 122, 105, 0.32);
        transition:
          transform 160ms ease,
          box-shadow 160ms ease,
          background 160ms ease;
      }
      .cart-qty-btn.cart-qty-plus:hover {
        background: linear-gradient(135deg, #256556 0%, #13352d 100%);
        border-color: #256556;
        transform: scale(1.08);
        box-shadow: 0 12px 26px rgba(45, 122, 105, 0.4);
      }
      .cart-qty-btn.cart-qty-plus:active {
        transform: scale(0.94);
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
        cursor: pointer;
        transition: background 140ms;
      }
      .cart-qty-value:hover {
        background: #d4ede6;
      }

      .cart-qty-input {
        width: 3.5rem;
        height: 2rem;
        border-radius: 0.7rem;
        border: 1.5px solid #27695c;
        background: #f3fbf8;
        text-align: center;
        font-size: 0.9rem;
        font-weight: 800;
        color: #14231d;
        outline: none;
        padding: 0 0.25rem;
        -moz-appearance: textfield;
      }
      .cart-qty-input::-webkit-inner-spin-button,
      .cart-qty-input::-webkit-outer-spin-button {
        -webkit-appearance: none;
      }

      .cart-note-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.35rem;
        min-height: 2.75rem;
        border-radius: 0.7rem; /* ≥44px touch target */
        border: 1px solid rgba(39, 105, 92, 0.14);
        background: #f8fbf9;
        color: #52675f;
        padding: 0.45rem 0.8rem;
        font-size: 0.82rem;
        font-weight: 700;
        touch-action: manipulation;
      }
      .cart-note-btn:hover {
        border-color: rgba(39, 105, 92, 0.24);
        background: #f1f7f4;
        color: #1f4f43;
      }

      /* ── Delivery address card ── */
      .ship-chip {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        margin-top: 0.75rem;
        padding: 0.7rem 0.85rem;
        border-radius: 0.9rem;
        border: 1.5px solid rgba(59, 130, 246, 0.22);
        background: linear-gradient(135deg, rgba(239, 246, 255, 0.98), rgba(219, 234, 254, 0.85));
        cursor: pointer;
        transition:
          border-color 150ms,
          box-shadow 150ms;
      }
      .ship-chip:hover {
        border-color: rgba(59, 130, 246, 0.42);
        box-shadow: 0 4px 12px rgba(59, 130, 246, 0.1);
      }
      .ship-chip-icon {
        width: 2rem;
        height: 2rem;
        border-radius: 50%;
        flex-shrink: 0;
        background: rgba(59, 130, 246, 0.12);
        color: #1d4ed8;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ship-chip-body {
        flex: 1;
        min-width: 0;
      }
      .ship-chip-name {
        font-size: 0.82rem;
        font-weight: 700;
        color: #1e3a5f;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ship-chip-sub {
        font-size: 0.7rem;
        color: #64748b;
        font-weight: 500;
        margin-top: 1px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ship-chip-empty {
        color: #93c5fd;
        font-weight: 600;
        font-style: italic;
      }
      .ship-chip-edit {
        color: #93c5fd;
        flex-shrink: 0;
      }

      /* ── Pay button & actions ── */
      .cart-pay-btn {
        display: block;
        width: 100%;
      }
      .cart-pay-btn ::ng-deep .app-btn {
        width: 100%;
        min-height: 4rem;
        border: 0;
        border-radius: 1.25rem;
        background: linear-gradient(135deg, #27695c 0%, #16362d 100%);
        box-shadow:
          0 8px 24px rgba(22, 54, 45, 0.35),
          0 2px 6px rgba(22, 54, 45, 0.2);
        justify-content: space-between;
        padding: 1rem 1.1rem 1rem 1.15rem;
        transition:
          transform 0.15s,
          box-shadow 0.15s;
      }
      .cart-pay-btn ::ng-deep .app-btn:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow:
          0 14px 32px rgba(22, 54, 45, 0.38),
          0 4px 8px rgba(22, 54, 45, 0.22);
      }
      .cart-pay-btn ::ng-deep .app-btn:active:not(:disabled) {
        transform: translateY(0);
      }

      .cart-action-shell {
        border-radius: 1.25rem;
        background: #fff;
        border: 1px solid rgba(39, 105, 92, 0.1);
        box-shadow:
          0 1px 3px rgba(20, 46, 38, 0.04),
          0 6px 16px rgba(20, 46, 38, 0.06);
        padding: 0.85rem;
      }

      .cart-action-caption {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-top: 0.7rem;
        color: #6b8278;
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.04em;
      }

      .cart-action-row {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
        gap: 0.65rem;
      }
      .cart-action-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.65rem;
      }
      .cart-action-btn {
        display: block;
        width: 100%;
      }

      .cart-action-btn ::ng-deep .app-btn {
        width: 100%;
        min-height: 3.25rem;
        border-radius: 1rem;
        border-color: rgba(39, 105, 92, 0.15);
        background: #f8fbf9;
        color: #27695c;
        box-shadow: none;
        justify-content: center;
        transition:
          background 0.14s,
          border-color 0.14s;
      }
      .cart-action-btn ::ng-deep .app-btn:hover:not(:disabled) {
        background: #eef6f1;
        border-color: rgba(39, 105, 92, 0.25);
      }

      .cart-clear-btn ::ng-deep .app-btn {
        border: 0;
        background: linear-gradient(135deg, #f87171 0%, #dc2626 100%);
        color: #fff;
        box-shadow: 0 4px 14px rgba(220, 38, 38, 0.22);
      }
      .cart-clear-btn ::ng-deep .app-btn:hover:not(:disabled) {
        box-shadow: 0 8px 20px rgba(220, 38, 38, 0.3);
        transform: translateY(-1px);
      }

      .cart-action-btn.cart-hold-btn ::ng-deep .app-btn {
        background: #fffdf3;
        border-color: rgba(245, 158, 11, 0.24);
        color: #a16207;
      }

      .cart-action-btn.cart-hold-btn ::ng-deep .app-btn:hover:not(:disabled) {
        background: #fff7db;
        border-color: rgba(245, 158, 11, 0.38);
      }

      .cart-action-btn.cart-credit-btn ::ng-deep .app-btn {
        background: #eff6ff;
        border-color: rgba(59, 130, 246, 0.22);
        color: #1d4ed8;
      }

      .cart-action-btn.cart-credit-btn ::ng-deep .app-btn:hover:not(:disabled) {
        background: #dbeafe;
        border-color: rgba(59, 130, 246, 0.34);
      }

      .cart-action-btn.cart-discount-btn ::ng-deep .app-btn {
        background: #fffaf0;
        border-color: rgba(245, 158, 11, 0.24);
        color: #b45309;
      }

      .cart-action-btn.cart-discount-btn ::ng-deep .app-btn:hover:not(:disabled) {
        background: #fef3c7;
        border-color: rgba(245, 158, 11, 0.4);
        color: #92400e;
      }

      .cart-action-btn.cart-note-btn-main ::ng-deep .app-btn {
        background: #f0fdf4;
        border-color: rgba(22, 163, 74, 0.2);
        color: #166534;
      }

      .cart-action-btn.cart-note-btn-main ::ng-deep .app-btn:hover:not(:disabled) {
        background: #dcfce7;
        border-color: rgba(22, 163, 74, 0.34);
        color: #14532d;
      }

      .cart-clear-btn ::ng-deep .app-btn {
        border: 0;
        background: linear-gradient(135deg, #fb7185 0%, #ef4444 52%, #dc2626 100%);
        color: #fff;
        box-shadow: 0 10px 24px rgba(239, 68, 68, 0.22);
      }

      .cart-clear-btn ::ng-deep .app-btn:hover:not(:disabled) {
        background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);
        box-shadow: 0 14px 28px rgba(225, 29, 72, 0.28);
        transform: translateY(-1px);
      }

      @media (max-width: 640px) {
        .cart-panel-shell {
          max-width: none;
        }

        .cart-summary-card {
          padding: 0.9rem 0.95rem;
        }
        .summary-total-value {
          font-size: 1.8rem;
        }

        .cart-action-shell {
          border-radius: 1rem;
          padding: 0.7rem;
        }

        .cart-pay-btn ::ng-deep .app-btn {
          min-height: 3.35rem;
          border-radius: 1rem;
          padding: 0.8rem 0.9rem;
        }

        .cart-action-caption {
          margin-top: 0.5rem;
          font-size: 0.63rem;
          gap: 0.45rem;
        }

        .cart-action-row {
          grid-template-columns: 1fr;
          gap: 0.55rem;
        }

        .cart-action-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.55rem;
        }

        .cart-action-btn ::ng-deep .app-btn {
          min-height: 2.85rem;
          border-radius: 0.9rem;
          font-size: 0.84rem;
        }
      }
    `,
  ],
  template: `
    <section class="pos-panel cart-panel-shell flex h-full flex-col relative min-w-0">
      <!-- Header -->
      <div class="flex items-center justify-between">
        <div class="pos-label text-xs">CART</div>
        <div class="flex items-center gap-2">
          @if (items.length > 0) {
            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
              {{ formatQty(totalQty) }} {{ totalQty === 1 ? 'unit' : 'units' }}
            </span>
          }
          <span
            class="text-xs font-bold"
            [ngClass]="items.length > 0 ? 'text-emerald-700' : 'text-slate-500'"
          >
            {{ items.length }} {{ items.length === 1 ? 'item' : 'items' }}
          </span>
        </div>
      </div>

      @if (showCustomerSummary) {
        <button type="button" class="cart-customer-card mt-2" (click)="customerClick.emit()">
          <div class="cart-customer-avatar" [class.walkin]="!customerName">
            @if (customerName) {
              {{ customerInitials }}
            } @else {
              <app-icon name="person" size="1rem" ariaHidden="true"></app-icon>
            }
          </div>
          <div class="cart-customer-meta">
            <div class="cart-customer-label">Customer</div>
            <div class="cart-customer-name">{{ customerName || 'Walk-in Customer' }}</div>
            <div class="cart-customer-sub">
              {{
                customerSubtext ||
                  (customerName ? 'Tap to change customer' : 'Tap to assign customer')
              }}
            </div>
          </div>
          <div class="cart-customer-change">
            <app-icon name="swap_horiz" size="0.9rem" ariaHidden="true"></app-icon>
            Change
          </div>
        </button>
      }

      <!-- Items list -->
      <div class="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1">
        <!-- Empty state -->
        @if (items.length === 0) {
          <div class="flex flex-col items-center justify-center py-8 text-center">
            <div
              class="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"
            >
              <app-icon name="shopping_cart" size="2rem" ariaHidden="true"></app-icon>
            </div>
            <div class="mt-2 text-sm font-semibold text-slate-600">រទេះទំនិញទទេ</div>
            <div class="text-xs text-slate-400">Empty Cart</div>
            <div class="mt-1 text-xs text-slate-500">Add products to start</div>
          </div>
        }

        <!-- Cart items -->
        @for (item of items; track trackByItemId(i, item); let i = $index; let last = $last) {
          <div
            class="relative"
            (touchstart)="onTouchStart($event, item.id)"
            (touchmove)="onTouchMove($event, item.id)"
            (touchend)="onTouchEnd(item.id)"
          >
            <!-- Swipe-to-delete reveal -->
            <div
              class="absolute inset-0 flex items-center justify-end rounded-xl bg-rose-500/90 pr-6 text-white"
              [class.opacity-0]="getSwipeOffset(item.id) === 0"
            >
              <div class="text-sm font-bold">Remove</div>
            </div>
            <div
              class="cart-item-card animate-scaleIn"
              [style.transform]="getSwipeTransform(item.id)"
              [style.transition]="getSwipeTransition(item.id)"
              [ngClass]="{ 'cart-item-fresh': item.id === lastAddedId }"
            >
              <!-- Top row: image | name+price | line# | remove -->
              <div class="flex items-start gap-2">
                <!-- Thumbnail -->
                <div class="cart-media">
                  @if (item.product?.imageUrl) {
                    <img
                      class="cart-item-image"
                      [src]="item.product.imageUrl"
                      [alt]="item.product?.nameEn || 'Product'"
                    />
                  } @else {
                    <div class="cart-icon-badge">
                      <app-icon
                        [name]="getItemIcon(item)"
                        size="1.2rem"
                        ariaHidden="true"
                      ></app-icon>
                    </div>
                  }
                </div>
                <!-- Name + prices -->
                <div class="flex-1 min-w-0">
                  <!-- Line number + name -->
                  <div class="flex items-start gap-1.5">
                    <span class="cart-line-no">#{{ i + 1 }}</span>
                    <div class="flex-1 min-w-0">
                      <div class="cart-item-name line-clamp-1">
                        {{ item.product?.nameKm || item.product?.nameEn || 'Item' }}
                      </div>
                      <div class="cart-item-subtitle flex items-center gap-1 flex-wrap">
                        <span>{{ item.product?.nameEn || item.product?.nameKm || '' }}</span>
                        @if (item.product?.saleUnitCode) {
                          <span
                            class="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded"
                          >
                            {{ item.product.saleUnitCode }}
                          </span>
                        }
                        @if (item.product?.variantLabel) {
                          <span
                            class="text-[10px] font-semibold text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded"
                          >
                            {{ item.product.variantLabel }}
                          </span>
                        }
                      </div>
                    </div>
                  </div>
                  <!-- Price calculation row: unit price × qty = subtotal -->
                  <div class="cart-calc-row">
                    <!-- Editable unit price -->
                    @if (editingPriceId !== item.id) {
                      <span
                        class="cart-item-price"
                        title="Tap to edit unit price"
                        (click)="startPriceEdit($event, item)"
                      >
                        {{ formatMoney(item.unitPrice ?? item.product?.price ?? 0) }}
                      </span>
                    } @else {
                      <span class="cart-price-edit-shell" (click)="$event.stopPropagation()">
                        <span class="cart-price-currency">{{ currencySymbol() }}</span>
                        <input
                          class="cart-price-input"
                          #cartPriceInput
                          type="number"
                          min="0"
                          step="100"
                          [(ngModel)]="editingPriceValue"
                          (keydown.enter)="commitPriceEdit($event, item.id)"
                          (keydown.escape)="cancelPriceEdit($event)"
                          (blur)="commitPriceEdit($event, item.id)"
                          autocomplete="off"
                        />
                      </span>
                    }
                    <span class="cart-calc-sep">×</span>
                    <span class="cart-calc-sep">{{ formatQty(item.qty) }}</span>
                    <span class="cart-calc-sep">=</span>
                    <span class="cart-calc-subtotal">{{ formatMoney(getLineGross(item)) }}</span>
                  </div>
                  <!-- Item-level discount -->
                  @if (item.discount > 0) {
                    <div class="cart-item-disc-row">
                      <app-icon name="local_offer" size="0.75rem" ariaHidden="true"></app-icon>
                      <span>Disc — {{ formatMoney(item.discount) }}</span>
                      <span class="text-slate-400">→</span>
                      <span class="text-emerald-700">{{ formatMoney(getLineNet(item)) }}</span>
                    </div>
                  }
                  <!-- Modifiers summary -->
                  @if (item.modifiers?.summary) {
                    <div class="mt-0.5 text-[10px] text-slate-500">
                      {{ item.modifiers.summary }}
                    </div>
                  }
                  <!-- Note -->
                  @if (item.note) {
                    <div class="mt-0.5 text-[10px] text-amber-700 flex items-center gap-0.5">
                      <app-icon name="note" size="0.75rem" ariaHidden="true"></app-icon>
                      {{ item.note }}
                    </div>
                  }
                </div>
                <!-- Remove button -->
                <button
                  class="cart-remove-btn flex-shrink-0"
                  (click)="remove.emit(item.id)"
                  title="Remove"
                >
                  <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
                </button>
              </div>
              <!-- Bottom row: qty controls | note -->
              <div class="mt-2 flex items-center justify-between gap-2">
                <div class="cart-qty-controls">
                  <button
                    class="cart-qty-btn cart-qty-minus"
                    (click)="onDecrement(item)"
                    [title]="item.qty <= 1 ? 'Remove item' : 'Decrease'"
                  >
                    <app-icon
                      [name]="item.qty <= 1 ? 'delete' : 'remove'"
                      size="0.9rem"
                      ariaHidden="true"
                    ></app-icon>
                  </button>
                  <!-- Qty display / inline edit -->
                  @if (editingQtyId === item.id) {
                    <input
                      class="cart-qty-input"
                      type="number"
                      min="0.001"
                      [step]="getQtyInputStep(item)"
                      [value]="editingQtyValue"
                      (change)="commitQty(item, $any($event.target).value)"
                      (blur)="commitQty(item, $any($event.target).value)"
                      (keydown.enter)="commitQty(item, $any($event.target).value)"
                      (keydown.escape)="editingQtyId = null"
                      #qtyInput
                      autocomplete="off"
                    />
                  } @else {
                    <div
                      class="cart-qty-value"
                      (click)="startQtyEdit(item)"
                      title="Tap to edit quantity"
                    >
                      {{ formatQty(item.qty) }}
                    </div>
                  }
                  <button
                    class="cart-qty-btn cart-qty-plus"
                    (click)="increment.emit(item.id)"
                    aria-label="Increase quantity"
                  >
                    <app-icon name="add" size="1.15rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
                <button class="cart-note-btn" (click)="noteItem.emit(item.id)">
                  <app-icon name="note" size="0.8rem" ariaHidden="true"></app-icon>
                  <span [ngClass]="item.note ? 'text-amber-600' : ''">{{
                    item.note ? 'Edit Note' : 'Note'
                  }}</span>
                </button>
              </div>
            </div>
            @if (!last) {
              <div class="my-2 h-px bg-slate-200/70"></div>
            }
          </div>
        }
      </div>

      <!-- Delivery chip — shown in DELIVERY mode, above summary -->
      @if (deliveryInfo !== null) {
        <div class="ship-chip" (click)="editDelivery.emit()">
          <div class="ship-chip-icon">
            <app-icon name="local_shipping" size="1rem" ariaHidden="true"></app-icon>
          </div>
          <div class="ship-chip-body">
            @if (deliveryInfo && (deliveryInfo.recipientName || deliveryInfo.address)) {
              <div class="ship-chip-name">{{ deliveryInfo.recipientName || 'No name' }}</div>
              <div class="ship-chip-sub">
                @if (deliveryInfo.phone) {
                  <span>{{ deliveryInfo.phone }}</span>
                }
                @if (deliveryInfo.phone && deliveryInfo.address) {
                  <span> · </span>
                }
                @if (deliveryInfo.address) {
                  <span>{{ deliveryInfo.address }}</span>
                }
              </div>
            } @else {
              <div class="ship-chip-name ship-chip-empty">Tap to add delivery info</div>
            }
          </div>
          <app-icon name="edit" size="0.85rem" class="ship-chip-edit" ariaHidden="true"></app-icon>
        </div>
      }

      <!-- Summary card -->
      <div class="cart-summary-card mt-3">
        <div class="space-y-1.5 text-xs">
          <!-- Item count -->
          <div class="summary-row text-slate-400 text-[11px] font-semibold mb-1">
            <span
              >{{ items.length }} {{ items.length === 1 ? 'product' : 'products' }},
              {{ formatQty(totalQty) }} {{ totalQty === 1 ? 'unit' : 'units' }}</span
            >
          </div>

          <!-- Subtotal -->
          <div class="summary-row">
            <div class="summary-label">សរុបរង</div>
            <div class="summary-value">{{ formatMoney(subtotal) }}</div>
          </div>

          <!-- Discount -->
          @if (discount > 0) {
            <div class="summary-row text-amber-700">
              <div class="inline-flex items-center gap-1 font-semibold">
                <app-icon name="local_offer" size="0.9rem" ariaHidden="true"></app-icon>
                បញ្ចុះតម្លៃ
              </div>
              <div class="font-bold">- {{ formatMoney(discount) }}</div>
            </div>
          }

          <!-- Tax -->
          @if (tax > 0) {
            <div class="summary-row text-slate-600">
              <div class="inline-flex items-center gap-1 font-semibold">
                <app-icon name="receipt" size="0.9rem" ariaHidden="true"></app-icon>
                Tax
              </div>
              <div class="font-bold">+ {{ formatMoney(tax) }}</div>
            </div>
          }

          <!-- Other charges -->
          @for (charge of otherCharges; track charge) {
            <div class="summary-row text-slate-600">
              <div class="inline-flex items-center gap-1 font-semibold">
                <app-icon name="add_circle_outline" size="0.9rem" ariaHidden="true"></app-icon>
                {{ charge.label }}
              </div>
              <div class="font-bold">+ {{ formatMoney(charge.amount) }}</div>
            </div>
          }
        </div>

        <div class="summary-divider"></div>

        <!-- Total -->
        <div class="flex items-end justify-between gap-2">
          <div>
            <div class="summary-total-label">ត្រូវបង់</div>
            @if (discount > 0) {
              <div class="summary-savings mt-0.5">
                <app-icon name="savings" size="0.7rem" ariaHidden="true"></app-icon>
                Save {{ formatMoney(discount) }}
              </div>
            }
          </div>
          <div>
            <div class="summary-total-value">{{ formatMoney(toNumber(total)) }}</div>
            @if (currency === 'KHR') {
              <div class="summary-dual">≈ {{ currencySymbol() }} {{ usdEquivalent }}</div>
            }
          </div>
        </div>
      </div>

      <!-- Pay / action bar -->
      @if (items.length > 0) {
        <div
          class="sticky bottom-0 left-0 right-0 z-10 mt-4 bg-gradient-to-t from-white/95 to-white/60 pt-2 pb-1 px-0"
        >
          <div class="cart-action-shell">
            @if (showPayButton) {
              <app-button
                variant="primary"
                class="w-full cart-pay-btn"
                (click)="pay.emit()"
                [disabled]="total <= 0 || payDisabled"
                [ariaLabel]="
                  payDisabled && payDisabledReason ? payDisabledReason : t('pos.cart.pay_now_aria')
                "
              >
                <span class="inline-flex items-center gap-2">
                  <app-icon
                    [name]="payButtonIcon || 'credit_card'"
                    size="1.35rem"
                    ariaHidden="true"
                  ></app-icon>
                  <span>{{ payButtonLabel || t('pos.cart.pay_now') }}</span>
                </span>
                <span class="text-lg font-bold">{{ formatMoney(toNumber(total)) }}</span>
              </app-button>
            }
            @if (cartActions.length) {
              <div class="cart-action-caption">
                <span>{{ t('pos.cart.quick_actions') }}</span>
                <span>{{ t('pos.cart.quick_actions_subtitle') }}</span>
              </div>
            }
            @if (cartActions.length) {
              <div class="cart-action-row mt-3">
                <div class="cart-action-grid">
                  @for (action of nonDangerCartActions; track action) {
                    <app-button
                      variant="outline"
                      class="cart-action-btn"
                      [ngClass]="cartActionClass(action.id)"
                      (click)="emitCartAction(action.id)"
                      [disabled]="action.id === 'credit' && creditDisabled"
                      [ariaLabel]="cartActionAria(action.id)"
                    >
                      <app-icon [name]="action.icon" size="1rem" ariaHidden="true"></app-icon>
                      {{ action.label }}
                    </app-button>
                  }
                </div>
                @for (action of dangerCartActions; track action) {
                  <app-button
                    variant="danger"
                    class="cart-action-btn cart-clear-btn"
                    (click)="emitCartAction(action.id)"
                    [ariaLabel]="cartActionAria(action.id)"
                  >
                    <app-icon [name]="action.icon" size="1rem" ariaHidden="true"></app-icon>
                    {{ action.label }}
                  </app-button>
                }
              </div>
            }
          </div>
        </div>
      }
    </section>
  `,
})
export class CartPanelComponent {
  private currency_svc: CurrencyService = inject(CurrencyService);
  private i18n = inject(I18nService);
  readonly currencySymbol = this.currency_svc.symbol;

  constructor() {
    this.currency_svc.load();
  }

  @ViewChild('cartPriceInput') cartPriceInputRef?: ElementRef<HTMLInputElement>;

  @Input() items: CartItem[] = [];
  @Input() subtotal = 0;
  @Input() discount = 0;
  @Input() tax = 0;
  @Input() total = 0;
  @Input() currency = 'KHR';
  @Input() lastAddedId: string | null = null;
  @Input() payDisabled = false;
  @Input() payDisabledReason = '';
  @Input() creditDisabled = false;
  @Input() creditDisabledReason = '';
  @Input() showPayButton = true;
  @Input() payButtonLabel = '';
  @Input() payButtonIcon = 'credit_card';
  @Input() cartActions: CartActionConfig[] = [];
  @Input() otherCharges: OtherCharge[] = [];
  @Input() deliveryInfo: {
    recipientName: string;
    phone: string;
    address: string;
    landmark: string;
    note: string;
    fee: number;
  } | null = null;
  @Input() showCustomerSummary = false;
  @Input() customerName = '';
  @Input() customerSubtext = '';

  @Output() increment = new EventEmitter<string>();
  @Output() decrement = new EventEmitter<string>();
  @Output() remove = new EventEmitter<string>();
  @Output() noteItem = new EventEmitter<string>();
  @Output() pay = new EventEmitter<void>();
  @Output() creditClick = new EventEmitter<void>();
  @Output() discountClick = new EventEmitter<void>();
  @Output() noteClick = new EventEmitter<void>();
  @Output() discard = new EventEmitter<void>();
  @Output() hold = new EventEmitter<void>();
  @Output() priceChange = new EventEmitter<{ id: string; price: number }>();
  @Output() qtyChange = new EventEmitter<{ id: string; qty: number }>();
  @Output() editDelivery = new EventEmitter<void>();
  @Output() customerClick = new EventEmitter<void>();

  editingPriceId: string | null = null;
  editingPriceValue = 0;
  editingQtyId: string | null = null;
  editingQtyValue = 0;

  get nonDangerCartActions(): CartActionConfig[] {
    return this.cartActions.filter(action => action.enabled && action.id !== 'clear');
  }

  get dangerCartActions(): CartActionConfig[] {
    return this.cartActions.filter(action => action.enabled && action.id === 'clear');
  }

  emitCartAction(actionId: string): void {
    if (actionId === 'hold') this.hold.emit();
    if (actionId === 'credit') this.creditClick.emit();
    if (actionId === 'discount') this.discountClick.emit();
    if (actionId === 'note') this.noteClick.emit();
    if (actionId === 'clear') this.discard.emit();
  }

  cartActionClass(actionId: string): string {
    return (
      {
        hold: 'cart-hold-btn',
        credit: 'cart-credit-btn',
        discount: 'cart-discount-btn',
        note: 'cart-note-btn-main',
      }[actionId] || ''
    );
  }

  cartActionAria(actionId: string): string {
    if (actionId === 'credit' && this.creditDisabled && this.creditDisabledReason)
      return this.creditDisabledReason;
    return (
      {
        hold: this.t('pos.cart.draft_aria'),
        credit: this.t('pos.cart.credit_aria'),
        discount: this.t('pos.cart.discount_aria'),
        note: this.t('pos.cart.note_aria'),
        clear: this.t('pos.cart.clear_aria'),
      }[actionId] || actionId
    );
  }

  get customerInitials(): string {
    const parts = (this.customerName || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '';
    return parts
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase() || '')
      .join('');
  }

  formatQty(qty: number): string {
    return qty % 1 === 0 ? String(qty) : qty.toFixed(qty < 10 ? 2 : 1).replace(/\.?0+$/, '');
  }

  startQtyEdit(item: CartItem) {
    this.editingQtyId = item.id;
    this.editingQtyValue = item.qty;
    setTimeout(() => (document.querySelector('.cart-qty-input') as HTMLInputElement)?.select(), 20);
  }

  commitQty(item: CartItem, raw: string) {
    const qty = parseFloat(raw);
    if (!isNaN(qty) && qty > 0) {
      this.qtyChange.emit({ id: item.id, qty });
    }
    this.editingQtyId = null;
  }

  /** Total unit count across all lines */
  get totalQty(): number {
    return this.items.reduce((s, i) => s + (i.qty || 0), 0);
  }

  /** USD equivalent when displaying KHR (rate: 4100) */
  get usdEquivalent(): string {
    return (this.toNumber(this.total) / 4100).toFixed(2);
  }

  /** Gross line amount before item discount */
  getLineGross(item: CartItem): number {
    return (item.unitPrice ?? item.product?.price ?? 0) * (item.qty || 0);
  }

  /** Net line amount after item discount */
  getLineNet(item: CartItem): number {
    return this.getLineGross(item) - (item.discount ?? 0);
  }

  /** Decrement with guard: qty 1 → remove */
  onDecrement(item: CartItem) {
    if ((item.qty || 0) <= this.getQtyStep(item)) {
      this.remove.emit(item.id);
    } else {
      this.decrement.emit(item.id);
    }
  }

  getQtyInputStep(item: CartItem): string {
    const step = this.getQtyStep(item);
    return Number.isInteger(step) ? String(step) : step.toString();
  }

  private getQtyStep(item: CartItem): number {
    const baseGroup = (item.product?.saleUnitBaseGroup || '').toUpperCase();
    const code = (item.product?.saleUnitCode || '').toUpperCase();
    if (baseGroup === 'COUNT' || code === 'EACH') {
      return 1;
    }
    if (code === 'KG' || code === 'L') {
      return 0.1;
    }
    if (code === 'G' || code === 'ML') {
      return 1;
    }
    if (baseGroup === 'WEIGHT' || baseGroup === 'VOLUME') {
      return 0.1;
    }
    return 1;
  }

  startPriceEdit(event: MouseEvent, item: CartItem) {
    event.stopPropagation();
    this.editingPriceId = item.id;
    this.editingPriceValue = item.unitPrice ?? item.product?.price ?? 0;
    setTimeout(() => this.cartPriceInputRef?.nativeElement?.select(), 10);
  }

  commitPriceEdit(event: Event, id: string) {
    event.stopPropagation();
    const price = Math.max(0, isNaN(this.editingPriceValue) ? 0 : this.editingPriceValue);
    this.priceChange.emit({ id, price });
    this.editingPriceId = null;
  }

  cancelPriceEdit(event: Event) {
    event.stopPropagation();
    this.editingPriceId = null;
  }

  // ── Swipe-to-delete ──
  private swipeStartX: Record<string, number> = {};
  private swipeOffset: Record<string, number> = {};
  private swipeTransition: Record<string, boolean> = {};

  trackByItemId(_: number, item: CartItem): string {
    return item.id;
  }

  onTouchStart(event: TouchEvent, id: string) {
    this.swipeStartX[id] = event.touches[0].clientX;
    this.swipeTransition[id] = false;
  }

  onTouchMove(event: TouchEvent, id: string) {
    const startX = this.swipeStartX[id] ?? event.touches[0].clientX;
    const diff = event.touches[0].clientX - startX;
    if (diff < 0) this.swipeOffset[id] = Math.max(diff, -120);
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

  toNumber(value: unknown): number {
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  formatMoney(value: number): string {
    if (this.currency === 'KHR')
      return `${this.currencySymbol()} ${Math.round(value).toLocaleString('en-US')}`;
    return `${this.currencySymbol()} ${value.toFixed(2)}`;
  }

  t(key: string): string {
    return this.i18n.t(key);
  }

  getItemIcon(item: CartItem): string {
    const name = `${item.product?.nameEn || ''} ${item.product?.nameKm || ''}`.toLowerCase();
    if (
      name.includes('coffee') ||
      name.includes('espresso') ||
      name.includes('latte') ||
      name.includes('americano')
    )
      return 'coffee';
    if (name.includes('tea') || name.includes('តែ')) return 'emoji_food_beverage';
    if (
      name.includes('cake') ||
      name.includes('croissant') ||
      name.includes('muffin') ||
      name.includes('នំ')
    )
      return 'bakery_dining';
    if (name.includes('fries') || name.includes('snack')) return 'fastfood';
    if (name.includes('water') || name.includes('juice') || name.includes('drink'))
      return 'local_bar';
    return 'restaurant';
  }
}
