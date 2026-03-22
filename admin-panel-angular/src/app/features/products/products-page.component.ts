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
  Unit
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
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, MoreMenuComponent, RouterLink],
  template: `
    <div class="pos-page animate-slideUp product-workspace">
      <div class="pos-section qb-products-hero">
        <div class="qb-products-hero-top">
          <div>
            <div class="pos-label"><app-icon name="inventory_2" size="1.25rem" ariaHidden="true"></app-icon> {{ t('products.catalog.label') }}</div>
            <div class="pos-heading">{{ t('products.heading') }}</div>
            <div class="pos-subtitle">{{ t('products.subtitle') }}</div>
          </div>
          <div class="qb-products-hero-actions">
            <button class="pos-secondary-button" (click)="exportProducts()"><app-icon name="download" size="1rem" ariaHidden="true"></app-icon> {{ t('products.btn.export') }}</button>
            <button class="pos-secondary-button" (click)="loadProducts()"><app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> {{ t('products.btn.refresh') }}</button>
            <a class="pos-button" routerLink="/products/new"><app-icon name="add" size="1.1rem" ariaHidden="true"></app-icon> {{ t('products.btn.new_product') }}</a>
          </div>
        </div>

        <div class="qb-stats-grid">
          <div class="qb-stat-card qb-stat-blue">
            <div class="qb-stat-label"><app-icon name="inventory" size="1rem" ariaHidden="true"></app-icon> {{ t('products.stat.total') }}</div>
            <div class="qb-stat-value">{{ totalElements() }}</div>
            <div class="qb-stat-copy">{{ products().length }} {{ t('products.stat.total_sub') }}</div>
          </div>
          <div class="qb-stat-card qb-stat-green">
            <div class="qb-stat-label"><app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon> {{ t('products.stat.active') }}</div>
            <div class="qb-stat-value">{{ activeCount() }}</div>
            <div class="qb-stat-copy">{{ t('products.stat.active_sub') }}</div>
          </div>
          <div class="qb-stat-card qb-stat-amber">
            <div class="qb-stat-label"><app-icon name="warning" size="1rem" ariaHidden="true"></app-icon> {{ t('products.stat.low_stock') }}</div>
            <div class="qb-stat-value">{{ lowStockCount() }}</div>
            <div class="qb-stat-copy">{{ t('products.stat.low_stock_sub') }}</div>
          </div>
          <div class="qb-stat-card qb-stat-emerald">
            <div class="qb-stat-label"><app-icon name="payments" size="1rem" ariaHidden="true"></app-icon> {{ t('products.stat.stock_value') }}</div>
            <div class="qb-stat-value">{{ currencySymbol() }} {{ estimatedInventoryValue() | number:'1.0-0' }}</div>
            <div class="qb-stat-copy">{{ t('products.stat.stock_value_sub') }}</div>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="qb-toolbar">
          <div class="qb-toolbar-search">
            <label class="pos-label">{{ t('products.filter.search') }}</label>
            <input class="pos-input" [placeholder]="t('products.filter.search_placeholder')" [(ngModel)]="query" (keyup.enter)="applyFilters()" />
          </div>
          <div>
            <label class="pos-label">{{ t('products.filter.category') }}</label>
            <select class="pos-input" [(ngModel)]="categoryFilter" (change)="applyFilters()">
              <option [ngValue]="null">{{ t('products.filter.all_categories') }}</option>
              <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('products.filter.status') }}</label>
            <select class="pos-input" [(ngModel)]="statusFilter" (change)="applyFilters()">
              <option value="ALL">{{ t('products.filter.all_statuses') }}</option>
              <option value="ACTIVE">{{ t('products.filter.status_active') }}</option>
              <option value="INACTIVE">{{ t('products.filter.status_inactive') }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('products.filter.type') }}</label>
            <select class="pos-input" [(ngModel)]="productTypeFilter" (change)="applyFilters()">
              <option [ngValue]="null">{{ t('products.filter.all_types') }}</option>
              <option *ngFor="let type of productTypes" [ngValue]="type">{{ typeLabel(type) }}</option>
            </select>
          </div>
          <div class="qb-toolbar-buttons">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">{{ products().length }} {{ t('products.filter.results') }}</div>
            <button class="pos-secondary-button" (click)="clearFilters()">{{ t('products.btn.clear') }}</button>
          </div>
        </div>

        <div *ngIf="products().length === 0" class="empty-state">
          <app-icon name="inventory" size="4rem" ariaHidden="true"></app-icon>
          <strong>{{ t('products.empty.title') }}</strong>
          <span>{{ t('products.empty.subtitle') }}</span>
        </div>

        <div class="products-table-shell overflow-visible">
          <div class="products-table-header">
            <div>{{ t('products.table.code') }}</div>
            <div>{{ t('products.table.name') }}</div>
            <div>{{ t('products.table.category') }}</div>
            <div>{{ t('products.table.quantity') }}</div>
            <div>{{ t('products.table.price') }}</div>
            <div>{{ t('products.table.status') }}</div>
            <div class="text-right">{{ t('products.table.actions') }}</div>
          </div>

          <div *ngIf="products().length > 0" class="products-table-body">
            <div *ngFor="let product of products()" class="products-row">
              <div class="qb-code-cell">
                <div class="qb-product-code">{{ product.sku }}</div>
                <div class="qb-product-barcode">{{ product.barcode }}</div>
              </div>

              <div class="products-main">
                <div class="product-thumb">
                  <img *ngIf="product.imageUrl; else thumbFallback" [src]="product.imageUrl" [alt]="product.nameEn" />
                  <ng-template #thumbFallback>
                    <app-icon name="inventory_2" size="1.5rem" ariaHidden="true"></app-icon>
                  </ng-template>
                </div>
                <div class="min-w-0">
                  <div class="font-semibold text-slate-900 line-clamp-1">{{ product.nameEn }}</div>
                  <div class="text-sm text-slate-500 line-clamp-1">{{ product.nameKm || t('products.field.no_khmer_name') }}</div>
                  <div class="text-xs text-slate-400 line-clamp-1">{{ typeLabel(product.productType || 'SALE_ITEM') }}</div>
                </div>
              </div>

              <div class="text-sm text-slate-600">
                <span class="qb-category-pill" [ngClass]="categoryPillClass(product.categoryNameEn || product.categoryNameKm || '')">
                  {{ product.categoryNameEn || product.categoryNameKm || t('products.row.unassigned') }}
                </span>
              </div>

              <div class="text-sm text-slate-600">
                <div class="qb-qty-value">{{ product.stock ?? 0 }} <span>{{ product.stockUnitCode || t('products.row.each') }}</span></div>
                <div class="text-xs" [ngClass]="product.outOfStock ? 'text-rose-600' : product.lowStock ? 'text-amber-600' : 'text-slate-400'">
                  <ng-container *ngIf="product.trackInventory; else noTrack">
                    {{ product.outOfStock ? t('products.row.out_of_stock') : product.lowStock ? t('products.row.low_stock') : t('products.row.in_stock') }}
                  </ng-container>
                  <ng-template #noTrack>{{ t('products.row.inventory_off') }}</ng-template>
                </div>
              </div>

              <div class="text-sm text-slate-600">
                <div class="qb-price-value">{{ currencySymbol() }} {{ product.price | number:'1.2-2' }}</div>
                <div class="text-xs text-slate-500">{{ t('products.row.cost') }} {{ product.cost || 0 | number:'1.2-2' }}</div>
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
                    { label: t('products.action.adjust'), action: 'adjust', disabled: !product.trackInventory },
                    { label: product.active ? t('products.action.archive') : t('products.action.restore'), action: 'archive' }
                  ]"
                  (select)="handleProductAction($event, product)">
                </app-more-menu>
              </div>
            </div>
          </div>

          <div class="qb-table-footer mt-4">
            <div class="text-xs text-slate-400">{{ t('products.pagination.page') }} {{ page() + 1 }} {{ t('products.pagination.of') }} {{ totalPages() || 1 }}</div>
            <div class="flex gap-2">
              <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">{{ t('products.btn.prev') }}</button>
              <button class="pos-secondary-button" (click)="nextPage()" [disabled]="page() + 1 >= totalPages()">{{ t('products.btn.next') }}</button>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="drawerOpen()" class="drawer-overlay" (click)="closeDrawer()"></div>
      <aside *ngIf="drawerOpen()" class="product-drawer" (click)="$event.stopPropagation()">
        <div class="drawer-header">
          <div>
            <div class="pos-label"><app-icon name="inventory_2" size="1.1rem" ariaHidden="true"></app-icon> {{ t('products.drawer.label') }}</div>
            <div class="text-2xl font-semibold text-slate-900">{{ isHistoryMode() ? t('products.drawer.history') : isEditing() ? t('products.drawer.edit_product') : t('products.drawer.add_product') }}</div>
            <div class="text-sm text-slate-500" *ngIf="!isHistoryMode()">
              {{ t('products.drawer.configure_subtitle') }}
            </div>
          </div>
          <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">{{ t('products.drawer.close') }}</button>
        </div>

        <div *ngIf="isHistoryMode()" class="drawer-body">
          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('products.drawer.history') }}</div>
            <div *ngIf="history().length === 0" class="text-sm text-slate-400">{{ t('products.drawer.no_activity') }}</div>
            <div class="history-list" *ngIf="history().length > 0">
              <div *ngFor="let entry of history()" class="history-item">
                <div>
                  <strong>{{ entry.eventType }}</strong>
                  <div class="text-xs text-slate-500">{{ entry.source }} • {{ entry.createdAt | date:'medium' }}</div>
                </div>
                <div class="text-right">
                  <div class="font-semibold">{{ entry.quantity }}</div>
                  <div class="text-xs text-slate-400">{{ entry.notes || t('products.field.no_notes') }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div *ngIf="!isHistoryMode()" class="drawer-body">
          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('products.section.basics') }}</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('products.field.sku') }}</label>
                <input class="pos-input" [ngModel]="form().sku" (ngModelChange)="updateField('sku', $event)" />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.barcode') }}</label>
                <input class="pos-input" [ngModel]="form().barcode" (ngModelChange)="updateField('barcode', $event)" />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.name_en') }}</label>
                <input class="pos-input" [ngModel]="form().nameEn" (ngModelChange)="updateField('nameEn', $event)" />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.name_km') }}</label>
                <input class="pos-input" [ngModel]="form().nameKm" (ngModelChange)="updateField('nameKm', $event)" />
              </div>
              <div>
                <div class="flex items-center justify-between">
                  <label class="pos-label">{{ t('products.field.category') }}</label>
                  <button
                    *ngIf="canManageCategory()"
                    class="pos-secondary-button min-h-0 px-2.5 py-1.5"
                    (click)="openQuickCategoryModal()"
                    type="button"
                  >
                    <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
                <select class="pos-input" [ngModel]="form().categoryId" (ngModelChange)="updateField('categoryId', $event)">
                  <option [ngValue]="null">{{ t('products.field.select_category') }}</option>
                  <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.type') }}</label>
                <select class="pos-input" [ngModel]="form().productType" (ngModelChange)="updateField('productType', $event)">
                  <option *ngFor="let type of productTypes" [ngValue]="type">{{ typeLabel(type) }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.parent_product') }}</label>
                <select class="pos-input" [ngModel]="form().parentProductId" (ngModelChange)="updateField('parentProductId', $event)">
                  <option [ngValue]="null">{{ t('products.field.no_parent') }}</option>
                  <option *ngFor="let product of inventoryProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.variant_label') }}</label>
                <input class="pos-input" [ngModel]="form().variantLabel" (ngModelChange)="updateField('variantLabel', $event)" [placeholder]="t('products.field.variant_placeholder')" />
              </div>
            </div>
          </div>

          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('products.section.sales_pricing') }}</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('products.field.price') }} ({{ currencySymbol() }})</label>
                <input class="pos-input" type="number" [ngModel]="form().price" (ngModelChange)="updateNumber('price', $event)" />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.sale_unit') }}</label>
                <select class="pos-input" [ngModel]="form().saleUnitId" (ngModelChange)="updateField('saleUnitId', $event)">
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
              </div>
            </div>
            <div class="toggle-grid">
              <label class="toggle-card">
                <input type="checkbox" [checked]="form().sellable" (change)="updateField('sellable', $any($event.target).checked)" />
                <span>{{ t('products.field.show_in_pos') }}</span>
              </label>
              <label class="toggle-card">
                <input type="checkbox" [checked]="form().active" (change)="updateField('active', $any($event.target).checked)" />
                <span>{{ t('products.field.record_active') }}</span>
              </label>
            </div>
          </div>

          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('products.section.inventory') }}</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('products.field.cost') }} ({{ currencySymbol() }})</label>
                <input class="pos-input" type="number" [ngModel]="form().cost" (ngModelChange)="updateNumber('cost', $event)" />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.threshold') }}</label>
                <input class="pos-input" type="number" [ngModel]="form().lowStockThreshold" (ngModelChange)="updateNumber('lowStockThreshold', $event)" />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.purchase_unit') }}</label>
                <select class="pos-input" [ngModel]="form().purchaseUnitId" (ngModelChange)="updateField('purchaseUnitId', $event)">
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.stock_unit') }}</label>
                <select class="pos-input" [ngModel]="form().stockUnitId" (ngModelChange)="updateField('stockUnitId', $event)">
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
              </div>
            </div>
            <div class="toggle-grid">
              <label class="toggle-card">
                <input type="checkbox" [checked]="form().trackInventory" (change)="updateField('trackInventory', $any($event.target).checked)" />
                <span>{{ t('products.field.track_inventory') }}</span>
              </label>
              <label class="toggle-card">
                <input type="checkbox" [checked]="form().purchasable" (change)="updateField('purchasable', $any($event.target).checked)" />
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
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addImage()" type="button">
                <app-icon name="add_photo_alternate" size="1rem" ariaHidden="true"></app-icon> {{ t('products.field.add_image') }}
              </button>
            </div>
            <div *ngIf="form().images.length === 0" class="text-xs text-slate-400">{{ t('products.field.no_extra_images') }}</div>
            <div *ngFor="let img of form().images; let i = index" class="mt-2 grid gap-2 md:grid-cols-[1fr_auto_auto]">
              <app-image-upload-field
                [title]="t('products.field.additional_image')"
                [value]="img.url"
                (valueChange)="updateImageUrl(i, $event)"
              ></app-image-upload-field>
              <button class="pos-secondary-button" [ngClass]="img.primary ? 'border-emerald-300 text-emerald-700' : ''" (click)="setPrimary(i)" type="button">
                {{ img.primary ? t('products.field.primary') : t('products.field.set_primary') }}
              </button>
              <button class="pos-secondary-button" (click)="removeImage(i)" type="button">{{ t('products.field.remove') }}</button>
            </div>
          </div>

          <div class="drawer-section">
            <div class="flex items-center justify-between">
              <div class="drawer-section-title">{{ t('products.section.conversion') }}</div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" type="button" (click)="saveConversion()" [disabled]="!form().id">
                {{ t('products.field.save_rule') }}
              </button>
            </div>
            <div *ngIf="!form().id" class="text-xs text-slate-400">{{ t('products.field.save_first') }}</div>
            <div *ngIf="form().id" class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('products.field.target_product') }}</label>
                <select class="pos-input" [(ngModel)]="conversionForm.targetProductId">
                  <option [ngValue]="null">{{ t('products.field.select_target_sku') }}</option>
                  <option *ngFor="let product of conversionTargets()" [ngValue]="product.id">{{ product.nameEn }} • {{ product.stockUnitCode || t('products.row.each') }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.conversion_type') }}</label>
                <select class="pos-input" [(ngModel)]="conversionForm.conversionType">
                  <option [ngValue]="'PURCHASE_TO_STOCK'">{{ t('products.conversion.purchase_to_stock') }}</option>
                  <option [ngValue]="'PACK_BREAK'">{{ t('products.conversion.pack_break') }}</option>
                  <option [ngValue]="'PRODUCTION'">{{ t('products.conversion.production') }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.source_unit') }}</label>
                <select class="pos-input" [(ngModel)]="conversionForm.sourceUnitId">
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.target_unit') }}</label>
                <select class="pos-input" [(ngModel)]="conversionForm.targetUnitId">
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
              </div>
              <div class="md:col-span-2">
                <label class="pos-label">{{ t('products.field.ratio') }}</label>
                <input class="pos-input" type="number" [(ngModel)]="conversionForm.ratio" />
              </div>
            </div>

            <div class="conversion-list" *ngIf="conversions().length > 0">
              <div class="conversion-item" *ngFor="let rule of conversions()">
                <div>
                  <strong>{{ rule.sourceProductNameEn || form().nameEn }} → {{ rule.targetProductNameEn }}</strong>
                  <div class="text-xs text-slate-500">{{ rule.conversionType }} • 1 {{ rule.sourceUnitCode }} = {{ rule.ratio }} {{ rule.targetUnitCode }}</div>
                </div>
                <button class="pos-secondary-button min-h-0 px-3 py-2" type="button" (click)="executeConversion(rule)">
                  {{ t('products.field.execute') }}
                </button>
              </div>
            </div>
          </div>

          <div class="drawer-section" *ngIf="form().productType === 'BUNDLE'">
            <div class="flex items-center justify-between">
              <div class="drawer-section-title">{{ t('products.section.bundle') }}</div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" type="button" (click)="addBundleComponent()">{{ t('products.field.add_component') }}</button>
            </div>
            <div>
              <label class="pos-label">{{ t('products.field.purchasable') }}</label>
              <select class="pos-input" [ngModel]="form().bundleMode" (ngModelChange)="updateField('bundleMode', $event)">
                <option [ngValue]="''">{{ t('products.field.select_bundle_mode') }}</option>
                <option *ngFor="let mode of bundleModes" [ngValue]="mode">{{ typeLabel(mode) }}</option>
              </select>
            </div>
            <div class="grid gap-3" *ngIf="form().bundleComponents.length > 0">
              <div *ngFor="let component of form().bundleComponents; let i = index" class="rounded-2xl border border-slate-200 bg-white/80 p-3">
                <div class="grid gap-3 md:grid-cols-[1.4fr_0.8fr_auto]">
                  <select class="pos-input" [ngModel]="component.componentProductId" (ngModelChange)="updateBundleComponent(i, 'componentProductId', $event)">
                    <option [ngValue]="0">{{ t('products.field.select_component') }}</option>
                    <option *ngFor="let product of inventoryProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
                  </select>
                  <input class="pos-input" type="number" [ngModel]="component.componentQuantity" (ngModelChange)="updateBundleComponent(i, 'componentQuantity', $event)" />
                  <button class="pos-secondary-button" type="button" (click)="removeBundleComponent(i)">{{ t('products.field.remove') }}</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div *ngIf="!isHistoryMode()" class="drawer-footer">
          <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">{{ t('products.btn.reset') }}</button>
          <button class="pos-button" (click)="save()" [disabled]="loading()">
            <app-icon [name]="isEditing() ? 'save' : 'add_circle'" size="1rem" ariaHidden="true"></app-icon>
            {{ isEditing() ? t('products.btn.save_changes') : t('products.btn.add_product') }}
          </button>
        </div>
      </aside>

      <div *ngIf="showQuickCategory() && canManageCategory()" class="pos-modal" (click)="cancelQuickCategory()">
        <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">{{ t('products.modal.category') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('products.modal.quick_add') }}</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="cancelQuickCategory()">{{ t('products.modal.close') }}</button>
          </div>

          <div class="mt-6 grid gap-3">
            <div>
              <label class="pos-label">{{ t('products.field.name_km') }}</label>
              <input class="pos-input" [placeholder]="t('products.field.name_km')" [ngModel]="quickCategoryKm()" (ngModelChange)="quickCategoryKm.set($event)" />
            </div>
            <div>
              <label class="pos-label">{{ t('products.field.name_en') }}</label>
              <input class="pos-input" [placeholder]="t('products.field.name_en')" [ngModel]="quickCategoryEn()" (ngModelChange)="quickCategoryEn.set($event)" />
            </div>
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="cancelQuickCategory()">{{ t('products.modal.cancel') }}</button>
            <button class="pos-button" (click)="createQuickCategory()" [disabled]="loading()">{{ t('products.modal.add') }}</button>
          </div>
        </div>
      </div>

      <div *ngIf="showStockAdjustment()" class="pos-modal" (click)="closeStockAdjustmentModal()">
        <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">{{ t('products.modal.inventory') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('products.section.adjust_stock') }}</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeStockAdjustmentModal()">{{ t('products.modal.close') }}</button>
          </div>
          <div class="mt-6 grid gap-3">
            <div>
              <label class="pos-label">{{ t('products.modal.qty_delta') }}</label>
              <input class="pos-input" type="number" [ngModel]="stockAdjustmentQuantity()" (ngModelChange)="stockAdjustmentQuantity.set($event)" />
            </div>
            <div>
              <label class="pos-label">{{ t('products.modal.reason') }}</label>
              <input class="pos-input" [ngModel]="stockAdjustmentReason()" (ngModelChange)="stockAdjustmentReason.set($event)" />
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="closeStockAdjustmentModal()">{{ t('products.modal.cancel') }}</button>
            <button class="pos-button" (click)="submitStockAdjustment()">{{ t('products.modal.apply') }}</button>
          </div>
        </div>
      </div>

      <div *ngIf="showConversionExecution()" class="pos-modal" (click)="closeConversionExecutionModal()">
        <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">{{ t('products.modal.conversion') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('products.modal.execute_rule') }}</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeConversionExecutionModal()">{{ t('products.modal.close') }}</button>
          </div>
          <div class="mt-6 grid gap-3">
            <div>
              <label class="pos-label">{{ t('products.modal.source_qty') }}</label>
              <input class="pos-input" type="number" [ngModel]="conversionExecutionQuantity()" (ngModelChange)="conversionExecutionQuantity.set($event)" />
            </div>
            <div>
              <label class="pos-label">{{ t('products.modal.reason') }}</label>
              <input class="pos-input" [ngModel]="conversionExecutionReason()" (ngModelChange)="conversionExecutionReason.set($event)" />
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="closeConversionExecutionModal()">{{ t('products.modal.cancel') }}</button>
            <button class="pos-button" (click)="submitConversionExecution()">{{ t('products.modal.execute') }}</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .product-workspace { gap: 1.25rem; }
    .qb-products-hero {
      display: grid;
      gap: 1.25rem;
      border: 1px solid #dbe4e1;
      background: linear-gradient(180deg, #ffffff 0%, #f7faf9 100%);
    }
    .qb-products-hero-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .qb-products-hero-actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .qb-stats-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .qb-stat-card {
      display: grid;
      gap: 0.35rem;
      padding: 1rem;
      border-radius: 1rem;
      border: 1px solid transparent;
    }
    .qb-stat-blue {
      background: linear-gradient(180deg, #eef5ff, #dbeafe);
      border-color: #bfd6ff;
    }
    .qb-stat-green {
      background: linear-gradient(180deg, #ecfdf5, #d1fae5);
      border-color: #a7f3d0;
    }
    .qb-stat-amber {
      background: linear-gradient(180deg, #fff7ed, #ffedd5);
      border-color: #fed7aa;
    }
    .qb-stat-emerald {
      background: linear-gradient(180deg, #ecfdf5, #dcfce7);
      border-color: #bbf7d0;
    }
    .qb-stat-label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #35574d;
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .qb-stat-value {
      color: #102f28;
      font-size: 1.8rem;
      font-weight: 900;
      line-height: 1.1;
    }
    .qb-stat-copy {
      color: #60756d;
      font-size: 0.82rem;
    }
    .qb-toolbar {
      display: grid;
      gap: 0.75rem;
      align-items: end;
      grid-template-columns: minmax(0, 1.7fr) repeat(3, minmax(11rem, 0.75fr)) auto;
    }
    .qb-toolbar-search {
      min-width: 0;
    }
    .qb-toolbar-buttons {
      display: flex;
      align-items: end;
      gap: 0.5rem;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .products-table-shell {
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      background: linear-gradient(180deg, #ffffff, #f8fafc);
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.05);
    }
    .products-table-header,
    .products-row {
      display: grid;
      grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.5fr) minmax(0, 0.85fr) minmax(0, 0.8fr) minmax(0, 0.8fr) minmax(0, 0.9fr) auto;
      gap: 1rem;
      align-items: center;
    }
    .products-table-header {
      padding: 0.7rem 1rem;
      color: #64748b;
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      background: rgba(248, 250, 252, 0.8);
    }
    .products-table-body {
      overflow: visible;
      background: rgba(255,255,255,0.92);
    }
    .products-row {
      padding: 1rem;
      border-top: 1px solid #e2e8f0;
    }
    .products-row:first-child { border-top: 0; }
    .qb-code-cell {
      min-width: 0;
    }
    .qb-product-code {
      color: #0f172a;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace;
      font-size: 0.86rem;
      font-weight: 800;
    }
    .qb-product-barcode {
      color: #94a3b8;
      font-size: 0.74rem;
      margin-top: 0.2rem;
    }
    .products-main {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      min-width: 0;
    }
    .product-thumb {
      width: 3.25rem;
      height: 3.25rem;
      border-radius: 1rem;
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
      background: rgba(255,255,255,0.88);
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
      .qb-stats-grid {
        grid-template-columns: 1fr 1fr;
      }
      .qb-toolbar {
        grid-template-columns: 1fr 1fr;
      }
      .products-table-header,
      .products-row {
        grid-template-columns: 1fr;
      }
      .products-actions {
        justify-content: flex-start;
      }
    }
    @media (max-width: 900px) {
      .qb-toolbar,
      .qb-stats-grid {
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
  `]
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
  productTypes = ['SALE_ITEM', 'STOCK_ITEM', 'SERVICE', 'INGREDIENT', 'CONVERSION_ONLY', 'VARIANT_PARENT', 'VARIANT', 'BUNDLE'];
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
  lowStockCount = computed(() => this.products().filter(product => product.trackInventory && (product.lowStock || product.outOfStock)).length);
  estimatedInventoryValue = computed(() =>
    this.products().reduce((sum, product) => sum + (Number(product.stock || 0) * Number(product.cost || 0)), 0)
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
    this.route?.queryParamMap?.subscribe((params) => {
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
      bundleComponents: []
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
      items: []
    };
  }

  private emptyConversionForm(): ConversionFormModel {
    return {
      id: null,
      targetProductId: null,
      sourceUnitId: null,
      targetUnitId: null,
      ratio: 1,
      conversionType: 'PURCHASE_TO_STOCK'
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
      next: (res) => {
        const unitsArray: Unit[] = Array.isArray(res) ? res : (res?.content || []);
        this.units.set(unitsArray);
        const defaultUnit = unitsArray.find(unit => unit.code === 'EACH') || unitsArray[0];
        if (defaultUnit && !this.form().saleUnitId) {
          this.form.set({
            ...this.form(),
            saleUnitId: defaultUnit.id,
            purchaseUnitId: defaultUnit.id,
            stockUnitId: defaultUnit.id
          });
        }
      }
    });
  }

  loadInventoryProducts() {
    this.api.get<Product[]>('/api/products/inventory-catalog').subscribe(res => this.inventoryProducts.set(res || []));
  }

  loadProducts() {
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
    if (this.productTypeFilter) params.push(`productType=${encodeURIComponent(this.productTypeFilter)}`);

    this.api.get<ProductPageResponse>(`/api/products?${params.join('&')}`).subscribe({
      next: (res) => {
        const content = res?.content || [];
        this.products.set(content);
        this.totalPages.set(res?.totalPages ?? 0);
        this.totalElements.set(res?.totalElements ?? content.length);
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_load')),
      complete: () => this.loading.set(false)
    });
  }

  loadPriceLists() {
    this.api.get<PriceListFormModel[]>('/api/price-lists').subscribe({
      next: (res) => this.priceLists.set(Array.isArray(res) ? res : []),
      error: () => this.priceLists.set([])
    });
  }

  applyFilters() {
    this.page.set(0);
    this.loadProducts();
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
    if (key.includes('meat') || key.includes('raw') || key.includes('finished')) return 'qb-category-pill-rose';
    if (key.includes('drink') || key.includes('seafood')) return 'qb-category-pill-blue';
    if (key.includes('pack') || key.includes('combo') || key.includes('bundle')) return 'qb-category-pill-amber';
    if (key.includes('care') || key.includes('service') || key.includes('bakery')) return 'qb-category-pill-emerald';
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
    const primary = this.i18n.lang() === 'km'
      ? (unit.nameKm || unit.nameEn || unit.name || unit.code)
      : (unit.nameEn || unit.name || unit.nameKm || unit.code);
    return `${unit.code} • ${primary}`;
  }

  exportProducts() {
    const rows = this.products().map((product) => ({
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
      status: this.productStatusLabel(product)
    }));

    const header = Object.keys(rows[0] || {
      sku: '', barcode: '', nameEn: '', nameKm: '', category: '', productType: '', stock: '', stockUnit: '', cost: '', price: '', status: ''
    });
    const csv = [
      header.join(','),
      ...rows.map((row) => header.map((key) => this.escapeCsv(String((row as Record<string, string | number>)[key] ?? ''))).join(','))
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

  updateNumber(field: keyof Pick<ProductFormModel, 'price' | 'cost' | 'lowStockThreshold'>, value: number | string | null) {
    const num = value === '' ? 0 : Number(value);
    this.form.set({ ...this.form(), [field]: Number.isNaN(num) ? 0 : num });
  }

  addImage() {
    this.form.set({
      ...this.form(),
      images: [...this.form().images, { url: '', primary: this.form().images.length === 0 }]
    });
  }

  addBundleComponent() {
    this.form.set({
      ...this.form(),
      bundleComponents: [...this.form().bundleComponents, { componentProductId: 0, componentQuantity: 1 }]
    });
  }

  updateBundleComponent(index: number, field: keyof ProductBundleComponent, value: number | string | null) {
    const parsedValue = Number(value);
    this.form.set({
      ...this.form(),
      bundleComponents: this.form().bundleComponents.map((component, componentIndex) =>
        componentIndex === index
          ? { ...component, [field]: Number.isFinite(parsedValue) ? parsedValue : 0 }
          : component
      )
    });
  }

  removeBundleComponent(index: number) {
    this.form.set({
      ...this.form(),
      bundleComponents: this.form().bundleComponents.filter((_, componentIndex: number) => componentIndex !== index)
    });
  }

  updateImageUrl(index: number, value: string) {
    this.form.set({
      ...this.form(),
      images: this.form().images.map((img, i) => i === index ? { ...img, url: value } : img)
    });
  }

  setPrimary(index: number) {
    this.form.set({
      ...this.form(),
      images: this.form().images.map((img, i) => ({ ...img, primary: i === index }))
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
      conversionType: 'PURCHASE_TO_STOCK'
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
      purchaseUnitId: product.purchaseUnitId ?? this.units().find(unit => unit.code === 'EACH')?.id ?? null,
      stockUnitId: product.stockUnitId ?? this.units().find(unit => unit.code === 'EACH')?.id ?? null,
      imageUrl,
      images: (product.images || []).map(img => ({ url: img.url, primary: !!img.primary })),
      bundleComponents: (product.bundleComponents || []).map(component => ({
        id: component.id,
        componentProductId: component.componentProductId,
        componentProductNameEn: component.componentProductNameEn,
        componentProductNameKm: component.componentProductNameKm,
        componentQuantity: component.componentQuantity
      }))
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
      conversionType: 'PURCHASE_TO_STOCK'
    };
    this.drawerOpen.set(true);
  }

  openHistoryDrawer(product: Product) {
    this.drawerMode.set('history');
    this.history.set([]);
    this.loadHistory(product.id);
    this.drawerOpen.set(true);
  }

  closeDrawer() {
    this.drawerOpen.set(false);
    this.drawerMode.set('form');
  }

  loadConversions(productId: number) {
    this.api.get<ProductConversion[]>(`/api/product-conversions?productId=${productId}`).subscribe({
      next: (res) => this.conversions.set(res || [])
    });
  }

  loadHistory(productId: number) {
    this.api.get<{ entries: ProductHistoryEntry[] }>(`/api/products/${productId}/history`).subscribe({
      next: (res) => this.history.set(res?.entries || []),
      error: () => this.history.set([])
    });
  }

  saveConversion() {
    if (!this.form().id) return;
    const ratio = Number(this.conversionForm.ratio);
    if (!this.conversionForm.targetProductId || !this.conversionForm.sourceUnitId || !this.conversionForm.targetUnitId || !Number.isFinite(ratio) || ratio <= 0) {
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
      active: true
    };
    this.api.post('/api/product-conversions', request).subscribe({
      next: () => {
        this.toast.success(this.t('products.toast.conversion_saved'));
        this.loadConversions(this.form().id!);
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_conversion'))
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
    this.api.post('/api/product-conversions/execute', {
      conversionId: rule.id,
      sourceQuantity,
      reason
    }).subscribe({
      next: () => {
        this.toast.success(this.t('products.toast.conversion_executed'));
        this.loadProducts();
        if (this.form().id) this.loadHistory(this.form().id!);
        this.closeConversionExecutionModal();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_execution'))
    });
  }

  save() {
    const payload = this.form();
    if (!payload.sku.trim() || !payload.barcode.trim() || !payload.nameEn.trim() || !payload.nameKm.trim()) {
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
    if (payload.trackInventory && (!payload.stockUnitId || payload.lowStockThreshold === null || payload.lowStockThreshold === undefined)) {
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
      images: payload.images.filter(img => img.url.trim()).map(img => ({ url: img.url.trim(), primary: img.primary })) as ProductImage[],
      parentProductId: payload.parentProductId,
      variantLabel: payload.variantLabel?.trim() || null,
      bundleMode: payload.bundleMode || null,
      bundleComponents: (payload.bundleComponents || [])
        .filter(component => Number(component.componentProductId) > 0 && Number(component.componentQuantity) > 0)
        .map(component => ({
          componentProductId: Number(component.componentProductId),
          componentQuantity: Number(component.componentQuantity)
        }))
    };

    this.loading.set(true);
    const action = payload.id ? this.api.put(`/api/products/${payload.id}`, request) : this.api.post('/api/products', request);
    action.subscribe({
      next: () => {
        this.toast.success(payload.id ? this.t('products.toast.updated') : this.t('products.toast.created'));
        this.closeDrawer();
        this.loadProducts();
        this.loadInventoryProducts();
        this.loadPriceLists();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_save')),
      complete: () => this.loading.set(false)
    });
  }

  archive(product: Product) {
    const action = product.active ? this.api.post(`/api/products/${product.id}/archive`, {}) : this.api.put(`/api/products/${product.id}`, {
      ...product,
      active: true
    });
    action.subscribe({
      next: () => {
        this.toast.success(product.active ? this.t('products.toast.archived') : this.t('products.toast.restored'));
        this.loadProducts();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_archive'))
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
    this.api.post('/api/inventory/stocks/adjust', { productId: product.id, quantity, reason }).subscribe({
      next: () => {
        this.toast.success(this.t('products.toast.stock_updated'));
        this.loadProducts();
        this.closeStockAdjustmentModal();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_adjust'))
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
      next: (category) => {
        this.categories.set([category, ...this.categories()]);
        this.updateField('categoryId', category.id);
        this.toast.success(this.t('products.toast.category_added'));
        this.cancelQuickCategory();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_category'))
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
      items: (priceList.items || []).map((item) => ({ productId: item.productId, price: item.price }))
    };
    this.workspaceMode.set('PRICE_LISTS');
  }

  addPriceListItem() {
    this.priceListForm.items = [...this.priceListForm.items, { productId: null, price: 0 }];
  }

  updatePriceListItem(index: number, field: 'productId' | 'price', value: number | string | null) {
    const normalizedValue = Number(value);
    this.priceListForm.items = this.priceListForm.items.map((item, itemIndex: number) =>
      itemIndex === index ? { ...item, [field]: Number.isFinite(normalizedValue) ? normalizedValue : 0 } : item
    );
  }

  removePriceListItem(index: number) {
    this.priceListForm.items = this.priceListForm.items.filter((_, itemIndex: number) => itemIndex !== index);
  }

  savePriceList() {
    if (!this.priceListForm.name?.trim()) {
      this.toast.error(this.t('products.toast.error_valid_price_list_name'));
      return;
    }
    const normalizedItems = (this.priceListForm.items || [])
      .map((item) => ({
        productId: item.productId === null ? null : Number(item.productId),
        price: Number(item.price)
      }))
      .filter((item) => Number.isInteger(item.productId) && Number(item.productId) > 0 && Number.isFinite(item.price) && item.price > 0) as { productId: number; price: number }[];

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
      items: normalizedItems
    };
    const action = this.priceListForm.id
      ? this.api.put(`/api/price-lists/${this.priceListForm.id}`, payload)
      : this.api.post('/api/price-lists', payload);
    action.subscribe({
      next: () => {
        this.toast.success(this.priceListForm.id ? this.t('products.toast.price_list_updated') : this.t('products.toast.price_list_created'));
        this.resetPriceListForm();
        this.loadPriceLists();
        this.loadProducts();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('products.toast.error_price_list'))
    });
  }
}
