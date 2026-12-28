import { NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { hasAuthPermission } from '../../core/auth/auth.store';
import { I18nService } from '../../core/services/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import {
  Category,
  Product,
  ProductBundleComponent,
  ProductImage,
  Unit,
} from '../../pos/models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ImageUploadFieldComponent } from '../../shared/components/image-upload-field.component';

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

interface ProductTypeMeta {
  label: string;
}

@Component({
  selector: 'app-product-form-page',
  imports: [FormsModule, NgClass, RouterLink, IconComponent, ImageUploadFieldComponent],
  template: `
    <div class="pos-page animate-slideUp product-form-page">
      <div class="pos-section product-form-shell">
        <div class="product-form-header">
          <div class="product-form-header-copy">
            <div class="pos-label">
              <app-icon name="inventory_2" size="1rem" ariaHidden="true"></app-icon>
              PRODUCT SETUP
            </div>
            <div class="pos-heading">{{ isEditMode() ? 'Edit product' : 'New product' }}</div>
          </div>
          <div class="product-form-header-actions">
            <a class="pos-secondary-button" routerLink="/products">
              <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
              Back to products
            </a>
            @if (isEditMode()) {
              <a class="pos-secondary-button" [routerLink]="['/products', form().id]">
                <app-icon name="visibility" size="1rem" ariaHidden="true"></app-icon>
                View
              </a>
            }
            <button
              class="pos-button"
              type="button"
              data-testid="product-save"
              (click)="save()"
              [disabled]="loading()"
            >
              <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
              Save
            </button>
          </div>
        </div>

        <div class="product-create-layout">
          <div class="product-create-main">
            <div class="product-section-card">
              <div class="product-section-heading">
                <div>
                  <div class="product-section-title">Product identity</div>
                </div>
              </div>

              <div class="product-form-grid">
                <div class="product-form-span-2">
                  <label class="pos-label">Item name</label>
                  <input
                    class="pos-input product-name-input"
                    data-testid="product-name-en"
                    [placeholder]="t('products.form.placeholder.name_en')"
                    [ngModel]="form().nameEn"
                    (ngModelChange)="updateField('nameEn', $event)"
                  />
                </div>
                <div>
                  <label class="pos-label">Khmer name</label>
                  <input
                    class="pos-input"
                    data-testid="product-name-km"
                    [placeholder]="t('products.form.placeholder.name_km')"
                    [ngModel]="form().nameKm"
                    (ngModelChange)="updateField('nameKm', $event)"
                  />
                </div>
                <div>
                  <div class="product-form-label-row">
                    <label class="pos-label">{{ t('products.field.category') }}</label>
                    @if (canManageCategory()) {
                      <button
                        class="pos-secondary-button min-h-0 px-2.5 py-1.5"
                        type="button"
                        (click)="openQuickCategoryModal()"
                      >
                        <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                      </button>
                    }
                  </div>
                  <select
                    class="pos-input"
                    data-testid="category-select"
                    [ngModel]="form().categoryId"
                    (ngModelChange)="updateField('categoryId', $event)"
                  >
                    <option [ngValue]="null">{{ t('products.field.select_category') }}</option>
                    @for (c of categories(); track c) {
                      <option [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
                    }
                  </select>
                </div>
              </div>
            </div>

            <div class="product-section-card">
              <div class="product-section-heading">
                <div>
                  <div class="product-section-title">Item type</div>
                </div>
              </div>
              <div
                class="product-type-grid product-type-grid-compact"
                role="listbox"
                aria-label="Product type"
              >
                @for (option of quickTypeOptions; track option) {
                  <button
                    type="button"
                    class="product-type-card"
                    [class.product-type-card-active]="form().productType === option.type"
                    [attr.aria-pressed]="form().productType === option.type"
                    (click)="selectProductType(option.type)"
                  >
                    <div>
                      <div class="product-type-name">
                        {{ t('products.type.' + option.type.toLowerCase()) }}
                      </div>
                    </div>
                  </button>
                }
              </div>
            </div>

            <div class="product-section-card">
              <div class="product-section-heading">
                <div>
                  <div class="product-section-title">Pricing and units</div>
                </div>
              </div>

              <div class="product-form-grid">
                <div>
                  <label class="pos-label">{{ t('products.form.sales_price') }}</label>
                  <input
                    class="pos-input product-money-input"
                    type="number"
                    placeholder="0"
                    [ngModel]="form().price"
                    (ngModelChange)="updateNumber('price', $event)"
                  />
                </div>
                <div>
                  <label class="pos-label">{{ t('products.form.sales_unit') }}</label>
                  <select
                    class="pos-input"
                    [ngModel]="form().saleUnitId"
                    (ngModelChange)="updateField('saleUnitId', $event)"
                  >
                    <option [ngValue]="null">{{ t('products.form.select_unit') }}</option>
                    @for (unit of units(); track unit) {
                      <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="pos-label">{{ t('products.form.cost_label') }}</label>
                  <input
                    class="pos-input product-money-input"
                    type="number"
                    placeholder="0"
                    [ngModel]="form().cost"
                    (ngModelChange)="updateNumber('cost', $event)"
                  />
                </div>
                <div>
                  <label class="pos-label">{{ t('products.field.purchase_unit') }}</label>
                  <select
                    class="pos-input"
                    [ngModel]="form().purchaseUnitId"
                    (ngModelChange)="updateField('purchaseUnitId', $event)"
                  >
                    <option [ngValue]="null">{{ t('products.form.select_purchase_unit') }}</option>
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
                    <option [ngValue]="null">{{ t('products.form.select_stock_unit') }}</option>
                    @for (unit of units(); track unit) {
                      <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="pos-label">{{ t('products.form.low_stock_threshold') }}</label>
                  <input
                    class="pos-input"
                    type="number"
                    placeholder="5"
                    [ngModel]="form().lowStockThreshold"
                    (ngModelChange)="updateNumber('lowStockThreshold', $event)"
                  />
                </div>
              </div>
            </div>

            <div class="product-section-card">
              <div class="product-section-heading">
                <div>
                  <div class="product-section-title">Business use</div>
                </div>
              </div>
              <div class="product-toggle-grid">
                <label class="toggle-card" [class.toggle-card-checked]="form().sellable">
                  <input
                    type="checkbox"
                    [checked]="form().sellable"
                    (change)="updateField('sellable', $any($event.target).checked)"
                  />
                  <span class="toggle-card-box">
                    <app-icon name="check" size="0.9rem" ariaHidden="true"></app-icon>
                  </span>
                  <span>
                    <strong>{{ t('products.form.toggle.sell') }}</strong>
                  </span>
                </label>
                <label class="toggle-card" [class.toggle-card-checked]="form().trackInventory">
                  <input
                    type="checkbox"
                    [checked]="form().trackInventory"
                    (change)="updateField('trackInventory', $any($event.target).checked)"
                  />
                  <span class="toggle-card-box">
                    <app-icon name="check" size="0.9rem" ariaHidden="true"></app-icon>
                  </span>
                  <span>
                    <strong>{{ t('products.field.track_inventory') }}</strong>
                  </span>
                </label>
                <label class="toggle-card" [class.toggle-card-checked]="form().purchasable">
                  <input
                    type="checkbox"
                    [checked]="form().purchasable"
                    (change)="updateField('purchasable', $any($event.target).checked)"
                  />
                  <span class="toggle-card-box">
                    <app-icon name="check" size="0.9rem" ariaHidden="true"></app-icon>
                  </span>
                  <span>
                    <strong>{{ t('products.form.toggle.purchase') }}</strong>
                  </span>
                </label>
                <label class="toggle-card" [class.toggle-card-checked]="form().active">
                  <input
                    type="checkbox"
                    [checked]="form().active"
                    (change)="updateField('active', $any($event.target).checked)"
                  />
                  <span class="toggle-card-box">
                    <app-icon name="check" size="0.9rem" ariaHidden="true"></app-icon>
                  </span>
                  <span>
                    <strong>{{ t('products.form.toggle.active') }}</strong>
                  </span>
                </label>
              </div>
            </div>

            <details class="product-section-card product-accordion">
              <summary class="product-accordion-summary">
                <div>
                  <div class="product-section-title">More details</div>
                </div>
                <span class="product-accordion-hint">{{ t('products.form.expand') }}</span>
              </summary>
              <app-image-upload-field
                class="product-primary-image-upload"
                [title]="t('products.field.primary_image')"
                [value]="form().imageUrl"
                (valueChange)="updateField('imageUrl', $event)"
              ></app-image-upload-field>

              <div class="product-form-grid">
                <div>
                  <label class="pos-label">{{ t('products.field.sku') }}</label>
                  <input
                    class="pos-input"
                    [placeholder]="generatedSkuPreview()"
                    [ngModel]="form().sku"
                    (ngModelChange)="updateField('sku', $event)"
                  />
                </div>
                <div>
                  <label class="pos-label">{{ t('products.field.barcode') }}</label>
                  <input
                    class="pos-input"
                    [placeholder]="generatedBarcodePreview()"
                    [ngModel]="form().barcode"
                    (ngModelChange)="updateField('barcode', $event)"
                  />
                </div>
                <div>
                  <label class="pos-label">{{ t('products.form.advanced_type') }}</label>
                  <select
                    class="pos-input"
                    [ngModel]="form().productType"
                    (ngModelChange)="selectProductType($event)"
                  >
                    @for (type of productTypes; track type) {
                      <option [ngValue]="type">{{ typeLabel(type) }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="pos-label">{{ t('products.field.variant_label') }}</label>
                  <input
                    class="pos-input"
                    [placeholder]="t('products.field.variant_placeholder')"
                    [ngModel]="form().variantLabel"
                    (ngModelChange)="updateField('variantLabel', $event)"
                  />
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
              </div>

              <div class="product-form-label-row">
                <label class="pos-label">{{ t('products.field.additional_images') }}</label>
                <button
                  class="pos-secondary-button min-h-0 px-3 py-2"
                  type="button"
                  (click)="addImage()"
                >
                  <app-icon name="add_photo_alternate" size="1rem" ariaHidden="true"></app-icon>
                  {{ t('products.field.add_image') }}
                </button>
              </div>
              @if (form().images.length === 0) {
                <div class="text-xs text-slate-400">{{ t('products.field.no_extra_images') }}</div>
              }
              @for (img of form().images; track img; let i = $index) {
                <div class="product-image-row">
                  <app-image-upload-field
                    [title]="t('products.field.additional_image')"
                    [value]="img.url"
                    (valueChange)="updateImageUrl(i, $event)"
                  ></app-image-upload-field>
                  <button
                    class="pos-secondary-button"
                    [ngClass]="img.primary ? 'border-emerald-300 text-emerald-700' : ''"
                    type="button"
                    (click)="setPrimary(i)"
                  >
                    {{
                      img.primary ? t('products.field.primary') : t('products.field.set_primary')
                    }}
                  </button>
                  <button class="pos-secondary-button" type="button" (click)="removeImage(i)">
                    {{ t('products.field.remove') }}
                  </button>
                </div>
              }
            </details>

            @if (form().productType === 'BUNDLE') {
              <details class="product-section-card product-accordion" open>
                <summary class="product-accordion-summary">
                  <div>
                    <div class="product-section-title">{{ t('products.section.bundle') }}</div>
                  </div>
                  <span class="product-accordion-hint">Bundle</span>
                </summary>
                <div>
                  <label class="pos-label">{{ t('products.form.bundle_mode') }}</label>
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
                <div class="product-form-label-row">
                  <div class="product-section-title">Items</div>
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    type="button"
                    (click)="addBundleComponent()"
                  >
                    {{ t('products.field.add_component') }}
                  </button>
                </div>
                @if (form().bundleComponents.length > 0) {
                  <div class="product-bundle-list">
                    @for (component of form().bundleComponents; track component; let i = $index) {
                      <div class="product-bundle-row">
                        <select
                          class="pos-input"
                          [ngModel]="component.componentProductId"
                          (ngModelChange)="updateBundleComponent(i, 'componentProductId', $event)"
                        >
                          <option [ngValue]="0">{{ t('products.field.select_component') }}</option>
                          @for (product of inventoryProducts(); track product) {
                            <option [ngValue]="product.id">{{ product.nameEn }}</option>
                          }
                        </select>
                        <input
                          class="pos-input"
                          type="number"
                          [ngModel]="component.componentQuantity"
                          (ngModelChange)="updateBundleComponent(i, 'componentQuantity', $event)"
                        />
                        <button
                          class="pos-secondary-button"
                          type="button"
                          (click)="removeBundleComponent(i)"
                        >
                          {{ t('products.field.remove') }}
                        </button>
                      </div>
                    }
                  </div>
                }
                @if (form().bundleComponents.length === 0) {
                  <div class="text-xs text-slate-400">
                    {{ t('products.form.no_bundle_components') }}
                  </div>
                }
              </details>
            }

            <div class="product-form-footer">
              <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">
                {{ t('products.btn.reset') }}
              </button>
              <button
                class="pos-button"
                type="button"
                data-testid="product-save"
                (click)="save()"
                [disabled]="loading()"
              >
                <app-icon
                  [name]="isEditMode() ? 'save' : 'add_circle'"
                  size="1rem"
                  ariaHidden="true"
                ></app-icon>
                {{ isEditMode() ? t('common.save') : t('products.btn.add_product') }}
              </button>
            </div>
          </div>
        </div>
      </div>

      @if (showQuickCategory() && canManageCategory()) {
        <div class="pos-modal" (click)="cancelQuickCategory()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">{{ t('products.field.category') }}</div>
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
                  [placeholder]="t('products.form.placeholder.category_km')"
                  [ngModel]="quickCategoryKm()"
                  (ngModelChange)="quickCategoryKm.set($event)"
                />
              </div>
              <div>
                <label class="pos-label">{{ t('products.field.name_en') }}</label>
                <input
                  class="pos-input"
                  [placeholder]="t('products.form.placeholder.category_en')"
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
    </div>
  `,
  styles: [
    `
      .product-form-page {
        max-width: 1320px;
        margin: 0 auto;
      }

      .product-form-shell {
        display: grid;
        gap: 1rem;
      }

      .product-form-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        padding-bottom: 0.25rem;
        border-bottom: 1px solid rgba(215, 224, 220, 0.9);
      }

      .product-form-header-copy {
        display: grid;
        gap: 0.2rem;
      }

      .product-form-header-actions {
        display: flex;
        gap: 0.6rem;
        flex-wrap: wrap;
      }

      .product-create-layout {
        display: grid;
        gap: 1rem;
        grid-template-columns: minmax(0, 1fr);
        align-items: start;
      }

      .product-create-main {
        display: grid;
        gap: 1.25rem;
      }

      .product-section-card {
        display: grid;
        gap: 0.9rem;
        padding: 1rem;
        border-radius: 1rem;
        border: 1px solid #dde6e2;
        background: #fff;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      }

      .product-section-title {
        color: #35574d;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }

      .product-section-heading {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }

      .product-type-grid {
        display: grid;
        gap: 0.75rem;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      }

      .product-type-grid-compact {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .product-type-card {
        border: 1px solid #dbe5e0;
        background: #fbfcfc;
        border-radius: 0.55rem;
        padding: 0.85rem 0.9rem;
        text-align: left;
        display: flex;
        align-items: center;
        min-height: 3.6rem;
        transition:
          border-color 120ms ease,
          box-shadow 120ms ease,
          transform 120ms ease;
      }

      .product-type-card:hover {
        border-color: #9cb9b0;
        box-shadow: 0 8px 20px rgba(17, 24, 39, 0.06);
        transform: translateY(-1px);
      }

      .product-type-card-active {
        border-color: #20735c;
        background: rgba(32, 115, 92, 0.08);
        box-shadow: inset 0 0 0 1px rgba(32, 115, 92, 0.12);
      }

      .product-type-name {
        color: #18362e;
        font-size: 0.95rem;
        font-weight: 800;
      }

      .product-form-grid {
        display: grid;
        gap: 0.85rem;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .product-form-span-2 {
        grid-column: 1 / -1;
      }

      .product-name-input {
        min-height: 3.25rem;
        font-size: 1.05rem;
        font-weight: 700;
      }

      .product-money-input {
        font-weight: 800;
        color: #142033;
      }

      .product-form-label-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
      }

      .product-toggle-grid {
        display: grid;
        gap: 0.65rem;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .toggle-card {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.8rem 0.9rem;
        border-radius: 0.9rem;
        border: 1px solid #dbe5e0;
        background: #fbfcfc;
        color: #29483f;
        font-weight: 600;
        cursor: pointer;
        transition:
          border-color 120ms ease,
          background 120ms ease,
          box-shadow 120ms ease;
      }

      .toggle-card input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
      }

      .toggle-card-box {
        width: 1.45rem;
        height: 1.45rem;
        border-radius: 0.42rem;
        border: 1.5px solid #c7d6d0;
        background: #fff;
        color: transparent;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition:
          border-color 120ms ease,
          background 120ms ease,
          color 120ms ease;
      }

      .toggle-card-checked {
        border-color: rgba(32, 115, 92, 0.28);
        background: rgba(32, 115, 92, 0.06);
        box-shadow: inset 0 0 0 1px rgba(32, 115, 92, 0.08);
      }

      .toggle-card-checked .toggle-card-box {
        border-color: #20735c;
        background: #20735c;
        color: #fff;
      }

      .toggle-card-checked .toggle-card-box app-icon {
        color: #fff;
        opacity: 1;
      }

      .toggle-card:not(.toggle-card-checked) .toggle-card-box app-icon {
        opacity: 0;
      }

      .toggle-card span {
        display: grid;
        gap: 0.2rem;
      }

      .toggle-card small {
        color: #6b7f78;
        font-size: 0.78rem;
        font-weight: 500;
      }

      .product-accordion {
        padding-top: 0.8rem;
      }

      .product-accordion-summary {
        list-style: none;
        display: flex;
        justify-content: space-between;
        gap: 0.85rem;
        cursor: pointer;
        align-items: center;
      }

      .product-accordion-summary::-webkit-details-marker {
        display: none;
      }

      .product-accordion-hint {
        color: #6b7f78;
        font-size: 0.74rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        align-self: center;
      }

      .product-image-row,
      .product-bundle-row {
        display: grid;
        gap: 0.75rem;
        grid-template-columns: minmax(0, 1fr) auto auto;
        align-items: start;
      }

      .product-bundle-list {
        display: grid;
        gap: 0.75rem;
      }

      .product-form-footer {
        display: flex;
        justify-content: flex-end;
        gap: 0.6rem;
        flex-wrap: wrap;
        padding: 0.75rem 0 0;
        position: sticky;
        bottom: 0;
        background: linear-gradient(
          180deg,
          rgba(255, 255, 255, 0) 0%,
          rgba(255, 255, 255, 0.94) 24%,
          rgba(255, 255, 255, 1) 100%
        );
        z-index: 2;
      }

      .product-code-preview span {
        display: block;
        color: #6b7f78;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        margin-bottom: 0.2rem;
      }

      .product-code-preview strong {
        color: #17362d;
        font-size: 0.98rem;
        font-weight: 800;
        word-break: break-word;
      }

      .product-checklist {
        display: grid;
        gap: 0.75rem;
        padding-top: 0.25rem;
        border-top: 1px solid #d7e0dc;
      }

      .product-checklist-item {
        display: flex;
        gap: 0.7rem;
        align-items: center;
        color: #8b9c96;
        font-weight: 600;
      }

      .product-checklist-done {
        color: #20735c;
      }

      .product-code-preview {
        display: grid;
        gap: 0.15rem;
      }

      .product-status-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.35rem 0.65rem;
        border-radius: 999px;
        background: rgba(32, 115, 92, 0.12);
        color: #20735c;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        white-space: nowrap;
      }

      .product-status-pill-muted {
        background: rgba(100, 116, 139, 0.12);
        color: #64748b;
      }

      app-image-upload-field ::ng-deep .image-dropzone,
      app-image-upload-field ::ng-deep .image-dropzone-empty,
      app-image-upload-field ::ng-deep .image-preview {
        min-height: 120px;
        height: 120px;
      }

      app-image-upload-field ::ng-deep .image-dropzone-empty {
        gap: 0.35rem;
        padding: 0.8rem;
      }

      .product-primary-image-upload ::ng-deep .image-dropzone-empty {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        text-align: left;
        gap: 0.85rem;
        padding: 1rem 1.25rem;
      }

      .product-primary-image-upload ::ng-deep .image-dropzone-icon {
        margin: 0;
        flex-shrink: 0;
      }

      app-image-upload-field ::ng-deep .image-dropzone-title {
        font-size: 0.9rem;
      }

      app-image-upload-field ::ng-deep .image-dropzone-copy,
      app-image-upload-field ::ng-deep .image-upload-hint {
        font-size: 0.74rem;
      }

      @media (max-width: 768px) {
        .product-create-layout,
        .product-form-grid,
        .product-image-row,
        .product-bundle-row {
          grid-template-columns: 1fr;
        }

        .product-form-span-2 {
          grid-column: auto;
        }

        .product-toggle-grid,
        .product-type-grid-compact {
          grid-template-columns: 1fr;
        }

        .product-form-footer {
          position: static;
          padding-top: 0.5rem;
          background: transparent;
        }
      }
    `,
  ],
})
export class ProductFormPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private i18n = inject(I18nService);

  isEditMode = computed(() => !!this.form().id);

  t(key: string): string {
    return this.i18n.t(key);
  }

  loading = signal(false);
  categories = signal<Category[]>([]);
  units = signal<Unit[]>([]);
  inventoryProducts = signal<Product[]>([]);
  showQuickCategory = signal(false);
  quickCategoryKm = signal('');
  quickCategoryEn = signal('');
  generatedSeed = signal(this.newGeneratedSeed());

  form = signal<ProductFormModel>(this.emptyForm());
  canManageCategory = computed(() => hasAuthPermission('CATEGORY_MANAGE'));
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
  quickTypeOptions = [
    {
      type: 'SALE_ITEM',
      label: 'Sales item',
      description: 'Sell in POS, sale receipts, and invoices.',
    },
    {
      type: 'STOCK_ITEM',
      label: 'Inventory item',
      description: 'Sell, buy, and control stock levels.',
    },
    {
      type: 'SERVICE',
      label: 'Service',
      description: 'Non-stock service such as repair, fee, or labor.',
    },
    {
      type: 'BUNDLE',
      label: 'Bundle',
      description: 'Sell a group of products together as one item.',
    },
  ];
  productTypeMeta: Record<string, ProductTypeMeta> = {
    SALE_ITEM: { label: 'Sales item' },
    STOCK_ITEM: { label: 'Inventory item' },
    SERVICE: { label: 'Service' },
    INGREDIENT: { label: 'Raw material' },
    CONVERSION_ONLY: { label: 'Conversion only' },
    VARIANT_PARENT: { label: 'Variant parent' },
    VARIANT: { label: 'Variant' },
    BUNDLE: { label: 'Bundle' },
  };

  constructor() {
    this.loadCategories();
    this.loadUnits();
    this.loadInventoryProducts();

    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        const productId = Number(id);
        if (!Number.isNaN(productId)) {
          this.loadProductById(productId);
        }
      } else {
        this.form.set(this.emptyForm());
      }
    });
  }

  private loadProductById(productId: number) {
    this.loading.set(true);
    this.api.get<Product>(`/api/products/${productId}`).subscribe({
      next: product => {
        const imageUrl = product.imageUrl || product.images?.find(img => img.primary)?.url || '';
        this.form.set({
          id: product.id,
          sku: product.sku || '',
          barcode: product.barcode || '',
          nameEn: product.nameEn || '',
          nameKm: product.nameKm || '',
          cost: product.cost || 0,
          price: product.price || 0,
          active: product.active ?? true,
          sellable: product.sellable ?? true,
          purchasable: product.purchasable ?? false,
          trackInventory: product.trackInventory ?? false,
          productType: product.productType || 'SALE_ITEM',
          parentProductId: product.parentProductId || null,
          variantLabel: product.variantLabel || '',
          bundleMode: product.bundleMode || '',
          lowStockThreshold: product.lowStockThreshold || 5,
          categoryId: product.categoryId || null,
          saleUnitId: product.saleUnitId || null,
          purchaseUnitId: product.purchaseUnitId || null,
          stockUnitId: product.stockUnitId || null,
          imageUrl,
          images: (product.images || []).map(img => ({ url: img.url, primary: !!img.primary })),
          bundleComponents: (product.bundleComponents || []).map((component: any) => ({
            componentProductId: component.componentProductId,
            componentQuantity: component.componentQuantity,
          })),
        });
      },
      error: () => {
        this.toast.error(this.t('products.toast.error_load'));
        this.router.navigateByUrl('/products');
      },
      complete: () => this.loading.set(false),
    });
  }

  private emptyForm(): ProductFormModel {
    return {
      id: null,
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
      parentProductId: null,
      variantLabel: '',
      bundleMode: '',
      lowStockThreshold: 5,
      categoryId: null,
      saleUnitId: null,
      purchaseUnitId: null,
      stockUnitId: null,
      imageUrl: '',
      images: [],
      bundleComponents: [],
    };
  }

  loadCategories() {
    this.api.get<Category[]>('/api/categories').subscribe({
      next: res => this.categories.set(res || []),
    });
  }

  loadUnits() {
    this.api.get<any>('/api/units?size=500&active=true').subscribe({
      next: res => {
        const unitsArray: Unit[] = Array.isArray(res) ? res : res?.content || [];
        this.units.set(unitsArray);
        const defaultUnit = unitsArray.find(unit => unit.code === 'EACH') || unitsArray[0];
        if (!defaultUnit) {
          return;
        }
        this.form.update(current =>
          current.saleUnitId
            ? current
            : {
                ...current,
                saleUnitId: defaultUnit.id,
                purchaseUnitId: defaultUnit.id,
                stockUnitId: defaultUnit.id,
              }
        );
      },
    });
  }

  loadInventoryProducts() {
    this.api.get<Product[]>('/api/products/inventory-catalog').subscribe({
      next: res => this.inventoryProducts.set(res || []),
    });
  }

  typeLabel(type: string) {
    if (this.productTypeMeta[type]) {
      return this.productTypeMeta[type].label;
    }
    if (type === 'ASSEMBLED_ON_SALE') {
      return 'Assembled on sale';
    }
    if (type === 'PREBUILT_STOCK') {
      return 'Prebuilt stock';
    }
    return type
      .replaceAll('_', ' ')
      .toLowerCase()
      .replace(/\b\w/g, char => char.toUpperCase());
  }

  hasName() {
    return !!this.form().nameEn.trim() || !!this.form().nameKm.trim();
  }

  unitDisplay(unit: Unit) {
    const primary =
      this.i18n.lang() === 'km'
        ? unit.nameKm || unit.nameEn || unit.name || unit.code
        : unit.nameEn || unit.name || unit.nameKm || unit.code;
    return `${unit.code} • ${primary}`;
  }

  selectedUnitLabel(unitId: number | null) {
    if (!unitId) {
      return this.t('products.form.not_set');
    }
    const unit = this.units().find(item => item.id === unitId);
    return unit ? this.unitDisplay(unit) : this.t('products.form.not_set');
  }

  selectedCategoryLabel() {
    const category = this.categories().find(item => item.id === this.form().categoryId);
    if (!category) {
      return this.t('products.form.not_set');
    }
    return this.i18n.lang() === 'km'
      ? `${category.nameKm || category.nameEn} • ${category.nameEn || category.nameKm}`
      : `${category.nameEn || category.nameKm} • ${category.nameKm || category.nameEn}`;
  }

  updatePrimaryName(value: string) {
    const current = this.form();
    if (!current.nameEn.trim() || current.nameEn === current.nameKm) {
      this.form.set({ ...current, nameEn: value, nameKm: current.nameKm || value });
      return;
    }
    this.form.set({ ...current, nameEn: value });
  }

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
    if (images.length > 0 && !images.some(img => img.primary)) {
      images[0] = { ...images[0], primary: true };
    }
    this.form.set({ ...this.form(), images });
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
        (_, componentIndex) => componentIndex !== index
      ),
    });
  }

  selectProductType(type: string) {
    const current = this.form();
    const nextState: Partial<ProductFormModel> = { productType: type };

    if (type === 'SERVICE') {
      nextState.sellable = true;
      nextState.trackInventory = false;
      nextState.purchasable = false;
      nextState.bundleMode = '';
      nextState.bundleComponents = [];
    } else if (type === 'STOCK_ITEM') {
      nextState.sellable = true;
      nextState.trackInventory = true;
      nextState.purchasable = true;
      nextState.bundleMode = '';
      nextState.bundleComponents = [];
    } else if (type === 'BUNDLE') {
      nextState.sellable = true;
      nextState.trackInventory = false;
      nextState.purchasable = false;
      nextState.bundleMode = current.bundleMode || 'ASSEMBLED_ON_SALE';
    } else if (type === 'INGREDIENT') {
      nextState.sellable = false;
      nextState.trackInventory = true;
      nextState.purchasable = true;
      nextState.bundleMode = '';
      nextState.bundleComponents = [];
    } else {
      nextState.sellable = true;
      nextState.bundleMode = '';
      nextState.bundleComponents = [];
    }

    this.form.set({ ...current, ...nextState });
  }

  private slugify(value: string) {
    return value
      .normalize('NFD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .toUpperCase()
      .slice(0, 20);
  }

  generatedSkuPreview() {
    return this.form().sku.trim() || this.buildGeneratedSku();
  }

  generatedBarcodePreview() {
    return this.form().barcode.trim() || this.buildGeneratedBarcode();
  }

  private buildGeneratedSku() {
    const base = this.slugify(this.form().nameEn || this.form().nameKm || 'ITEM') || 'ITEM';
    return `${base}-${this.generatedSeed()}`;
  }

  private buildGeneratedBarcode() {
    return `20${this.generatedSeed().padStart(11, '0')}`;
  }

  private newGeneratedSeed() {
    return `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
  }

  openQuickCategoryModal() {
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

  resetForm() {
    this.form.set(this.emptyForm());
    this.generatedSeed.set(this.newGeneratedSeed());
    const defaultUnit = this.units().find(unit => unit.code === 'EACH') || this.units()[0];
    if (defaultUnit) {
      this.form.update(current => ({
        ...current,
        saleUnitId: defaultUnit.id,
        purchaseUnitId: defaultUnit.id,
        stockUnitId: defaultUnit.id,
      }));
    }
  }

  save() {
    const payload = this.form();
    if (!payload.nameEn.trim() && !payload.nameKm.trim()) {
      this.toast.error(this.t('products.toast.error_valid_name'));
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
      sku: payload.sku.trim() || this.buildGeneratedSku(),
      barcode: payload.barcode.trim() || this.buildGeneratedBarcode(),
      nameEn: payload.nameEn.trim() || payload.nameKm.trim(),
      nameKm: payload.nameKm.trim() || payload.nameEn.trim(),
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
    // Validate ID for edit mode
    if (this.isEditMode() && (!this.form().id || isNaN(Number(this.form().id)))) {
      this.toast.error(this.t('products.toast.error_invalid_id'));
      console.error('Edit product error: Missing or invalid ID', this.form());
      this.loading.set(false);
      return;
    }
    let action$;
    if (this.isEditMode()) {
      action$ = this.api.put(`/api/products/${this.form().id}`, request);
      console.log('PUT /api/products/' + this.form().id, request);
    } else {
      action$ = this.api.post('/api/products', request);
      console.log('POST /api/products', request);
    }
    action$.subscribe({
      next: () => {
        this.toast.success(
          this.form().id ? this.t('products.toast.updated') : this.t('products.toast.created')
        );
        this.router.navigateByUrl('/products');
      },
      error: err => {
        this.toast.error(err.error?.message || this.t('products.toast.error_save'));
        console.error('Product save error:', err);
      },
      complete: () => this.loading.set(false),
    });
  }
}
