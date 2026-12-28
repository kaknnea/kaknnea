import { Component, ElementRef, ViewChild, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CategoryTabsComponent } from '../../pos/components/category-tabs.component';
import { ProductCardComponent } from '../../pos/components/product-card.component';
import { CartPanelComponent } from '../../pos/components/cart-panel.component';
import { PaymentModalComponent } from '../../pos/components/payment-modal.component';
import { ShiftModalComponent } from '../../pos/components/shift-modal.component';
import { TableSelectorModalComponent } from '../../pos/components/table-selector-modal.component';
import { ProductService } from '../../pos/services/product.service';
import { OrderService } from '../../pos/services/order.service';
import { ShiftService } from '../../pos/services/shift.service';
import { NetworkService } from '../../pos/services/network.service';
import { ToastService } from '../../core/services/toast.service';
import { SearchService } from '../../core/services/search.service';
import { TableService, Table } from '../../core/services/table.service';
import { ModifierSelection, ModifierSelectionItem } from '../../pos/models/cart-item.model';
import { ModifierOption, ProductModifierGroup } from '../../pos/models/modifier.model';
import { OrderMode } from '../../pos/models/order.model';
import { authSignal } from '../../core/auth/auth.store';
import { ApiService } from '../../core/services/api.service';
import { LayoutService } from '../../core/layout/layout.service';
import { ActivatedRoute } from '@angular/router';
import { KeyboardShortcutService } from '../../core/services/keyboard-shortcut.service';
import { CustomerDisplayService } from '../../pos/services/customer-display.service';
import { SidebarStateService } from '../../core/layout/sidebar-state.service';

