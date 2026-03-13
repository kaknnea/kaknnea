import { Component, ElementRef, HostListener, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { CommonModule, NgIf, NgFor } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CategoryTabsComponent } from '../../pos/components/category-tabs.component';
import { ProductCardComponent } from '../../pos/components/product-card.component';
import { CartPanelComponent } from '../../pos/components/cart-panel.component';
import { PaymentModalComponent } from '../../pos/components/payment-modal.component';
import { ShiftModalComponent } from '../../pos/components/shift-modal.component';
import { TableSelectorModalComponent } from '../../pos/components/table-selector-modal.component';
import { ManagerApprovalModalComponent } from '../../pos/components/manager-approval-modal.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ProductService } from '../../pos/services/product.service';
import { OrderService } from '../../pos/services/order.service';
import { SaleService } from '../../pos/services/sale.service';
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
import { SettingsDataService } from '../settings/settings-data.service';
import { PosMenuSection, PosQuickAction, TerminalMenuProfile } from '../settings/settings.models';
import { I18nService } from '../../core/services/i18n.service';

interface RefundLineForm {
  saleLineId: number;
  name: string;
  soldQty: number;
  refundedQty: number;
  refundableQty: number;
  unitPrice: number;
  selectedQty: number;
}

@Component({
  selector: 'app-pos-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NgIf,
    NgFor,
    CategoryTabsComponent,
    ProductCardComponent,
    CartPanelComponent,
    PaymentModalComponent,
    ShiftModalComponent,
    TableSelectorModalComponent,
    ManagerApprovalModalComponent,
    IconComponent
],
  styleUrls: ['./pos-page.component.css'],
  template: `
    <div class="pos-page pos-workspace max-w-full overflow-x-hidden" (keydown.enter)="handleEnter($event)" (keydown.escape)="handleEscape()" tabindex="-1">
      <header class="pos-toolbar sticky top-0 z-30 mb-4">
        <!-- Top Row: Date/Time and Customer/Table Switches -->
        <div class="pos-toolbar-row">
          <div class="flex items-center gap-3">
            <div class="logo flex items-center gap-3">
              <div class="pos-toolbar-icon">
                <app-icon name="schedule" size="1.5rem" ariaHidden="true"></app-icon>
              </div>
              <div>
                <div class="date-time font-bold text-lg text-slate-800">{{ currentDate | date:'EEE, MMM d, y' }}</div>
                <div class="pos-toolbar-subtext" id="pos-time">{{ currentTime }}</div>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap justify-end" *ngIf="posLayout().showCustomerPanel">
            <button class="pos-toolbar-chip" (click)="showCustomerModal.set(true)">
              <app-icon name="person" size="1.25rem" ariaHidden="true"></app-icon>
              <span>{{ getSelectedCustomer()?.nameKm || getSelectedCustomer()?.nameEn || t('pos.cashier.customer') }}</span>
              <span class="chip-action">{{ t('common.switch') }}</span>
            </button>
            <button *ngIf="mode() === 'DINE_IN' && posLayout().showTables" class="pos-toolbar-chip" (click)="showTableSelector.set(true)">
              <app-icon name="event_seat" size="1.25rem" ariaHidden="true"></app-icon>
              <span>{{ t('pos.cashier.table') }} #{{ selectedTable() }}</span>
              <span class="chip-action">{{ t('common.switch') }}</span>
            </button>
          </div>
        </div>

        <div class="cashier-menu-row">
          <button
            *ngFor="let section of cashierSections()"
            class="cashier-menu-btn"
            [ngClass]="sectionActive(section.id) ? 'cashier-menu-btn-active' : 'cashier-menu-btn-idle'"
            (click)="activateSection(section.id)"
          >
            <app-icon [name]="section.icon" size="1.1rem" ariaHidden="true"></app-icon>
            <span>{{ section.label }}</span>
          </button>
        </div>

        <!-- Bottom Row: Mode Selection and Action Buttons -->
        <div class="pos-toolbar-row">
          <!-- Order Mode Selection -->
          <div class="flex items-center gap-3 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="pos-toolbar-label">{{ t('pos.cashier.order_mode') }}:</span>
              <div class="flex gap-2">
                <button class="mode-pill"
                        [ngClass]="mode() === 'DINE_IN' ? 'mode-pill-active' : 'mode-pill-idle'"
                        (click)="setMode('DINE_IN')">
                  <span class="flex items-center gap-1">
                    <app-icon name="restaurant" size="1rem" ariaHidden="true"></app-icon>
                    <span>{{ t('pos.cashier.mode_dine_in') }}</span>
                  </span>
                </button>
                <button class="mode-pill"
                        [ngClass]="mode() === 'TAKEAWAY' ? 'mode-pill-active' : 'mode-pill-idle'"
                        (click)="setMode('TAKEAWAY')">
                  <span class="flex items-center gap-1">
                    <app-icon name="inventory" size="1rem" ariaHidden="true"></app-icon>
                    <span>{{ t('pos.cashier.mode_takeaway') }}</span>
                  </span>
                </button>
                <button class="mode-pill"
                        [ngClass]="mode() === 'DELIVERY' ? 'mode-pill-active' : 'mode-pill-idle'"
                        (click)="setMode('DELIVERY')">
                  <span class="flex items-center gap-1">
                    <app-icon name="local_shipping" size="1rem" ariaHidden="true"></app-icon>
                    <span>{{ t('pos.cashier.mode_delivery') }}</span>
                  </span>
                </button>
              </div>
            </div>

            <!-- Table Display for Dine-in -->
            <div *ngIf="mode() === 'DINE_IN' && posLayout().showTables" class="flex items-center gap-2 flex-wrap">
              <span class="pos-toolbar-label">{{ t('pos.cashier.table') }}:</span>
              <span class="mode-table-pill">
                <app-icon name="event_seat" size="1rem" ariaHidden="true"></app-icon> {{ t('pos.cashier.table') }} #{{ selectedTable() || 'H1' }}
              </span>
              <button class="mode-change-btn"
                      (click)="showTableSelector.set(true)">
                <app-icon name="swap_horiz" size="1rem" ariaHidden="true"></app-icon> {{ t('common.change') }}
              </button>
            </div>
          </div>

          <!-- Action Menu -->
          <div class="relative flex items-center justify-end">
            <button class="toolbar-action toolbar-action-primary more-actions-trigger" (click)="toggleMoreActionsMenu()">
              <span class="flex items-center gap-1">
                <app-icon name="more_vert" size="1.1rem" ariaHidden="true"></app-icon>
                <span>{{ t('common.more_options') }}</span>
              </span>
            </button>

            <div *ngIf="moreActionsOpen()" class="cashier-more-menu cashier-more-menu-vertical">
              <button
                *ngFor="let action of cashierQuickActions()"
                class="cashier-more-item"
                (click)="triggerQuickAction(action.id)"
              >
                <app-icon [name]="action.icon" size="1rem" ariaHidden="true"></app-icon>
                <span>{{ action.label }}</span>
              </button>
              <div class="cashier-more-divider"></div>
              <button class="cashier-more-item" (click)="openMoreAction('bill')">
                <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
                <span>{{ t('pos.cashier.print_bill') }}</span>
              </button>
              <button class="cashier-more-item" (click)="openMoreAction('refund')">
                <app-icon name="undo" size="1rem" ariaHidden="true"></app-icon>
                <span>{{ t('pos.cashier.refund_sale') }}</span>
              </button>
              <button class="cashier-more-item" [disabled]="!canCreditSale()" (click)="openMoreAction('credit')">
                <app-icon name="credit_card" size="1rem" ariaHidden="true"></app-icon>
                <span>{{ t('pos.cashier.credit_sale') }}</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      <!-- Enhanced Status Banners -->
      <div *ngIf="showSyncBanner()" class="pos-sync-banner animate-fadeInDown">
        <div class="flex items-center gap-3">
          <div class="flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
            <app-icon name="check_circle" size="1.25rem" color="green" ariaHidden="true"></app-icon>
          </div>
          <div>
            <div class="font-semibold">{{ t('pos.cashier.sync_complete') }}</div>
            <div class="text-sm opacity-90">{{ t('pos.cashier.sync_complete_subtitle') }}</div>
          </div>
        </div>
      </div>

      <div *ngIf="!network.online()" class="pos-banner-warning shadow-xl border-l-4 border-amber-500">
        <div class="flex items-center gap-3">
          <div class="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100">
            <app-icon name="warning" size="1.25rem" color="amber" ariaHidden="true"></app-icon>
          </div>
          <div class="flex-1">
            <div class="font-semibold">{{ t('pos.cashier.offline_mode') }}</div>
            <div class="text-sm opacity-90">{{ t('pos.cashier.offline_mode_subtitle') }}</div>
          </div>
        </div>
      </div>

    

      <!-- Main Content Grid -->
      <div class="pos-main-grid animate-slideUp max-w-full overflow-x-hidden">

        <!-- Products Section -->
        <section class="space-y-4 sm:space-y-6">
          <!-- Category-tabs above product grid -->
          <div class="mb-4">
            <pos-category-tabs
              [categories]="orderedCategories()"
              [selectedId]="selectedCategory()"
              (selectedIdChange)="selectCategory($event)"
              class="block w-full overflow-x-auto scrollbar-thin scrollbar-thumb-blue-200 scrollbar-track-blue-50"
              style="-webkit-overflow-scrolling: touch;"
            ></pos-category-tabs>
          </div>
          <div class="pos-product-surface">
            <div *ngIf="quickCategories().length" class="mb-4 flex flex-wrap gap-2">
              <button
                *ngFor="let category of quickCategories()"
                class="quick-category-chip"
                [ngClass]="selectedCategory() === category.id ? 'quick-category-chip-active' : 'quick-category-chip-idle'"
                (click)="selectCategory(category.id)"
              >
                {{ category.nameKm || category.nameEn }}
              </button>
            </div>
            <!-- Search Header -->
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-3">
                <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-green-600 text-white">
                  <app-icon name="search" size="1rem" color="white" ariaHidden="true"></app-icon>
                </div>
                <div>
                  <div class="pos-label text-xs font-bold">{{ t('pos.cashier.product_search_label') }}</div>
                  <div class="text-sm text-gray-600">{{ t('pos.cashier.product_search_hint') }}</div>
                </div>
              </div>
              <div *ngIf="productService.products().length > 0" class="product-counter-badge">
                <span class="text-sm font-bold">{{ productService.products().length }}</span>
                <span class="text-xs ml-1">{{ t('products.title') }}</span>
              </div>
            </div>

            <!-- Enhanced Search Input -->
            <div class="search-bar pos-search-shell mt-2">
              <div class="search-prefix" aria-hidden="true">
                <app-icon
                  name="search"
                  size="1.3rem"
                  color="#27695c"
                ></app-icon>
              </div>
              <input
                #searchInput
                type="text"
                class="pos-input pos-search-input text-lg rounded-2xl font-semibold"
                [placeholder]="t('pos.cashier.search_placeholder')"
                [(ngModel)]="query"
                (input)="loadProducts()"
                autofocus
                autocomplete="off"
              />
              <div class="search-actions">
                <button *ngIf="posLayout().showBarcode" class="search-icon-btn"
                        (click)="scanBarcode()"
                        title="Scan barcode"
                        type="button">
                  <app-icon name="photo_camera" size="1.25rem" ariaHidden="true"></app-icon>
                </button>
                <button *ngIf="query"
                        class="search-clear-btn"
                        (click)="clearSearch()"
                        title="Clear search"
                        type="button">
                  <app-icon name="close" size="1.25rem" ariaHidden="true"></app-icon>
                </button>
              </div>
            </div>

            <!-- Loading State -->
            <div *ngIf="productService.loading()" class="mt-8 flex flex-col items-center justify-center py-16 text-center">
              <div class="relative">
                <div class="pos-spinner"></div>
                <div class="absolute inset-0 rounded-full bg-gradient-to-r from-blue-400 to-indigo-500 opacity-20 animate-pulse"></div>
              </div>
              <div class="mt-4 text-lg font-semibold text-slate-700">{{ t('pos.cashier.loading_products') }}</div>
              <div class="text-sm text-slate-500">{{ t('pos.cashier.loading_products_km') }}</div>
              <div class="mt-4 flex gap-2">
                <button class="rounded-xl px-4 py-2 text-sm font-bold transition-all shadow-sm"
                        [ngClass]="mode() === 'TAKEAWAY' ? 'bg-orange-500 text-white shadow-lg' : 'border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50'"
                        (click)="setMode('TAKEAWAY')"><app-icon name="inventory" size="1rem" ariaHidden="true"></app-icon> {{ t('pos.cashier.mode_takeaway') }}</button>
              </div>
            </div>

            <!-- Product Grid: 5 items per row, refined modern design -->
            <div *ngIf="!productService.loading() && productService.products().length > 0"
                 class="mt-6 overflow-x-auto scrollbar-thin scrollbar-thumb-blue-200 scrollbar-track-blue-50">
              <div class="grid grid-cols-5 gap-x-8 gap-y-12 min-w-[1000px] px-6 py-4">
                <pos-product-card
                  *ngFor="let p of productService.products()"
                  [product]="p"
                  [currency]="getCurrency()"
                  (add)="openModifiers(p)"
                  class="h-56 w-full min-w-[200px] max-w-[240px] mx-auto flex flex-col justify-between p-2 m-2 transition-all "
                ></pos-product-card>
              </div>
            </div>
          </div>
        </section>

        <div class="space-y-2 sm:space-y-3">
          <div class="pos-side-surface" *ngIf="posLayout().showCustomerPanel">
            <div class="flex items-center gap-3 mb-4">
              <div class="pos-toolbar-icon">
                <app-icon name="person" size="1.25rem" ariaHidden="true"></app-icon>
              </div>
              <div>
                <div class="pos-label text-xs font-bold">{{ t('customers.title') }}</div>
                <div class="text-sm text-gray-600">{{ customers().length }} {{ t('pos.cashier.registered') }}</div>
              </div>
            </div>
            <!-- Customer Selection -->
            <div class="relative flex items-center gap-2 mb-3">
              <select class="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm shadow-sm placeholder:text-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:shadow-md transition-all flex-1"
                      [(ngModel)]="selectedCustomerId"
                      title="Select customer">
                <option [ngValue]="null">{{ t('pos.cashier.walk_in_customer') }}</option>
                <option *ngFor="let c of customers(); trackBy: trackByCustomerId" [ngValue]="c.id">{{ c.nameKm || c.nameEn }}</option>
              </select>
              <button class="pos-secondary-button min-h-[40px] px-3 customer-actions-trigger"
                      (click)="toggleCustomerActionsMenu()"
                      [title]="t('pos.cashier.customer_actions')">
                <app-icon name="more_vert" size="1rem" ariaHidden="true"></app-icon>
                {{ t('common.more_options') }}
              </button>
              <div *ngIf="customerActionsOpen()" class="cashier-more-menu cashier-more-menu-vertical customer-actions-menu">
                <button class="cashier-more-item" (click)="openCustomerAction('add')">
                  <app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ t('pos.cashier.add_customer') }}</span>
                </button>
                <button class="cashier-more-item" (click)="openCustomerAction('directory')">
                  <app-icon name="groups" size="1rem" ariaHidden="true"></app-icon>
                  <span>{{ t('pos.cashier.customer_directory') }}</span>
                </button>
              </div>
            </div>
            <div *ngIf="selectedCustomerId" class="mt-1.5 grid grid-cols-3 gap-2 text-[11px]">
              <div class="rounded-xl bg-blue-50 border border-blue-200 px-2 py-2 shadow-sm hover:shadow-md transition-all">
                <div class="text-[9px] uppercase text-blue-600 font-bold tracking-wide">{{ t('common.balance') }}</div>
                <div class="font-bold text-blue-800 text-sm">៛ {{ getCustomerCreditBalance().toFixed(2) }}</div>
              </div>
              <div class="rounded-xl bg-gray-50 border border-gray-200 px-2 py-2 shadow-sm hover:shadow-md transition-all">
                <div class="text-[9px] uppercase text-gray-600 font-bold tracking-wide">{{ t('common.limit') }}</div>
                <div class="font-bold text-gray-800 text-sm">
                  {{ getCustomerCreditLimit() > 0 ? ('៛ ' + getCustomerCreditLimit().toFixed(2)) : t('pos.cashier.no_limit') }}
                </div>
              </div>
              <div class="rounded-xl bg-green-50 border border-green-200 px-2 py-2 shadow-sm hover:shadow-md transition-all">
                <div class="text-[9px] uppercase text-green-600 font-bold tracking-wide">{{ t('common.available') }}</div>
                <div class="font-bold text-sm" [ngClass]="creditLimitExceeded() ? 'text-red-600' : 'text-green-700'">
                  {{ getAvailableCreditLabel() }}
                </div>
              </div>
            </div>
            <div *ngIf="selectedCustomerId && creditLimitExceeded()" class="mt-3 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2 text-[12px] font-bold text-red-700 shadow-sm">
              <app-icon name="warning" size="1rem" color="red" ariaHidden="true"></app-icon> Credit limit exceeded for this sale.
            </div>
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
            [payDisabledReason]="creditMode() && !selectedCustomerId ? 'Select a customer for credit sale' : ''"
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
        [stores]="stores()"
        [selectedStoreId]="selectedShiftStoreId()"
        (close)="showShiftModal.set(false)"
        (confirm)="openShift($event)"
      ></pos-shift-modal>

      <div *ngIf="showModifiers()" class="pos-modal">
        <div class="pos-modal-card max-w-xl">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">កែប្រែ</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedProduct()?.nameKm }}</div>
            </div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="showModifiers.set(false)">Close</button>
          </div>
          <div class="mt-4 grid gap-4">
            <div *ngIf="modifierGroups().length === 0" class="text-sm text-slate-500">No modifiers for this product.</div>
            <div *ngFor="let group of modifierGroups()">
              <div class="flex items-center justify-between">
                <div class="pos-label">{{ group.groupNameKm || group.groupNameEn }}</div>
                <div class="text-[10px] text-slate-400">
                  {{ group.multiSelect ? 'Multi' : 'Single' }}{{ group.required ? ' • Required' : '' }}
                </div>
              </div>
              <div class="mt-2 flex flex-wrap gap-2">
                <button
                  *ngFor="let option of group.options"
                  class="pos-secondary-button"
                  [class.bg-brand-600]="isOptionSelected(group.groupId, option.id)"
                  [class.text-white]="isOptionSelected(group.groupId, option.id)"
                  (click)="toggleOption(group, option)"
                >
                  {{ option.nameKm || option.nameEn }}
                  <span *ngIf="option.priceDelta" class="ml-1 text-[10px]">+៛ {{ option.priceDelta }}</span>
                </button>
              </div>
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="showModifiers.set(false)">Cancel</button>
            <button class="pos-button" (click)="confirmModifiers()" [disabled]="!canConfirmModifiers()">Add to Cart</button>
          </div>
        </div>
      </div>

      <div *ngIf="showHold()" class="pos-modal">
        <div class="pos-modal-card max-w-2xl hold-modal-card">
          <div class="flex items-center justify-between">
            <div class="text-lg font-semibold text-slate-900">Hold Bills</div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="showHold.set(false)">Close</button>
          </div>
          <div class="mt-4 pos-list">
            <div *ngFor="let h of orderService.heldOrders()" class="pos-list-item">
              <div>
                <div class="font-semibold text-slate-900">{{ h.code }} • {{ formatMoney(h.total) }}</div>
                <div class="text-xs text-slate-500">{{ h.createdAt }}</div>
              </div>
              <button class="pos-secondary-button min-h-[40px] px-3" (click)="resumeHeld(h.id)">Resume</button>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="showTableSelector()" class="pos-modal">
        <app-table-selector-modal
          [selectedTable]="getSelectedTableObject()"
          (tableSelected)="onTableSelected($event)"
          (close)="showTableSelector.set(false)">
        </app-table-selector-modal>
      </div>

      <div *ngIf="showDiscountModal()" class="pos-modal">
        <div class="pos-modal-card max-w-md discount-modal-card">
          <div class="flex items-center justify-between">
            <div class="text-lg font-semibold text-slate-900">Discount</div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="showDiscountModal.set(false)">Close</button>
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

      <div *ngIf="showOrderNoteModal()" class="pos-modal">
        <div class="pos-modal-card max-w-md order-note-modal-card">
          <div class="flex items-center justify-between">
            <div class="text-lg font-semibold text-slate-900">Order Note</div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="showOrderNoteModal.set(false)">Close</button>
          </div>
          <div class="mt-4">
            <label class="pos-label">Note</label>
            <input class="pos-input" [(ngModel)]="orderNote" />
          </div>
          <div class="mt-4">
            <button class="pos-button w-full" (click)="showOrderNoteModal.set(false)">Save</button>
          </div>
        </div>
      </div>

      <div *ngIf="showCustomerModal()" class="pos-modal">
        <div class="pos-modal-card max-w-md customer-modal-card">
          <div class="flex items-center justify-between">
            <div class="text-lg font-semibold text-slate-900">Add Customer</div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="showCustomerModal.set(false)">Close</button>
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

      <div *ngIf="showRefundEntryModal()" class="pos-modal" (click)="closeRefundEntryModal()">
        <div class="pos-modal-card max-w-2xl refund-entry-modal-card" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">Refund Sale</div>
              <div class="text-lg font-semibold text-slate-900">Process a return from POS</div>
            </div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="closeRefundEntryModal()">Close</button>
          </div>
          <div class="mt-4 grid gap-3">
            <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
              <label class="pos-label">Sale ID</label>
              <div class="mt-2 flex gap-2">
                <input class="pos-input flex-1" placeholder="Enter sale ID" [(ngModel)]="refundLookupId" />
                <button class="pos-secondary-button" (click)="loadRefundSale()">Load</button>
              </div>
              <div class="mt-2 text-[11px] text-slate-500">Use the sale number from the receipt or transaction history.</div>
            </div>

            <div *ngIf="recentRefundSales().length || refundSalesLoading()" class="rounded-lg border border-slate-200 bg-white px-3 py-3">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="text-sm font-semibold text-slate-900">Recent sales</div>
                  <div class="text-xs text-slate-500">Tap a recent paid sale to load it for refund or receipt actions.</div>
                </div>
                <button class="pos-secondary-button" [disabled]="refundSalesLoading()" (click)="loadRecentRefundSales()">
                  <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
                </button>
              </div>
              <div class="mt-3">
                <input
                  class="pos-input"
                  placeholder="Search by sale ID, invoice, or customer"
                  [ngModel]="refundSalesQuery()"
                  (ngModelChange)="setRefundSalesQuery($event)"
                />
              </div>
              <div *ngIf="refundSalesLoading()" class="mt-2 text-xs text-slate-500">
                Searching sales...
              </div>
              <div class="mt-3 flex flex-wrap gap-2">
                <button
                  class="pos-secondary-button"
                  [class.bg-brand-600]="refundSalesDateFilter() === 'recent'"
                  [class.text-white]="refundSalesDateFilter() === 'recent'"
                  (click)="setRefundSalesDateFilter('recent')"
                >
                  Recent
                </button>
                <button
                  class="pos-secondary-button"
                  [class.bg-brand-600]="refundSalesDateFilter() === 'today'"
                  [class.text-white]="refundSalesDateFilter() === 'today'"
                  (click)="setRefundSalesDateFilter('today')"
                >
                  Today
                </button>
                <button
                  class="pos-secondary-button"
                  [class.bg-brand-600]="refundSalesStatusFilter() === 'ALL'"
                  [class.text-white]="refundSalesStatusFilter() === 'ALL'"
                  (click)="setRefundSalesStatusFilter('ALL')"
                >
                  All statuses
                </button>
                <button
                  class="pos-secondary-button"
                  [class.bg-brand-600]="refundSalesStatusFilter() === 'PAID'"
                  [class.text-white]="refundSalesStatusFilter() === 'PAID'"
                  (click)="setRefundSalesStatusFilter('PAID')"
                >
                  Paid
                </button>
                <button
                  class="pos-secondary-button"
                  [class.bg-brand-600]="refundSalesStatusFilter() === 'PARTIALLY_REFUNDED'"
                  [class.text-white]="refundSalesStatusFilter() === 'PARTIALLY_REFUNDED'"
                  (click)="setRefundSalesStatusFilter('PARTIALLY_REFUNDED')"
                >
                  Partial refunds
                </button>
                <button
                  class="pos-secondary-button"
                  [class.bg-brand-600]="refundSalesStatusFilter() === 'REFUNDED'"
                  [class.text-white]="refundSalesStatusFilter() === 'REFUNDED'"
                  (click)="setRefundSalesStatusFilter('REFUNDED')"
                >
                  Refunded
                </button>
              </div>
              <div class="mt-3 grid gap-2">
                <button
                  *ngFor="let sale of filteredRecentRefundSales()"
                  class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                  (click)="selectRecentRefundSale(sale)"
                >
                  <div>
                    <div class="font-semibold text-slate-900">Sale #{{ sale.id }}</div>
                    <div class="text-xs text-slate-500">{{ sale.customerName || 'Walk-in Customer' }} • {{ sale.createdAt | date:'short' }}</div>
                  </div>
                  <div class="text-right">
                    <div class="text-xs text-slate-400">{{ sale.status }}</div>
                    <div class="font-semibold text-slate-900">៛ {{ formatMoney(sale.paidAmount || sale.grandTotal) }}</div>
                  </div>
                </button>
              </div>
              <div *ngIf="!refundSalesLoading() && !filteredRecentRefundSales().length" class="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
                No recent sales match your search.
              </div>
            </div>

            <div *ngIf="refundPreviewLoading()" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
              Loading refundable lines...
            </div>

            <div *ngIf="refundPreviewSaleId() && !refundPreviewLoading() && refundLines().length === 0" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
              No refundable sale lines were found for this sale.
            </div>

            <div *ngIf="refundPreviewSaleId()" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div class="text-sm font-semibold text-slate-900">Receipt actions</div>
                  <div class="text-xs text-slate-500">Re-open, print, or resend the receipt for this sale.</div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button class="pos-secondary-button" (click)="viewRefundReceipt(false)">
                    <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon> View Receipt
                  </button>
                  <button class="pos-secondary-button" (click)="viewRefundReceipt(true)">
                    <app-icon name="print" size="1rem" ariaHidden="true"></app-icon> Print Receipt
                  </button>
                </div>
              </div>
              <div class="mt-3 flex flex-col gap-2 md:flex-row">
                <input class="pos-input flex-1" placeholder="customer@example.com" [(ngModel)]="refundReceiptEmail" />
                <button class="pos-secondary-button" (click)="emailRefundReceipt()" [disabled]="!refundReceiptEmail.trim()">
                  <app-icon name="mail" size="1rem" ariaHidden="true"></app-icon> Email Receipt
                </button>
              </div>
            </div>

            <div *ngIf="refundLines().length" class="space-y-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                Select return quantities for a standard cashier refund. Manual amount refunds require manager approval.
              </div>
              <div *ngFor="let line of refundLines(); let i = index" class="rounded-xl border border-slate-200 bg-white px-3 py-3">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="font-semibold text-slate-900">{{ line.name }}</div>
                    <div class="text-xs text-slate-500">Sold: {{ line.soldQty }} • Refunded: {{ line.refundedQty }} • Available: {{ line.refundableQty }}</div>
                    <div class="text-xs text-slate-400">៛ {{ formatMoney(line.unitPrice) }} each</div>
                  </div>
                  <div class="w-28">
                    <label class="pos-label">Return Qty</label>
                    <input
                      class="pos-input"
                      type="number"
                      min="0"
                      [max]="line.refundableQty"
                      step="0.01"
                      [ngModel]="line.selectedQty"
                      (ngModelChange)="updateRefundLineQty(i, $event)"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div *ngIf="refundPreviewSaleId()" class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">Amount (KHR)</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="0"
                  [ngModel]="refundForm().amount"
                  (ngModelChange)="updateRefund('amount', $event)"
                  [readonly]="selectedRefundLines().length > 0"
                />
                <div class="mt-1 text-[11px] text-slate-400" *ngIf="selectedRefundLines().length > 0">Calculated from selected lines.</div>
              </div>
              <div>
                <label class="pos-label">Method</label>
                <select class="pos-input" [ngModel]="refundForm().method" (ngModelChange)="updateRefund('method', $event)">
                  <option [ngValue]="'CASH'">Cash</option>
                  <option [ngValue]="'KHQR'">KHQR</option>
                  <option [ngValue]="'ABA'">ABA</option>
                  <option [ngValue]="'WING'">Wing</option>
                  <option [ngValue]="'CARD'">Card</option>
                  <option [ngValue]="'BANK_TRANSFER'">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div *ngIf="refundPreviewSaleId()">
              <label class="pos-label">Reason</label>
              <textarea class="pos-input min-h-[80px]" [ngModel]="refundForm().reason" (ngModelChange)="updateRefund('reason', $event)" placeholder="Reason for refund"></textarea>
            </div>

            <div *ngIf="refundPreviewSaleId() && refundRequiresApproval()" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              This refund requires manager approval before it can be posted.
            </div>
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="closeRefundEntryModal()">Cancel</button>
            <button class="pos-button" (click)="submitRefundFromPos()" [disabled]="refundLoading()">Refund</button>
          </div>
        </div>
      </div>

      <pos-manager-approval-modal
        [open]="showRefundApprovalModal()"
        title="Manager Approval Required"
        subtitle="This refund from POS requires manager approval."
        confirmLabel="Approve Refund"
        noteLabel="Approval Reason"
        notePlaceholder="Reason for approving this refund..."
        [showVarianceSummary]="false"
        (cancel)="closeRefundApprovalModal()"
        (confirm)="submitApprovedPosRefund($event)"
      ></pos-manager-approval-modal>

      <div *ngIf="orderService.offlineQueue().length" class="pos-panel">
        <div class="pos-label">Offline Queue</div>
        <div class="pos-subtitle">Waiting to sync when online.</div>
        <div class="mt-3 pos-list">
          <div *ngFor="let q of orderService.offlineQueue()" class="pos-list-item">
            <div class="text-xs text-slate-500">
              {{ q.createdAt }}
              <span class="ml-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                    [ngClass]="q.status === 'failed' ? 'border-rose-200 bg-rose-50 text-rose-700' : q.status === 'syncing' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-600'">
                {{ q.status || 'queued' }}
              </span>
            </div>
            <div class="flex items-center gap-2">
              <div class="text-[10px] text-slate-400" *ngIf="q.attempts">Attempts: {{ q.attempts }}</div>
              <div class="text-[10px] text-slate-400" *ngIf="q.nextRetryAt">Next: {{ q.nextRetryAt }}</div>
              <button class="pos-secondary-button min-h-[40px] px-3"
                      [disabled]="q.status === 'syncing'"
                      (click)="retryQueue(q)">Retry</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class PosPageComponent {
  private lastFocusedBeforeModal: HTMLElement | null = null;
  private previousModalSelector: string | null = null;

  private readonly modalFocusEffect = effect(() => {
    const activeModalSelector = this.getActiveModalSelector();

    if (activeModalSelector && this.previousModalSelector !== activeModalSelector) {
      if (!this.previousModalSelector) {
        this.lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      this.previousModalSelector = activeModalSelector;
      setTimeout(() => this.focusFirstElementInContainer(activeModalSelector));
      return;
    }

    if (!activeModalSelector && this.previousModalSelector) {
      const trigger = this.lastFocusedBeforeModal;
      this.previousModalSelector = null;
      this.lastFocusedBeforeModal = null;
      setTimeout(() => trigger?.focus());
    }
  });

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
  saleService = inject(SaleService);
  shiftService = inject(ShiftService);
  network = inject(NetworkService);
  toast = inject(ToastService);
  search = inject(SearchService);
  tableService = inject(TableService);
  api = inject(ApiService);
  layout = inject(LayoutService);
  route = inject(ActivatedRoute);
  router = inject(Router);
  keyboard = inject(KeyboardShortcutService);
  customerDisplay = inject(CustomerDisplayService);
  i18n = inject(I18nService);
  authSignal = authSignal;
  sidebarState = inject(SidebarStateService);
  settingsData = inject(SettingsDataService);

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
  showRefundEntryModal = signal(false);
  showRefundApprovalModal = signal(false);
  creditMode = signal(false);
  orderNote = '';
  discountValue = 0;
  customers = signal<any[]>([]);
  selectedCustomerId: number | null = null;
  private pendingCustomerId: number | null = null;
  customerForm: any = { nameKm: '', nameEn: '', phone: '', type: 'INDIVIDUAL', creditLimit: 0 };
  invoiceSettings = signal<any>({ defaultInvoiceFormat: 'STANDARD', defaultReceiptFormat: 'THERMAL' });
  posLayout = signal<TerminalMenuProfile>({
    preset: 'LOYVERSE_RESTAURANT',
    defaultMode: 'DINE_IN',
    defaultCashierSection: 'sale',
    enabledCashierSections: ['sale', 'orders', 'customers', 'payment', 'tables', 'more'],
    showBarcode: true,
    showCustomerPanel: true,
    showHeldSales: true,
    showTables: true,
    showDeliveryOrders: true,
    showReceivables: true,
    showProductionInAdmin: true,
    menuSections: [],
    quickActions: [],
    categoryPresentation: []
  });
  businessSettings = signal<any>({ currency: 'KHR' });
  stores = signal<any[]>([]);
  selectedShiftStoreId = signal<number | null>(null);
  refundLookupId = '';
  refundReceiptEmail = '';
  refundPreviewSaleId = signal<number | null>(null);
  recentRefundSales = signal<any[]>([]);
  refundSalesQuery = signal('');
  refundSalesDateFilter = signal<'recent' | 'today'>('recent');
  refundSalesStatusFilter = signal<'ALL' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED'>('ALL');
  private refundSalesSearchTimer: ReturnType<typeof setTimeout> | null = null;
  refundSalesLoading = signal(false);
  refundPreviewLoading = signal(false);
  refundLoading = signal(false);
  refundForm = signal({ saleId: 0, amount: 0, maxAmount: 0, method: 'CASH', reason: '' });
  refundLines = signal<RefundLineForm[]>([]);
  pendingRefundRequest = signal<any | null>(null);

  moreActionsOpen = signal(false);
  customerActionsOpen = signal(false);
  activeTopSection = signal('sale');

  cashierSections = computed(() =>
    this.posLayout().menuSections
      .filter(section => section.enabled)
      .filter(section => this.sectionVisible(section))
      .sort((a, b) => a.order - b.order)
  );

  cashierQuickActions = computed(() =>
    this.posLayout().quickActions
      .filter(action => action.enabled && this.quickActionVisible(action))
      .sort((a, b) => a.order - b.order)
  );

  orderedCategories = computed(() => {
    const categories = this.productService.categories();
    const presentation = new Map(this.posLayout().categoryPresentation.map(item => [item.categoryId, item]));
    return [...categories]
      .filter(category => {
        const config = presentation.get(category.id);
        if (!config) return true;
        return this.isRestaurantMode() ? config.visibleInRestaurant : config.visibleInRetail;
      })
      .sort((left, right) => {
        const leftConfig = presentation.get(left.id);
        const rightConfig = presentation.get(right.id);
        const leftOrder = leftConfig?.displayOrder ?? Number.MAX_SAFE_INTEGER;
        const rightOrder = rightConfig?.displayOrder ?? Number.MAX_SAFE_INTEGER;
        if (leftOrder !== rightOrder) return leftOrder - rightOrder;
        if ((leftConfig?.favorite ? 1 : 0) !== (rightConfig?.favorite ? 1 : 0)) {
          return (rightConfig?.favorite ? 1 : 0) - (leftConfig?.favorite ? 1 : 0);
        }
        return (left.nameEn || '').localeCompare(right.nameEn || '');
      });
  });

  quickCategories = computed(() =>
    this.orderedCategories().filter(category => {
      const config = this.posLayout().categoryPresentation.find(item => item.categoryId === category.id);
      return !!config?.visibleOnQuickBar || !!config?.favorite;
    }).slice(0, 6)
  );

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
    this.loadPosLayout();
    this.loadStores();
    this.tableService.loadActiveTables();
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

    effect(() => {
      const count = this.orderService.lastSyncSuccessCount();
      if (count > 0) {
        this.toast.success(`Synced ${count} offline sale${count > 1 ? 's' : ''}`);
        this.showSyncBanner.set(true);
        setTimeout(() => this.showSyncBanner.set(false), 3000);
        this.orderService.resetSyncSuccess();
      }
    }, { allowSignalWrites: true });

    effect(() => {
      const items = this.orderService.cartItems();
      const subtotal = this.orderService.subtotal();
      const discount = this.orderService.invoiceDiscount();
      const tax = this.orderService.taxAmount();
      const total = this.orderService.total();
      this.customerDisplay.update(this.customerDisplay.fromCart(items, subtotal, discount, tax, total));
    }, { allowSignalWrites: true });

    // Set default table when tables are loaded
    effect(() => {
      const tables = this.tableService.activeTables();
      if (tables.length > 0 && !this.selectedTable() && this.mode() === 'DINE_IN') {
        this.selectedTable.set(tables[0].tableNumber);
      }
    }, { allowSignalWrites: true });

    effect(() => {
      const currentShift = this.shiftService.currentShift();
      if (currentShift?.storeId) {
        this.selectedShiftStoreId.set(currentShift.storeId);
      }
    }, { allowSignalWrites: true });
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
      next: (groups) => {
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
      }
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
    return groups.every(group => !group.required || (selection[group.groupId] && selection[group.groupId].length > 0));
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
          priceDelta: Number(option.priceDelta || 0)
        });
      });
    });
    const totalDelta = items.reduce((sum, item) => sum + (item.priceDelta || 0), 0);
    const summary = items.map(item => `${item.groupName}: ${item.optionName}`).join(' • ');
    const modifiers: ModifierSelection = {
      selections: items,
      totalDelta,
      summary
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
    if (!this.ensureShiftOpen('collect payment')) {
      return;
    }
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is empty');
      return;
    }
    this.showPayment.set(true);
  }

  confirmPayment(payload: any, print = false) {
    const payments = Array.isArray(payload) ? payload : payload?.payments ?? [];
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
          if (shouldEmail && customerEmail) {
            this.sendEmailReceipt(saleId, customerEmail);
          }
          if (print) {
            const thermal = this.getReceiptFormat() === 'THERMAL';
            this.openBrowserInvoice(saleId, thermal, true);
          }
          this.orderService.clearCart();
          this.showPayment.set(false);
          this.lastDraftSaleId = null;
          this.toast.success(print ? 'Payment completed. Opening print preview...' : 'Payment completed successfully!');
        },
        error: () => {
          this.orderService.enqueueOffline({ saleId, payments }, 'pay');
          this.orderService.clearCart();
          this.showPayment.set(false);
          this.lastDraftSaleId = null;
          this.toast.warning('Payment queued for sync');
        }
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
      }
    });
  }

  private sendEmailReceipt(saleId: number, email: string, customerNameOverride?: string) {
    const customer = this.customers().find(c => c.id === this.selectedCustomerId);
    const customerName = customerNameOverride || customer?.nameKm || customer?.nameEn || 'Customer';
    const thermal = this.getReceiptFormat() === 'THERMAL';
    this.api.post(`/api/pos/sales/${saleId}/email-receipt`, {
      email,
      customerName,
      thermal
    }).subscribe({
      next: () => this.toast.success('Receipt sent by email'),
      error: () => this.toast.error('Failed to send receipt email')
    });
  }

  private handleShortcut(action: string) {
    switch (action) {
      case 'mode-dinein':
        this.setMode('DINE_IN');
        break;
      case 'mode-takeaway':
        this.setMode('TAKEAWAY');
        break;
      case 'mode-delivery':
        this.setMode('DELIVERY');
        break;
      case 'pay-now':
        this.openPayment();
        break;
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
    if (!this.ensureShiftOpen('print bill')) {
      return;
    }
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
        this.openBrowserInvoice(sale.id, thermal, false);
        this.toast.success('Bill generated. You can collect payment now.');
      },
      error: () => this.toast.error('Failed to generate bill')
    });
  }

  private openBrowserInvoice(saleId: number, thermal: boolean, autoPrint: boolean) {
    const params = new URLSearchParams();
    if (thermal) {
      params.set('thermal', 'true');
    }
    if (autoPrint) {
      params.set('autoprint', 'true');
    }

    const url = `/invoice/${saleId}${params.toString() ? `?${params.toString()}` : ''}`;
    const popup = window.open(url, '_blank');
    if (!popup) {
      this.toast.error('Popup blocked. Allow popups to print receipts.');
    }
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
    const tableId = this.mode() === 'DINE_IN' && this.selectedTable() 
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
        modifierData: i.modifiers ? JSON.stringify(i.modifiers) : null
      }))
    };
  }

  holdOrder() {
    if (!this.ensureShiftOpen('hold order')) {
      return;
    }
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
          }
        });
      }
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
      next: (sale) => {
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
      error: (err) => {
        const message = err?.error?.message || 'Failed to resume held order';
        this.toast.error(message);
      }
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
      return this.t('pos.cashier.unlimited');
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
    return !!this.selectedCustomerId
      && this.orderService.cartItems().length > 0
      && this.network.online()
      && !this.creditLimitExceeded()
      && Number(this.orderService.total()) > 0;
  }

  creditSaleTooltip(): string {
    if (!this.selectedCustomerId) return this.t('pos.cashier.credit_tooltip_select_customer');
    if (!this.orderService.cartItems().length) return this.t('pos.cashier.credit_tooltip_add_items');
    if (!this.network.online()) return this.t('pos.cashier.credit_tooltip_online_only');
    if (this.creditLimitExceeded()) return this.t('pos.cashier.credit_tooltip_limit_exceeded');
    return this.t('pos.cashier.credit_tooltip_save');
  }

  creditSale() {
    if (!this.ensureShiftOpen('save credit sale')) {
      return;
    }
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
          this.orderService.clearCart();
          this.lastDraftSaleId = null;
          this.loadCustomers();
          this.toast.success('Sale saved on customer credit');
        },
        error: (err) => {
          const message = err?.error?.message || 'Failed to save credit sale';
          this.toast.error(message);
        }
      });
    };

    if (this.lastDraftSaleId) {
      finalizeCredit(this.lastDraftSaleId);
      return;
    }

    this.orderService.createSaleDraft(this.selectedCustomerId, this.getCombinedNote()).subscribe({
      next: sale => finalizeCredit(sale.id),
      error: () => this.toast.error('Failed to create sale draft for credit')
    });
  }

  openRefundEntryModal() {
    if (!this.ensureShiftOpen('process refund')) {
      return;
    }
    this.refundLookupId = '';
    this.refundReceiptEmail = '';
    this.refundSalesQuery.set('');
    this.refundSalesDateFilter.set('recent');
    this.refundSalesStatusFilter.set('ALL');
    this.refundPreviewSaleId.set(null);
    this.refundLines.set([]);
    this.pendingRefundRequest.set(null);
    this.showRefundApprovalModal.set(false);
    this.refundForm.set({ saleId: 0, amount: 0, maxAmount: 0, method: 'CASH', reason: '' });
    this.showRefundEntryModal.set(true);
    this.loadRecentRefundSales();
  }

  closeRefundEntryModal() {
    this.clearRefundSalesSearchTimer();
    this.showRefundEntryModal.set(false);
    this.showRefundApprovalModal.set(false);
    this.refundPreviewLoading.set(false);
    this.refundPreviewSaleId.set(null);
    this.refundReceiptEmail = '';
    this.refundSalesQuery.set('');
    this.refundSalesDateFilter.set('recent');
    this.refundSalesStatusFilter.set('ALL');
    this.refundSalesLoading.set(false);
    this.recentRefundSales.set([]);
    this.refundLines.set([]);
    this.pendingRefundRequest.set(null);
  }

  loadRefundSale() {
    if (!this.ensureShiftOpen('process refund')) {
      return;
    }
    const saleId = Number(this.refundLookupId);
    if (!Number.isFinite(saleId) || saleId <= 0) {
      this.toast.error('Enter a valid sale ID');
      return;
    }
    this.refundPreviewLoading.set(true);
    this.refundPreviewSaleId.set(saleId);
    this.refundLines.set([]);
    this.api.get<any>(`/api/pos/sales/${saleId}/receipt`).subscribe({
      next: (receipt) => {
        const maxAmount = Number(receipt?.paidAmount ?? receipt?.grandTotal ?? receipt?.total ?? 0);
        this.refundReceiptEmail = String(receipt?.customerEmail || '').trim();
        this.refundForm.set({
          saleId,
          amount: maxAmount,
          maxAmount,
          method: 'CASH',
          reason: ''
        });
        const lines = (receipt?.lines || [])
          .map((line: any) => {
            const soldQty = Number(line.qty || 0);
            const refundedQty = Number(line.refundedQty || 0);
            const refundableQty = Math.max(0, soldQty - refundedQty);
            const lineTotal = Number(line.lineTotal);
            const unitPrice = Number(line.unitPrice || 0);
            const effectiveUnitPrice = soldQty > 0 && Number.isFinite(lineTotal) && lineTotal > 0
              ? Number((lineTotal / soldQty).toFixed(2))
              : unitPrice;
            return {
              saleLineId: Number(line.saleLineId || 0),
              name: line.nameKm || line.nameEn || 'Item',
              soldQty,
              refundedQty,
              refundableQty,
              unitPrice: effectiveUnitPrice,
              selectedQty: 0
            } satisfies RefundLineForm;
          })
          .filter((line: RefundLineForm) => line.saleLineId > 0 && line.refundableQty > 0);
        this.refundLines.set(lines);
      },
      error: (err) => {
        this.refundPreviewSaleId.set(null);
        this.toast.error(err.error?.message || 'Failed to load refundable sale');
      },
      complete: () => this.refundPreviewLoading.set(false)
    });
  }

  loadRecentRefundSales() {
    this.clearRefundSalesSearchTimer();
    this.refundSalesLoading.set(true);
    const filters: { status?: string; dateFrom?: string; dateTo?: string; query?: string } = {};
    if (this.refundSalesStatusFilter() !== 'ALL') {
      filters.status = this.refundSalesStatusFilter();
    }
    const query = this.refundSalesQuery().trim();
    if (query) {
      filters.query = query;
    }
    if (this.refundSalesDateFilter() === 'today') {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      filters.dateFrom = start.toISOString();
      filters.dateTo = end.toISOString();
    }
    this.saleService.searchSales(filters).subscribe({
      next: (response: any) => {
        const content = Array.isArray(response) ? response : response?.content || [];
        const sales = (content || [])
          .filter((sale: any) =>
            ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(String(sale.status || '').toUpperCase())
          )
          .slice(0, 25);
        this.recentRefundSales.set(sales);
      },
      error: () => {
        this.recentRefundSales.set([]);
      },
      complete: () => {
        this.refundSalesLoading.set(false);
      }
    });
  }

  setRefundSalesQuery(value: string) {
    this.refundSalesQuery.set(value);
    this.scheduleRefundSalesSearch();
  }

  setRefundSalesDateFilter(value: 'recent' | 'today') {
    this.refundSalesDateFilter.set(value);
    this.loadRecentRefundSales();
  }

  setRefundSalesStatusFilter(value: 'ALL' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED') {
    this.refundSalesStatusFilter.set(value);
    this.loadRecentRefundSales();
  }

  private scheduleRefundSalesSearch() {
    this.clearRefundSalesSearchTimer();
    this.refundSalesSearchTimer = setTimeout(() => {
      this.refundSalesSearchTimer = null;
      this.loadRecentRefundSales();
    }, 250);
  }

  private clearRefundSalesSearchTimer() {
    if (this.refundSalesSearchTimer) {
      clearTimeout(this.refundSalesSearchTimer);
      this.refundSalesSearchTimer = null;
    }
  }

  selectRecentRefundSale(sale: any) {
    this.refundLookupId = String(sale?.id || '');
    this.loadRefundSale();
  }

  filteredRecentRefundSales() {
    return this.recentRefundSales();
  }

  viewRefundReceipt(autoPrint: boolean) {
    const saleId = this.refundPreviewSaleId();
    if (!saleId) {
      this.toast.error('Load a sale first');
      return;
    }
    const thermal = this.getReceiptFormat() === 'THERMAL';
    this.openBrowserInvoice(saleId, thermal, autoPrint);
  }

  emailRefundReceipt() {
    const saleId = this.refundPreviewSaleId();
    const email = this.refundReceiptEmail.trim();
    if (!saleId) {
      this.toast.error('Load a sale first');
      return;
    }
    if (!email) {
      this.toast.error('Enter an email address');
      return;
    }
    this.sendEmailReceipt(saleId, email, 'Customer');
  }

  updateRefund(field: 'amount' | 'method' | 'reason', value: any) {
    this.refundForm.set({ ...this.refundForm(), [field]: value });
  }

  updateRefundLineQty(index: number, value: any) {
    const lines = [...this.refundLines()];
    const current = lines[index];
    if (!current) return;
    const numeric = Number(value);
    current.selectedQty = Number.isFinite(numeric)
      ? Math.min(Math.max(0, numeric), current.refundableQty)
      : 0;
    this.refundLines.set(lines);
    const calculatedAmount = lines.reduce((sum, line) => sum + (line.selectedQty * line.unitPrice), 0);
    this.refundForm.set({ ...this.refundForm(), amount: Number(calculatedAmount.toFixed(2)) });
  }

  selectedRefundLines() {
    return this.refundLines()
      .filter(line => line.selectedQty > 0)
      .map(line => ({
        saleLineId: line.saleLineId,
        quantity: Number(line.selectedQty)
      }));
  }

  refundRequiresApproval() {
    const payload = this.refundForm();
    const amount = Number(payload.amount || 0);
    const maxAmount = Number(payload.maxAmount || 0);
    const selectedLines = this.selectedRefundLines();
    return selectedLines.length === 0
      || String(payload.method || '').toUpperCase() !== 'CASH'
      || amount >= maxAmount
      || amount >= 50;
  }

  submitRefundFromPos() {
    if (!this.ensureShiftOpen('process refund')) {
      return;
    }
    const payload = this.refundForm();
    if (!payload.saleId) {
      this.toast.error('Load a sale before refunding');
      return;
    }
    if (!payload.amount || Number(payload.amount) <= 0) {
      this.toast.error('Enter refund amount');
      return;
    }
    if (!payload.reason?.trim()) {
      this.toast.error('Refund reason is required');
      return;
    }
    if (Number(payload.amount) > Number(payload.maxAmount || 0)) {
      this.toast.error('Refund exceeds paid amount');
      return;
    }
    const requestBody: any = {
      amount: Number(payload.amount),
      method: payload.method,
      reason: payload.reason
    };
    const selectedLines = this.selectedRefundLines();
    if (selectedLines.length > 0) {
      requestBody.lines = selectedLines;
    }
    if (this.refundRequiresApproval()) {
      this.pendingRefundRequest.set(requestBody);
      this.showRefundApprovalModal.set(true);
      return;
    }
    this.postPosRefund(requestBody);
  }

  submitApprovedPosRefund(approval: { email: string; password: string; note: string }) {
    const requestBody = this.pendingRefundRequest();
    if (!requestBody) {
      this.toast.error('Refund request expired');
      return;
    }
    this.showRefundApprovalModal.set(false);
    this.postPosRefund({
      ...requestBody,
      managerEmail: approval.email,
      managerPassword: approval.password,
      approvalReason: approval.note,
      forceApproval: true
    });
  }

  closeRefundApprovalModal() {
    this.showRefundApprovalModal.set(false);
    this.pendingRefundRequest.set(null);
  }

  private postPosRefund(requestBody: any) {
    const saleId = this.refundForm().saleId;
    this.refundLoading.set(true);
    this.api.post(`/api/pos/sales/${saleId}/refund`, requestBody).subscribe({
      next: () => {
        this.toast.success('Refund processed');
        this.closeRefundEntryModal();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to process refund'),
      complete: () => this.refundLoading.set(false)
    });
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

  openShift(payload: { openingCash: number; storeId: number | null }) {
    if (!payload.storeId) {
      this.toast.error('Select a store before opening shift');
      return;
    }
    this.shiftService.openShift(payload.openingCash, payload.storeId).subscribe({
      next: shift => {
        this.shiftService.currentShift.set(shift as any);
        this.selectedShiftStoreId.set(shift?.storeId ?? payload.storeId);
        this.showShiftModal.set(false);
        this.toast.success('Shift opened successfully');
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to open shift');
      }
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
      next: (res) => {
        if (res) this.invoiceSettings.set(res);
      }
    });
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: (res) => {
        if (res) this.businessSettings.set(res);
      }
    });
  }

  loadPosLayout() {
    this.settingsData.getPosLayout().subscribe({
      next: (layout) => {
        this.posLayout.set(layout);
        this.mode.set(layout.defaultMode || 'DINE_IN');
        this.activeTopSection.set(layout.defaultCashierSection || 'sale');
      }
    });
    this.settingsData.getOpenTicketSettings().subscribe({
      next: (settings) => {
        this.posLayout.update((layout) => ({
          ...layout,
          showHeldSales: settings.enableOpenTickets,
          showTables: settings.enableTables
        }));
      }
    });
  }

  loadStores() {
    this.api.get<any[]>('/api/stores').subscribe({
      next: (res) => {
        const stores = res || [];
        this.stores.set(stores);
        if (!this.selectedShiftStoreId()) {
          const currentStoreId = this.shiftService.currentShift()?.storeId ?? null;
          const nextStoreId = currentStoreId ?? (stores.length === 1 ? stores[0].id : null);
          this.selectedShiftStoreId.set(nextStoreId);
        }
      },
      error: () => {
        this.stores.set([]);
      }
    });
  }

  private ensureShiftOpen(actionLabel: string) {
    if (this.shiftService.currentShift()) {
      return true;
    }
    this.toast.warning(`Open a shift before you ${actionLabel}`);
    this.showShiftModal.set(true);
    return false;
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
        this.customerForm = { nameKm: '', nameEn: '', phone: '', type: 'INDIVIDUAL', creditLimit: 0 };
        this.showCustomerModal.set(false);
        this.loadCustomers();
        this.toast.success('Customer added successfully');
      },
      error: () => {
        this.toast.error('Failed to add customer');
      }
    });
  }

  // Keyboard shortcuts
  handleEnter(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (this.orderService.cartItems().length > 0 && !this.showPayment()) {
      this.openPayment();
    }
  }

  handleEscape() {
    if (this.showPayment()) this.showPayment.set(false);
    else if (this.moreActionsOpen()) this.moreActionsOpen.set(false);
    else if (this.customerActionsOpen()) this.customerActionsOpen.set(false);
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

  isRestaurantMode() {
    return this.mode() === 'DINE_IN';
  }

  sectionVisible(section: PosMenuSection) {
    if (section.id === 'tables') return this.posLayout().showTables && this.isRestaurantMode();
    if (section.id === 'orders') return this.posLayout().showHeldSales;
    return true;
  }

  quickActionVisible(action: PosQuickAction) {
    return this.isRestaurantMode() ? action.visibleInRestaurant : action.visibleInRetail;
  }

  sectionActive(sectionId: string) {
    if (sectionId === 'sale') return this.activeTopSection() === 'sale';
    if (sectionId === 'payment') return this.showPayment();
    if (sectionId === 'more') return this.moreActionsOpen();
    return this.activeTopSection() === sectionId;
  }

  activateSection(sectionId: string) {
    this.activeTopSection.set(sectionId);
    this.moreActionsOpen.set(false);
    switch (sectionId) {
      case 'sale':
        this.focusSearch();
        break;
      case 'orders':
        this.router.navigate(['/bills']);
        break;
      case 'tables':
        this.showTableSelector.set(true);
        break;
      case 'customers':
        this.showCustomerModal.set(true);
        break;
      case 'payment':
        this.openPayment();
        break;
      case 'more':
        this.moreActionsOpen.set(true);
        break;
      default:
        break;
    }
  }

  triggerQuickAction(actionId: string) {
    this.moreActionsOpen.set(false);
    switch (actionId) {
      case 'hold':
        this.holdOrder();
        break;
      case 'orders':
        this.router.navigate(['/bills']);
        break;
      case 'discount':
        this.openDiscount();
        break;
      case 'customer':
        this.showCustomerModal.set(true);
        break;
      case 'note':
        this.openOrderNote();
        break;
      case 'clear':
        this.discardOrder();
        break;
      case 'charge':
        this.openPayment();
        break;
      default:
        break;
    }
  }

  openMoreAction(action: 'refund' | 'bill' | 'credit') {
    this.moreActionsOpen.set(false);
    if (action === 'refund') {
      this.openRefundEntryModal();
      return;
    }
    if (action === 'bill') {
      this.printBillBeforePay();
      return;
    }
    this.creditSale();
  }

  toggleMoreActionsMenu() {
    const next = !this.moreActionsOpen();
    this.moreActionsOpen.set(next);
    if (next) {
      setTimeout(() => this.focusFirstMenuItem('.cashier-more-menu .cashier-more-item'));
    }
  }

  toggleCustomerActionsMenu() {
    const next = !this.customerActionsOpen();
    this.customerActionsOpen.set(next);
    if (next) {
      setTimeout(() => this.focusFirstMenuItem('.customer-actions-menu .cashier-more-item'));
    }
  }

  openCustomerAction(action: 'add' | 'directory') {
    this.customerActionsOpen.set(false);
    if (action === 'add') {
      this.showCustomerModal.set(true);
      return;
    }
    this.router.navigate(['/customers']);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (!target.closest('.cashier-more-menu') && !target.closest('.more-actions-trigger')) {
      this.moreActionsOpen.set(false);
    }

    if (!target.closest('.customer-actions-menu') && !target.closest('.customer-actions-trigger')) {
      this.customerActionsOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  onDocumentEscape(event: KeyboardEvent) {
    if (this.moreActionsOpen()) {
      this.moreActionsOpen.set(false);
      this.focusTrigger('.more-actions-trigger');
      event.preventDefault();
      return;
    }
    if (this.customerActionsOpen()) {
      this.customerActionsOpen.set(false);
      this.focusTrigger('.customer-actions-trigger');
      event.preventDefault();
      return;
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentMenuNavigation(event: KeyboardEvent) {
    if (event.key === 'Tab' && this.handleModalFocusTrap(event)) {
      return;
    }

    if (this.moreActionsOpen()) {
      if (this.handleMenuNavigation(event, '.cashier-more-menu .cashier-more-item')) {
        return;
      }
    }
    if (this.customerActionsOpen()) {
      this.handleMenuNavigation(event, '.customer-actions-menu .cashier-more-item');
    }
  }

  private handleMenuNavigation(event: KeyboardEvent, selector: string): boolean {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      return false;
    }
    const items = this.getFocusableMenuItems(selector);
    if (!items.length) {
      return false;
    }
    const active = document.activeElement as HTMLElement | null;
    let index = items.findIndex(item => item === active);

    switch (event.key) {
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = items.length - 1;
        break;
      case 'ArrowUp':
        index = index <= 0 ? items.length - 1 : index - 1;
        break;
      default:
        index = index === -1 || index === items.length - 1 ? 0 : index + 1;
        break;
    }

    items[index]?.focus();
    event.preventDefault();
    return true;
  }

  private focusFirstMenuItem(selector: string) {
    this.getFocusableMenuItems(selector)[0]?.focus();
  }

  private focusTrigger(selector: string) {
    document.querySelector<HTMLElement>(selector)?.focus();
  }

  private focusFirstElementInContainer(containerSelector: string) {
    this.getFocusableElements(containerSelector)[0]?.focus();
  }

  private handleModalFocusTrap(event: KeyboardEvent): boolean {
    const selector = this.getActiveModalSelector();
    if (!selector) {
      return false;
    }

    const items = this.getFocusableElements(selector);
    if (!items.length) {
      return false;
    }

    const active = document.activeElement as HTMLElement | null;
    const currentIndex = items.findIndex((item) => item === active);
    const first = items[0];
    const last = items[items.length - 1];

    if (event.shiftKey) {
      if (active === first || currentIndex === -1) {
        last.focus();
        event.preventDefault();
        return true;
      }
      return false;
    }

    if (active === last || currentIndex === -1) {
      first.focus();
      event.preventDefault();
      return true;
    }

    return false;
  }

  private getActiveModalSelector(): string | null {
    if (this.showRefundEntryModal()) return '.refund-entry-modal-card';
    if (this.showCustomerModal()) return '.customer-modal-card';
    if (this.showOrderNoteModal()) return '.order-note-modal-card';
    if (this.showDiscountModal()) return '.discount-modal-card';
    if (this.showHold()) return '.hold-modal-card';
    return null;
  }

  private getFocusableMenuItems(selector: string): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter(item => !item.hasAttribute('disabled'));
  }

  private getFocusableElements(containerSelector: string): HTMLElement[] {
    const container = document.querySelector<HTMLElement>(containerSelector);
    if (!container) {
      return [];
    }

    return Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hasAttribute('disabled'));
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

  t(key: string): string {
    return this.i18n.t(key);
  }
}
