import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { authSignal, hasAuthPermission } from '../../core/auth/auth.store';
import {
  Category,
  Product,
  ProductBundleComponent,
  ProductConversion,
  ProductHistoryEntry,
  ProductImage,
  Unit,
} from '../../pos/models/product.model';
import { ImageUploadFieldComponent } from '../../shared/components/image-upload-field.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { MoreMenuComponent } from '../../shared/components/more-menu.component';

type ProductFilterOption = 'ALL' | 'YES' | 'NO';
type ProductStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type ProductWorkspaceMode = 'CATALOG' | 'PRICE_LISTS';
type ConversionType = 'PURCHASE_TO_STOCK' | 'PACK_BREAK' | 'PRODUCTION';

interface ProductFormModel {
  id: number | null;
  sku: string;
  barcode: string;
  nameEn: string;
  nameKm: string;
  cost: number;
  price: number;
  active: boolean;
  sellable: boolean;
  purchasable: boolean;
  trackInventory: boolean;
  productType: string;
  parentProductId: number | null;
  variantLabel: string;
  bundleMode: string;
  lowStockThreshold: number;
  categoryId: number | null;
  saleUnitId: number | null;
  purchaseUnitId: number | null;
  stockUnitId: number | null;
  imageUrl: string;
  images: { url: string; primary: boolean }[];
  bundleComponents: ProductBundleComponent[];
}

interface PriceListItemFormModel {
  productId: number | null;
  price: number;
}

interface PriceListFormModel {
  id: number | null;
  name: string;
  currencyCode: string;
  customerGroup: string;
  storeId: number | null;
  startsAt: string;
  endsAt: string;
  priority: number;
  active: boolean;
  items: PriceListItemFormModel[];
}

interface ConversionFormModel {
  id: number | null;
  targetProductId: number | null;
  sourceUnitId: number | null;
  targetUnitId: number | null;
  ratio: number;
  conversionType: ConversionType;
}

interface ProductPageResponse {
  content: Product[];
  totalPages: number;
  totalElements: number;
}