@Component({
  selector: 'app-pos-page',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CategoryTabsComponent,
    ProductCardComponent,
    CartPanelComponent,
    PaymentModalComponent,
    ShiftModalComponent,
    TableSelectorModalComponent,
  ],
  template: `
    <div
      class="pos-page max-w-full overflow-x-hidden"
      (keydown.enter)="handleEnter($event)"
      (keydown.escape)="handleEscape()"
      tabindex="-1"
    >
      <!-- Enhanced Header with Date/Time, Mode Selection, and Quick Switches -->
      <header
        class="sticky top-0 z-30 flex flex-col gap-3 bg-white/90 px-2 py-3 rounded-b-2xl shadow-md mb-4"
      >
        <!-- Top Row: Date/Time and Customer/Table Switches -->
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="logo flex items-center gap-2">
              <span class="text-2xl">🕒</span>
              <span class="date-time font-bold text-lg text-slate-800">{{
                currentDate | date: 'EEE, MMM d, y'
              }}</span>
              <span class="font-mono text-base text-blue-700" id="pos-time">{{ currentTime }}</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              class="flex items-center gap-2 rounded-xl border-2 border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700 shadow-sm hover:bg-blue-100 transition-all sidebar-toggle"
              (click)="showCustomerModal.set(true)"
            >
              <span>👤</span>
              <span>{{
                getSelectedCustomer()?.nameKm || getSelectedCustomer()?.nameEn || 'Customer'
              }}</span>
              <span class="ml-1 text-xs text-blue-500">Switch</span>
            </button>
            @if (mode() === 'DINE_IN') {
              <button
                class="flex items-center gap-2 rounded-xl border-2 border-green-200 bg-green-50 px-3 py-1.5 text-sm font-bold text-green-700 shadow-sm hover:bg-green-100 transition-all sidebar-toggle"
                (click)="showTableSelector.set(true)"
              >
                <span>🪑</span>
                <span>Table #{{ selectedTable() }}</span>
                <span class="ml-1 text-xs text-green-500">Switch</span>
              </button>
            }
          </div>
        </div>

        <!-- Bottom Row: Mode Selection and Action Buttons -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <!-- Order Mode Selection -->
          <div class="flex items-center gap-3">
            <div class="flex items-center gap-2">
              <span class="text-sm font-semibold text-gray-600">Order Mode:</span>
              <div class="flex gap-2">
                <button
                  class="min-h-[40px] min-w-[40px] rounded-xl border-2 px-3 py-2 text-sm font-bold transition-all shadow-sm"
                  [ngClass]="
                    mode() === 'DINE_IN'
                      ? 'border-green-500 bg-green-500 text-white shadow-lg transform scale-105'
                      : 'border-green-200 bg-white text-green-700 hover:border-green-300 hover:bg-green-50'
                  "
                  (click)="setMode('DINE_IN')"
                >
                  <span class="flex items-center gap-1">
                    <span>🍽️</span>
                    <span>Dining In</span>
                  </span>
                </button>
                <button
                  class="min-h-[40px] min-w-[40px] rounded-xl border-2 px-3 py-2 text-sm font-bold transition-all shadow-sm"
                  [ngClass]="
                    mode() === 'TAKEAWAY'
                      ? 'border-orange-500 bg-orange-500 text-white shadow-lg transform scale-105'
                      : 'border-orange-200 bg-white text-orange-700 hover:border-orange-300 hover:bg-orange-50'
                  "
                  (click)="setMode('TAKEAWAY')"
                >
                  <span class="flex items-center gap-1">
                    <span>📦</span>
                    <span>Takeaway</span>
                  </span>
                </button>
                <button
                  class="min-h-[40px] min-w-[40px] rounded-xl border-2 px-3 py-2 text-sm font-bold transition-all shadow-sm"
                  [ngClass]="
                    mode() === 'DELIVERY'
                      ? 'border-blue-500 bg-blue-500 text-white shadow-lg transform scale-105'
                      : 'border-blue-200 bg-white text-blue-700 hover:border-blue-300 hover:bg-blue-50'
                  "
                  (click)="setMode('DELIVERY')"
                >
                  <span class="flex items-center gap-1">
                    <span>🚗</span>
                    <span>Delivery</span>
                  </span>
                </button>
              </div>
            </div>

            <!-- Table Display for Dine-in -->
            @if (mode() === 'DINE_IN') {
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold text-gray-600">Table:</span>
                <span
                  class="rounded-xl border-2 border-green-200 bg-green-50 px-3 py-1.5 text-sm font-bold text-green-700 shadow-sm"
                >
                  🪑 Table #{{ selectedTable() || 'H1' }}
                </span>
                <button
                  class="min-h-[40px] min-w-[40px] rounded-xl bg-green-500 px-3 py-1.5 text-sm font-bold text-white shadow-lg transition-all hover:shadow-xl active:scale-95"
                  (click)="showTableSelector.set(true)"
                >
                  🔄 Change
                </button>
              </div>
            }
          </div>

          <!-- Action Buttons -->
          <div class="flex items-center gap-2">
            <button
              class="min-h-[40px] min-w-[40px] rounded-xl border-2 border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 shadow-sm transition-all hover:border-gray-300 hover:bg-gray-50 hover:shadow-md"
              (click)="printBillBeforePay()"
            >
              <span class="flex items-center gap-1">
                <span>🧾</span>
                <span>Print Bill</span>
              </span>
            </button>
            <button
              class="min-h-[40px] min-w-[40px] rounded-xl border-2 border-yellow-300 bg-yellow-50 px-3 py-1.5 text-sm font-semibold text-yellow-800 shadow-sm transition-all hover:border-yellow-400 hover:shadow-md"
              (click)="holdOrder()"
            >
              <span class="flex items-center gap-1">
                <span>🕒</span>
                <span>Hold Bill</span>
              </span>
            </button>
            <button
              class="min-h-[40px] min-w-[40px] rounded-xl bg-blue-600 px-3 py-1.5 text-sm font-bold text-white shadow-lg transition-all hover:shadow-xl active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              [disabled]="!canCreditSale()"
              [title]="creditSaleTooltip()"
              (click)="creditSale()"
            >
              <span class="flex items-center gap-1">
                <span>💳</span>
                <span>Credit Sale</span>
              </span>
            </button>
          </div>
        </div>
      </header>
      <!-- Enhanced Status Banners -->
      @if (showSyncBanner()) {
        <div
          class="flex items-center justify-between gap-2 rounded-xl border-2 border-green-300 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800 shadow-lg animate-fadeInDown"
        >
          <div class="flex items-center gap-3">
            <div class="flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
              <span class="text-lg">✅</span>
            </div>
            <div>
              <div class="font-semibold">Sync Complete</div>
              <div class="text-sm opacity-90">Offline queue synced successfully</div>
            </div>
          </div>
        </div>
      }

      @if (!network.online()) {
        <div class="pos-banner-warning shadow-xl border-l-4 border-amber-500">
          <div class="flex items-center gap-3">
            <div class="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100">
              <span class="text-lg">⚠️</span>
            </div>
            <div class="flex-1">
              <div class="font-semibold">Offline Mode</div>
              <div class="text-sm opacity-90">
                System is offline • Cash orders only • KHQR disabled
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Main Content Grid -->
      <div
        class="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-[1fr_0.7fr] animate-slideUp max-w-full overflow-x-hidden"
      >
        <!-- Products Section -->
        <section class="space-y-4 sm:space-y-6">
          <!-- Category-tabs above product grid -->
          <div class="mb-4">
            <pos-category-tabs
              [categories]="productService.categories()"
              [selectedId]="selectedCategory()"
              (selectedIdChange)="selectCategory($event)"
              class="block w-full overflow-x-auto scrollbar-thin scrollbar-thumb-blue-200 scrollbar-track-blue-50"
              style="-webkit-overflow-scrolling: touch;"
            ></pos-category-tabs>
          </div>
          <div
            class="rounded-3xl border-4 border-blue-100 bg-gradient-to-br from-white via-blue-50 to-blue-100 p-4 sm:p-6 shadow-2xl"
          >
            <!-- Search Header -->
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-3">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-lg bg-green-600 text-white"
                >
                  <span class="text-sm font-bold">🔍</span>
                </div>
                <div>
                  <div class="pos-label text-xs font-bold">PRODUCT SEARCH</div>
                  <div class="text-sm text-gray-600">ស្វែងរកទំនិញ • Find products</div>
                </div>
              </div>
              @if (productService.products().length > 0) {
                <div class="rounded-xl bg-blue-50 px-3 py-1.5">
                  <span class="text-sm font-bold text-blue-700">{{
                    productService.products().length
                  }}</span>
                  <span class="text-xs text-blue-600 ml-1">products</span>
                </div>
              }
            </div>

            <!-- Enhanced Search Input -->
            <div class="search-bar relative flex items-center gap-2 mt-2">
              <input
                #searchInput
                type="text"
                class="pos-input text-lg pl-14 py-4 pr-16 shadow-xl border-4 border-blue-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-200 rounded-2xl font-semibold bg-blue-50 placeholder:text-blue-400"
                placeholder="🔍 Search products by name or scan barcode..."
                [(ngModel)]="query"
                (input)="loadProducts()"
                autofocus
                autocomplete="off"
              />

              @if (query) {
                <div class="absolute right-5 top-1/2 -translate-y-1/2">
                  <button
                    class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-all shadow-md border-2 border-slate-200"
                    (click)="clearSearch()"
                    title="Clear search"
                  >
                    <span class="text-xl font-bold">✕</span>
                  </button>
                </div>
              }
            </div>

            <!-- Loading State -->
            @if (productService.loading()) {
              <div class="mt-8 flex flex-col items-center justify-center py-16 text-center">
                <div class="relative">
                  <div class="pos-spinner"></div>
                  <div
                    class="absolute inset-0 rounded-full bg-gradient-to-r from-blue-400 to-indigo-500 opacity-20 animate-pulse"
                  ></div>
                </div>
                <div class="mt-4 text-lg font-semibold text-slate-700">Loading Products...</div>
                <div class="text-sm text-slate-500">កំពុងផ្ទុកទំនិញ</div>
                <div class="mt-4 flex gap-2">
                  <button
                    class="rounded-xl px-4 py-2 text-sm font-bold transition-all shadow-sm"
                    [ngClass]="
                      mode() === 'TAKEAWAY'
                        ? 'bg-orange-500 text-white shadow-lg'
                        : 'border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    "
                    (click)="setMode('TAKEAWAY')"
                  >
                    📦 Takeaway
                  </button>
                </div>
              </div>
            }

            <!-- Product Grid: 5 items per row, refined modern design -->
            @if (!productService.loading() && productService.products().length > 0) {
              <div
                class="mt-6 overflow-x-auto scrollbar-thin scrollbar-thumb-blue-200 scrollbar-track-blue-50"
              >
                <div class="grid grid-cols-5 gap-x-8 gap-y-12 min-w-[1000px] px-6 py-4">
                  @for (p of productService.products(); track p) {
                    <pos-product-card
                      [product]="p"
                      [currency]="getCurrency()"
                      (add)="openModifiers(p)"
                      (viewImage)="openImageModal($event)"
                      class="h-56 w-full min-w-[200px] max-w-[240px] mx-auto flex flex-col justify-between p-2 m-2 transition-all "
                    ></pos-product-card>
                  }
                </div>
              </div>
            }
          </div>

          @if (showImageModal()) {
            <div class="image-preview-modal" (click)="closeImageModal()">
              <div class="image-preview-wrapper" (click)="$event.stopPropagation()">
                <img [src]="imagePreviewUrl()" alt="Product image" />
                <button type="button" class="close-btn" (click)="closeImageModal()">✕</button>
              </div>
            </div>
          }
        </section>

        <div class="space-y-2 sm:space-y-3">
          <div
            class="rounded-3xl border-4 border-blue-100 bg-gradient-to-br from-white via-blue-50 to-blue-100 p-4 sm:p-6 shadow-2xl"
          >
            <div class="flex items-center gap-3 mb-4">
              <div
                class="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white"
              >
                <span class="text-sm font-bold">👤</span>
              </div>
              <div>
                <div class="pos-label text-xs font-bold">CUSTOMER</div>
                <div class="text-sm text-gray-600">{{ customers().length }} registered</div>
              </div>
            </div>
            <!-- Customer Selection -->
            <div class="flex items-center gap-2 mb-3">
              <select
                class="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:shadow-md transition-all flex-1"
                [(ngModel)]="selectedCustomerId"
                title="Select customer"
              >
                <option [ngValue]="null">👤 Walk-in Customer</option>
                @for (c of customers(); track trackByCustomerId($index, c)) {
                  <option [ngValue]="c.id">{{ c.nameKm || c.nameEn }}</option>
                }
              </select>
              <button
                class="min-h-[48px] min-w-[48px] rounded-xl bg-blue-600 p-2.5 text-white shadow-lg transition-all hover:shadow-xl active:scale-95"
                (click)="showCustomerModal.set(true)"
                title="Add new customer"
              >
                <span class="text-lg font-bold">+</span>
              </button>
            </div>
            @if (selectedCustomerId) {
              <div class="mt-1.5 grid grid-cols-3 gap-2 text-[11px]">
                <div
                  class="rounded-xl bg-blue-50 border border-blue-200 px-2 py-2 shadow-sm hover:shadow-md transition-all"
                >
                  <div class="text-[9px] uppercase text-blue-600 font-bold tracking-wide">
                    Balance
                  </div>
                  <div class="font-bold text-blue-800 text-sm">
                    ៛ {{ getCustomerCreditBalance().toFixed(2) }}
                  </div>
                </div>
                <div
                  class="rounded-xl bg-gray-50 border border-gray-200 px-2 py-2 shadow-sm hover:shadow-md transition-all"
                >
                  <div class="text-[9px] uppercase text-gray-600 font-bold tracking-wide">
                    Limit
                  </div>
                  <div class="font-bold text-gray-800 text-sm">
                    {{
                      getCustomerCreditLimit() > 0
                        ? '៛ ' + getCustomerCreditLimit().toFixed(2)
                        : 'No Limit'
                    }}
                  </div>
                </div>
                <div
                  class="rounded-xl bg-green-50 border border-green-200 px-2 py-2 shadow-sm hover:shadow-md transition-all"
                >
                  <div class="text-[9px] uppercase text-green-600 font-bold tracking-wide">
                    Available
                  </div>
                  <div
                    class="font-bold text-sm"
                    [ngClass]="creditLimitExceeded() ? 'text-red-600' : 'text-green-700'"
                  >
                    {{ getAvailableCreditLabel() }}
                  </div>
                </div>
              </div>
            }
            @if (selectedCustomerId && creditLimitExceeded()) {
              <div
                class="mt-3 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-[12px] font-bold text-red-700 shadow-sm"
              >
                ⚠️ Credit limit exceeded for this sale.
              </div>
            }
          </div>

          <pos-cart-panel
            [items]="orderService.cartItems()"
            [subtotal]="orderService.subtotal()"
            [discount]="orderService.invoiceDiscount()"
            [tax]="orderService.taxAmount()"
            [total]="orderService.total()"
            [currency]="getCurrency()"
            [lastAddedId]="orderService.lastAddedId()"
            [payDisabled]="creditMode() && !selectedCustomerId"
            [payDisabledReason]="
              creditMode() && !selectedCustomerId ? 'Select a customer for credit sale' : ''
            "
            (increment)="incrementItem($event)"
            (decrement)="decrementItem($event)"
            (remove)="orderService.removeItem($event)"
            (pay)="openPayment()"
            (discountClick)="openDiscount()"
            (noteClick)="openOrderNote()"
            (discard)="discardOrder()"
            (hold)="holdOrder()"
            (noteItem)="openItemNote($event)"
          ></pos-cart-panel>
        </div>
      </div>

      <pos-payment-modal
        [open]="showPayment()"
        [total]="orderService.total()"
        [items]="orderService.cartItems()"
        [online]="network.online()"
        [defaultReceiptFormat]="getReceiptFormat()"
        (close)="showPayment.set(false)"
        (confirm)="confirmPayment($event)"
        (confirmPrint)="confirmPayment($event, true)"
        (printBill)="printBillBeforePay()"
      ></pos-payment-modal>

      <pos-shift-modal
        [open]="showShiftModal()"
        (close)="showShiftModal.set(false)"
        (confirm)="openShift($event)"
      ></pos-shift-modal>

      @if (showModifiers()) {
        <div class="pos-modal">
          <div class="pos-modal-card max-w-xl">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">កែប្រែ</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ selectedProduct()?.nameKm }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="showModifiers.set(false)"
              >
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-4">
              @if (modifierGroups().length === 0) {
                <div class="text-sm text-slate-500">No modifiers for this product.</div>
              }
              @for (group of modifierGroups(); track group) {
                <div>
                  <div class="flex items-center justify-between">
                    <div class="pos-label">{{ group.groupNameKm || group.groupNameEn }}</div>
                    <div class="text-[10px] text-slate-400">
                      {{ group.multiSelect ? 'Multi' : 'Single'
                      }}{{ group.required ? ' • Required' : '' }}
                    </div>
                  </div>
                  <div class="mt-2 flex flex-wrap gap-2">
                    @for (option of group.options; track option) {
                      <button
                        class="pos-secondary-button"
                        [class.bg-brand-600]="isOptionSelected(group.groupId, option.id)"
                        [class.text-white]="isOptionSelected(group.groupId, option.id)"
                        (click)="toggleOption(group, option)"
                      >
                        {{ option.nameKm || option.nameEn }}
                        @if (option.priceDelta) {
                          <span class="ml-1 text-[10px]">+៛ {{ option.priceDelta }}</span>
                        }
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="showModifiers.set(false)">
                Cancel
              </button>
              <button
                class="pos-button"
                (click)="confirmModifiers()"
                [disabled]="!canConfirmModifiers()"
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      }

      @if (showHold()) {
        <div class="pos-modal">
          <div class="pos-modal-card max-w-2xl">
            <div class="flex items-center justify-between">
              <div class="text-lg font-semibold text-slate-900">Hold Bills</div>
              <button class="pos-secondary-button min-h-[40px] px-3" (click)="showHold.set(false)">
                Close
              </button>
            </div>
            <div class="mt-4 pos-list">
              @for (h of orderService.heldOrders(); track h) {
                <div class="pos-list-item">
                  <div>
                    <div class="font-semibold text-slate-900">
                      {{ h.code }} • {{ formatMoney(h.total) }}
                    </div>
                    <div class="text-xs text-slate-500">{{ h.createdAt }}</div>
                  </div>
                  <button class="pos-secondary-button min-h-[40px] px-3" (click)="resumeHeld(h.id)">
                    Resume
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      }

      @if (showTableSelector()) {
        <div class="pos-modal">
          <app-table-selector-modal
            [selectedTable]="getSelectedTableObject()"
            (tableSelected)="onTableSelected($event)"
            (close)="showTableSelector.set(false)"
          >
          </app-table-selector-modal>
        </div>
      }

      @if (showDiscountModal()) {
        <div class="pos-modal">
          <div class="pos-modal-card max-w-md">
            <div class="flex items-center justify-between">
              <div class="text-lg font-semibold text-slate-900">Discount</div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="showDiscountModal.set(false)"
              >
                Close
              </button>
            </div>
            <div class="mt-4">
              <label class="pos-label">Amount ($)</label>
              <input type="number" class="pos-input" [(ngModel)]="discountValue" />
            </div>
            <div class="mt-4">
              <button class="pos-button w-full" (click)="applyDiscount()">Apply</button>
            </div>
          </div>
        </div>
      }

      @if (showOrderNoteModal()) {
        <div class="pos-modal">
          <div class="pos-modal-card max-w-md">
            <div class="flex items-center justify-between">
              <div class="text-lg font-semibold text-slate-900">Order Note</div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="showOrderNoteModal.set(false)"
              >
                Close
              </button>
            </div>
            <div class="mt-4">
              <label class="pos-label">Note</label>
              <input class="pos-input" [(ngModel)]="orderNote" />
            </div>
            <div class="mt-4">
              <button class="pos-button w-full" (click)="showOrderNoteModal.set(false)">
                Save
              </button>
            </div>
          </div>
        </div>
      }

      @if (showCustomerModal()) {
        <div class="pos-modal">
          <div class="pos-modal-card max-w-md">
            <div class="flex items-center justify-between">
              <div class="text-lg font-semibold text-slate-900">Add Customer</div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="showCustomerModal.set(false)"
              >
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              <input class="pos-input" placeholder="Name (KM)" [(ngModel)]="customerForm.nameKm" />
              <input class="pos-input" placeholder="Name (EN)" [(ngModel)]="customerForm.nameEn" />
              <input class="pos-input" placeholder="Phone" [(ngModel)]="customerForm.phone" />
            </div>
            <div class="mt-4">
              <button class="pos-button w-full" (click)="createCustomer()">Create</button>
            </div>
          </div>
        </div>
      }

      @if (orderService.offlineQueue().length) {
        <div class="pos-panel">
          <div class="pos-label">Offline Queue</div>
          <div class="pos-subtitle">Waiting to sync when online.</div>
          <div class="mt-3 pos-list">
            @for (q of orderService.offlineQueue(); track q) {
              <div class="pos-list-item">
                <div class="text-xs text-slate-500">
                  {{ q.createdAt }}
                  <span
                    class="ml-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                    [ngClass]="
                      q.status === 'failed'
                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                        : q.status === 'syncing'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                    "
                  >
                    {{ q.status || 'queued' }}
                  </span>
                </div>
                <div class="flex items-center gap-2">
                  @if (q.attempts) {
                    <div class="text-[10px] text-slate-400">Attempts: {{ q.attempts }}</div>
                  }
                  @if (q.nextRetryAt) {
                    <div class="text-[10px] text-slate-400">Next: {{ q.nextRetryAt }}</div>
                  }
                  <button
                    class="pos-secondary-button min-h-[40px] px-3"
                    [disabled]="q.status === 'syncing'"
                    (click)="retryQueue(q)"
                  >
                    Retry
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class PosPageComponent {
  updateTime() {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    this.currentTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }
  scanBarcode() {
    // Placeholder for barcode scan logic
    this.toast.info('Barcode scan not implemented yet');
  }

  currentDate = new Date();
  currentTime = '';
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;
  apiBase = (window as any).__env?.apiUrl || 'http://localhost:8080';
  lastDraftSaleId: number | null = null;
  productService = inject(ProductService);
  orderService = inject(OrderService);
  shiftService = inject(ShiftService);
  router = inject(Router);
  network = inject(NetworkService);
  toast = inject(ToastService);
  search = inject(SearchService);
  tableService = inject(TableService);
  api = inject(ApiService);
  layout = inject(LayoutService);
  route = inject(ActivatedRoute, { optional: true });
  keyboard = inject(KeyboardShortcutService);
  customerDisplay = inject(CustomerDisplayService);
  authSignal = authSignal;
  sidebarState = inject(SidebarStateService);

  showSyncBanner = signal(false);
  query = '';
  selectedCategory = signal<number | null>(null);
  mode = signal<OrderMode>('DINE_IN');
  selectedTable = signal<string | null>(null);
  showPayment = signal(false);
  showModifiers = signal(false);
  showHold = signal(false);
  showTableSelector = signal(false);
  showShiftModal = signal(false);
  showDiscountModal = signal(false);
  showOrderNoteModal = signal(false);
  showCustomerModal = signal(false);
  creditMode = signal(false);
  orderNote = '';
  discountValue = 0;
  customers = signal<any[]>([]);
  selectedCustomerId: number | null = null;
  private pendingCustomerId: number | null = null;
  customerForm: any = { nameKm: '', nameEn: '', phone: '', type: 'INDIVIDUAL', creditLimit: 0 };
  showImageModal = signal(false);
  imagePreviewUrl = signal('');
  invoiceSettings = signal<any>({
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL',
  });
  businessSettings = signal<any>({ currency: 'KHR' });

  selectedProduct = signal<any | null>(null);
  modifierGroups = signal<ProductModifierGroup[]>([]);
  modifierSelections = signal<Record<number, number[]>>({});

  // tables = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];

  constructor() {
    // Live clock for header
    this.updateTime();
    setInterval(() => {
      this.currentDate = new Date();
      this.updateTime();
    }, 1000);
    this.productService.loadCategories();
    this.loadProducts();
    this.shiftService.loadCurrent();
    this.loadCustomers();
    this.loadInvoiceSettings();
    this.loadBusinessSettings();
    this.tableService.loadActiveTables();
    if (this.route) {
      this.route.queryParamMap.subscribe(params => {
        const id = Number(params.get('customerId'));
        const requestedMode = params.get('mode');
        const holdId = Number(params.get('holdId') || params.get('saleId'));
        this.pendingCustomerId = Number.isFinite(id) && id > 0 ? id : null;
        if (requestedMode === 'credit') {
          this.toast.info('Credit sale mode enabled');
          this.creditMode.set(true);
          if (this.pendingCustomerId) {
            this.orderNote = `Credit sale for customer #${this.pendingCustomerId}`;
          } else {
            this.showCustomerModal.set(true);
          }
        }
        this.applyPendingCustomer();
        if (Number.isFinite(holdId) && holdId > 0) {
          this.resumeHeldSale(holdId, false);
        }
      });
    }
    setTimeout(() => {
      if (!this.shiftService.currentShift()) {
        this.showShiftModal.set(true);
      }
    }, 500);
    window.addEventListener('keyboard-shortcut', (event: Event) => {
      const detail = (event as CustomEvent).detail as { action?: string };
      if (!detail?.action) return;
      this.handleShortcut(detail.action);
    });

    effect(
      () => {
        const count = this.orderService.lastSyncSuccessCount();
        if (count > 0) {
          this.toast.success(`Synced ${count} offline sale${count > 1 ? 's' : ''}`);
          this.showSyncBanner.set(true);
          setTimeout(() => this.showSyncBanner.set(false), 3000);
          this.orderService.resetSyncSuccess();
        }
      },
      { allowSignalWrites: true }
    );

    effect(() => {
      const items = this.orderService.cartItems();
      const subtotal = this.orderService.subtotal();
      const discount = this.orderService.invoiceDiscount();
      const tax = this.orderService.taxAmount();
      const total = this.orderService.total();
      this.customerDisplay.update(
        this.customerDisplay.fromCart(items, subtotal, discount, tax, total)
      );
    });

    // Set default table when tables are loaded
    effect(() => {
      const tables = this.tableService.activeTables();
      if (tables.length > 0 && !this.selectedTable() && this.mode() === 'DINE_IN') {
        this.selectedTable.set(tables[0].tableNumber);
      }
    });
  }

  loadProducts() {
    // Use SearchService for debounced product search
    this.search.searchProducts(this.query);
    this.productService.loadProducts(this.query, this.selectedCategory());
  }

  selectCategory(id: number | null) {
    this.selectedCategory.set(id);
    this.loadProducts();
  }

  setMode(mode: OrderMode) {
    this.mode.set(mode);
  }

  chooseTable(table: Table) {
    this.selectedTable.set(table.tableNumber);
    this.showTableSelector.set(false);
  }

  getSelectedTableObject(): Table | null {
    const tableNumber = this.selectedTable();
    if (!tableNumber) return null;
    return this.tableService.activeTables().find(t => t.tableNumber === tableNumber) || null;
  }

  onTableSelected(table: Table) {
    this.selectedTable.set(table.tableNumber);
    this.showTableSelector.set(false);
  }

  openModifiers(product: any) {
    this.selectedProduct.set(product);
    this.api.get<ProductModifierGroup[]>(`/api/modifiers/products/${product.id}`).subscribe({
      next: groups => {
        if (!groups || groups.length === 0) {
          this.orderService.addItem(product);
          this.toast.success(`Added ${product.nameEn} to cart`);
          return;
        }
        const selection: Record<number, number[]> = {};
        groups.forEach(group => {
          if (group.required && group.options?.length) {
            selection[group.groupId] = [group.options[0].id];
          } else {
            selection[group.groupId] = [];
          }
        });
        this.modifierGroups.set(groups);
        this.modifierSelections.set(selection);
        this.showModifiers.set(true);
      },
      error: () => {
        this.orderService.addItem(product);
        this.toast.success(`Added ${product.nameEn} to cart`);
      },
    });
  }

  isOptionSelected(groupId: number, optionId: number): boolean {
    const selected = this.modifierSelections()[groupId] || [];
    return selected.includes(optionId);
  }

  toggleOption(group: ProductModifierGroup, option: ModifierOption) {
    const selection = { ...this.modifierSelections() };
    const current = selection[group.groupId] || [];
    if (group.multiSelect) {
      selection[group.groupId] = current.includes(option.id)
        ? current.filter(id => id !== option.id)
        : [...current, option.id];
    } else {
      selection[group.groupId] = [option.id];
    }
    this.modifierSelections.set(selection);
  }

  canConfirmModifiers(): boolean {
    const groups = this.modifierGroups();
    const selection = this.modifierSelections();
    return groups.every(
      group => !group.required || (selection[group.groupId] && selection[group.groupId].length > 0)
    );
  }

  confirmModifiers() {
    const product = this.selectedProduct();
    if (!product) return;
    if (!this.canConfirmModifiers()) {
      this.toast.warning('Please select required modifiers');
      return;
    }
    const groups = this.modifierGroups();
    const selection = this.modifierSelections();
    const items: ModifierSelectionItem[] = [];
    groups.forEach(group => {
      const selectedIds = selection[group.groupId] || [];
      selectedIds.forEach(optionId => {
        const option = group.options.find(o => o.id === optionId);
        if (!option) return;
        items.push({
          groupId: group.groupId,
          groupName: group.groupNameKm || group.groupNameEn,
          optionId: option.id,
          optionName: option.nameKm || option.nameEn,
          priceDelta: Number(option.priceDelta || 0),
        });
      });
    });
    const totalDelta = items.reduce((sum, item) => sum + (item.priceDelta || 0), 0);
    const summary = items.map(item => `${item.groupName}: ${item.optionName}`).join(' • ');
    const modifiers: ModifierSelection = {
      selections: items,
      totalDelta,
      summary,
    };
    this.orderService.addItem(product, modifiers);
    this.showModifiers.set(false);
    this.toast.success(`Added ${product.nameEn} to cart`);
  }

  incrementItem(id: string) {
    const item = this.orderService.cartItems().find(i => i.id === id);
    if (!item) return;
    this.orderService.updateQty(id, item.qty + 1);
  }

  decrementItem(id: string) {
    const item = this.orderService.cartItems().find(i => i.id === id);
    if (!item) return;
    if (item.qty <= 1) {
      this.orderService.removeItem(id);
      this.toast.info('Item removed from cart');
      return;
    }
    this.orderService.updateQty(id, item.qty - 1);
  }

  openPayment() {
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is empty');
      return;
    }
    this.showPayment.set(true);
  }

  confirmPayment(payload: any, print = false) {
    const payments = Array.isArray(payload) ? payload : (payload?.payments ?? []);
    const shouldEmail = !Array.isArray(payload) && payload?.sendEmail && payload?.customerEmail;
    const customerEmail = !Array.isArray(payload) ? payload?.customerEmail : null;
    if (!this.network.online()) {
      const salePayload = this.buildSalePayload();
      this.orderService.enqueueOffline({ salePayload, payments }, 'create+pay');
      this.orderService.clearCart();
      this.showPayment.set(false);
      this.lastDraftSaleId = null;
      this.toast.warning('Sale queued for sync when online');
      return;
    }
    const pay = (saleId: number) => {
      this.orderService.paySale(saleId, payments).subscribe({
        next: () => {
          this.refreshProductCatalog();
          if (shouldEmail && customerEmail) {
            this.sendEmailReceipt(saleId, customerEmail);
          }
          if (print) {
            const thermal = this.getReceiptFormat() === 'THERMAL';
            const url = `/api/pos/sales/${saleId}/invoice.pdf?thermal=${thermal ? 'true' : 'false'}`;
            this.api.getBlob(url).subscribe({
              next: blob => {
                const blobUrl = window.URL.createObjectURL(blob);
                window.open(blobUrl, '_blank');
                setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
              },
              error: () => this.toast.error('Failed to open invoice PDF'),
            });
          }
          this.orderService.clearCart();
          this.showPayment.set(false);
          this.lastDraftSaleId = null;
          this.toast.success(
            print ? 'Payment completed. Opening invoice...' : 'Payment completed successfully!'
          );
        },
        error: () => {
          this.orderService.enqueueOffline({ saleId, payments }, 'pay');
          this.orderService.clearCart();
          this.showPayment.set(false);
          this.lastDraftSaleId = null;
          this.toast.warning('Payment queued for sync');
        },
      });
    };

    if (this.lastDraftSaleId) {
      pay(this.lastDraftSaleId);
      return;
    }

    this.orderService.createSaleDraft(this.selectedCustomerId, this.getCombinedNote()).subscribe({
      next: sale => pay(sale.id),
      error: () => {
        const salePayload = this.buildSalePayload();
        this.orderService.enqueueOffline({ salePayload, payments }, 'create+pay');
        this.orderService.clearCart();
        this.showPayment.set(false);
        this.lastDraftSaleId = null;
        this.toast.error('Failed to create sale, queued for retry');
      },
    });
  }

  private sendEmailReceipt(saleId: number, email: string) {
    const customer = this.customers().find(c => c.id === this.selectedCustomerId);
    const customerName = customer?.nameKm || customer?.nameEn || 'Customer';
    const thermal = this.getReceiptFormat() === 'THERMAL';
    this.api
      .post(`/api/pos/sales/${saleId}/email-receipt`, {
        email,
        customerName,
        thermal,
      })
      .subscribe({
        next: () => this.toast.success('Receipt sent by email'),
        error: () => this.toast.error('Failed to send receipt email'),
      });
  }

  private handleShortcut(action: string) {
    switch (action) {
      case 'open-payment':
        this.openPayment();
        break;
      case 'hold-sale':
        this.holdOrder();
        break;
      case 'void-sale':
      case 'new-sale':
        this.discardOrder();
        break;
      case 'add-discount':
        this.openDiscount();
        break;
      case 'add-customer':
        this.showCustomerModal.set(true);
        break;
      case 'quick-search':
        this.focusSearch();
        break;
      case 'cancel':
        this.handleEscape();
        break;
      default:
        break;
    }
  }

  private focusSearch() {
    this.searchInput?.nativeElement?.focus();
  }

  printBillBeforePay() {
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is empty');
      return;
    }
    if (!this.network.online()) {
      this.toast.warning('Print bill requires online mode');
      return;
    }
    const thermal = this.getReceiptFormat() === 'THERMAL';
    this.orderService.createSaleDraft(this.selectedCustomerId, this.getCombinedNote()).subscribe({
      next: sale => {
        this.lastDraftSaleId = sale.id;
        const url = `/api/pos/sales/${sale.id}/invoice.pdf?thermal=${thermal ? 'true' : 'false'}`;
        this.api.getBlob(url).subscribe({
          next: blob => {
            const blobUrl = window.URL.createObjectURL(blob);
            window.open(blobUrl, '_blank');
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
          },
          error: () => this.toast.error('Failed to open invoice PDF'),
        });
        this.toast.success('Bill generated. You can collect payment now.');
      },
      error: () => this.toast.error('Failed to generate bill'),
    });
  }

  private getCombinedNote() {
    // Table info is now handled separately via tableId
    return this.orderNote;
  }

  private getTableIdFromNumber(tableNumber: string): number | null {
    const table = this.tableService.activeTables().find(t => t.tableNumber === tableNumber);
    return table ? table.id : null;
  }

  buildSalePayload() {
    const combinedNote = this.getCombinedNote();
    const tableId =
      this.mode() === 'DINE_IN' && this.selectedTable()
        ? this.getTableIdFromNumber(this.selectedTable()!)
        : null;

    return {
      clientRef: `pos_${Date.now()}`,
      customerId: this.selectedCustomerId,
      tableId: tableId,
      invoiceDiscount: this.orderService.invoiceDiscount(),
      taxRate: this.orderService.taxRate(),
      note: this.orderNote, // Remove table info from note since it's now in tableId
      lines: this.orderService.cartItems().map(i => ({
        productId: i.product.id,
        quantity: i.qty,
        unitPrice: i.unitPrice ?? i.product.price,
        lineDiscount: i.discount,
        note: i.note,
        modifierSummary: i.modifiers?.summary || null,
        modifierData: i.modifiers ? JSON.stringify(i.modifiers) : null,
      })),
    };
  }

  holdOrder() {
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is empty');
      return;
    }
    if (!this.network.online()) {
      this.orderService.enqueueOffline(this.buildSalePayload(), 'create');
      this.orderService.clearCart();
      this.lastDraftSaleId = null;
      this.toast.warning('Order queued for sync');
      return;
    }
    this.orderService.createSaleDraft(this.selectedCustomerId, this.getCombinedNote()).subscribe({
      next: sale => {
        this.orderService.holdSale(sale.id).subscribe({
          next: () => {
            this.orderService.clearCart();
            this.lastDraftSaleId = null;
            this.orderService.loadHeldOrders();
            this.toast.success('Order held successfully');
          },
        });
      },
    });
  }

  resumeHeld(id: number) {
    this.resumeHeldSale(id, true);
  }

  private resumeHeldSale(id: number, showToast: boolean) {
    if (this.orderService.cartItems().length) {
      const proceed = confirm('Replace the current cart with this held order?');
      if (!proceed) {
        return;
      }
    }
    this.orderService.resumeSale(id).subscribe({
      next: sale => {
        this.orderService.setCartFromSale(sale);
        this.lastDraftSaleId = sale?.id ?? id;
        this.selectedCustomerId = sale?.customerId ?? null;
        this.orderNote = sale?.note || '';
        this.creditMode.set(false);
        this.showHold.set(false);
        this.orderService.loadHeldOrders();
        if (showToast) {
          this.toast.success('Order resumed');
        }
      },
      error: err => {
        const message = err?.error?.message || 'Failed to resume held order';
        this.toast.error(message);
      },
    });
  }

  discardOrder() {
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is already empty');
      return;
    }
    if (!confirm('Discard current order?')) return;
    this.orderService.clearCart();
    this.lastDraftSaleId = null;
    this.toast.info('Order discarded');
  }

  openImageModal(url: string) {
    this.imagePreviewUrl.set(url);
    this.showImageModal.set(true);
  }

  closeImageModal() {
    this.showImageModal.set(false);
  }

  getSelectedCustomer() {
    return this.customers().find(c => c.id === this.selectedCustomerId) || null;
  }

  getCustomerCreditBalance(): number {
    const customer = this.getSelectedCustomer();
    return Number(customer?.creditBalance ?? 0);
  }

  getCustomerCreditLimit(): number {
    const customer = this.getSelectedCustomer();
    return Number(customer?.creditLimit ?? 0);
  }

  getAvailableCreditLabel(): string {
    const limit = this.getCustomerCreditLimit();
    if (!this.selectedCustomerId || limit <= 0) {
      return 'Unlimited';
    }
    const available = Math.max(0, limit - this.getCustomerCreditBalance());
    return `៛ ${available.toFixed(2)}`;
  }

  creditLimitExceeded(): boolean {
    const limit = this.getCustomerCreditLimit();
    if (!this.selectedCustomerId || limit <= 0) return false;
    const total = Number(this.orderService.total());
    return this.getCustomerCreditBalance() + total > limit;
  }

  canCreditSale(): boolean {
    return (
      !!this.selectedCustomerId &&
      this.orderService.cartItems().length > 0 &&
      this.network.online() &&
      !this.creditLimitExceeded() &&
      Number(this.orderService.total()) > 0
    );
  }

  creditSaleTooltip(): string {
    if (!this.selectedCustomerId) return 'Select a customer to enable credit sale';
    if (!this.orderService.cartItems().length) return 'Add items to enable credit sale';
    if (!this.network.online()) return 'Credit sale requires online mode';
    if (this.creditLimitExceeded()) return 'Credit limit exceeded';
    return 'Save as credit sale';
  }

  creditSale() {
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is empty');
      return;
    }
    if (!this.selectedCustomerId) {
      this.toast.warning('Select a customer for credit sale');
      return;
    }
    if (this.creditLimitExceeded()) {
      this.toast.error('Credit limit exceeded');
      return;
    }
    if (!this.network.online()) {
      this.toast.warning('Credit sale requires online mode');
      return;
    }
    const finalizeCredit = (saleId: number) => {
      this.orderService.creditSale(saleId).subscribe({
        next: () => {
          this.refreshProductCatalog();
          this.orderService.clearCart();
          this.lastDraftSaleId = null;
          this.loadCustomers();
          this.toast.success('Sale saved on customer credit');
        },
        error: err => {
          const message = err?.error?.message || 'Failed to save credit sale';
          this.toast.error(message);
        },
      });
    };

    if (this.lastDraftSaleId) {
      finalizeCredit(this.lastDraftSaleId);
      return;
    }

    this.orderService.createSaleDraft(this.selectedCustomerId, this.getCombinedNote()).subscribe({
      next: sale => finalizeCredit(sale.id),
      error: () => this.toast.error('Failed to create sale draft for credit'),
    });
  }

  private refreshProductCatalog() {
    this.productService.loadProducts(this.query, this.selectedCategory());
  }

  openDiscount() {
    this.discountValue = this.orderService.invoiceDiscount();
    this.showDiscountModal.set(true);
  }

  applyDiscount() {
    this.orderService.invoiceDiscount.set(Number(this.discountValue));
    this.showDiscountModal.set(false);
    this.toast.success(`Discount of ${this.formatMoney(Number(this.discountValue))} applied`);
  }

  openOrderNote() {
    this.showOrderNoteModal.set(true);
  }

  openItemNote(id: string) {
    const note = prompt('Item note') || '';
    this.orderService.setNote(id, note);
  }

  toggleHoldDrawer() {
    this.orderService.loadHeldOrders();
    this.showHold.set(true);
  }

  openShift(openingCash: number) {
    this.shiftService.openShift(openingCash).subscribe({
      next: shift => {
        this.shiftService.currentShift.set(shift as any);
        this.showShiftModal.set(false);
        this.toast.success('Shift opened successfully');
      },
      error: () => {
        this.toast.error('Failed to open shift');
      },
    });
  }

  retryQueue(item: any) {
    this.orderService.retryQueued(item);
    this.toast.info('Retrying queued transaction...');
  }

  loadCustomers() {
    this.api.get<any[]>('/api/customers').subscribe(res => {
      this.customers.set(res || []);
      this.applyPendingCustomer();
    });
  }

  loadInvoiceSettings() {
    this.api.get<any>('/api/settings/invoice').subscribe({
      next: res => {
        if (res) this.invoiceSettings.set(res);
      },
    });
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
    });
  }

  getInvoiceFormat(): string {
    return this.invoiceSettings()?.defaultInvoiceFormat || 'STANDARD';
  }

  getReceiptFormat(): string {
    return this.invoiceSettings()?.defaultReceiptFormat || 'THERMAL';
  }

  getCurrency(): string {
    return this.businessSettings()?.currency || 'KHR';
  }

  formatMoney(value: number): string {
    if (this.getCurrency() === 'KHR') {
      return `៛ ${Math.round(value).toLocaleString('en-US')}`;
    }
    return `$ ${Number(value || 0).toFixed(2)}`;
  }

  private applyPendingCustomer() {
    if (!this.pendingCustomerId) return;
    const exists = this.customers().some(c => c.id === this.pendingCustomerId);
    if (exists) {
      this.selectedCustomerId = this.pendingCustomerId;
      this.pendingCustomerId = null;
    }
  }

  createCustomer() {
    if (!this.customerForm.nameKm && !this.customerForm.nameEn) {
      this.toast.warning('Please enter customer name');
      return;
    }
    this.api.post('/api/customers', this.customerForm).subscribe({
      next: () => {
        this.customerForm = {
          nameKm: '',
          nameEn: '',
          phone: '',
          type: 'INDIVIDUAL',
          creditLimit: 0,
        };
        this.showCustomerModal.set(false);
        this.loadCustomers();
        this.toast.success('Customer added successfully');
      },
      error: () => {
        this.toast.error('Failed to add customer');
      },
    });
  }

  // Keyboard shortcuts
  handleEnter(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
      return;
    if (this.orderService.cartItems().length > 0 && !this.showPayment()) {
      this.openPayment();
    }
  }

  handleEscape() {
    if (this.showPayment()) this.showPayment.set(false);
    else if (this.showModifiers()) this.showModifiers.set(false);
    else if (this.showTableSelector()) this.showTableSelector.set(false);
    else if (this.showDiscountModal()) this.showDiscountModal.set(false);
    else if (this.showOrderNoteModal()) this.showOrderNoteModal.set(false);
    else if (this.showCustomerModal()) this.showCustomerModal.set(false);
  }

  clearSearch() {
    this.query = '';
    this.loadProducts();
  }

  // TrackBy functions for performance
  trackByProductId(index: number, product: any): number {
    return product.id;
  }

  trackByCustomerId(index: number, customer: any): number {
    return customer.id;
  }

  trackByTable(index: number, table: Table): string {
    return table.tableNumber;
  }
}
