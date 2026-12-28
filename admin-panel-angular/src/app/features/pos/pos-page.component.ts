import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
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
import {
  OpenTicketSettings,
  PosMenuSection,
  PosOtherChargePreset,
  PosQuickAction,
  TerminalMenuProfile,
} from '../settings/settings.models';
import { I18nService } from '../../core/services/i18n.service';
import { CurrencyService } from '../../core/services/currency.service';
import { formatCurrency } from '../../core/utils/currency.util';
import { Observable, of, tap } from 'rxjs';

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
  imports: [
    CommonModule,
    FormsModule,
    CategoryTabsComponent,
    ProductCardComponent,
    CartPanelComponent,
    PaymentModalComponent,
    ShiftModalComponent,
    TableSelectorModalComponent,
    ManagerApprovalModalComponent,
    IconComponent,
  ],
  styleUrls: ['./pos-page.component.css'],
  template: `
    <div
      class="pos-page pos-workspace max-w-full overflow-x-hidden"
      (keydown.enter)="handleEnter($event)"
      (keydown.escape)="handleEscape()"
      tabindex="-1"
    >
      <header class="pos-toolbar sticky top-0 z-30 mb-4">
        <!-- ── Row 1: Cashier Sections (from settings) | Customer/Table ── -->
        <div class="ptb-row1">
          <!-- Cashier sections — driven entirely by posLayout().menuSections -->
          <div class="ptb-sections">
            @for (section of cashierSections(); track section) {
              <button
                class="ptb-section-btn"
                [class.ptb-section-active]="sectionActive(section.id)"
                (click)="activateSection(section.id)"
                [title]="sectionLabel(section)"
              >
                <app-icon [name]="section.icon" size="1.05rem" ariaHidden="true"></app-icon>
                <span class="ptb-section-label">{{ sectionLabel(section) }}</span>
              </button>
            }
          </div>

          <!-- Header actions -->
          <div class="ptb-top-actions">
            @if (posLayout().showMoreOptionsButton !== false) {
              <div class="relative">
                <button
                  class="ptb-more-btn ptb-more-btn-prominent"
                  (click)="toggleMoreActionsMenu()"
                >
                  <app-icon
                    [name]="posLayout().moreOptionsIcon || 'more_vert'"
                    size="1.1rem"
                    ariaHidden="true"
                  ></app-icon>
                  <span>{{ posLayout().moreOptionsLabel || t('common.more_options') }}</span>
                </button>
                @if (moreActionsOpen()) {
                  <div class="ptb-more-menu">
                    <!-- Quick actions from settings -->
                    @if (cashierQuickActions().length) {
                      @for (action of cashierQuickActions(); track action) {
                        <button
                          class="ptb-more-item"
                          [disabled]="quickActionDisabled(action.id)"
                          (click)="triggerQuickAction(action.id)"
                        >
                          <app-icon [name]="action.icon" size="1rem" ariaHidden="true"></app-icon>
                          <span>{{ quickActionLabel(action) }}</span>
                        </button>
                      }
                      <div class="ptb-more-divider"></div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- ── Row 2: Order Mode | Table | → More Options ── -->
        <div class="ptb-row2">
          <!-- Mode pills -->
          <div class="ptb-mode-group">
            <div class="ptb-mode-pills">
              @for (orderMode of enabledOrderModes(); track orderMode) {
                <button
                  class="ptb-mode-pill"
                  [class.ptb-mode-active]="mode() === orderMode.id"
                  [disabled]="orderMode.id === 'DINE_IN' && !canUseTables()"
                  (click)="setMode(orderMode.id)"
                  [title]="
                    orderMode.id === 'DINE_IN' && !canUseTables()
                      ? 'Dine-in requires tables enabled in POS layout settings'
                      : orderMode.label
                  "
                >
                  <app-icon [name]="orderMode.icon" size="0.95rem" ariaHidden="true"></app-icon>
                  <span>{{ orderModeLabel(orderMode) }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Table selector (Dine-in only) -->
          @if (mode() === 'DINE_IN' && posLayout().showTables) {
            <div class="ptb-table-group">
              <span class="ptb-table-badge">
                <app-icon name="table_restaurant" size="0.95rem" ariaHidden="true"></app-icon>
                {{ t('pos.cashier.table') }} #{{ selectedTable() || 'H1' }}
              </span>
              <button class="ptb-change-btn" (click)="showTableSelector.set(true)">
                <app-icon name="swap_horiz" size="0.95rem" ariaHidden="true"></app-icon>
                {{ t('common.change') }}
              </button>
            </div>
          }

          <!-- Spacer -->
          <div class="ptb-spacer"></div>

          <!-- Shortcuts (keyboard icon, compact) -->
          @if (posLayout().showKeyboardShortcuts !== false) {
            <button
              class="ptb-shortcut-btn"
              (click)="toggleShortcuts()"
              type="button"
              title="Keyboard shortcuts"
            >
              <app-icon name="keyboard" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
          }
        </div>

        <!-- Shortcuts popup -->
        @if (showShortcuts()) {
          <div class="ptb-shortcuts-popup">
            <ul>
              <li><kbd>Enter</kbd> Pay now</li>
              <li><kbd>Esc</kbd> Close modal</li>
              <li><kbd>Ctrl+1/2/3</kbd> Switch mode</li>
              <li><kbd>Ctrl+H</kbd> Save as draft</li>
            </ul>
          </div>
        }
      </header>
      <!-- Enhanced Status Banners -->
      @if (showSyncBanner()) {
        <div class="pos-sync-banner animate-fadeInDown">
          <div class="flex items-center gap-3">
            <div class="flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
              <app-icon
                name="check_circle"
                size="1.25rem"
                color="green"
                ariaHidden="true"
              ></app-icon>
            </div>
            <div>
              <div class="font-semibold">{{ t('pos.cashier.sync_complete') }}</div>
              <div class="text-sm opacity-90">{{ t('pos.cashier.sync_complete_subtitle') }}</div>
            </div>
          </div>
        </div>
      }

      @if (!network.online()) {
        <div class="pos-banner-warning shadow-xl border-l-4 border-amber-500">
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
      }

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
            @if (quickCategories().length) {
              <div class="mb-4 flex flex-wrap gap-2">
                @for (category of quickCategories(); track category) {
                  <button
                    class="quick-category-chip"
                    [ngClass]="
                      selectedCategory() === category.id
                        ? 'quick-category-chip-active'
                        : 'quick-category-chip-idle'
                    "
                    (click)="selectCategory(category.id)"
                  >
                    {{ category.nameKm || category.nameEn }}
                  </button>
                }
              </div>
            }
            <!-- Search Header -->
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-3">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-lg bg-green-600 text-white"
                >
                  <app-icon name="search" size="1rem" color="white" ariaHidden="true"></app-icon>
                </div>
                <div>
                  <div class="pos-label text-xs font-bold">
                    {{ t('pos.cashier.product_search_label') }}
                  </div>
                  <div class="text-sm text-gray-600">
                    {{ t('pos.cashier.product_search_hint') }}
                  </div>
                </div>
              </div>
              @if (productService.products().length > 0) {
                <div class="product-counter-badge">
                  <span class="text-sm font-bold">{{ productService.products().length }}</span>
                  <span class="text-xs ml-1">{{ t('products.title') }}</span>
                </div>
              }
            </div>

            <!-- Enhanced Search Input -->
            <div class="search-bar pos-search-shell mt-2">
              <div class="search-prefix" aria-hidden="true">
                <app-icon name="search" size="1.3rem" color="#27695c"></app-icon>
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
                @if (posLayout().showBarcode) {
                  <button
                    class="search-icon-btn"
                    (click)="scanBarcode()"
                    title="Scan barcode"
                    type="button"
                  >
                    <app-icon name="photo_camera" size="1.25rem" ariaHidden="true"></app-icon>
                  </button>
                }
                @if (query) {
                  <button
                    class="search-clear-btn"
                    (click)="clearSearch()"
                    title="Clear search"
                    type="button"
                  >
                    <app-icon name="close" size="1.25rem" ariaHidden="true"></app-icon>
                  </button>
                }
              </div>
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
                <div class="mt-4 text-lg font-semibold text-slate-700">
                  {{ t('pos.cashier.loading_products') }}
                </div>
                <div class="text-sm text-slate-500">{{ t('pos.cashier.loading_products_km') }}</div>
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
                    <app-icon name="shopping_bag" size="1rem" ariaHidden="true"></app-icon>
                    {{ t('pos.cashier.mode_takeaway') }}
                  </button>
                </div>
              </div>
            }

            <!-- Product Grid: 5 items per row, refined modern design -->
            @if (!productService.loading() && productService.products().length > 0) {
              <div class="mt-4">
                <div class="pos-product-grid">
                  @for (p of productService.products(); track p) {
                    <pos-product-card
                      [product]="p"
                      [currency]="getCurrency()"
                      [cartQty]="cartQtyMap().get(p.id) ?? 0"
                      [subtractCartQty]="!(lastDraftSaleId || activeOpenTicketId)"
                      (add)="openModifiers($event)"
                    ></pos-product-card>
                  }
                </div>
              </div>
            }
          </div>
        </section>

        <div class="pos-side-col space-y-2 sm:space-y-3">
          <!-- ── Customer Picker ── -->
          @if (posLayout().showCustomerPanel) {
            <div class="pos-side-surface cust-panel">
              <!-- Header row -->
              <div class="cust-header">
                <div class="cust-header-left">
                  <div class="cust-header-icon">
                    <app-icon name="person" size="1.1rem" ariaHidden="true"></app-icon>
                  </div>
                  <div>
                    <div class="cust-header-title">{{ t('customers.title') }}</div>
                    <div class="cust-header-sub">
                      {{ customers().length }} {{ t('pos.cashier.registered') }}
                    </div>
                  </div>
                </div>
                <button
                  class="cust-add-btn"
                  (click)="openCustomerAction('add')"
                  title="Add new customer"
                >
                  <app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
                  <span>New</span>
                </button>
              </div>
              <!-- Selected customer card (closed state) -->
              <div
                class="cust-selected-card"
                [class.cust-selected-active]="!!selectedCustomerId"
                (click)="openCustomerPicker()"
              >
                <!-- Avatar -->
                <div class="cust-avatar" [class.cust-avatar-walkin]="!selectedCustomerId">
                  @if (selectedCustomerId) {
                    {{ customerInitials(getSelectedCustomer()) }}
                  } @else {
                    <app-icon name="person" size="1.1rem" ariaHidden="true"></app-icon>
                  }
                </div>
                <!-- Name + phone -->
                <div class="cust-selected-meta">
                  <div class="cust-selected-name">
                    {{
                      getSelectedCustomer()?.nameKm ||
                        getSelectedCustomer()?.nameEn ||
                        t('pos.cashier.walk_in_customer')
                    }}
                  </div>
                  @if (selectedCustomerId) {
                    <div class="cust-selected-sub">
                      {{ getSelectedCustomer()?.nameEn || '' }}
                      @if (getSelectedCustomer()?.phone) {
                        <span>· {{ getSelectedCustomer()?.phone }}</span>
                      }
                    </div>
                  }
                  @if (!selectedCustomerId) {
                    <div class="cust-selected-sub">Tap to assign customer</div>
                  }
                </div>
                <!-- Change indicator -->
                <div class="cust-change-icon">
                  <app-icon name="swap_vert" size="1rem" ariaHidden="true"></app-icon>
                </div>
              </div>
              <!-- Dropdown picker (open state) -->
              @if (customerPickerOpen()) {
                <div class="cust-dropdown">
                  <!-- Search -->
                  <div class="cust-search-shell">
                    <app-icon
                      name="search"
                      size="1rem"
                      ariaHidden="true"
                      class="cust-search-icon"
                    ></app-icon>
                    <input
                      class="cust-search-input"
                      type="text"
                      placeholder="Search name or phone…"
                      [ngModel]="customerSearchQuery()"
                      (ngModelChange)="customerSearchQuery.set($event)"
                      autocomplete="off"
                    />
                    @if (customerSearchQuery()) {
                      <button class="cust-search-clear" (click)="customerSearchQuery.set('')">
                        <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
                      </button>
                    }
                  </div>
                  <!-- Walk-in option -->
                  <button
                    class="cust-option"
                    [class.cust-option-selected]="!selectedCustomerId"
                    (click)="pickCustomer(null)"
                  >
                    <div class="cust-avatar cust-avatar-walkin cust-avatar-sm">
                      <app-icon name="person" size="0.95rem" ariaHidden="true"></app-icon>
                    </div>
                    <div class="cust-option-meta">
                      <div class="cust-option-name">Walk-in Customer</div>
                      <div class="cust-option-sub">No account</div>
                    </div>
                    @if (!selectedCustomerId) {
                      <app-icon
                        name="check"
                        size="1rem"
                        class="cust-check"
                        ariaHidden="true"
                      ></app-icon>
                    }
                  </button>
                  <div class="cust-divider"></div>
                  <!-- Customer list -->
                  <div class="cust-list">
                    @if (filteredCustomers().length === 0) {
                      <div class="cust-empty">No customers found</div>
                    }
                    @for (c of filteredCustomers(); track trackByCustomerId($index, c)) {
                      <button
                        class="cust-option"
                        [class.cust-option-selected]="selectedCustomerId === c.id"
                        (click)="pickCustomer(c.id)"
                      >
                        <div class="cust-avatar cust-avatar-sm">{{ customerInitials(c) }}</div>
                        <div class="cust-option-meta">
                          <div class="cust-option-name">{{ c.nameKm || c.nameEn }}</div>
                          <div class="cust-option-sub">
                            @if (c.nameEn && c.nameKm) {
                              <span>{{ c.nameEn }}</span>
                            }
                            @if (c.phone) {
                              <span> · {{ c.phone }}</span>
                            }
                          </div>
                        </div>
                        @if (selectedCustomerId === c.id) {
                          <app-icon
                            name="check"
                            size="1rem"
                            class="cust-check"
                            ariaHidden="true"
                          ></app-icon>
                        }
                      </button>
                    }
                  </div>
                  <!-- Add new at bottom -->
                  <div class="cust-divider"></div>
                  <button class="cust-add-new-btn" (click)="openCustomerAction('add')">
                    <app-icon name="add_circle" size="1rem" ariaHidden="true"></app-icon>
                    Add new customer
                  </button>
                </div>
              }
              <!-- Overlay to close dropdown -->
              @if (customerPickerOpen()) {
                <div class="cust-overlay" (click)="closeCustomerPicker()"></div>
              }
              <!-- Credit info (selected customer only) -->
              @if (selectedCustomerId) {
                <div class="cust-credit-row">
                  <div class="cust-credit-chip cust-credit-balance">
                    <div class="cust-credit-label">Balance</div>
                    <div class="cust-credit-value">
                      ៛ {{ getCustomerCreditBalance().toLocaleString() }}
                    </div>
                  </div>
                  <div class="cust-credit-chip cust-credit-limit">
                    <div class="cust-credit-label">Limit</div>
                    <div class="cust-credit-value">
                      {{
                        getCustomerCreditLimit() > 0
                          ? '៛ ' + getCustomerCreditLimit().toLocaleString()
                          : '∞'
                      }}
                    </div>
                  </div>
                  <div
                    class="cust-credit-chip"
                    [class.cust-credit-ok]="!creditLimitExceeded()"
                    [class.cust-credit-warn]="creditLimitExceeded()"
                  >
                    <div class="cust-credit-label">Available</div>
                    <div class="cust-credit-value">{{ getAvailableCreditLabel() }}</div>
                  </div>
                </div>
              }
              @if (selectedCustomerId && creditLimitExceeded()) {
                <div class="cust-limit-warning">
                  <app-icon name="warning" size="0.9rem" ariaHidden="true"></app-icon>
                  Credit limit exceeded for this sale
                </div>
              }
            </div>
          }

          <!-- ── Other Charges Panel ── -->
          @if (posLayout().showOtherCharges !== false) {
            <div class="pos-side-surface charges-panel">
              <div class="charges-header">
                <div class="flex items-center gap-2">
                  <app-icon
                    [name]="posLayout().otherChargesIcon || 'add_circle'"
                    size="1rem"
                    ariaHidden="true"
                    class="text-slate-500"
                  ></app-icon>
                  <span class="text-xs font-bold text-slate-700 uppercase tracking-wide">{{
                    posLayout().otherChargesTitle || 'Other Charges'
                  }}</span>
                </div>
                @if (posLayout().allowCustomOtherCharges !== false) {
                  <button
                    class="charges-add-btn"
                    [attr.aria-label]="
                      showOtherChargeForm() ? 'Collapse other charges' : 'Add other charge'
                    "
                    (click)="showOtherChargeForm.set(!showOtherChargeForm())"
                  >
                    <app-icon
                      [name]="showOtherChargeForm() ? 'remove' : 'add'"
                      size="0.9rem"
                      ariaHidden="true"
                    ></app-icon>
                  </button>
                }
              </div>
              <!-- Quick presets -->
              @if (enabledOtherChargePresets().length) {
                <div class="charges-presets">
                  @for (preset of enabledOtherChargePresets(); track preset) {
                    <button class="charge-preset-btn" (click)="addPresetCharge(preset)">
                      <app-icon
                        [name]="preset.icon || 'add_circle'"
                        size="0.8rem"
                        ariaHidden="true"
                      ></app-icon>
                      {{ preset.label }}
                    </button>
                  }
                </div>
              }
              <!-- Custom charge form -->
              @if (showOtherChargeForm() && posLayout().allowCustomOtherCharges !== false) {
                <div class="charges-form">
                  <input
                    class="delivery-input"
                    type="text"
                    placeholder="Charge label…"
                    [(ngModel)]="newChargeLabelValue"
                  />
                  <div class="delivery-fee-row mt-1">
                    <span class="delivery-fee-prefix">{{
                      getCurrency() === 'KHR' ? '៛' : '$'
                    }}</span>
                    <input
                      class="delivery-input delivery-fee-input"
                      type="number"
                      min="0"
                      step="100"
                      placeholder="0"
                      [(ngModel)]="newChargeAmountValue"
                    />
                  </div>
                  <button
                    class="charges-confirm-btn mt-2"
                    (click)="addCustomCharge()"
                    [disabled]="!newChargeLabelValue.trim() || !newChargeAmountValue"
                  >
                    <app-icon name="check" size="0.9rem" ariaHidden="true"></app-icon>
                    Add Charge
                  </button>
                </div>
              }
              <!-- Charge list -->
              @if (orderService.otherCharges().length > 0) {
                <div class="charges-list">
                  @for (charge of orderService.otherCharges(); track charge) {
                    <div class="charge-row">
                      <app-icon
                        name="receipt_long"
                        size="0.85rem"
                        ariaHidden="true"
                        class="text-slate-400"
                      ></app-icon>
                      <span class="charge-label">{{ charge.label }}</span>
                      <span class="charge-amount"
                        >+
                        {{
                          getCurrency() === 'KHR'
                            ? '៛ ' + charge.amount.toLocaleString()
                            : '$ ' + charge.amount.toFixed(2)
                        }}</span
                      >
                      <button
                        class="charge-remove-btn"
                        (click)="orderService.removeOtherCharge(charge.id)"
                      >
                        <app-icon name="close" size="0.75rem" ariaHidden="true"></app-icon>
                      </button>
                    </div>
                  }
                </div>
              }
              @if (orderService.otherCharges().length === 0 && !showOtherChargeForm()) {
                <div class="text-[10px] text-slate-400 text-center py-1">No extra charges</div>
              }
            </div>
          }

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
            [creditDisabled]="!canCreditSale()"
            [creditDisabledReason]="creditSaleTooltip()"
            [showPayButton]="posLayout().showPayButton !== false"
            [payButtonLabel]="posLayout().payButtonLabel || ''"
            [payButtonIcon]="posLayout().payButtonIcon || 'credit_card'"
            [cartActions]="cartQuickActions()"
            [otherCharges]="orderService.otherCharges()"
            [deliveryInfo]="mode() === 'DELIVERY' ? deliveryInfo() : null"
            (increment)="incrementItem($event)"
            (decrement)="decrementItem($event)"
            (remove)="orderService.removeItem($event)"
            (pay)="openPayment()"
            (creditClick)="creditSale()"
            (discountClick)="openDiscount()"
            (noteClick)="openOrderNote()"
            (discard)="discardOrder()"
            (hold)="holdOrder()"
            (noteItem)="openItemNote($event)"
            (priceChange)="updateItemPrice($event)"
            (qtyChange)="updateItemQty($event.id, $event.qty)"
            (editDelivery)="openDeliveryModal()"
          ></pos-cart-panel>
        </div>
      </div>

      <!-- Mobile: Floating Cart Button (FAB) -->
      @if (!cartDrawerOpen()) {
        <button class="cart-fab" (click)="cartDrawerOpen.set(true)" aria-label="Open cart">
          <app-icon name="shopping_cart" size="1.4rem" ariaHidden="true"></app-icon>
          @if (orderService.cartItems().length > 0) {
            <span class="cart-fab-total"
              >{{ getCurrency() }}{{ orderService.total() | number: '1.0-0' }}</span
            >
            <span class="cart-fab-badge">{{ orderService.cartItems().length }}</span>
          }
        </button>
      }

      <!-- Mobile: Right Cart Drawer Overlay -->
      @if (cartDrawerOpen()) {
        <div class="cart-drawer-overlay" (click)="cartDrawerOpen.set(false)"></div>
      }
      <div class="cart-drawer" [class.cart-drawer-open]="cartDrawerOpen()">
        <div class="cart-drawer-header">
          <!-- Left: icon + title + count -->
          <div class="cart-drawer-title-group">
            <div class="cart-drawer-title-icon">
              <app-icon name="shopping_cart" size="1.1rem" ariaHidden="true"></app-icon>
            </div>
            <div>
              <div class="cart-drawer-title">Cart</div>
              <div class="cart-drawer-subtitle">
                {{ orderService.cartItems().length }} item{{
                  orderService.cartItems().length !== 1 ? 's' : ''
                }}
              </div>
            </div>
          </div>
          <!-- Right: total + close -->
          <div class="cart-drawer-header-right">
            <div class="cart-drawer-total">
              {{ getCurrency() }}{{ orderService.total() | number: '1.0-0' }}
            </div>
            <button
              class="cart-drawer-close"
              (click)="cartDrawerOpen.set(false)"
              aria-label="Close cart"
            >
              <app-icon name="close" size="1.25rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>
        <div class="cart-drawer-body">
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
            [creditDisabled]="!canCreditSale()"
            [creditDisabledReason]="creditSaleTooltip()"
            [showPayButton]="posLayout().showPayButton !== false"
            [payButtonLabel]="posLayout().payButtonLabel || ''"
            [payButtonIcon]="posLayout().payButtonIcon || 'credit_card'"
            [cartActions]="cartQuickActions()"
            [otherCharges]="orderService.otherCharges()"
            [deliveryInfo]="mode() === 'DELIVERY' ? deliveryInfo() : null"
            [showCustomerSummary]="layout.isMobile()"
            [customerName]="getSelectedCustomer()?.nameKm || getSelectedCustomer()?.nameEn || ''"
            [customerSubtext]="
              selectedCustomerId
                ? getSelectedCustomer()?.phone || '' || 'Tap to change customer'
                : 'Tap to assign customer'
            "
            (increment)="incrementItem($event)"
            (decrement)="decrementItem($event)"
            (remove)="orderService.removeItem($event)"
            (pay)="cartDrawerOpen.set(false); openPayment()"
            (creditClick)="cartDrawerOpen.set(false); creditSale()"
            (discountClick)="openDiscount()"
            (noteClick)="openOrderNote()"
            (discard)="discardOrder(); cartDrawerOpen.set(false)"
            (hold)="holdOrder()"
            (noteItem)="openItemNote($event)"
            (priceChange)="updateItemPrice($event)"
            (qtyChange)="updateItemQty($event.id, $event.qty)"
            (editDelivery)="openDeliveryModal()"
            (customerClick)="openCustomerPicker()"
          ></pos-cart-panel>
        </div>
      </div>

      @if (customerPickerOpen() && layout.isMobile()) {
        <div class="pos-modal">
          <div class="pos-modal-card customer-mobile-card max-w-xl">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="pos-label">Customer</div>
                <div class="text-lg font-semibold text-slate-900">Select Customer</div>
              </div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="closeCustomerPicker()"
              >
                <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="cust-search-shell mt-4">
              <app-icon
                name="search"
                size="1rem"
                ariaHidden="true"
                class="cust-search-icon"
              ></app-icon>
              <input
                class="cust-search-input"
                type="text"
                placeholder="Search name or phone…"
                [ngModel]="customerSearchQuery()"
                (ngModelChange)="customerSearchQuery.set($event)"
                autocomplete="off"
              />
              @if (customerSearchQuery()) {
                <button class="cust-search-clear" (click)="customerSearchQuery.set('')">
                  <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <div class="cust-mobile-list">
              <button
                class="cust-option"
                [class.cust-option-selected]="!selectedCustomerId"
                (click)="pickCustomer(null)"
              >
                <div class="cust-avatar cust-avatar-walkin cust-avatar-sm">
                  <app-icon name="person" size="0.95rem" ariaHidden="true"></app-icon>
                </div>
                <div class="cust-option-meta">
                  <div class="cust-option-name">Walk-in Customer</div>
                  <div class="cust-option-sub">No account</div>
                </div>
                @if (!selectedCustomerId) {
                  <app-icon
                    name="check"
                    size="1rem"
                    class="cust-check"
                    ariaHidden="true"
                  ></app-icon>
                }
              </button>
              <div class="cust-divider"></div>
              @if (filteredCustomers().length === 0) {
                <div class="cust-empty">No customers found</div>
              }
              @for (c of filteredCustomers(); track trackByCustomerId($index, c)) {
                <button
                  class="cust-option"
                  [class.cust-option-selected]="selectedCustomerId === c.id"
                  (click)="pickCustomer(c.id)"
                >
                  <div class="cust-avatar cust-avatar-sm">{{ customerInitials(c) }}</div>
                  <div class="cust-option-meta">
                    <div class="cust-option-name">{{ c.nameKm || c.nameEn }}</div>
                    <div class="cust-option-sub">
                      @if (c.nameEn && c.nameKm) {
                        <span>{{ c.nameEn }}</span>
                      }
                      @if (c.phone) {
                        <span> · {{ c.phone }}</span>
                      }
                    </div>
                  </div>
                  @if (selectedCustomerId === c.id) {
                    <app-icon
                      name="check"
                      size="1rem"
                      class="cust-check"
                      ariaHidden="true"
                    ></app-icon>
                  }
                </button>
              }
            </div>
            <button class="cust-add-new-btn mt-4" (click)="openCustomerAction('add')">
              <app-icon name="add_circle" size="1rem" ariaHidden="true"></app-icon>
              Add new customer
            </button>
          </div>
        </div>
      }

      <pos-payment-modal
        [open]="showPayment()"
        [total]="orderService.total()"
        [subtotal]="orderService.subtotal()"
        [discount]="orderService.invoiceDiscount()"
        [tax]="orderService.taxAmount()"
        [otherCharges]="orderService.otherCharges()"
        [items]="orderService.cartItems()"
        [online]="network.online()"
        [currency]="getCurrency()"
        [usdToKhr]="khrPerUsd()"
        [defaultReceiptFormat]="getReceiptFormat()"
        [deliveryInfo]="mode() === 'DELIVERY' ? deliveryInfo() : null"
        [canCreditSale]="canCreditSale()"
        [creditSaleReason]="creditSaleTooltip()"
        [selectedCustomerName]="
          getSelectedCustomer()?.nameKm || getSelectedCustomer()?.nameEn || ''
        "
        [selectedCustomerBalance]="getCustomerCreditBalance()"
        (close)="showPayment.set(false)"
        (confirm)="confirmPayment($event)"
        (confirmPrint)="confirmPayment($event, true)"
        (confirmCredit)="showPayment.set(false); creditSale()"
        (printBill)="printBillBeforePay()"
      ></pos-payment-modal>

      <pos-shift-modal
        [open]="showShiftModal()"
        [stores]="stores()"
        [selectedStoreId]="selectedShiftStoreId()"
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

      <!-- Discard order confirmation -->
      @if (showDiscardConfirm()) {
        <div class="pos-modal">
          <div
            class="pos-modal-card max-w-sm"
            style="text-align:center;gap:1rem;display:flex;flex-direction:column;align-items:center;"
          >
            <span class="material-symbols-outlined" style="font-size:2.5rem;color:#ea580c"
              >warning</span
            >
            <div class="text-lg font-semibold text-slate-900">
              {{ t('pos.discard_confirm_title') }}
            </div>
            <p class="text-sm text-slate-500">{{ t('pos.discard_confirm_msg') }}</p>
            <div class="flex gap-2 w-full">
              <button class="pos-secondary-button flex-1" (click)="showDiscardConfirm.set(false)">
                {{ t('common.cancel') }}
              </button>
              <button
                class="pos-button flex-1"
                style="background:#dc2626;border-color:#dc2626;"
                (click)="confirmDiscard()"
              >
                {{ t('pos.discard_btn') }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (showHold()) {
        <div class="pos-modal">
          <div class="pos-modal-card max-w-2xl hold-modal-card">
            <div class="flex items-center justify-between">
              <div class="text-lg font-semibold text-slate-900">Hold Bills</div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="showHold.set(false); pendingResumeId.set(null)"
              >
                Close
              </button>
            </div>
            <!-- Resume-replace confirmation strip -->
            @if (pendingResumeId()) {
              <div
                style="margin-top:1rem;background:#fff7ed;border:1px solid #fed7aa;border-radius:0.75rem;padding:0.875rem 1rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;"
              >
                <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.1rem"
                  >warning</span
                >
                <p style="flex:1;font-size:0.85rem;color:#431407;margin:0;">
                  {{ t('pos.resume_replace_msg') }}
                </p>
                <div style="display:flex;gap:0.5rem;">
                  <button
                    class="pos-secondary-button"
                    style="min-height:34px;padding:0 0.75rem;font-size:0.8rem;"
                    (click)="pendingResumeId.set(null)"
                  >
                    {{ t('common.cancel') }}
                  </button>
                  <button
                    class="pos-button"
                    style="min-height:34px;padding:0 0.75rem;font-size:0.8rem;"
                    (click)="confirmResume()"
                  >
                    {{ t('pos.resume_replace_btn') }}
                  </button>
                </div>
              </div>
            }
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
                    {{ t('pos.resume_btn') }}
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
          <div class="pos-modal-card max-w-md discount-modal-card">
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
              <label class="pos-label">Amount ({{ currencySymbol() }})</label>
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
          <div class="pos-modal-card max-w-md order-note-modal-card">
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
          <div class="pos-modal-card max-w-md customer-modal-card">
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

      <!-- Delivery Info Modal -->
      @if (showDeliveryModal()) {
        <div class="pos-modal" (click)="showDeliveryModal.set(false)">
          <div class="pos-modal-card delivery-modal-card" (click)="$event.stopPropagation()">
            <div class="delivery-modal-header">
              <div class="delivery-modal-title-group">
                <div class="delivery-modal-icon">
                  <app-icon name="local_shipping" size="1.2rem" ariaHidden="true"></app-icon>
                </div>
                <div>
                  <div class="delivery-modal-title">Delivery Info</div>
                  <div class="delivery-modal-sub">Enter recipient and address details</div>
                </div>
              </div>
              <button
                class="delivery-modal-close"
                (click)="showDeliveryModal.set(false)"
                aria-label="Close"
              >
                <app-icon name="close" size="1.2rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="delivery-modal-body">
              <div class="delivery-field-group">
                <label class="delivery-field-label">Recipient Name</label>
                <input
                  class="pos-input"
                  type="text"
                  placeholder="e.g. John Doe"
                  [(ngModel)]="deliveryDraft.recipientName"
                  autocomplete="off"
                />
              </div>
              <div class="delivery-field-group">
                <label class="delivery-field-label">Phone</label>
                <input
                  class="pos-input"
                  type="tel"
                  placeholder="e.g. 012 345 678"
                  [(ngModel)]="deliveryDraft.phone"
                  autocomplete="off"
                />
              </div>
              <div class="delivery-field-group">
                <label class="delivery-field-label">Address</label>
                <input
                  class="pos-input"
                  type="text"
                  placeholder="Street, district…"
                  [(ngModel)]="deliveryDraft.address"
                  autocomplete="off"
                />
              </div>
              <div class="delivery-field-group">
                <label class="delivery-field-label"
                  >Landmark <span class="delivery-field-optional">(optional)</span></label
                >
                <input
                  class="pos-input"
                  type="text"
                  placeholder="Near…"
                  [(ngModel)]="deliveryDraft.landmark"
                  autocomplete="off"
                />
              </div>
              <div class="delivery-field-group">
                <label class="delivery-field-label">Delivery Fee</label>
                <div class="delivery-fee-row">
                  <span class="delivery-fee-prefix">{{ getCurrency() === 'KHR' ? '៛' : '$' }}</span>
                  <input
                    class="pos-input delivery-fee-input"
                    type="number"
                    min="0"
                    step="100"
                    placeholder="0"
                    [(ngModel)]="deliveryDraft.fee"
                  />
                </div>
              </div>
              <div class="delivery-field-group">
                <label class="delivery-field-label"
                  >Note <span class="delivery-field-optional">(optional)</span></label
                >
                <input
                  class="pos-input"
                  type="text"
                  placeholder="Leave at door…"
                  [(ngModel)]="deliveryDraft.note"
                  autocomplete="off"
                />
              </div>
            </div>
            <div class="delivery-modal-footer">
              <button class="pos-secondary-button" (click)="showDeliveryModal.set(false)">
                Cancel
              </button>
              <button class="pos-button delivery-modal-save-btn" (click)="saveDeliveryModal()">
                <app-icon name="check" size="1rem" ariaHidden="true"></app-icon>
                Save
              </button>
            </div>
          </div>
        </div>
      }

      @if (showRefundEntryModal()) {
        <div class="pos-modal" (click)="closeRefundEntryModal()">
          <div
            class="pos-modal-card max-w-2xl refund-entry-modal-card"
            (click)="$event.stopPropagation()"
          >
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Refund Sale</div>
                <div class="text-lg font-semibold text-slate-900">Process a return from POS</div>
              </div>
              <button
                class="pos-secondary-button min-h-[40px] px-3"
                (click)="closeRefundEntryModal()"
              >
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                <label class="pos-label">Sale ID</label>
                <div class="mt-2 flex gap-2">
                  <input
                    class="pos-input flex-1"
                    placeholder="Enter sale ID"
                    [(ngModel)]="refundLookupId"
                  />
                  <button class="pos-secondary-button" (click)="loadRefundSale()">Load</button>
                </div>
                <div class="mt-2 text-[11px] text-slate-500">
                  Use the sale number from the receipt or transaction history.
                </div>
              </div>
              @if (recentRefundSales().length || refundSalesLoading()) {
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-3">
                  <div class="flex items-center justify-between gap-3">
                    <div>
                      <div class="text-sm font-semibold text-slate-900">Recent sales</div>
                      <div class="text-xs text-slate-500">
                        Tap a recent paid sale to load it for refund or receipt actions.
                      </div>
                    </div>
                    <button
                      class="pos-secondary-button"
                      [disabled]="refundSalesLoading()"
                      (click)="loadRecentRefundSales()"
                    >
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
                  @if (refundSalesLoading()) {
                    <div class="mt-2 text-xs text-slate-500">Searching sales...</div>
                  }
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
                    @for (sale of filteredRecentRefundSales(); track sale) {
                      <button
                        class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                        (click)="selectRecentRefundSale(sale)"
                      >
                        <div>
                          <div class="font-semibold text-slate-900">Sale #{{ sale.id }}</div>
                          <div class="text-xs text-slate-500">
                            {{ sale.customerName || 'Walk-in Customer' }} •
                            {{ sale.createdAt | date: 'short' }}
                          </div>
                        </div>
                        <div class="text-right">
                          <div class="text-xs text-slate-400">{{ sale.status }}</div>
                          <div class="font-semibold text-slate-900">
                            ៛ {{ formatMoney(sale.paidAmount || sale.grandTotal) }}
                          </div>
                        </div>
                      </button>
                    }
                  </div>
                  @if (!refundSalesLoading() && !filteredRecentRefundSales().length) {
                    <div
                      class="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500"
                    >
                      No recent sales match your search.
                    </div>
                  }
                </div>
              }
              @if (refundPreviewLoading()) {
                <div
                  class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500"
                >
                  Loading refundable lines...
                </div>
              }
              @if (refundPreviewSaleId() && !refundPreviewLoading() && refundLines().length === 0) {
                <div
                  class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800"
                >
                  No refundable sale lines were found for this sale.
                </div>
              }
              @if (refundPreviewSaleId()) {
                <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div class="text-sm font-semibold text-slate-900">Receipt actions</div>
                      <div class="text-xs text-slate-500">
                        Re-open, print, or resend the receipt for this sale.
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button class="pos-secondary-button" (click)="viewRefundReceipt(false)">
                        <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon> View
                        Receipt
                      </button>
                      <button class="pos-secondary-button" (click)="viewRefundReceipt(true)">
                        <app-icon name="print" size="1rem" ariaHidden="true"></app-icon> Print
                        Receipt
                      </button>
                    </div>
                  </div>
                  <div class="mt-3 flex flex-col gap-2 md:flex-row">
                    <input
                      class="pos-input flex-1"
                      placeholder="customer@example.com"
                      [(ngModel)]="refundReceiptEmail"
                    />
                    <button
                      class="pos-secondary-button"
                      (click)="emailRefundReceipt()"
                      [disabled]="!refundReceiptEmail.trim()"
                    >
                      <app-icon name="mail" size="1rem" ariaHidden="true"></app-icon> Email Receipt
                    </button>
                  </div>
                </div>
              }
              @if (refundLines().length) {
                <div class="space-y-3">
                  <div
                    class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500"
                  >
                    Select return quantities for a standard cashier refund. Manual amount refunds
                    require manager approval.
                  </div>
                  @for (line of refundLines(); track line; let i = $index) {
                    <div class="rounded-xl border border-slate-200 bg-white px-3 py-3">
                      <div class="flex items-start justify-between gap-3">
                        <div>
                          <div class="font-semibold text-slate-900">{{ line.name }}</div>
                          <div class="text-xs text-slate-500">
                            Sold: {{ line.soldQty }} • Refunded: {{ line.refundedQty }} • Available:
                            {{ line.refundableQty }}
                          </div>
                          <div class="text-xs text-slate-400">
                            ៛ {{ formatMoney(line.unitPrice) }} each
                          </div>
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
                  }
                </div>
              }
              @if (refundPreviewSaleId()) {
                <div class="grid gap-3 md:grid-cols-2">
                  <div>
                    <label class="pos-label">Amount ({{ currencySymbol() }})</label>
                    <input
                      class="pos-input"
                      type="number"
                      placeholder="0"
                      [ngModel]="refundForm().amount"
                      (ngModelChange)="updateRefund('amount', $event)"
                      [readonly]="selectedRefundLines().length > 0"
                    />
                    @if (selectedRefundLines().length > 0) {
                      <div class="mt-1 text-[11px] text-slate-400">
                        Calculated from selected lines.
                      </div>
                    }
                  </div>
                  <div>
                    <label class="pos-label">Method</label>
                    <select
                      class="pos-input"
                      [ngModel]="refundForm().method"
                      (ngModelChange)="updateRefund('method', $event)"
                    >
                      <option [ngValue]="'CASH'">Cash</option>
                      <option [ngValue]="'KHQR'">KHQR</option>
                      <option [ngValue]="'ABA'">ABA</option>
                      <option [ngValue]="'WING'">Wing</option>
                      <option [ngValue]="'CARD'">Card</option>
                      <option [ngValue]="'BANK_TRANSFER'">Bank Transfer</option>
                    </select>
                  </div>
                </div>
              }
              @if (refundPreviewSaleId()) {
                <div>
                  <label class="pos-label">Reason</label>
                  <textarea
                    class="pos-input min-h-[80px]"
                    [ngModel]="refundForm().reason"
                    (ngModelChange)="updateRefund('reason', $event)"
                    placeholder="Reason for refund"
                  ></textarea>
                </div>
              }
              @if (refundPreviewSaleId() && refundRequiresApproval()) {
                <div
                  class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                  This refund requires manager approval before it can be posted.
                </div>
              }
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeRefundEntryModal()">Cancel</button>
              <button
                class="pos-button"
                (click)="submitRefundFromPos()"
                [disabled]="refundLoading()"
              >
                Refund
              </button>
            </div>
          </div>
        </div>
      }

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
  private lastFocusedBeforeModal: HTMLElement | null = null;
  private previousModalSelector: string | null = null;

  private readonly modalFocusEffect = effect(() => {
    const activeModalSelector = this.getActiveModalSelector();

    if (activeModalSelector && this.previousModalSelector !== activeModalSelector) {
      if (!this.previousModalSelector) {
        this.lastFocusedBeforeModal =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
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
  private readonly drawerScrollLockEffect = effect(() => {
    if (typeof document === 'undefined') return;
    const lock = this.cartDrawerOpen() && this.layout.isMobile();
    document.documentElement.style.overflow = lock ? 'hidden' : '';
    document.body.style.overflow = lock ? 'hidden' : '';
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
  lastDraftSignature: string | null = null;
  activeOpenTicketId: number | null = null;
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
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  authSignal = authSignal;
  sidebarState = inject(SidebarStateService);
  settingsData = inject(SettingsDataService);

  showSyncBanner = signal(false);
  cartDrawerOpen = signal(false);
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
  showShortcuts = signal(false);
  showRefundEntryModal = signal(false);
  showRefundApprovalModal = signal(false);
  creditMode = signal(false);
  showDiscardConfirm = signal(false);
  pendingResumeId = signal<number | null>(null);
  orderNote = '';
  discountValue = 0;

  showDeliveryModal = signal(false);

  // Delivery modal local form (edited before saving)
  deliveryDraft = { recipientName: '', phone: '', address: '', landmark: '', note: '', fee: 0 };

  openDeliveryModal() {
    const d = this.deliveryInfo();
    this.deliveryDraft = { ...d };
    this.showDeliveryModal.set(true);
  }

  saveDeliveryModal() {
    const fee = Math.max(0, Number(this.deliveryDraft.fee) || 0);
    // Save text fields directly, then use onDeliveryFeeChange to sync the fee charge
    this.deliveryInfo.update(d => ({
      ...d,
      recipientName: this.deliveryDraft.recipientName,
      phone: this.deliveryDraft.phone,
      address: this.deliveryDraft.address,
      landmark: this.deliveryDraft.landmark,
      note: this.deliveryDraft.note,
    }));
    this.onDeliveryFeeChange(fee);
    this.showDeliveryModal.set(false);
  }

  // ── Delivery info (only active when mode = DELIVERY) ──
  deliveryInfo = signal({
    recipientName: '',
    phone: '',
    address: '',
    landmark: '',
    note: '',
    fee: 0,
  });
  deliveryFeeChargeId: string | null = null;
  showOtherChargeForm = signal(false);
  newChargeLabelValue = '';
  newChargeAmountValue = 0;
  customers = signal<any[]>([]);
  selectedCustomerId: number | null = null;
  private pendingCustomerId: number | null = null;
  customerForm: any = { nameKm: '', nameEn: '', phone: '', type: 'INDIVIDUAL', creditLimit: 0 };
  customerPickerOpen = signal(false);
  customerSearchQuery = signal('');
  filteredCustomers = computed(() => {
    const q = this.customerSearchQuery().trim().toLowerCase();
    const all = this.customers();
    if (!q) return all;
    return all.filter(
      c =>
        (c.nameKm || '').toLowerCase().includes(q) ||
        (c.nameEn || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q)
    );
  });
  invoiceSettings = signal<any>({
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL',
  });
  posLayout = signal<TerminalMenuProfile>({
    preset: 'LOYVERSE_RESTAURANT',
    defaultMode: 'DINE_IN',
    defaultCashierSection: 'sale',
    enabledCashierSections: ['sale', 'orders', 'customers', 'tables'],
    showBarcode: true,
    showCustomerPanel: true,
    showHeldSales: true,
    showTables: true,
    showDeliveryOrders: true,
    showReceivables: true,
    showProductionInAdmin: true,
    showMoreOptionsButton: true,
    moreOptionsLabel: 'More Options',
    moreOptionsIcon: 'more_vert',
    showKeyboardShortcuts: true,
    showPayButton: true,
    payButtonLabel: 'Pay Now',
    payButtonIcon: 'credit_card',
    orderModes: [
      { id: 'DINE_IN', label: 'Dining In', icon: 'restaurant', enabled: true, order: 10 },
      { id: 'TAKEAWAY', label: 'Takeaway', icon: 'shopping_bag', enabled: true, order: 20 },
      { id: 'DELIVERY', label: 'Delivery', icon: 'local_shipping', enabled: true, order: 30 },
    ],
    showOtherCharges: true,
    otherChargesTitle: 'Other Charges',
    otherChargesIcon: 'add_circle',
    allowCustomOtherCharges: true,
    otherChargePresets: [
      {
        id: 'packaging',
        label: 'Pack',
        chargeLabel: 'Packaging',
        icon: 'inventory_2',
        enabled: true,
        order: 10,
        amountType: 'FIXED',
        amount: 1000,
        percent: 0,
        visibleInRestaurant: true,
        visibleInRetail: true,
      },
      {
        id: 'service_10',
        label: 'Service 10%',
        chargeLabel: 'Service Charge',
        icon: 'room_service',
        enabled: true,
        order: 20,
        amountType: 'PERCENT',
        amount: 0,
        percent: 10,
        visibleInRestaurant: true,
        visibleInRetail: true,
      },
      {
        id: 'rush',
        label: 'Rush',
        chargeLabel: 'Rush Fee',
        icon: 'bolt',
        enabled: true,
        order: 30,
        amountType: 'FIXED',
        amount: 2000,
        percent: 0,
        visibleInRestaurant: true,
        visibleInRetail: true,
      },
    ],
    menuSections: [],
    quickActions: [],
    categoryPresentation: [],
  });
  openTicketSettings = signal<OpenTicketSettings>({
    enableOpenTickets: true,
    enableTables: true,
    enableSplitMerge: true,
    enableTransfer: true,
    predefinedTicketPrefix: 'T',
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
    this.posLayout()
      .menuSections.filter(section => section.enabled)
      .filter(section => !['payment', 'more'].includes(section.id))
      .filter(section => this.sectionVisible(section))
      .sort((a, b) => a.order - b.order)
  );

  cashierQuickActions = computed(() =>
    this.posLayout()
      .quickActions.filter(action => action.enabled && this.quickActionVisible(action))
      .sort((a, b) => a.order - b.order)
  );

  enabledOrderModes = computed(() =>
    (this.posLayout().orderModes || [])
      .filter(orderMode => orderMode.enabled)
      .sort((a, b) => a.order - b.order)
  );

  enabledOtherChargePresets = computed(() =>
    (this.posLayout().otherChargePresets || [])
      .filter(preset => preset.enabled)
      .filter(preset =>
        this.isRestaurantMode() ? preset.visibleInRestaurant : preset.visibleInRetail
      )
      .sort((a, b) => a.order - b.order)
  );

  cartQuickActions = computed(() => {
    const cartActionIds = new Set(['hold', 'credit', 'clear', 'discount', 'note']);
    return this.posLayout()
      .quickActions.filter(action => cartActionIds.has(action.id))
      .filter(action => action.enabled && this.quickActionVisible(action))
      .sort((a, b) => a.order - b.order);
  });

  orderedCategories = computed(() => {
    const categories = this.productService.categories();
    const presentation = new Map(
      this.posLayout().categoryPresentation.map(item => [item.categoryId, item])
    );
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
    this.orderedCategories()
      .filter(category => {
        const config = this.posLayout().categoryPresentation.find(
          item => item.categoryId === category.id
        );
        return !!config?.visibleOnQuickBar || !!config?.favorite;
      })
      .slice(0, 6)
  );

  selectedProduct = signal<any | null>(null);
  modifierGroups = signal<ProductModifierGroup[]>([]);
  modifierSelections = signal<Record<number, number[]>>({});

  // tables = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];

  constructor() {
    this.currency.load();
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
    this.loadOpenTicketSettings();
    this.loadExchangeRate();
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
    // Auto open-shift prompt disabled — shift can still be opened via More Options
    // setTimeout(() => {
    //   if (!this.shiftService.currentShift()) {
    //     this.showShiftModal.set(true);
    //   }
    // }, 500);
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

    effect(
      () => {
        const items = this.orderService.cartItems();
        const subtotal = this.orderService.subtotal();
        const discount = this.orderService.invoiceDiscount();
        const tax = this.orderService.taxAmount();
        const total = this.orderService.total();
        this.customerDisplay.update(
          this.customerDisplay.fromCart(items, subtotal, discount, tax, total)
        );
      },
      { allowSignalWrites: true }
    );

    // Set default table when tables are loaded
    effect(
      () => {
        const tables = this.tableService.activeTables();
        if (tables.length > 0 && !this.selectedTable() && this.mode() === 'DINE_IN') {
          this.selectedTable.set(tables[0].tableNumber);
        }
      },
      { allowSignalWrites: true }
    );

    effect(
      () => {
        const currentShift = this.shiftService.currentShift();
        if (currentShift?.storeId) {
          this.selectedShiftStoreId.set(currentShift.storeId);
        }
      },
      { allowSignalWrites: true }
    );

    effect(
      () => {
        const revision = this.productService.catalogRevision();
        if (revision <= 0 || !this.network.online()) {
          return;
        }
        this.refreshProductCatalog();
      },
      { allowSignalWrites: true }
    );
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
    if (!this.enabledOrderModes().some(orderMode => orderMode.id === mode)) {
      this.toast.warning('This order mode is disabled in POS layout settings.');
      return;
    }
    if (mode === 'DINE_IN' && !this.canUseTables()) {
      this.toast.warning('Dine-in tables are disabled in POS layout settings.');
      return;
    }
    this.onModeChange(mode);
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
          this.addProductToCart(product);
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
        this.addProductToCart(product);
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
    this.addProductToCart(product, modifiers);
    this.showModifiers.set(false);
  }

  private addProductToCart(product: any, modifiers?: ModifierSelection) {
    const stepQty = this.getQuantityStep(product);
    const existingQty = this.getExistingCartQty(product.id, modifiers);
    const nextQty = this.normalizeQtyForProduct(product, existingQty + stepQty);
    const maxQty = this.getMaxSaleQty(product);
    if (maxQty !== null && nextQty > maxQty) {
      this.toast.warning(this.stockLimitMessage(product, maxQty));
      return;
    }
    this.orderService.addItem(product, modifiers, stepQty);
    this.toast.success(`Added ${product.nameEn} to cart`);
  }

  private getExistingCartQty(productId: number, modifiers?: ModifierSelection): number {
    return this.orderService
      .cartItems()
      .filter(
        item =>
          item.product.id === productId &&
          JSON.stringify(item.modifiers) === JSON.stringify(modifiers)
      )
      .reduce((sum, item) => sum + item.qty, 0);
  }

  private getQuantityStep(product: any): number {
    const baseGroup = String(product?.saleUnitBaseGroup || '').toUpperCase();
    const code = String(product?.saleUnitCode || '').toUpperCase();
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

  private normalizeQtyForProduct(product: any, qty: number): number {
    const step = this.getQuantityStep(product);
    const safeQty = Math.max(step, Number(qty) || step);
    const rounded = step >= 1 ? Math.round(safeQty) : Math.round(safeQty * 1000) / 1000;
    return Number(rounded.toFixed(3));
  }

  private getMaxSaleQty(product: any): number | null {
    if (!product?.trackInventory || product?.outOfStock) {
      return product?.outOfStock ? 0 : null;
    }
    const raw = Number(product.availableSaleQty ?? product.stock);
    if (!Number.isFinite(raw)) {
      return null;
    }
    const reservedInCurrentDraft =
      this.lastDraftSaleId || this.activeOpenTicketId ? this.getCartQty(product.id) : 0;
    return Math.max(0, Math.round((raw + reservedInCurrentDraft) * 1000) / 1000);
  }

  private stockLimitMessage(product: any, maxQty: number): string {
    const unit = product?.saleUnitCode || product?.stockUnitCode || '';
    const formattedQty =
      maxQty % 1 === 0 ? String(maxQty) : maxQty.toFixed(maxQty < 10 ? 2 : 1).replace(/\.?0+$/, '');
    return maxQty > 0
      ? `Only ${formattedQty}${unit ? ` ${unit}` : ''} available in stock`
      : `${product?.nameEn || 'Item'} is out of stock`;
  }

  incrementItem(id: string) {
    const item = this.orderService.cartItems().find(i => i.id === id);
    if (!item) return;
    const nextQty = item.qty + this.getQuantityStep(item.product);
    this.updateItemQty(id, nextQty);
  }

  updateItemPrice(event: { id: string; price: number }) {
    this.orderService.updateUnitPrice(event.id, event.price);
  }

  decrementItem(id: string) {
    const item = this.orderService.cartItems().find(i => i.id === id);
    if (!item) return;
    const step = this.getQuantityStep(item.product);
    if (item.qty <= step) {
      this.orderService.removeItem(id);
      this.toast.info('Item removed from cart');
      return;
    }
    this.orderService.updateQty(id, item.qty - step);
  }

  updateItemQty(id: string, qty: number) {
    const item = this.orderService.cartItems().find(i => i.id === id);
    if (!item) return;
    const safeQty = this.normalizeQtyForProduct(item.product, qty);
    const maxQty = this.getMaxSaleQty(item.product);
    if (maxQty !== null && safeQty > maxQty) {
      this.orderService.updateQty(id, maxQty);
      this.toast.warning(this.stockLimitMessage(item.product, maxQty));
      return;
    }
    this.orderService.updateQty(id, safeQty);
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
    const payments = Array.isArray(payload) ? payload : (payload?.payments ?? []);
    const workflow = !Array.isArray(payload) ? payload?.workflow : 'FULL';
    const shouldEmail = !Array.isArray(payload) && payload?.sendEmail && payload?.customerEmail;
    const customerEmail = !Array.isArray(payload) ? payload?.customerEmail : null;
    if (!this.network.online()) {
      const salePayload = this.buildSalePayload();
      this.orderService.enqueueOffline({ salePayload, payments }, 'create+pay');
      this.showPayment.set(false);
      if (!this.activeOpenTicketId) {
        this.orderService.clearCart();
        this.clearDraftReference();
      }
      this.toast.warning(
        this.activeOpenTicketId
          ? 'Sale queued for sync when online. Open ticket preserved for retry.'
          : 'Sale queued for sync when online'
      );
      return;
    }
    const pay = (saleId: number) => {
      const activeOpenTicketId = this.activeOpenTicketId;
      this.orderService.paySale(saleId, payments).subscribe({
        next: () => {
          this.refreshProductCatalog();
          if (workflow === 'PARTIAL_CREDIT') {
            this.orderService.creditSale(saleId).subscribe({
              next: () => {
                const finishCredit = () => {
                  this.orderService.clearCart();
                  this.showPayment.set(false);
                  this.clearDraftReference();
                  this.activeOpenTicketId = null;
                  this.orderService.loadHeldOrders();
                  this.loadCustomers();
                  this.toast.success(
                    'Partial payment collected and remaining balance saved to customer credit'
                  );
                };
                if (activeOpenTicketId) {
                  this.orderService.deleteOpenTicket(activeOpenTicketId).subscribe({
                    next: () => finishCredit(),
                    error: () => {
                      finishCredit();
                      this.toast.warning(
                        'Credit sale saved, but the open ticket could not be removed automatically.'
                      );
                    },
                  });
                  return;
                }
                finishCredit();
              },
              error: err => {
                const message =
                  err?.error?.message ||
                  'Payment collected, but failed to convert remaining balance to credit';
                this.showPayment.set(false);
                this.toast.error(message);
              },
            });
            return;
          }
          const finishSuccess = () => {
            this.orderService.clearCart();
            this.showPayment.set(false);
            this.clearDraftReference();
            this.activeOpenTicketId = null;
            this.orderService.loadHeldOrders();
            this.toast.success(
              print
                ? 'Payment completed. Opening print preview...'
                : 'Payment completed successfully!'
            );
          };
          if (shouldEmail && customerEmail) {
            this.sendEmailReceipt(saleId, customerEmail);
          }
          if (print) {
            const thermal = this.getReceiptFormat() === 'THERMAL';
            this.openBrowserInvoice(saleId, thermal, true);
          }
          if (activeOpenTicketId) {
            this.orderService.deleteOpenTicket(activeOpenTicketId).subscribe({
              next: () => finishSuccess(),
              error: () => {
                finishSuccess();
                this.toast.warning(
                  'Payment completed, but the open ticket could not be removed automatically.'
                );
              },
            });
            return;
          }
          finishSuccess();
        },
        error: err => {
          if (this.isStockValidationError(err)) {
            this.showPayment.set(false);
            this.toast.error(this.apiErrorMessage(err));
            this.refreshProductCatalog();
            return;
          }
          this.orderService.enqueueOffline({ saleId, payments }, 'pay');
          this.showPayment.set(false);
          this.toast.warning(
            this.activeOpenTicketId
              ? 'Payment queued for sync. Open ticket preserved for retry.'
              : 'Payment queued for sync'
          );
        },
      });
    };

    const salePayload = this.buildSalePayload();
    this.saveDraft(salePayload).subscribe({
      next: sale => pay(sale.id),
      error: err => {
        if (this.isStockValidationError(err)) {
          this.showPayment.set(false);
          this.toast.error(this.apiErrorMessage(err));
          this.refreshProductCatalog();
          return;
        }
        this.orderService.enqueueOffline({ salePayload, payments }, 'create+pay');
        this.showPayment.set(false);
        if (!this.activeOpenTicketId) {
          this.orderService.clearCart();
          this.clearDraftReference();
        }
        this.toast.error(
          this.activeOpenTicketId
            ? 'Failed to create sale immediately. Payment was queued and the open ticket was preserved.'
            : 'Failed to create sale, queued for retry'
        );
      },
    });
  }

  private sendEmailReceipt(saleId: number, email: string, customerNameOverride?: string) {
    const customer = this.customers().find(c => c.id === this.selectedCustomerId);
    const customerName = customerNameOverride || customer?.nameKm || customer?.nameEn || 'Customer';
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

  toggleShortcuts() {
    this.showShortcuts.update(value => !value);
  }

  @HostListener('document:keydown', ['$event'])
  handleGlobalShortcuts(event: KeyboardEvent) {
    if (event.ctrlKey && event.key === '/') {
      event.preventDefault();
      this.toggleShortcuts();
    }
    if (event.ctrlKey && event.key === '1') {
      this.setMode('DINE_IN');
    }
    if (event.ctrlKey && event.key === '2') {
      this.setMode('TAKEAWAY');
    }
    if (event.ctrlKey && event.key === '3') {
      this.setMode('DELIVERY');
    }
    if (event.ctrlKey && event.key.toLowerCase() === 'h') {
      this.holdOrder();
    }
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
    const salePayload = this.buildSalePayload();
    this.saveDraft(salePayload).subscribe({
      next: sale => {
        this.openBrowserInvoice(sale.id, thermal, false);
        this.toast.success('Bill generated. You can collect payment now.');
      },
      error: err => this.toast.error(this.apiErrorMessage(err) || 'Failed to generate bill'),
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

  private draftSignature(payload: any): string {
    return JSON.stringify(payload);
  }

  private rememberDraft(sale: any, payload: any) {
    this.lastDraftSaleId = Number(sale?.id ?? 0) || null;
    this.lastDraftSignature = this.lastDraftSaleId ? this.draftSignature(payload) : null;
  }

  private clearDraftReference() {
    this.lastDraftSaleId = null;
    this.lastDraftSignature = null;
  }

  private saveDraft(payload: any): Observable<any> {
    const signature = this.draftSignature(payload);
    if (this.lastDraftSaleId && this.lastDraftSignature === signature) {
      return of({ id: this.lastDraftSaleId });
    }
    const request = this.lastDraftSaleId
      ? this.orderService.updateSaleDraft(this.lastDraftSaleId, payload)
      : this.orderService.createSaleDraft(payload);
    return request.pipe(
      tap(sale => {
        this.rememberDraft(sale, payload);
        this.refreshProductCatalog();
      })
    );
  }

  private apiErrorMessage(err: any): string {
    return err?.error?.message || err?.message || '';
  }

  private isStockValidationError(err: any): boolean {
    return /insufficient stock|out of stock/i.test(this.apiErrorMessage(err));
  }

  private nonDeliveryChargesTotal(): number {
    return this.orderService
      .otherCharges()
      .filter(charge => charge.id !== this.deliveryFeeChargeId)
      .reduce((sum, charge) => sum + Number(charge.amount || 0), 0);
  }

  buildSalePayload() {
    const combinedNote = this.getCombinedNote();
    const tableId =
      this.mode() === 'DINE_IN' && this.selectedTable()
        ? this.getTableIdFromNumber(this.selectedTable()!)
        : null;
    const delivery = this.mode() === 'DELIVERY' ? this.deliveryInfo() : null;
    const customer = this.getSelectedCustomer();
    const deliveryCharge = delivery ? Math.max(0, Number(delivery.fee) || 0) : 0;

    return {
      clientRef: `pos_${Date.now()}`,
      customerId: this.selectedCustomerId,
      tableId,
      orderMode: this.mode(),
      paymentTerms: customer?.paymentTerms || 'CASH',
      invoiceDiscount: this.orderService.invoiceDiscount(),
      taxRate: this.orderService.taxRate(),
      deliveryCharge,
      otherCharge: this.nonDeliveryChargesTotal(),
      deliveryAddress: delivery ? delivery.address : null,
      deliveryLandmark: delivery ? delivery.landmark : null,
      deliveryRecipientName: delivery ? delivery.recipientName : null,
      deliveryPhone: delivery ? delivery.phone : null,
      deliveryNote: delivery ? delivery.note : null,
      note: this.orderNote,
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

  // ── Other charges helpers ──
  serviceCharge10(): number {
    return Math.round(this.orderService.subtotal() * 0.1);
  }

  addPresetCharge(preset: PosOtherChargePreset) {
    const amount =
      preset.amountType === 'PERCENT'
        ? this.percentChargeAmount(preset.percent)
        : this.fixedChargeAmount(preset.amount);
    this.addQuickCharge(preset.chargeLabel || preset.label, amount);
  }

  addQuickCharge(label: string, amount: number) {
    this.orderService.addOtherCharge(label, amount);
  }

  addCustomCharge() {
    const label = this.newChargeLabelValue.trim();
    const amount = Number(this.newChargeAmountValue) || 0;
    if (!label || amount <= 0) return;
    this.orderService.addOtherCharge(label, amount);
    this.newChargeLabelValue = '';
    this.newChargeAmountValue = 0;
    this.showOtherChargeForm.set(false);
  }

  private percentChargeAmount(percent: number): number {
    const raw = this.orderService.subtotal() * (Math.max(0, Number(percent || 0)) / 100);
    return this.getCurrency() === 'KHR' ? Math.round(raw) : Number(raw.toFixed(2));
  }

  private fixedChargeAmount(amount: number): number {
    const raw = Math.max(0, Number(amount || 0));
    if (this.getCurrency() === 'KHR') return Math.round(raw);
    return Number(raw.toFixed(2));
  }

  // ── Delivery fee: synced as an OtherCharge ──
  cartQtyMap = computed(() => {
    const map = new Map<number, number>();
    for (const item of this.orderService.cartItems()) {
      const id = item.product.id;
      map.set(id, (map.get(id) ?? 0) + item.qty);
    }
    return map;
  });

  getCartQty(productId: number): number {
    return this.cartQtyMap().get(productId) ?? 0;
  }

  setDeliveryField(
    field: 'recipientName' | 'phone' | 'address' | 'landmark' | 'note',
    value: string
  ) {
    this.deliveryInfo.update(d => ({ ...d, [field]: value }));
  }

  onDeliveryFeeChange(fee: number) {
    const safeAmt = Math.max(0, Number(fee) || 0);
    this.deliveryInfo.update(d => ({ ...d, fee: safeAmt }));
    if (this.deliveryFeeChargeId) {
      if (safeAmt > 0) {
        this.orderService.updateOtherCharge(this.deliveryFeeChargeId, 'Delivery Fee', safeAmt);
      } else {
        this.orderService.removeOtherCharge(this.deliveryFeeChargeId);
        this.deliveryFeeChargeId = null;
      }
    } else if (safeAmt > 0) {
      this.orderService.addOtherCharge('Delivery Fee', safeAmt);
      const charges = this.orderService.otherCharges();
      this.deliveryFeeChargeId = charges[charges.length - 1]?.id ?? null;
    }
  }

  onModeChange(newMode: string) {
    if (newMode !== 'DELIVERY' && this.deliveryFeeChargeId) {
      this.orderService.removeOtherCharge(this.deliveryFeeChargeId);
      this.deliveryFeeChargeId = null;
      this.deliveryInfo.set({
        recipientName: '',
        phone: '',
        address: '',
        landmark: '',
        note: '',
        fee: 0,
      });
    }
  }

  holdOrder() {
    if (!this.canUseOpenTickets()) {
      this.toast.warning('Draft sales are disabled in POS layout settings.');
      return;
    }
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
      this.clearDraftReference();
      this.activeOpenTicketId = null;
      this.toast.warning('Order queued for sync');
      return;
    }
    this.orderService
      .createOrUpdateOpenTicket(
        this.selectedCustomerId,
        this.getCombinedNote(),
        this.mode() === 'DINE_IN' ? this.selectedTable() : null,
        this.activeOpenTicketId
      )
      .subscribe({
        next: () => {
          this.orderService.clearCart();
          this.clearDraftReference();
          this.activeOpenTicketId = null;
          this.refreshProductCatalog();
          this.orderService.loadHeldOrders();
          this.toast.success('Order saved as open ticket');
        },
        error: err => {
          const message = err?.error?.message || 'Failed to save open ticket';
          this.toast.error(message);
        },
      });
  }

  resumeHeld(id: number) {
    this.resumeHeldSale(id, true);
  }

  private resumeHeldSale(id: number, showToast: boolean) {
    if (this.orderService.cartItems().length) {
      this.pendingResumeId.set(id);
      return;
    }
    this.doResumeSale(id, showToast);
  }

  confirmResume() {
    const id = this.pendingResumeId();
    if (id == null) return;
    this.pendingResumeId.set(null);
    this.doResumeSale(id, true);
  }

  private doResumeSale(id: number, showToast: boolean) {
    const cached = this.orderService.heldOrders().find(ticket => ticket.id === id);
    if (cached) {
      this.orderService.setCartFromHeldOrder(cached);
      this.activeOpenTicketId = id;
      this.clearDraftReference();
      this.selectedCustomerId = cached.customerId ?? null;
      this.orderNote = cached.comment || '';
      if (cached.tableName) {
        this.mode.set('DINE_IN');
        this.selectedTable.set(cached.tableName);
      }
      this.creditMode.set(false);
      this.showHold.set(false);
      if (showToast) {
        this.toast.success('Open ticket resumed');
      }
      return;
    }

    this.orderService.getOpenTicket(id).subscribe({
      next: ticket => {
        if (!ticket) {
          this.resumeSaleRecord(id, showToast);
          return;
        }
        const normalized = {
          id: Number(ticket.id),
          code: ticket.code || `#${ticket.id}`,
          status: ticket.status || 'HOLD',
          total: Number(ticket.total ?? 0),
          createdAt: ticket.createdAt || new Date().toISOString(),
          customerId: ticket.customerId ?? null,
          comment: ticket.comment ?? null,
          displayName: ticket.displayName ?? null,
          tableName: ticket.tableName ?? null,
          items: (ticket.items || ticket.cart || []).map((line: any, index: number) => ({
            id: String(line.id ?? `ticket_${ticket.id}_line_${index}`),
            product: {
              id: Number(line.product?.id ?? 0),
              sku: line.product?.sku ?? '',
              barcode: line.product?.barcode ?? '',
              nameEn: line.product?.nameEn ?? '',
              nameKm: line.product?.nameKm ?? '',
              price: Number(line.unitPrice ?? line.product?.price ?? 0),
              imageUrl: null,
            },
            qty: Number(line.qty ?? 1),
            discount: Number(line.discount ?? 0),
            unitPrice: Number(line.unitPrice ?? line.product?.price ?? 0),
            note: line.note,
            addedAt: Number(line.addedAt ?? Date.now()),
          })),
        };
        this.orderService.setCartFromHeldOrder(normalized as any);
        this.activeOpenTicketId = id;
        this.clearDraftReference();
        this.selectedCustomerId = normalized.customerId ?? null;
        this.orderNote = normalized.comment || '';
        if (normalized.tableName) {
          this.mode.set('DINE_IN');
          this.selectedTable.set(normalized.tableName);
        }
        this.creditMode.set(false);
        this.showHold.set(false);
        if (showToast) {
          this.toast.success('Open ticket resumed');
        }
      },
      error: () => this.resumeSaleRecord(id, showToast),
    });
  }

  private resumeSaleRecord(id: number, showToast: boolean) {
    this.orderService.getSaleById(id).subscribe({
      next: sale => {
        if (!sale) {
          this.toast.error('Draft sale not found');
          return;
        }
        const applySale = (resolvedSale: any, resumedFromHold: boolean) => {
          this.orderService.setCartFromSale(resolvedSale);
          this.activeOpenTicketId = null;
          this.selectedCustomerId = resolvedSale?.customerId ?? null;
          this.orderNote = resolvedSale?.note || '';
          this.mode.set((resolvedSale?.orderMode as OrderMode) || 'DINE_IN');
          this.selectedTable.set(resolvedSale?.tableNumber || null);
          const deliveryCharge = Math.max(0, Number(resolvedSale?.deliveryCharge || 0));
          const otherCharge = Math.max(0, Number(resolvedSale?.otherCharge || 0));
          this.deliveryInfo.set({
            recipientName: resolvedSale?.deliveryRecipientName || '',
            phone: resolvedSale?.deliveryPhone || '',
            address: resolvedSale?.deliveryAddress || '',
            landmark: resolvedSale?.deliveryLandmark || '',
            note: resolvedSale?.deliveryNote || '',
            fee: deliveryCharge,
          });
          const restoredCharges = [];
          if (deliveryCharge > 0) {
            restoredCharges.push({
              id: 'delivery_fee',
              label: 'Delivery Fee',
              amount: deliveryCharge,
            });
          }
          if (otherCharge > 0) {
            restoredCharges.push({
              id: 'other_charge',
              label: 'Other Charge',
              amount: otherCharge,
            });
          }
          this.orderService.otherCharges.set(restoredCharges);
          this.deliveryFeeChargeId = deliveryCharge > 0 ? 'delivery_fee' : null;
          this.rememberDraft(resolvedSale, this.buildSalePayload());
          this.creditMode.set(false);
          this.showHold.set(false);
          if (showToast) {
            this.toast.success(resumedFromHold ? 'Held sale resumed' : 'Draft sale resumed');
          }
        };

        if (sale.status === 'HOLD') {
          this.orderService.resumeSale(id).subscribe({
            next: resumedSale => applySale(resumedSale, true),
            error: err => {
              const message = err?.error?.message || 'Failed to resume held sale';
              this.toast.error(message);
            },
          });
          return;
        }

        applySale(sale, false);
      },
      error: err => {
        const message = err?.error?.message || 'Failed to resume draft sale';
        this.toast.error(message);
      },
    });
  }

  discardOrder() {
    if (!this.orderService.cartItems().length) {
      this.toast.warning('Cart is already empty');
      return;
    }
    this.showDiscardConfirm.set(true);
  }

  confirmDiscard() {
    this.showDiscardConfirm.set(false);
    this.orderService.clearCart();
    this.clearDraftReference();
    const preservedOpenTicket = this.activeOpenTicketId;
    this.activeOpenTicketId = null;
    this.toast.info(
      preservedOpenTicket ? 'Working copy discarded. Open ticket preserved.' : 'Order discarded'
    );
  }

  getSelectedCustomer() {
    return this.customers().find(c => c.id === this.selectedCustomerId) || null;
  }

  customerInitials(customer: any): string {
    const name = customer?.nameEn || customer?.nameKm || '';
    return (
      name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p: string) => p[0].toUpperCase())
        .join('') || '?'
    );
  }

  openCustomerPicker() {
    this.customerSearchQuery.set('');
    this.customerPickerOpen.set(true);
    setTimeout(
      () => (document.querySelector('.cust-search-input') as HTMLInputElement)?.focus(),
      50
    );
  }

  closeCustomerPicker() {
    this.customerPickerOpen.set(false);
    this.customerSearchQuery.set('');
  }

  pickCustomer(id: number | null) {
    this.selectedCustomerId = id;
    this.closeCustomerPicker();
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
    return (
      !!this.selectedCustomerId &&
      this.orderService.cartItems().length > 0 &&
      this.network.online() &&
      !this.creditLimitExceeded() &&
      Number(this.orderService.total()) > 0
    );
  }

  creditSaleTooltip(): string {
    if (!this.selectedCustomerId) return this.t('pos.cashier.credit_tooltip_select_customer');
    if (!this.orderService.cartItems().length)
      return this.t('pos.cashier.credit_tooltip_add_items');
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
      const activeOpenTicketId = this.activeOpenTicketId;
      this.orderService.creditSale(saleId).subscribe({
        next: () => {
          this.refreshProductCatalog();
          const finishSuccess = () => {
            this.orderService.clearCart();
            this.clearDraftReference();
            this.activeOpenTicketId = null;
            this.orderService.loadHeldOrders();
            this.loadCustomers();
            this.toast.success('Sale saved on customer credit');
          };
          if (activeOpenTicketId) {
            this.orderService.deleteOpenTicket(activeOpenTicketId).subscribe({
              next: () => finishSuccess(),
              error: () => {
                finishSuccess();
                this.toast.warning(
                  'Credit sale saved, but the open ticket could not be removed automatically.'
                );
              },
            });
            return;
          }
          finishSuccess();
        },
        error: err => {
          this.toast.error(this.apiErrorMessage(err) || 'Failed to save credit sale');
          if (this.isStockValidationError(err)) {
            this.refreshProductCatalog();
          }
        },
      });
    };

    const salePayload = this.buildSalePayload();
    this.saveDraft(salePayload).subscribe({
      next: sale => finalizeCredit(sale.id),
      error: err => {
        this.toast.error(this.apiErrorMessage(err) || 'Failed to create sale draft for credit');
        if (this.isStockValidationError(err)) {
          this.refreshProductCatalog();
        }
      },
    });
  }

  private refreshProductCatalog() {
    this.productService.loadProducts(this.query, this.selectedCategory());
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
      next: receipt => {
        const maxAmount = Number(receipt?.paidAmount ?? receipt?.grandTotal ?? receipt?.total ?? 0);
        this.refundReceiptEmail = String(receipt?.customerEmail || '').trim();
        this.refundForm.set({
          saleId,
          amount: maxAmount,
          maxAmount,
          method: 'CASH',
          reason: '',
        });
        const lines = (receipt?.lines || [])
          .map((line: any) => {
            const soldQty = Number(line.qty || 0);
            const refundedQty = Number(line.refundedQty || 0);
            const refundableQty = Math.max(0, soldQty - refundedQty);
            const lineTotal = Number(line.lineTotal);
            const unitPrice = Number(line.unitPrice || 0);
            const effectiveUnitPrice =
              soldQty > 0 && Number.isFinite(lineTotal) && lineTotal > 0
                ? Number((lineTotal / soldQty).toFixed(2))
                : unitPrice;
            return {
              saleLineId: Number(line.saleLineId || 0),
              name: line.nameKm || line.nameEn || 'Item',
              soldQty,
              refundedQty,
              refundableQty,
              unitPrice: effectiveUnitPrice,
              selectedQty: 0,
            } satisfies RefundLineForm;
          })
          .filter((line: RefundLineForm) => line.saleLineId > 0 && line.refundableQty > 0);
        this.refundLines.set(lines);
      },
      error: err => {
        this.refundPreviewSaleId.set(null);
        this.toast.error(err.error?.message || 'Failed to load refundable sale');
      },
      complete: () => this.refundPreviewLoading.set(false),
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
            ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(
              String(sale.status || '').toUpperCase()
            )
          )
          .slice(0, 25);
        this.recentRefundSales.set(sales);
      },
      error: () => {
        this.recentRefundSales.set([]);
      },
      complete: () => {
        this.refundSalesLoading.set(false);
      },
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
    const calculatedAmount = lines.reduce(
      (sum, line) => sum + line.selectedQty * line.unitPrice,
      0
    );
    this.refundForm.set({ ...this.refundForm(), amount: Number(calculatedAmount.toFixed(2)) });
  }

  selectedRefundLines() {
    return this.refundLines()
      .filter(line => line.selectedQty > 0)
      .map(line => ({
        saleLineId: line.saleLineId,
        quantity: Number(line.selectedQty),
      }));
  }

  refundRequiresApproval() {
    const payload = this.refundForm();
    const amount = Number(payload.amount || 0);
    const maxAmount = Number(payload.maxAmount || 0);
    const selectedLines = this.selectedRefundLines();
    return (
      selectedLines.length === 0 ||
      String(payload.method || '').toUpperCase() !== 'CASH' ||
      amount >= maxAmount ||
      amount >= 50
    );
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
      reason: payload.reason,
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
      forceApproval: true,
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
      error: err => this.toast.error(err.error?.message || 'Failed to process refund'),
      complete: () => this.refundLoading.set(false),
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
      error: err => {
        this.toast.error(err?.error?.message || 'Failed to open shift');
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

  khrPerUsd = signal(4100);

  loadExchangeRate() {
    this.settingsData.listCurrencies({ page: 0, size: 50 }).subscribe({
      next: res => {
        const list = (res as any)?.content ?? res ?? [];
        const khr = list.find((c: any) => c.code === 'KHR' && c.active !== false);
        if (khr?.exchangeRate && khr.exchangeRate > 1) {
          this.khrPerUsd.set(khr.exchangeRate);
        }
      },
      error: () => {
        /* keep default 4100 */
      },
    });
  }

  loadPosLayout() {
    this.settingsData.getPosLayout().subscribe({
      next: layout => {
        this.applyPosLayout(layout);
      },
    });
  }

  loadOpenTicketSettings() {
    this.settingsData.getOpenTicketSettings().subscribe({
      next: settings => {
        this.openTicketSettings.set(settings);
        this.applyOpenTicketRules(settings);
      },
    });
  }

  private applyPosLayout(layout: TerminalMenuProfile) {
    this.posLayout.set(layout);
    const enabledMode = (layout.orderModes || []).some(
      orderMode => orderMode.enabled && orderMode.id === layout.defaultMode
    )
      ? layout.defaultMode
      : (layout.orderModes || []).find(orderMode => orderMode.enabled)?.id || 'TAKEAWAY';
    this.mode.set(enabledMode || 'TAKEAWAY');
    this.activeTopSection.set(layout.defaultCashierSection || 'sale');
    this.applyOpenTicketRules(this.openTicketSettings());
  }

  private applyOpenTicketRules(settings: OpenTicketSettings) {
    const currentLayout = this.posLayout();
    const nextLayout: TerminalMenuProfile = {
      ...currentLayout,
      showHeldSales: settings.enableOpenTickets !== false && currentLayout.showHeldSales !== false,
      showTables: settings.enableTables !== false && currentLayout.showTables !== false,
      quickActions: currentLayout.quickActions.map(action =>
        action.id === 'hold'
          ? { ...action, enabled: action.enabled && settings.enableOpenTickets !== false }
          : action
      ),
      menuSections: currentLayout.menuSections.map(section =>
        section.id === 'tables'
          ? { ...section, enabled: section.enabled && settings.enableTables !== false }
          : section
      ),
    };
    if (!nextLayout.showTables && this.mode() === 'DINE_IN') {
      this.mode.set(
        this.enabledOrderModes().find(orderMode => orderMode.id !== 'DINE_IN')?.id || 'TAKEAWAY'
      );
    }
    if (
      !nextLayout.menuSections.some(
        section => section.enabled && section.id === this.activeTopSection()
      )
    ) {
      this.activeTopSection.set(
        nextLayout.menuSections.find(section => section.enabled)?.id || 'sale'
      );
    }
    this.posLayout.set(nextLayout);
  }

  loadStores() {
    this.api.get<any[]>('/api/stores').subscribe({
      next: res => {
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
      },
    });
  }

  private ensureShiftOpen(actionLabel: string) {
    if (this.businessSettings()?.requireShiftForSales === false) {
      return true;
    }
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
    return formatCurrency(value, this.getCurrency());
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
    else if (this.moreActionsOpen()) this.moreActionsOpen.set(false);
    else if (this.customerActionsOpen()) this.customerActionsOpen.set(false);
    else if (this.showShortcuts()) this.showShortcuts.set(false);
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
    // Tables only makes sense in Dine-In mode; all other sections rely on section.enabled from settings
    if (section.id === 'tables') return this.isRestaurantMode();
    return true;
  }

  quickActionVisible(action: PosQuickAction) {
    if (action.id === 'shortcuts' && this.posLayout().showKeyboardShortcuts === false) return false;
    return this.isRestaurantMode() ? action.visibleInRestaurant : action.visibleInRetail;
  }

  quickActionDisabled(actionId: string) {
    return actionId === 'credit' && !this.canCreditSale();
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
      case 'tickets':
        this.router.navigate(['/draftsale']);
        break;
      case 'orders':
        this.router.navigate(['/salehistory']);
        break;
      case 'tables':
        this.showTableSelector.set(true);
        break;
      case 'customers':
        this.openCustomerPicker();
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
    if (this.quickActionDisabled(actionId)) return;
    switch (actionId) {
      case 'hold':
        if (!this.canUseOpenTickets()) {
          this.toast.warning('Draft sales are disabled in POS layout settings.');
          return;
        }
        this.holdOrder();
        break;
      case 'orders':
        this.router.navigate(['/salehistory']);
        break;
      case 'discount':
        this.openDiscount();
        break;
      case 'customer':
        this.router.navigate(['/customers']);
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
      case 'bill':
        this.printBillBeforePay();
        break;
      case 'refund':
        this.openRefundEntryModal();
        break;
      case 'credit':
        this.creditSale();
        break;
      case 'shortcuts':
        this.toggleShortcuts();
        break;
      default:
        break;
    }
  }

  canUseOpenTickets(): boolean {
    return (
      this.openTicketSettings().enableOpenTickets !== false &&
      this.posLayout().showHeldSales !== false
    );
  }

  canUseTables(): boolean {
    return (
      this.openTicketSettings().enableTables !== false && this.posLayout().showTables !== false
    );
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
      setTimeout(() => this.focusFirstMenuItem('.ptb-more-menu .ptb-more-item'));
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
    this.closeCustomerPicker();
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

    if (!target.closest('.ptb-more-menu') && !target.closest('.ptb-more-btn')) {
      this.moreActionsOpen.set(false);
    }

    if (!target.closest('.customer-actions-menu') && !target.closest('.customer-actions-trigger')) {
      this.customerActionsOpen.set(false);
    }

    if (
      !target.closest('.cust-dropdown') &&
      !target.closest('.cust-selected-card') &&
      !target.closest('.customer-mobile-card') &&
      !target.closest('.cart-customer-card')
    ) {
      this.customerPickerOpen.set(false);
    }

    if (!target.closest('.ptb-shortcuts-popup') && !target.closest('.ptb-shortcut-btn')) {
      this.showShortcuts.set(false);
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  onDocumentEscape(event: KeyboardEvent) {
    if (this.moreActionsOpen()) {
      this.moreActionsOpen.set(false);
      this.focusTrigger('.ptb-more-btn');
      event.preventDefault();
      return;
    }
    if (this.customerActionsOpen()) {
      this.customerActionsOpen.set(false);
      this.focusTrigger('.customer-actions-trigger');
      event.preventDefault();
      return;
    }
    if (this.showShortcuts()) {
      this.showShortcuts.set(false);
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
      if (this.handleMenuNavigation(event, '.ptb-more-menu .ptb-more-item')) {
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
    const currentIndex = items.findIndex(item => item === active);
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
    return Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
      item => !item.hasAttribute('disabled')
    );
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
    ).filter(element => !element.hasAttribute('disabled'));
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

  sectionLabel(section: PosMenuSection): string {
    if (section.label?.trim()) return section.label;
    const keyMap: Record<string, string> = {
      sale: 'pos.cashier.sale',
      orders: 'pos.cashier.sale_history',
      tickets: 'pos.cashier.open_draft',
      customers: 'pos.cashier.customers',
      tables: 'pos.cashier.tables',
    };
    return keyMap[section.id] ? this.t(keyMap[section.id]) : section.label;
  }

  quickActionLabel(action: PosQuickAction): string {
    if (action.label?.trim()) return action.label;
    const keyMap: Record<string, string> = {
      hold: 'pos.cashier.save_draft',
      tickets: 'pos.cashier.open_draft',
      orders: 'pos.cashier.sale_history',
      discount: 'pos.cashier.discount',
      customer: 'pos.cashier.customer',
      note: 'pos.cashier.note',
      clear: 'common.clear',
      charge: 'pos.cashier.charge',
      bill: 'pos.cashier.print_bill',
      refund: 'pos.cashier.refund_sale',
      credit: 'pos.cashier.credit_sale',
    };
    if (action.id === 'shortcuts') return action.label || 'Keyboard shortcuts';
    return keyMap[action.id] ? this.t(keyMap[action.id]) : action.label;
  }

  orderModeLabel(orderMode: { id: OrderMode; label: string }): string {
    const keyMap: Record<OrderMode, string> = {
      DINE_IN: 'pos.cashier.mode_dine_in',
      TAKEAWAY: 'pos.cashier.mode_takeaway',
      DELIVERY: 'pos.cashier.mode_delivery',
    };
    return orderMode.label || this.t(keyMap[orderMode.id]);
  }
}