@Component({
  selector: 'app-products-page',
  imports: [CommonModule, FormsModule, IconComponent, MoreMenuComponent, RouterLink],
  template: `
    <div class="pos-page animate-slideUp product-workspace">
      <section class="qb-products-hero">
        <div class="qb-products-hero-top">
          <div>
            <div class="qb-products-eyebrow">{{ t('products.catalog.label') }}</div>
            <h1>{{ t('products.heading') }}</h1>
          </div>
          <div class="qb-products-hero-actions">
            <a class="qb-products-primary" routerLink="/products/new"
              ><app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              {{ t('products.btn.new_product') }}</a
            >
            <button
              class="qb-products-icon-btn"
              (click)="loadProducts()"
              [disabled]="loading()"
              title="Refresh"
            >
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>

        <div class="qb-products-summary">
          <div class="qb-products-metric">
            <strong>{{ totalElements() }}</strong>
            <span>{{ t('products.stat.total') }}</span>
          </div>
          <div class="qb-products-metric">
            <strong>{{ activeCount() }}</strong>
            <span>{{ t('products.stat.active') }}</span>
          </div>
          <div class="qb-products-metric">
            <strong>{{ lowStockCount() }}</strong>
            <span>{{ t('products.stat.low_stock') }}</span>
          </div>
          <div class="qb-products-metric">
            <strong
              >{{ currencySymbol() }} {{ estimatedInventoryValue() | number: '1.0-0' }}</strong
            >
            <span>{{ t('products.stat.stock_value') }}</span>
          </div>
        </div>
        <div class="qb-products-bar">
          <span class="qb-products-bar-blue"></span>
          <span class="qb-products-bar-green"></span>
          <span class="qb-products-bar-orange"></span>
          <span class="qb-products-bar-gray"></span>
        </div>
      </section>

      <section class="qb-products-table-section">
        <div class="qb-toolbar">
          <div class="qb-toolbar-search">
            <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
            <input
              class="qb-products-search-input"
              [placeholder]="t('products.filter.search_placeholder')"
              [ngModel]="query"
              (ngModelChange)="onQueryChange($event)"
              (keyup.enter)="applyFilters()"
            />
          </div>
          <div class="qb-filter-shell">
            <select class="qb-filter" [(ngModel)]="categoryFilter" (change)="applyFilters()">
              <option [ngValue]="null">{{ t('products.filter.all_categories') }}</option>
              @for (c of categories(); track c) {
                <option [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
              }
            </select>
          </div>
          <div class="qb-filter-shell">
            <select class="qb-filter" [(ngModel)]="statusFilter" (change)="applyFilters()">
              <option value="ALL">{{ t('products.filter.all_statuses') }}</option>
              <option value="ACTIVE">{{ t('products.filter.status_active') }}</option>
              <option value="INACTIVE">{{ t('products.filter.status_inactive') }}</option>
            </select>
          </div>
          <div class="qb-filter-shell">
            <select class="qb-filter" [(ngModel)]="productTypeFilter" (change)="applyFilters()">
              <option [ngValue]="null">{{ t('products.filter.all_types') }}</option>
              @for (type of productTypes; track type) {
                <option [ngValue]="type">{{ typeLabel(type) }}</option>
              }
            </select>
          </div>
          <div class="qb-toolbar-buttons">
            <button class="qb-products-icon-btn" (click)="exportProducts()" title="Export">
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            </button>
            <button class="qb-products-clear-btn" (click)="clearFilters()" title="Clear filters">
              <app-icon name="close" size="0.9rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>
        <div class="qb-products-subtoolbar">
          <span class="qb-products-count"
            >{{ products().length }} {{ t('products.filter.results') }}</span
          >
          <span
            >{{ t('products.pagination.page') }} {{ page() + 1 }} {{ t('products.pagination.of') }}
            {{ totalPages() || 1 }}</span
          >
        </div>

        @if (products().length === 0) {
          <div class="empty-state">
            <app-icon name="inventory" size="4rem" ariaHidden="true"></app-icon>
            <strong>{{ t('products.empty.title') }}</strong>
            <span>{{ t('products.empty.subtitle') }}</span>
          </div>
        }

        <div class="products-table-shell">
          <div class="products-table-header">
            <div class="products-check-col">
              <input type="checkbox" aria-label="Select all products" />
            </div>
            <div>{{ t('products.table.name') }}</div>
            <div>{{ t('products.table.category') }}</div>
            <div>{{ t('products.table.quantity') }}</div>
            <div>{{ t('products.table.price') }}</div>
            <div>{{ t('products.table.status') }}</div>
            <div class="text-right">{{ t('products.table.actions') }}</div>
          </div>

          @if (products().length > 0) {
            <div class="products-table-body">
              @for (product of products(); track product) {
                <div class="products-row">
                  <div class="products-check-col">
                    <input type="checkbox" [attr.aria-label]="'Select ' + product.sku" />
                  </div>
                  <a
                    class="products-main product-content-link"
                    [routerLink]="['/products', product.id]"
                  >
                    <div class="product-thumb">
                      @if (product.imageUrl) {
                        <img [src]="secureImageUrl(product.imageUrl)" [alt]="product.nameEn" />
                      } @else {
                        <app-icon name="inventory_2" size="1.5rem" ariaHidden="true"></app-icon>
                      }
                    </div>
                    <div class="min-w-0">
                      <div class="font-semibold text-slate-900 line-clamp-1">
                        {{ product.nameEn }}
                      </div>
                      <div class="qb-product-code-line line-clamp-1">
                        {{ product.sku }}
                        @if (product.barcode) {
                          <span> · {{ product.barcode }}</span>
                        }
                      </div>
                    </div>
                  </a>
                  <div class="text-sm text-slate-600">
                    <span
                      class="qb-category-pill"
                      [ngClass]="
                        categoryPillClass(product.categoryNameEn || product.categoryNameKm || '')
                      "
                    >
                      {{
                        product.categoryNameEn ||
                          product.categoryNameKm ||
                          t('products.row.unassigned')
                      }}
                    </span>
                  </div>
                  <div class="text-sm text-slate-600">
                    <div class="qb-qty-value">
                      {{ product.stock ?? 0 }}
                      <span>{{ product.stockUnitCode || t('products.row.each') }}</span>
                    </div>
                    <div
                      class="text-xs"
                      [ngClass]="
                        product.outOfStock
                          ? 'text-rose-600'
                          : product.lowStock
                            ? 'text-amber-600'
                            : 'text-slate-400'
                      "
                    >
                      @if (product.trackInventory) {
                        {{
                          product.outOfStock
                            ? t('products.row.out_of_stock')
                            : product.lowStock
                              ? t('products.row.low_stock')
                              : t('products.row.in_stock')
                        }}
                      } @else {
                        {{ t('products.row.inventory_off') }}
                      }
                    </div>
                  </div>
                  <div class="text-sm text-slate-600">
                    <div class="qb-price-value">
                      {{ currencySymbol() }} {{ product.price | number: '1.2-2' }}
                    </div>
                    <div class="text-xs text-slate-500">
                      {{ t('products.row.cost') }} {{ product.cost || 0 | number: '1.2-2' }}
                    </div>
                  </div>
                  <div class="behavior-badges">
                    <span class="qb-status-pill" [ngClass]="statusPillClass(product)">
                      {{ productStatusLabel(product) }}
                    </span>
                  </div>
                  <div class="products-actions relative">
                    <app-more-menu
                      [items]="[
                        { label: t('products.action.edit'), action: 'edit' },
                        { label: t('products.action.history'), action: 'history' },
                        {
                          label: t('products.action.adjust'),
                          action: 'adjust',
                          disabled: !product.trackInventory,
                        },
                        {
                          label: product.active
                            ? t('products.action.archive')
                            : t('products.action.restore'),
                          action: 'archive',
                        },
                      ]"
                      (select)="handleProductAction($event, product)"
                    >
                    </app-more-menu>
                  </div>
                </div>
              }
            </div>
          }

          <div class="qb-table-footer">
            <div class="text-xs text-slate-500">
              {{ products().length }} {{ t('products.filter.results') }}
            </div>
            <div class="qb-products-page-controls">
              <button
                class="qb-page-btn"
                (click)="previousPage()"
                [disabled]="page() === 0"
                title="Previous page"
              >
                &lsaquo;
              </button>
              <span
                >{{ t('products.pagination.page') }} {{ page() + 1 }}
                {{ t('products.pagination.of') }} {{ totalPages() || 1 }}</span
              >
              <button
                class="qb-page-btn"
                (click)="nextPage()"
                [disabled]="page() + 1 >= totalPages()"
                title="Next page"
              >
                &rsaquo;
              </button>
            </div>
          </div>
        </div>
      </section>

      @if (drawerOpen()) {
        <div class="drawer-overlay" (click)="closeDrawer()"></div>
      }
      @if (drawerOpen()) {
        <aside class="product-drawer" (click)="$event.stopPropagation()">
          <div class="drawer-header">
            <div>
              <div class="pos-label">
                <app-icon name="inventory_2" size="1.1rem" ariaHidden="true"></app-icon>
                {{ t('products.drawer.label') }}
              </div>
              <div class="text-2xl font-semibold text-slate-900">
                {{
                  isHistoryMode()
                    ? t('products.drawer.history')
                    : isEditing()
                      ? t('products.drawer.edit_product')
                      : t('products.drawer.add_product')
                }}
              </div>
              @if (!isHistoryMode()) {
                <div class="text-sm text-slate-500">
                  {{ t('products.drawer.configure_subtitle') }}
                </div>
              }
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">
              {{ t('products.drawer.close') }}
            </button>
          </div>
          @if (isHistoryMode()) {
            <div class="drawer-body">
              <div class="drawer-section">
                <div class="drawer-section-title">{{ t('products.drawer.history') }}</div>
                @if (history().length === 0) {
                  <div class="text-sm text-slate-400">{{ t('products.drawer.no_activity') }}</div>
                }
                @if (history().length > 0) {
                  <div class="history-list">
                    @for (entry of history(); track entry) {
                      <div class="history-item">
                        <div>
                          <strong>{{ entry.eventType }}</strong>
                          <div class="text-xs text-slate-500">
                            {{ entry.source }} • {{ entry.createdAt | date: 'medium' }}
                          </div>
                        </div>
                        <div class="text-right">
                          <div class="font-semibold">{{ entry.quantity }}</div>
                          <div class="text-xs text-slate-400">
                            {{ entry.notes || t('products.field.no_notes') }}
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          }
          @if (!isHistoryMode()) {
            <div class="drawer-body">
              <div class="drawer-section">
                <div class="drawer-section-title">{{ t('products.section.basics') }}</div>
                <div class="grid gap-3 md:grid-cols-2">
                  <div>
                    <label class="pos-label">{{ t('products.field.sku') }}</label>
                    <input
                      class="pos-input"
                      [ngModel]="form().sku"
                      (ngModelChange)="updateField('sku', $event)"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.barcode') }}</label>
                    <input
                      class="pos-input"
                      [ngModel]="form().barcode"
                      (ngModelChange)="updateField('barcode', $event)"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.name_en') }}</label>
                    <input
                      class="pos-input"
                      [ngModel]="form().nameEn"
                      (ngModelChange)="updateField('nameEn', $event)"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.name_km') }}</label>
                    <input
                      class="pos-input"
                      [ngModel]="form().nameKm"
                      (ngModelChange)="updateField('nameKm', $event)"
                    />
                  </div>
                  <div>
                    <div class="flex items-center justify-between">
                      <label class="pos-label">{{ t('products.field.category') }}</label>
                      @if (canManageCategory()) {
                        <button
                          class="pos-secondary-button min-h-0 px-2.5 py-1.5"
                          (click)="openQuickCategoryModal()"
                          type="button"
                        >
                          <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                        </button>
                      }
                    </div>
                    <select
                      class="pos-input"
                      [ngModel]="form().categoryId"
                      (ngModelChange)="updateField('categoryId', $event)"
                    >
                      <option [ngValue]="null">{{ t('products.field.select_category') }}</option>
                      @for (c of categories(); track c) {
                        <option [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.type') }}</label>
                    <select
                      class="pos-input"
                      [ngModel]="form().productType"
                      (ngModelChange)="updateField('productType', $event)"
                    >
                      @for (type of productTypes; track type) {
                        <option [ngValue]="type">{{ typeLabel(type) }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.parent_product') }}</label>
                    <select
                      class="pos-input"
                      [ngModel]="form().parentProductId"
                      (ngModelChange)="updateField('parentProductId', $event)"
                    >
                      <option [ngValue]="null">{{ t('products.field.no_parent') }}</option>
                      @for (product of inventoryProducts(); track product) {
                        <option [ngValue]="product.id">{{ product.nameEn }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.variant_label') }}</label>
                    <input
                      class="pos-input"
                      [ngModel]="form().variantLabel"
                      (ngModelChange)="updateField('variantLabel', $event)"
                      [placeholder]="t('products.field.variant_placeholder')"
                    />
                  </div>
                </div>
              </div>
              <div class="drawer-section">
                <div class="drawer-section-title">{{ t('products.section.sales_pricing') }}</div>
                <div class="grid gap-3 md:grid-cols-2">
                  <div>
                    <label class="pos-label"
                      >{{ t('products.field.price') }} ({{ currencySymbol() }})</label
                    >
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="form().price"
                      (ngModelChange)="updateNumber('price', $event)"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.sale_unit') }}</label>
                    <select
                      class="pos-input"
                      [ngModel]="form().saleUnitId"
                      (ngModelChange)="updateField('saleUnitId', $event)"
                    >
                      @for (unit of units(); track unit) {
                        <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                      }
                    </select>
                  </div>
                </div>
                <div class="toggle-grid">
                  <label class="toggle-card">
                    <input
                      type="checkbox"
                      [checked]="form().sellable"
                      (change)="updateField('sellable', $any($event.target).checked)"
                    />
                    <span>{{ t('products.field.show_in_pos') }}</span>
                  </label>
                  <label class="toggle-card">
                    <input
                      type="checkbox"
                      [checked]="form().active"
                      (change)="updateField('active', $any($event.target).checked)"
                    />
                    <span>{{ t('products.field.record_active') }}</span>
                  </label>
                </div>
              </div>
              <div class="drawer-section">
                <div class="drawer-section-title">{{ t('products.section.inventory') }}</div>
                <div class="grid gap-3 md:grid-cols-2">
                  <div>
                    <label class="pos-label"
                      >{{ t('products.field.cost') }} ({{ currencySymbol() }})</label
                    >
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="form().cost"
                      (ngModelChange)="updateNumber('cost', $event)"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.threshold') }}</label>
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="form().lowStockThreshold"
                      (ngModelChange)="updateNumber('lowStockThreshold', $event)"
                    />
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.purchase_unit') }}</label>
                    <select
                      class="pos-input"
                      [ngModel]="form().purchaseUnitId"
                      (ngModelChange)="updateField('purchaseUnitId', $event)"
                    >
                      @for (unit of units(); track unit) {
                        <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.stock_unit') }}</label>
                    <select
                      class="pos-input"
                      [ngModel]="form().stockUnitId"
                      (ngModelChange)="updateField('stockUnitId', $event)"
                    >
                      @for (unit of units(); track unit) {
                        <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                      }
                    </select>
                  </div>
                </div>
                <div class="toggle-grid">
                  <label class="toggle-card">
                    <input
                      type="checkbox"
                      [checked]="form().trackInventory"
                      (change)="updateField('trackInventory', $any($event.target).checked)"
                    />
                    <span>{{ t('products.field.track_inventory') }}</span>
                  </label>
                  <label class="toggle-card">
                    <input
                      type="checkbox"
                      [checked]="form().purchasable"
                      (change)="updateField('purchasable', $any($event.target).checked)"
                    />
                    <span>{{ t('products.field.allowed_in_po') }}</span>
                  </label>
                </div>
              </div>
              <div class="drawer-section">
                <div class="drawer-section-title">{{ t('products.section.media') }}</div>
                <app-image-upload-field
                  [title]="t('products.field.primary_image')"
                  [value]="form().imageUrl"
                  (valueChange)="updateField('imageUrl', $event)"
                ></app-image-upload-field>
                <div class="mt-4 flex items-center justify-between">
                  <label class="pos-label">{{ t('products.field.additional_images') }}</label>
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    (click)="addImage()"
                    type="button"
                  >
                    <app-icon name="add_photo_alternate" size="1rem" ariaHidden="true"></app-icon>
                    {{ t('products.field.add_image') }}
                  </button>
                </div>
                @if (form().images.length === 0) {
                  <div class="text-xs text-slate-400">
                    {{ t('products.field.no_extra_images') }}
                  </div>
                }
                @for (img of form().images; track img; let i = $index) {
                  <div class="mt-2 grid gap-2 md:grid-cols-[1fr_auto_auto]">
                    <app-image-upload-field
                      [title]="t('products.field.additional_image')"
                      [value]="img.url"
                      (valueChange)="updateImageUrl(i, $event)"
                    ></app-image-upload-field>
                    <button
                      class="pos-secondary-button"
                      [ngClass]="img.primary ? 'border-emerald-300 text-emerald-700' : ''"
                      (click)="setPrimary(i)"
                      type="button"
                    >
                      {{
                        img.primary ? t('products.field.primary') : t('products.field.set_primary')
                      }}
                    </button>
                    <button class="pos-secondary-button" (click)="removeImage(i)" type="button">
                      {{ t('products.field.remove') }}
                    </button>
                  </div>
                }
              </div>
              <div class="drawer-section">
                <div class="flex items-center justify-between">
                  <div class="drawer-section-title">{{ t('products.section.conversion') }}</div>
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    type="button"
                    (click)="saveConversion()"
                    [disabled]="!form().id"
                  >
                    {{ t('products.field.save_rule') }}
                  </button>
                </div>
                @if (!form().id) {
                  <div class="text-xs text-slate-400">{{ t('products.field.save_first') }}</div>
                }
                @if (form().id) {
                  <div class="grid gap-3 md:grid-cols-2">
                    <div>
                      <label class="pos-label">{{ t('products.field.target_product') }}</label>
                      <select class="pos-input" [(ngModel)]="conversionForm.targetProductId">
                        <option [ngValue]="null">
                          {{ t('products.field.select_target_sku') }}
                        </option>
                        @for (product of conversionTargets(); track product) {
                          <option [ngValue]="product.id">
                            {{ product.nameEn }} •
                            {{ product.stockUnitCode || t('products.row.each') }}
                          </option>
                        }
                      </select>
                    </div>
                    <div>
                      <label class="pos-label">{{ t('products.field.conversion_type') }}</label>
                      <select class="pos-input" [(ngModel)]="conversionForm.conversionType">
                        <option [ngValue]="'PURCHASE_TO_STOCK'">
                          {{ t('products.conversion.purchase_to_stock') }}
                        </option>
                        <option [ngValue]="'PACK_BREAK'">
                          {{ t('products.conversion.pack_break') }}
                        </option>
                        <option [ngValue]="'PRODUCTION'">
                          {{ t('products.conversion.production') }}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label class="pos-label">{{ t('products.field.source_unit') }}</label>
                      <select class="pos-input" [(ngModel)]="conversionForm.sourceUnitId">
                        @for (unit of units(); track unit) {
                          <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                        }
                      </select>
                    </div>
                    <div>
                      <label class="pos-label">{{ t('products.field.target_unit') }}</label>
                      <select class="pos-input" [(ngModel)]="conversionForm.targetUnitId">
                        @for (unit of units(); track unit) {
                          <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                        }
                      </select>
                    </div>
                    <div class="md:col-span-2">
                      <label class="pos-label">{{ t('products.field.ratio') }}</label>
                      <input class="pos-input" type="number" [(ngModel)]="conversionForm.ratio" />
                    </div>
                  </div>
                }
                @if (conversions().length > 0) {
                  <div class="conversion-list">
                    @for (rule of conversions(); track rule) {
                      <div class="conversion-item">
                        <div>
                          <strong
                            >{{ rule.sourceProductNameEn || form().nameEn }} →
                            {{ rule.targetProductNameEn }}</strong
                          >
                          <div class="text-xs text-slate-500">
                            {{ rule.conversionType }} • 1 {{ rule.sourceUnitCode }} =
                            {{ rule.ratio }} {{ rule.targetUnitCode }}
                          </div>
                        </div>
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-2"
                          type="button"
                          (click)="executeConversion(rule)"
                        >
                          {{ t('products.field.execute') }}
                        </button>
                      </div>
                    }
                  </div>
                }
              </div>
              @if (form().productType === 'BUNDLE') {
                <div class="drawer-section">
                  <div class="flex items-center justify-between">
                    <div class="drawer-section-title">{{ t('products.section.bundle') }}</div>
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-2"
                      type="button"
                      (click)="addBundleComponent()"
                    >
                      {{ t('products.field.add_component') }}
                    </button>
                  </div>
                  <div>
                    <label class="pos-label">{{ t('products.field.purchasable') }}</label>
                    <select
                      class="pos-input"
                      [ngModel]="form().bundleMode"
                      (ngModelChange)="updateField('bundleMode', $event)"
                    >
                      <option [ngValue]="''">{{ t('products.field.select_bundle_mode') }}</option>
                      @for (mode of bundleModes; track mode) {
                        <option [ngValue]="mode">{{ typeLabel(mode) }}</option>
                      }
                    </select>
                  </div>
                  @if (form().bundleComponents.length > 0) {
                    <div class="grid gap-3">
                      @for (component of form().bundleComponents; track component; let i = $index) {
                        <div class="rounded-2xl border border-slate-200 bg-white/80 p-3">
                          <div class="grid gap-3 md:grid-cols-[1.4fr_0.8fr_auto]">
                            <select
                              class="pos-input"
                              [ngModel]="component.componentProductId"
                              (ngModelChange)="
                                updateBundleComponent(i, 'componentProductId', $event)
                              "
                            >
                              <option [ngValue]="0">
                                {{ t('products.field.select_component') }}
                              </option>
                              @for (product of inventoryProducts(); track product) {
                                <option [ngValue]="product.id">{{ product.nameEn }}</option>
                              }
                            </select>
                            <input
                              class="pos-input"
                              type="number"
                              [ngModel]="component.componentQuantity"
                              (ngModelChange)="
                                updateBundleComponent(i, 'componentQuantity', $event)
                              "
                            />
                            <button
                              class="pos-secondary-button"
                              type="button"
                              (click)="removeBundleComponent(i)"
                            >
                              {{ t('products.field.remove') }}
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
          @if (!isHistoryMode()) {
            <div class="drawer-footer">
              <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">
                {{ t('products.btn.reset') }}
              </button>
              <button class="pos-button" (click)="save()" [disabled]="loading()">
                <app-icon
                  [name]="isEditing() ? 'save' : 'add_circle'"
                  size="1rem"
                  ariaHidden="true"
                ></app-icon>
                {{ isEditing() ? t('products.btn.save_changes') : t('products.btn.add_product') }}
              </button>
            </div>
          }
        </aside>
      }

      @if (showQuickCategory() && canManageCategory()) {
        <div class="pos-modal" (click)="cancelQuickCategory()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">{{ t('products.modal.category') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ t('products.modal.quick_add') }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="cancelQuickCategory()"
              >
                {{ t('products.modal.close') }}
              </button>
            </div>
            <div class="mt-6 grid gap-3">
              <div>
                <label class="pos-label">{{ t('products.field.name_km') }}</label>
                <input
                  class="pos-input"
                  [placeholder]="t('products.field.name_km')"
                  [ngModel]="quickCategoryKm()"
                  (ngModelChange)="quickCategoryKm.set($event)"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.name_en') }}</label>
                <input
                  class="pos-input"
                  [placeholder]="t('products.field.name_en')"
                  [ngModel]="quickCategoryEn()"
                  (ngModelChange)="quickCategoryEn.set($event)"
                />
              </div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="cancelQuickCategory()">
                {{ t('products.modal.cancel') }}
              </button>
              <button class="pos-button" (click)="createQuickCategory()" [disabled]="loading()">
                {{ t('products.modal.add') }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (showStockAdjustment()) {
        <div class="pos-modal" (click)="closeStockAdjustmentModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">{{ t('products.modal.inventory') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ t('products.section.adjust_stock') }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="closeStockAdjustmentModal()"
              >
                {{ t('products.modal.close') }}
              </button>
            </div>
            <div class="mt-6 grid gap-3">
              <div>
                <label class="pos-label">{{ t('products.modal.qty_delta') }}</label>
                <input
                  class="pos-input"
                  type="number"
                  [ngModel]="stockAdjustmentQuantity()"
                  (ngModelChange)="stockAdjustmentQuantity.set($event)"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('products.modal.reason') }}</label>
                <input
                  class="pos-input"
                  [ngModel]="stockAdjustmentReason()"
                  (ngModelChange)="stockAdjustmentReason.set($event)"
                />
              </div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeStockAdjustmentModal()">
                {{ t('products.modal.cancel') }}
              </button>
              <button class="pos-button" (click)="submitStockAdjustment()">
                {{ t('products.modal.apply') }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (showConversionExecution()) {
        <div class="pos-modal" (click)="closeConversionExecutionModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">{{ t('products.modal.conversion') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ t('products.modal.execute_rule') }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="closeConversionExecutionModal()"
              >
                {{ t('products.modal.close') }}
              </button>
            </div>
            <div class="mt-6 grid gap-3">
              <div>
                <label class="pos-label">{{ t('products.modal.source_qty') }}</label>
                <input
                  class="pos-input"
                  type="number"
                  [ngModel]="conversionExecutionQuantity()"
                  (ngModelChange)="conversionExecutionQuantity.set($event)"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('products.modal.reason') }}</label>
                <input
                  class="pos-input"
                  [ngModel]="conversionExecutionReason()"
                  (ngModelChange)="conversionExecutionReason.set($event)"
                />
              </div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeConversionExecutionModal()">
                {{ t('products.modal.cancel') }}
              </button>
              <button class="pos-button" (click)="submitConversionExecution()">
                {{ t('products.modal.execute') }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host ::ng-deep .pos-page.product-workspace {
        max-width: none;
      }
      .product-workspace {
        gap: 0;
        color: #111827;
      }
      .qb-products-hero {
        display: grid;
        gap: 1rem;
        margin: -0.75rem -1rem 0;
        padding: 1.35rem 1.5rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #eef3f4;
      }
      .qb-products-hero-top {
        display: flex;
        align-items: start;
        justify-content: space-between;
        gap: 1rem;
      }
      .qb-products-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .qb-products-hero h1 {
        margin: 0.25rem 0 0;
        color: #111827;
        font-size: clamp(1.45rem, 2vw, 1.9rem);
        line-height: 1.15;
        font-weight: 800;
      }
      .qb-products-hero-actions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .qb-products-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        min-height: 2.35rem;
        padding: 0 1rem;
        border: 1px solid #108000;
        border-radius: 0.25rem;
        background: #2ca01c;
        color: #fff;
        font-size: 0.9rem;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
      }
      .qb-products-primary:hover {
        background: #23830f;
      }
      .qb-products-icon-btn,
      .qb-page-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.35rem;
        height: 2.35rem;
        border: 1px solid #b9c4cc;
        border-radius: 0.25rem;
        background: #fff;
        color: #374151;
        cursor: pointer;
      }
      .qb-products-icon-btn:hover:not(:disabled),
      .qb-page-btn:hover:not(:disabled) {
        border-color: #6b7280;
        background: #f4f6f8;
      }
      .qb-products-icon-btn:disabled,
      .qb-page-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .qb-products-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
      }
      .qb-products-metric {
        min-width: 0;
        padding: 0.45rem 1.25rem 0.35rem 0;
      }
      .qb-products-metric strong {
        display: block;
        color: #1f2937;
        font-size: clamp(1.1rem, 1.45vw, 1.45rem);
        line-height: 1.15;
        font-weight: 800;
        overflow-wrap: anywhere;
      }
      .qb-products-metric span {
        display: block;
        margin-top: 0.25rem;
        color: #4b5563;
        font-size: 0.86rem;
        font-weight: 650;
      }
      .qb-products-bar {
        display: grid;
        grid-template-columns: 2.3fr 1.3fr 0.7fr 1fr;
        gap: 2px;
        height: 1.15rem;
        overflow: hidden;
        border-radius: 0.2rem;
        background: #cfd8dc;
      }
      .qb-products-bar span {
        min-width: 0;
      }
      .qb-products-bar-blue {
        background: #61a8e8;
      }
      .qb-products-bar-green {
        background: #2ca01c;
      }
      .qb-products-bar-orange {
        background: #ff7a00;
      }
      .qb-products-bar-gray {
        background: #b9c0c4;
      }
      .qb-products-table-section {
        margin: 0 -1rem;
        padding: 1rem 1.5rem 1.5rem;
        background: #fff;
      }
      .qb-toolbar {
        display: grid;
        grid-template-columns: minmax(18rem, 28rem) repeat(3, minmax(9rem, 13rem)) auto;
        align-items: center;
        gap: 0.65rem;
        margin-bottom: 0.65rem;
      }
      .qb-toolbar-search {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-width: 0;
        min-height: 2.5rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        padding: 0 0.65rem;
        background: #fff;
        color: #64748b;
      }
      .qb-toolbar-search:focus-within,
      .qb-filter-shell:focus-within {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c inset;
      }
      .qb-products-search-input {
        border: 0;
        outline: 0;
        width: 100%;
        min-width: 0;
        background: transparent;
        color: #111827;
        font-size: 0.88rem;
        font-weight: 600;
      }
      .qb-filter-shell {
        min-height: 2.5rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        padding: 0 0.55rem;
        display: flex;
        align-items: center;
      }
      .qb-filter {
        width: 100%;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: #111827;
        font-size: 0.88rem;
        font-weight: 650;
      }
      .qb-toolbar-buttons {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .qb-products-clear-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.35rem;
        height: 2.35rem;
        border-radius: 0.25rem;
        border: 1px solid #fecaca;
        background: #fff5f5;
        color: #dc2626;
        cursor: pointer;
      }
      .qb-products-clear-btn:hover {
        background: #fef2f2;
        border-color: #f87171;
      }
      .qb-products-subtoolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 700;
        margin-bottom: 0.7rem;
        flex-wrap: wrap;
      }
      .qb-products-count {
        color: #64748b;
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 0.25rem 0.7rem;
        white-space: nowrap;
      }
      .products-table-shell {
        border: 1px solid #e2e8f0;
        border-radius: 1.5rem;
        background: #fff;
        overflow-x: auto;
      }
      .products-table-header,
      .products-row {
        display: grid;
        grid-template-columns: 2.5rem minmax(18rem, 1.7fr) minmax(10rem, 0.9fr) minmax(
            8rem,
            0.75fr
          ) minmax(8rem, 0.8fr) minmax(8rem, 0.8fr) 7rem;
        gap: 0;
        align-items: center;
        min-width: 1100px;
      }
      .products-table-header {
        color: #0f172a;
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
      }
      .products-table-header > div,
      .products-row > div {
        padding: 1rem 1.1rem;
      }
      .products-check-col {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .products-check-col input {
        width: 1rem;
        height: 1rem;
        accent-color: #2ca01c;
      }
      .products-table-body {
        overflow: visible;
        background: #fff;
      }
      .products-row {
        border-bottom: 1px solid #e2e8f0;
        transition: background 0.12s ease;
      }
      .products-row:hover {
        background: #f8fafc;
      }
      .qb-product-code-line {
        margin-top: 0.25rem;
        color: #0f172a;
        font-family:
          ui-monospace,
          SFMono-Regular,
          Menlo,
          Monaco,
          Consolas,
          Liberation Mono,
          Courier New,
          monospace;
        font-size: 0.78rem;
        font-weight: 700;
        opacity: 0.72;
      }
      .products-main {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-width: 0;
      }
      .product-content-link {
        color: inherit;
        text-decoration: none;
        border-radius: 0.35rem;
        transition:
          color 0.12s ease,
          background 0.12s ease;
      }
      .product-content-link:hover .font-semibold {
        color: #1d4ed8;
        text-decoration: underline;
      }
      .product-thumb {
        width: 2.6rem;
        height: 2.6rem;
        border-radius: 0.35rem;
        background: linear-gradient(145deg, #edf6f1, #d8ebe2);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
        color: #27695c;
      }
      .product-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .behavior-badges {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .qb-category-pill,
      .qb-status-pill {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 0.35rem 0.7rem;
        font-size: 0.74rem;
        font-weight: 800;
        border: 1px solid transparent;
        white-space: nowrap;
      }
      .qb-category-pill-blue {
        background: #eff6ff;
        color: #1d4ed8;
        border-color: #bfdbfe;
      }
      .qb-category-pill-emerald {
        background: #ecfdf5;
        color: #047857;
        border-color: #a7f3d0;
      }
      .qb-category-pill-amber {
        background: #fffbeb;
        color: #b45309;
        border-color: #fde68a;
      }
      .qb-category-pill-rose {
        background: #fff1f2;
        color: #be123c;
        border-color: #fecdd3;
      }
      .qb-category-pill-slate {
        background: #f8fafc;
        color: #475569;
        border-color: #cbd5e1;
      }
      .qb-status-pill-success {
        background: #ecfdf5;
        color: #047857;
        border-color: #a7f3d0;
      }
      .qb-status-pill-warning {
        background: #fff7ed;
        color: #c2410c;
        border-color: #fdba74;
      }
      .qb-status-pill-danger {
        background: #fff1f2;
        color: #be123c;
        border-color: #fecdd3;
      }
      .qb-status-pill-muted {
        background: #f8fafc;
        color: #64748b;
        border-color: #cbd5e1;
      }
      .qb-qty-value,
      .qb-price-value {
        color: #0f172a;
        font-weight: 800;
      }
      .qb-qty-value span {
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 600;
      }
      .pos-pill-muted {
        background: #f3f4f6;
        color: #6b7280;
        border: 1px solid #e5e7eb;
      }
      .pos-pill-neutral {
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
      }
      .products-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .empty-state {
        display: grid;
        place-items: center;
        gap: 0.5rem;
        padding: 3rem 1rem;
        color: #94a3b8;
      }
      .qb-table-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-width: 1100px;
        padding: 0.9rem 1rem;
        border-top: 1px solid #e2e8f0;
      }
      .qb-products-page-controls {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        color: #334155;
        font-size: 0.86rem;
        font-weight: 800;
      }
      .drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.38);
        backdrop-filter: blur(4px);
        z-index: 80;
      }
      .product-drawer {
        position: fixed;
        top: 0;
        right: 0;
        height: 100vh;
        width: min(760px, 100vw);
        background: #f8fbf9;
        border-left: 1px solid #d7e0dc;
        box-shadow: -24px 0 60px rgba(15, 23, 42, 0.18);
        z-index: 81;
        display: flex;
        flex-direction: column;
      }
      .drawer-header,
      .drawer-footer {
        padding: 1.25rem 1.35rem;
        border-bottom: 1px solid #e4ebe7;
        background: rgba(248, 251, 249, 0.95);
      }
      .drawer-body {
        flex: 1;
        overflow: auto;
        padding: 1.25rem 1.35rem 6rem;
        display: grid;
        gap: 1rem;
      }
      .drawer-footer {
        border-top: 1px solid #e4ebe7;
        border-bottom: 0;
        margin-top: auto;
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        position: sticky;
        bottom: 0;
      }
      .drawer-section {
        border: 1px solid #d7e0dc;
        border-radius: 1.35rem;
        padding: 1rem;
        background: rgba(255, 255, 255, 0.88);
        display: grid;
        gap: 0.9rem;
      }
      .drawer-section-title {
        color: #35574d;
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      .toggle-grid {
        display: grid;
        gap: 0.75rem;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      }
      .toggle-card {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.9rem 1rem;
        border-radius: 1rem;
        border: 1px solid #d7e0dc;
        background: #f8fbf9;
        color: #29483f;
        font-weight: 600;
      }
      .conversion-list,
      .history-list {
        display: grid;
        gap: 0.75rem;
      }
      .conversion-item,
      .history-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem 0.95rem;
        border-radius: 1rem;
        border: 1px solid #e4ebe7;
        background: #f8fbf9;
      }
      @media (max-width: 1200px) {
        .qb-products-summary {
          grid-template-columns: 1fr 1fr;
        }
        .qb-toolbar {
          grid-template-columns: 1fr 1fr;
        }
        .products-actions {
          justify-content: flex-start;
        }
      }
      @media (max-width: 900px) {
        .qb-toolbar,
        .qb-products-summary {
          grid-template-columns: 1fr;
        }
        .qb-toolbar-buttons,
        .qb-products-hero-actions {
          justify-content: flex-start;
        }
        .qb-table-footer {
          flex-direction: column;
          align-items: flex-start;
          gap: 0.75rem;
        }
      }
      @media (max-width: 880px) {
        .product-drawer {
          width: 100vw;
        }
      }
    `,
  ],
})
export class ProductsPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute, { optional: true });
  private router = inject(Router);
  private i18n = inject(I18nService);

  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  authSignal = authSignal;
  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  units = signal<Unit[]>([]);
  inventoryProducts = signal<Product[]>([]);
  conversions = signal<ProductConversion[]>([]);
  history = signal<ProductHistoryEntry[]>([]);
  loading = signal(false);
  page = signal(0);
  totalPages = signal(0);
  totalElements = signal(0);
  priceLists = signal<PriceListFormModel[]>([]);
  size = 20;
  workspaceMode = signal<ProductWorkspaceMode>('CATALOG');
  drawerOpen = signal(false);
  drawerMode = signal<'form' | 'history'>('form');
  showQuickCategory = signal(false);
  quickCategoryKm = signal('');
  quickCategoryEn = signal('');
  query = '';
  categoryFilter: number | null = null;
  statusFilter: ProductStatusFilter = 'ALL';
  sellableFilter: ProductFilterOption = 'ALL';
  stockTrackedFilter: ProductFilterOption = 'ALL';
  purchasableFilter: ProductFilterOption = 'ALL';
  productTypeFilter: string | null = null;
  private filterApplyTimer: ReturnType<typeof setTimeout> | null = null;
  private productLoadSeq = 0;
  productTypes = [
    'SALE_ITEM',
    'STOCK_ITEM',
    'SERVICE',
    'INGREDIENT',
    'CONVERSION_ONLY',
    'VARIANT_PARENT',
    'VARIANT',
    'BUNDLE',
  ];
  bundleModes = ['ASSEMBLED_ON_SALE', 'PREBUILT_STOCK'];
  priceListForm: PriceListFormModel = this.emptyPriceListForm();
  conversionForm: ConversionFormModel = this.emptyConversionForm();
  showStockAdjustment = signal(false);
  stockAdjustmentProduct = signal<Product | null>(null);
  stockAdjustmentQuantity = signal<number | ''>(0);
  stockAdjustmentReason = signal('Manual adjustment');
  showConversionExecution = signal(false);
  conversionExecutionRule = signal<ProductConversion | null>(null);
  conversionExecutionQuantity = signal<number | ''>(1);
  conversionExecutionReason = signal('');
  private editSnapshot: ProductFormModel | null = null;

  form = signal<ProductFormModel>(this.emptyForm());
  isEditing = computed(() => !!this.form().id);
  isHistoryMode = computed(() => this.drawerMode() === 'history');
  trackedCount = computed(() => this.products().filter(product => product.trackInventory).length);
  sellableCount = computed(() => this.products().filter(product => product.sellable).length);
  activeCount = computed(() => this.products().filter(product => product.active).length);
  lowStockCount = computed(
    () =>
      this.products().filter(
        product => product.trackInventory && (product.lowStock || product.outOfStock)
      ).length
  );
  estimatedInventoryValue = computed(() =>
    this.products().reduce(
      (sum, product) => sum + Number(product.stock || 0) * Number(product.cost || 0),
      0
    )
  );
  conversionTargets = computed(() =>
    this.inventoryProducts().filter(product => product.id !== this.form().id)
  );

  constructor() {
    this.currency.load();
    this.loadCategories();
    this.loadUnits();
    this.loadInventoryProducts();
    this.loadProducts();
    this.loadPriceLists();
    this.route?.queryParamMap?.subscribe(params => {
      if (params.get('create') === '1' && !this.drawerOpen()) {
        this.openCreateDrawer();
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.drawerOpen()) this.closeDrawer();
  }

  handleProductAction(action: string, product: Product) {
    switch (action) {
      case 'edit':
        this.router.navigateByUrl(`/products/${product.id}/edit`);
        break;
      case 'history':
        this.openHistoryDrawer(product);
        break;
      case 'adjust':
        this.adjustStock(product);
        break;
      case 'archive':
        this.archive(product);
        break;
    }
  }

  private emptyForm(): ProductFormModel {
    return {
      id: null as number | null,
      sku: '',
      barcode: '',
      nameEn: '',
      nameKm: '',
      cost: 0,
      price: 0,
      active: true,
      sellable: true,
      purchasable: false,
      trackInventory: false,
      productType: 'SALE_ITEM',
      parentProductId: null as number | null,
      variantLabel: '',
      bundleMode: '',
      lowStockThreshold: 5,
      categoryId: null as number | null,
      saleUnitId: null as number | null,
      purchaseUnitId: null as number | null,
      stockUnitId: null as number | null,
      imageUrl: '',
      images: [],
      bundleComponents: [],
    };
  }

  private emptyPriceListForm(): PriceListFormModel {
    return {
      id: null,
      name: '',
      currencyCode: this.currency.code(),
      customerGroup: '',
      storeId: null,
      startsAt: '',
      endsAt: '',
      priority: 0,
      active: true,
      items: [],
    };
  }

  private emptyConversionForm(): ConversionFormModel {
    return {
      id: null,
      targetProductId: null,
      sourceUnitId: null,
      targetUnitId: null,
      ratio: 1,
      conversionType: 'PURCHASE_TO_STOCK',
    };
  }

  private toBooleanFilter(value: ProductFilterOption): boolean | null {
    if (value === 'ALL') return null;
    return value === 'YES';
  }

  loadCategories() {
    this.api.get<Category[]>('/api/categories').subscribe(res => this.categories.set(res || []));
  }

  loadUnits() {
    this.api.get<any>('/api/units?size=500&active=true').subscribe({
      next: res => {
        const unitsArray: Unit[] = Array.isArray(res) ? res : res?.content || [];
        this.units.set(unitsArray);
        const defaultUnit = unitsArray.find(unit => unit.code === 'EACH') || unitsArray[0];
        if (defaultUnit && !this.form().saleUnitId) {
          this.form.set({
            ...this.form(),
            saleUnitId: defaultUnit.id,
            purchaseUnitId: defaultUnit.id,
            stockUnitId: defaultUnit.id,
          });
        }
      },
    });
  }

  loadInventoryProducts() {
    this.api
      .get<Product[]>('/api/products/inventory-catalog')
      .subscribe(res => this.inventoryProducts.set(res || []));
  }

  loadProducts() {
    const loadSeq = ++this.productLoadSeq;
    this.loading.set(true);
    const params: string[] = [`page=${this.page()}`, `size=${this.size}`];
    if (this.query.trim()) params.push(`q=${encodeURIComponent(this.query.trim())}`);
    if (this.categoryFilter) params.push(`categoryId=${this.categoryFilter}`);
    if (this.statusFilter !== 'ALL') params.push(`active=${this.statusFilter === 'ACTIVE'}`);
    const sellable = this.toBooleanFilter(this.sellableFilter);
    const stockTracked = this.toBooleanFilter(this.stockTrackedFilter);
    const purchasable = this.toBooleanFilter(this.purchasableFilter);
    if (sellable !== null) params.push(`sellable=${sellable}`);
    if (stockTracked !== null) params.push(`stockTracked=${stockTracked}`);
    if (purchasable !== null) params.push(`purchasable=${purchasable}`);
    if (this.productTypeFilter)
      params.push(`productType=${encodeURIComponent(this.productTypeFilter)}`);

    this.api.get<ProductPageResponse>(`/api/products?${params.join('&')}`).subscribe({
      next: res => {
        if (loadSeq !== this.productLoadSeq) return;
        const content = res?.content || [];
        this.products.set(content);
        this.totalPages.set(res?.totalPages ?? 0);
        this.totalElements.set(res?.totalElements ?? content.length);
      },
      error: err => this.toast.error(err.error?.message || this.t('products.toast.error_load')),
      complete: () => {
        if (loadSeq === this.productLoadSeq) this.loading.set(false);
      },
    });
  }

  loadPriceLists() {
    this.api.get<PriceListFormModel[]>('/api/price-lists').subscribe({
      next: res => this.priceLists.set(Array.isArray(res) ? res : []),
      error: () => this.priceLists.set([]),
    });
  }

  applyFilters() {
    if (this.filterApplyTimer) {
      clearTimeout(this.filterApplyTimer);
      this.filterApplyTimer = null;
    }
    this.page.set(0);
    this.loadProducts();
  }

  scheduleFilterApply() {
    if (this.filterApplyTimer) clearTimeout(this.filterApplyTimer);
    this.filterApplyTimer = setTimeout(() => this.applyFilters(), 250);
  }

  onQueryChange(value: string) {
    this.query = value;
    this.scheduleFilterApply();
  }

  clearFilters() {
    this.query = '';
    this.categoryFilter = null;
    this.statusFilter = 'ALL';
    this.sellableFilter = 'ALL';
    this.stockTrackedFilter = 'ALL';
    this.purchasableFilter = 'ALL';
    this.productTypeFilter = null;
    this.applyFilters();
  }

  previousPage() {
    if (this.page() === 0) return;
    this.page.set(this.page() - 1);
    this.loadProducts();
  }

  nextPage() {
    if (this.page() + 1 >= this.totalPages()) return;
    this.page.set(this.page() + 1);
    this.loadProducts();
  }

  typeLabel(type: string) {
    return type.replaceAll('_', ' ');
  }

  categoryPillClass(category: string) {
    const key = (category || '').toLowerCase();
    if (key.includes('meat') || key.includes('raw') || key.includes('finished'))
      return 'qb-category-pill-rose';
    if (key.includes('drink') || key.includes('seafood')) return 'qb-category-pill-blue';
    if (key.includes('pack') || key.includes('combo') || key.includes('bundle'))
      return 'qb-category-pill-amber';
    if (key.includes('care') || key.includes('service') || key.includes('bakery'))
      return 'qb-category-pill-emerald';
    return 'qb-category-pill-slate';
  }

  productStatusLabel(product: Product) {
    if (!product.active) return this.t('products.filter.status_inactive');
    if (product.trackInventory && product.outOfStock) return this.t('products.row.out_of_stock');
    if (product.trackInventory && product.lowStock) return this.t('products.row.low_stock');
    return this.t('products.filter.status_active');
  }

  statusPillClass(product: Product) {
    if (!product.active) return 'qb-status-pill-muted';
    if (product.trackInventory && product.outOfStock) return 'qb-status-pill-danger';
    if (product.trackInventory && product.lowStock) return 'qb-status-pill-warning';
    return 'qb-status-pill-success';
  }

  unitDisplay(unit: Unit) {
    const primary =
      this.i18n.lang() === 'km'
        ? unit.nameKm || unit.nameEn || unit.name || unit.code
        : unit.nameEn || unit.name || unit.nameKm || unit.code;
    return `${unit.code} • ${primary}`;
  }

  exportProducts() {
    const rows = this.products().map(product => ({
      sku: product.sku,
      barcode: product.barcode,
      nameEn: product.nameEn,
      nameKm: product.nameKm || '',
      category: product.categoryNameEn || product.categoryNameKm || '',
      productType: product.productType || '',
      stock: product.stock ?? 0,
      stockUnit: product.stockUnitCode || 'EACH',
      cost: product.cost ?? 0,
      price: product.price ?? 0,
      status: this.productStatusLabel(product),
    }));

    const header = Object.keys(
      rows[0] || {
        sku: '',
        barcode: '',
        nameEn: '',
        nameKm: '',
        category: '',
        productType: '',
        stock: '',
        stockUnit: '',
        cost: '',
        price: '',
        status: '',
      }
    );
    const csv = [
      header.join(','),
      ...rows.map(row =>
        header
          .map(key => this.escapeCsv(String((row as Record<string, string | number>)[key] ?? '')))
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `products-page-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private escapeCsv(value: string) {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  canManageCategory = computed(() => {
    return hasAuthPermission('CATEGORY_MANAGE');
  });

  updateField<K extends keyof ProductFormModel>(field: K, value: ProductFormModel[K]) {
    this.form.set({ ...this.form(), [field]: value });
  }

  updateNumber(
    field: keyof Pick<ProductFormModel, 'price' | 'cost' | 'lowStockThreshold'>,
    value: number | string | null
  ) {
    const num = value === '' ? 0 : Number(value);
    this.form.set({ ...this.form(), [field]: Number.isNaN(num) ? 0 : num });
  }

  addImage() {
    this.form.set({
      ...this.form(),
      images: [...this.form().images, { url: '', primary: this.form().images.length === 0 }],
    });
  }

  addBundleComponent() {
    this.form.set({
      ...this.form(),
      bundleComponents: [
        ...this.form().bundleComponents,
        { componentProductId: 0, componentQuantity: 1 },
      ],
    });
  }

  updateBundleComponent(
    index: number,
    field: keyof ProductBundleComponent,
    value: number | string | null
  ) {
    const parsedValue = Number(value);
    this.form.set({
      ...this.form(),
      bundleComponents: this.form().bundleComponents.map((component, componentIndex) =>
        componentIndex === index
          ? { ...component, [field]: Number.isFinite(parsedValue) ? parsedValue : 0 }
          : component
      ),
    });
  }

  removeBundleComponent(index: number) {
    this.form.set({
      ...this.form(),
      bundleComponents: this.form().bundleComponents.filter(
        (_, componentIndex: number) => componentIndex !== index
      ),
    });
  }

  updateImageUrl(index: number, value: string) {
    this.form.set({
      ...this.form(),
      images: this.form().images.map((img, i) => (i === index ? { ...img, url: value } : img)),
    });
  }

  setPrimary(index: number) {
    this.form.set({
      ...this.form(),
      images: this.form().images.map((img, i) => ({ ...img, primary: i === index })),
    });
  }

  removeImage(index: number) {
    const images = this.form().images.filter((_, i) => i !== index);
    if (images.length > 0 && !images.some(img => img.primary)) images[0].primary = true;
    this.form.set({ ...this.form(), images });
  }

  resetForm() {
    if (this.isEditing() && this.editSnapshot) {
      this.form.set({ ...this.editSnapshot });
      return;
    }
    this.form.set(this.emptyForm());
  }

  openCreateDrawer() {
    this.drawerMode.set('form');
    this.form.set(this.emptyForm());
    this.conversions.set([]);
    this.history.set([]);
    this.conversionForm = {
      id: null,
      targetProductId: null,
      sourceUnitId: this.form().stockUnitId,
      targetUnitId: this.form().saleUnitId,
      ratio: 1,
      conversionType: 'PURCHASE_TO_STOCK',
    };
    this.editSnapshot = null;
    this.drawerOpen.set(true);
  }

  openEditDrawer(product: Product) {
    this.drawerMode.set('form');
    const imageUrl = product.imageUrl || product.images?.find(img => img.primary)?.url || '';
    const formValue = {
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      nameEn: product.nameEn,
      nameKm: product.nameKm,
      cost: product.cost || 0,
      price: product.price,
      active: product.active ?? true,
      sellable: product.sellable ?? true,
      purchasable: product.purchasable ?? false,
      trackInventory: product.trackInventory ?? false,
      productType: product.productType || 'SALE_ITEM',
      parentProductId: product.parentProductId ?? null,
      variantLabel: product.variantLabel || '',
      bundleMode: product.bundleMode || '',
      lowStockThreshold: product.lowStockThreshold ?? 5,
      categoryId: product.categoryId ?? null,
      saleUnitId: product.saleUnitId ?? this.units().find(unit => unit.code === 'EACH')?.id ?? null,
      purchaseUnitId:
        product.purchaseUnitId ?? this.units().find(unit => unit.code === 'EACH')?.id ?? null,
      stockUnitId:
        product.stockUnitId ?? this.units().find(unit => unit.code === 'EACH')?.id ?? null,
      imageUrl,
      images: (product.images || []).map(img => ({ url: img.url, primary: !!img.primary })),
      bundleComponents: (product.bundleComponents || []).map(component => ({
        id: component.id,
        componentProductId: component.componentProductId,
        componentProductNameEn: component.componentProductNameEn,
        componentProductNameKm: component.componentProductNameKm,
        componentQuantity: component.componentQuantity,
      })),
    };
    this.form.set(formValue);
    this.editSnapshot = structuredClone(formValue);
    this.loadConversions(product.id);
    this.loadHistory(product.id);
    this.conversionForm = {
      id: null,
      targetProductId: null,
      sourceUnitId: formValue.purchaseUnitId || formValue.stockUnitId,
      targetUnitId: formValue.stockUnitId,
      ratio: 1,
      conversionType: 'PURCHASE_TO_STOCK',
    };
    this.drawerOpen.set(true);
  }

  openHistoryDrawer(product: Product) {
    this.drawerMode.set('history');
    this.history.set([]);
    this.loadHistory(product.id);
    this.drawerOpen.set(true);
  }

  secureImageUrl(url: string | null | undefined) {
    const value = url?.trim();
    if (!value) return '';
    if (
      typeof window === 'undefined' ||
      window.location.protocol !== 'https:' ||
      !value.startsWith('http://')
    ) {
      return value;
    }
    try {
      const parsed = new URL(value);
      if (parsed.hostname === window.location.hostname) {
        parsed.protocol = 'https:';
        return parsed.toString();
      }
    } catch {
      return value;
    }
    return value;
  }

  closeDrawer() {
    this.drawerOpen.set(false);
    this.drawerMode.set('form');
  }

  loadConversions(productId: number) {
    this.api.get<ProductConversion[]>(`/api/product-conversions?productId=${productId}`).subscribe({
      next: res => this.conversions.set(res || []),
    });
  }

  loadHistory(productId: number) {
    this.api
      .get<{ entries: ProductHistoryEntry[] }>(`/api/products/${productId}/history`)
      .subscribe({
        next: res => this.history.set(res?.entries || []),
        error: () => this.history.set([]),
      });
  }

  saveConversion() {
    if (!this.form().id) return;
    const ratio = Number(this.conversionForm.ratio);
    if (
      !this.conversionForm.targetProductId ||
      !this.conversionForm.sourceUnitId ||
      !this.conversionForm.targetUnitId ||
      !Number.isFinite(ratio) ||
      ratio <= 0
    ) {
      this.toast.error(this.t('products.toast.error_valid_conversion'));
      return;
    }
    const request = {
      sourceProductId: this.form().id,
      targetProductId: this.conversionForm.targetProductId,
      sourceUnitId: this.conversionForm.sourceUnitId,
      targetUnitId: this.conversionForm.targetUnitId,
      ratio,
      conversionType: this.conversionForm.conversionType,
      active: true,
    };
    this.api.post('/api/product-conversions', request).subscribe({
      next: () => {
        this.toast.success(this.t('products.toast.conversion_saved'));
        this.loadConversions(this.form().id!);
      },
      error: err =>
        this.toast.error(err.error?.message || this.t('products.toast.error_conversion')),
    });
  }

  executeConversion(rule: ProductConversion) {
    this.conversionExecutionRule.set(rule);
    this.conversionExecutionQuantity.set(1);
    this.conversionExecutionReason.set(`${rule.conversionType} conversion`);
    this.showConversionExecution.set(true);
  }

  closeConversionExecutionModal() {
    this.showConversionExecution.set(false);
    this.conversionExecutionRule.set(null);
    this.conversionExecutionQuantity.set(1);
    this.conversionExecutionReason.set('');
  }

  submitConversionExecution() {
    const rule = this.conversionExecutionRule();
    if (!rule?.id) return;
    const sourceQuantity = Number(this.conversionExecutionQuantity());
    if (!Number.isFinite(sourceQuantity) || sourceQuantity <= 0) {
      this.toast.error(this.t('products.toast.error_valid_exec_qty'));
      return;
    }
    const reason = this.conversionExecutionReason().trim() || `${rule.conversionType} conversion`;
    this.api
      .post('/api/product-conversions/execute', {
        conversionId: rule.id,
        sourceQuantity,
        reason,
      })
      .subscribe({
        next: () => {
          this.toast.success(this.t('products.toast.conversion_executed'));
          this.loadProducts();
          if (this.form().id) this.loadHistory(this.form().id!);
          this.closeConversionExecutionModal();
        },
        error: err =>
          this.toast.error(err.error?.message || this.t('products.toast.error_execution')),
      });
  }

  save() {
    const payload = this.form();
    if (
      !payload.sku.trim() ||
      !payload.barcode.trim() ||
      !payload.nameEn.trim() ||
      !payload.nameKm.trim()
    ) {
      this.toast.error(this.t('products.toast.error_valid_fields'));
      return;
    }
    if (!payload.categoryId) {
      this.toast.error(this.t('products.toast.error_valid_category'));
      return;
    }
    if (payload.sellable && !payload.saleUnitId) {
      this.toast.error(this.t('products.toast.error_valid_sale_unit'));
      return;
    }
    if (
      payload.trackInventory &&
      (!payload.stockUnitId ||
        payload.lowStockThreshold === null ||
        payload.lowStockThreshold === undefined)
    ) {
      this.toast.error(this.t('products.toast.error_valid_stock_unit'));
      return;
    }
    if (payload.purchasable && !payload.purchaseUnitId) {
      this.toast.error(this.t('products.toast.error_valid_purchase_unit'));
      return;
    }

    const request = {
      sku: payload.sku.trim(),
      barcode: payload.barcode.trim(),
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      cost: Number(payload.cost),
      price: Number(payload.price),
      active: payload.active,
      sellable: payload.sellable,
      purchasable: payload.purchasable,
      trackInventory: payload.trackInventory,
      productType: payload.productType,
      lowStockThreshold: Number(payload.lowStockThreshold),
      categoryId: payload.categoryId,
      saleUnitId: payload.saleUnitId,
      purchaseUnitId: payload.purchaseUnitId,
      stockUnitId: payload.stockUnitId,
      imageUrl: payload.imageUrl?.trim() || null,
      images: payload.images
        .filter(img => img.url.trim())
        .map(img => ({ url: img.url.trim(), primary: img.primary })) as ProductImage[],
      parentProductId: payload.parentProductId,
      variantLabel: payload.variantLabel?.trim() || null,
      bundleMode: payload.bundleMode || null,
      bundleComponents: (payload.bundleComponents || [])
        .filter(
          component =>
            Number(component.componentProductId) > 0 && Number(component.componentQuantity) > 0
        )
        .map(component => ({
          componentProductId: Number(component.componentProductId),
          componentQuantity: Number(component.componentQuantity),
        })),
    };

    this.loading.set(true);
    const action = payload.id
      ? this.api.put(`/api/products/${payload.id}`, request)
      : this.api.post('/api/products', request);
    action.subscribe({
      next: () => {
        this.toast.success(
          payload.id ? this.t('products.toast.updated') : this.t('products.toast.created')
        );
        this.closeDrawer();
        this.loadProducts();
        this.loadInventoryProducts();
        this.loadPriceLists();
      },
      error: err => this.toast.error(err.error?.message || this.t('products.toast.error_save')),
      complete: () => this.loading.set(false),
    });
  }

  archive(product: Product) {
    const action = product.active
      ? this.api.post(`/api/products/${product.id}/archive`, {})
      : this.api.put(`/api/products/${product.id}`, {
          ...product,
          active: true,
        });
    action.subscribe({
      next: () => {
        this.toast.success(
          product.active ? this.t('products.toast.archived') : this.t('products.toast.restored')
        );
        this.loadProducts();
      },
      error: err => this.toast.error(err.error?.message || this.t('products.toast.error_archive')),
    });
  }

  adjustStock(product: Product) {
    if (!product.trackInventory) return;
    this.stockAdjustmentProduct.set(product);
    this.stockAdjustmentQuantity.set(0);
    this.stockAdjustmentReason.set('Manual adjustment');
    this.showStockAdjustment.set(true);
  }

  closeStockAdjustmentModal() {
    this.showStockAdjustment.set(false);
    this.stockAdjustmentProduct.set(null);
    this.stockAdjustmentQuantity.set(0);
    this.stockAdjustmentReason.set('Manual adjustment');
  }

  submitStockAdjustment() {
    const product = this.stockAdjustmentProduct();
    if (!product) return;
    const quantity = Number(this.stockAdjustmentQuantity());
    if (!Number.isFinite(quantity) || quantity === 0) {
      this.toast.error(this.t('products.toast.error_valid_quantity'));
      return;
    }
    const reason = this.stockAdjustmentReason().trim() || 'Manual adjustment';
    // The inventory API requires an explicit store; this page has no store selector, so it uses the same default store (1) as the inventory page.
    this.api
      .post('/api/inventory/stocks/adjust', { productId: product.id, storeId: 1, quantity, reason })
      .subscribe({
        next: () => {
          this.toast.success(this.t('products.toast.stock_updated'));
          this.loadProducts();
          this.closeStockAdjustmentModal();
        },
        error: err => this.toast.error(err.error?.message || this.t('products.toast.error_adjust')),
      });
  }

  openQuickCategoryModal() {
    if (!this.canManageCategory()) {
      this.toast.error(this.t('products.toast.category_access_denied'));
      return;
    }
    this.showQuickCategory.set(true);
  }

  cancelQuickCategory() {
    this.showQuickCategory.set(false);
    this.quickCategoryKm.set('');
    this.quickCategoryEn.set('');
  }

  createQuickCategory() {
    const nameKm = this.quickCategoryKm().trim();
    const nameEn = this.quickCategoryEn().trim();
    if (!nameKm || !nameEn) {
      this.toast.error(this.t('products.toast.error_valid_category_names'));
      return;
    }
    this.api.post<Category>('/api/categories', { nameKm, nameEn, active: true }).subscribe({
      next: category => {
        this.categories.set([category, ...this.categories()]);
        this.updateField('categoryId', category.id);
        this.toast.success(this.t('products.toast.category_added'));
        this.cancelQuickCategory();
      },
      error: err => this.toast.error(err.error?.message || this.t('products.toast.error_category')),
    });
  }

  resetPriceListForm() {
    this.priceListForm = this.emptyPriceListForm();
  }

  editPriceList(priceList: PriceListFormModel) {
    this.priceListForm = {
      id: priceList.id,
      name: priceList.name,
      currencyCode: priceList.currencyCode,
      customerGroup: priceList.customerGroup || '',
      storeId: priceList.storeId ?? null,
      startsAt: priceList.startsAt ? priceList.startsAt.slice(0, 16) : '',
      endsAt: priceList.endsAt ? priceList.endsAt.slice(0, 16) : '',
      priority: priceList.priority ?? 0,
      active: priceList.active ?? true,
      items: (priceList.items || []).map(item => ({
        productId: item.productId,
        price: item.price,
      })),
    };
    this.workspaceMode.set('PRICE_LISTS');
  }

  addPriceListItem() {
    this.priceListForm.items = [...this.priceListForm.items, { productId: null, price: 0 }];
  }

  updatePriceListItem(index: number, field: 'productId' | 'price', value: number | string | null) {
    const normalizedValue = Number(value);
    this.priceListForm.items = this.priceListForm.items.map((item, itemIndex: number) =>
      itemIndex === index
        ? { ...item, [field]: Number.isFinite(normalizedValue) ? normalizedValue : 0 }
        : item
    );
  }

  removePriceListItem(index: number) {
    this.priceListForm.items = this.priceListForm.items.filter(
      (_, itemIndex: number) => itemIndex !== index
    );
  }

  savePriceList() {
    if (!this.priceListForm.name?.trim()) {
      this.toast.error(this.t('products.toast.error_valid_price_list_name'));
      return;
    }
    const normalizedItems = (this.priceListForm.items || [])
      .map(item => ({
        productId: item.productId === null ? null : Number(item.productId),
        price: Number(item.price),
      }))
      .filter(
        item =>
          Number.isInteger(item.productId) &&
          Number(item.productId) > 0 &&
          Number.isFinite(item.price) &&
          item.price > 0
      ) as { productId: number; price: number }[];

    if (this.priceListForm.items.length > 0 && normalizedItems.length === 0) {
      this.toast.error(this.t('products.toast.error_valid_price_list_item'));
      return;
    }

    const payload = {
      name: this.priceListForm.name.trim(),
      currencyCode: (this.priceListForm.currencyCode || this.currency.code()).trim().toUpperCase(),
      customerGroup: this.priceListForm.customerGroup?.trim() || null,
      storeId: this.priceListForm.storeId || null,
      startsAt: this.priceListForm.startsAt || null,
      endsAt: this.priceListForm.endsAt || null,
      priority: Number(this.priceListForm.priority || 0),
      active: !!this.priceListForm.active,
      items: normalizedItems,
    };
    const action = this.priceListForm.id
      ? this.api.put(`/api/price-lists/${this.priceListForm.id}`, payload)
      : this.api.post('/api/price-lists', payload);
    action.subscribe({
      next: () => {
        this.toast.success(
          this.priceListForm.id
            ? this.t('products.toast.price_list_updated')
            : this.t('products.toast.price_list_created')
        );
        this.resetPriceListForm();
        this.loadPriceLists();
        this.loadProducts();
      },
      error: err =>
        this.toast.error(err.error?.message || this.t('products.toast.error_price_list')),
    });
  }
}
