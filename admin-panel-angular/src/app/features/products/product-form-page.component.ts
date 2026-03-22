import { NgFor, NgIf } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { hasAuthPermission } from '../../core/auth/auth.store';
import { I18nService } from '../../core/services/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, Product, ProductBundleComponent, ProductImage, Unit } from '../../pos/models/product.model';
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

@Component({
  selector: 'app-product-form-page',
  standalone: true,
  imports: [FormsModule, NgIf, NgFor, RouterLink, IconComponent, ImageUploadFieldComponent],
  template: `
    <div class="pos-page animate-slideUp product-form-page">
      <div class="pos-section product-form-shell">
        <div class="product-form-header">
          <div>
            <div class="pos-label">
              <app-icon name="inventory_2" size="1rem" ariaHidden="true"></app-icon>
              {{ t('products.setup_label') }}
            </div>
            <div class="pos-heading">{{ t('products.new_title') }}</div>
            <div class="pos-subtitle">{{ t('products.new_subtitle') }}</div>
          </div>
          <div class="product-form-header-actions">
            <a class="pos-secondary-button" routerLink="/price-lists">{{ t('products.price_lists') }}</a>
            <a class="pos-secondary-button" routerLink="/products">{{ t('common.close') }}</a>
          </div>
        </div>

        <div class="product-create-layout">
          <div class="product-create-main">
            <div class="product-section-card">
              <div class="product-section-title">Choose item type</div>
              <div class="product-type-grid">
                <button
                  *ngFor="let option of quickTypeOptions"
                  type="button"
                  class="product-type-card"
                  [class.product-type-card-active]="form().productType === option.type"
                  (click)="selectProductType(option.type)">
                  <div class="product-type-name">{{ option.label }}</div>
                  <div class="product-type-copy">{{ option.description }}</div>
                </button>
              </div>
            </div>

            <div class="product-section-card">
              <div class="product-form-label-row">
                <div>
                  <div class="product-section-title">Essentials</div>
                  <div class="product-section-copy">Only the fields needed to create the item and start selling or stocking it.</div>
                </div>
              </div>

              <div class="product-form-grid">
                <div>
                  <label class="pos-label">English name</label>
                  <input class="pos-input" placeholder="Enter English name" [ngModel]="form().nameEn" (ngModelChange)="updateField('nameEn', $event)" />
                </div>
                <div>
                  <label class="pos-label">Khmer name</label>
                  <input class="pos-input" placeholder="ឈ្មោះខ្មែរ" [ngModel]="form().nameKm" (ngModelChange)="updateField('nameKm', $event)" />
                </div>
                <div>
                  <div class="product-form-label-row">
                    <label class="pos-label">Category</label>
                    <button *ngIf="canManageCategory()" class="pos-secondary-button min-h-0 px-2.5 py-1.5" type="button" (click)="openQuickCategoryModal()">
                      <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                  <select class="pos-input" data-testid="category-select" [ngModel]="form().categoryId" (ngModelChange)="updateField('categoryId', $event)">
                    <option [ngValue]="null">Select category</option>
                    <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
                  </select>
                </div>
                <div>
                  <label class="pos-label">Sales unit</label>
                  <select class="pos-input" [ngModel]="form().saleUnitId" (ngModelChange)="updateField('saleUnitId', $event)">
                    <option [ngValue]="null">Select unit</option>
                    <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                  </select>
                </div>
                <div>
                  <label class="pos-label">Sales price (KHR)</label>
                  <input class="pos-input" type="number" placeholder="0" [ngModel]="form().price" (ngModelChange)="updateNumber('price', $event)" />
                </div>
                <div>
                  <label class="pos-label">Cost (KHR)</label>
                  <input class="pos-input" type="number" placeholder="0" [ngModel]="form().cost" (ngModelChange)="updateNumber('cost', $event)" />
                </div>
              </div>

              <div class="product-toggle-grid">
                <label class="toggle-card">
                  <input type="checkbox" [checked]="form().sellable" (change)="updateField('sellable', $any($event.target).checked)" />
                  <span>
                    <strong>Sell this item</strong>
                    <small>Show in POS and sales orders.</small>
                  </span>
                </label>
                <label class="toggle-card">
                  <input type="checkbox" [checked]="form().trackInventory" (change)="updateField('trackInventory', $any($event.target).checked)" />
                  <span>
                    <strong>Track inventory</strong>
                    <small>Keep on-hand stock and low-stock alerts.</small>
                  </span>
                </label>
                <label class="toggle-card">
                  <input type="checkbox" [checked]="form().purchasable" (change)="updateField('purchasable', $any($event.target).checked)" />
                  <span>
                    <strong>Buy from suppliers</strong>
                    <small>Allow purchase orders and supplier catalog use.</small>
                  </span>
                </label>
                <label class="toggle-card">
                  <input type="checkbox" [checked]="form().active" (change)="updateField('active', $any($event.target).checked)" />
                  <span>
                    <strong>Active now</strong>
                    <small>Keep the record ready to use after saving.</small>
                  </span>
                </label>
              </div>
            </div>

            <details class="product-section-card product-accordion" [open]="form().trackInventory || form().purchasable">
              <summary class="product-accordion-summary">
                <div>
                  <div class="product-section-title">Inventory & purchasing</div>
                  <div class="product-section-copy">Use this when the item has stock, supplier buying, or warehouse tracking.</div>
                </div>
                <span class="product-accordion-hint">Expand</span>
              </summary>
              <div class="product-form-grid">
                <div>
                  <label class="pos-label">Purchase unit</label>
                  <select class="pos-input" [ngModel]="form().purchaseUnitId" (ngModelChange)="updateField('purchaseUnitId', $event)">
                    <option [ngValue]="null">Select purchase unit</option>
                    <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                  </select>
                </div>
                <div>
                  <label class="pos-label">Stock unit</label>
                  <select class="pos-input" [ngModel]="form().stockUnitId" (ngModelChange)="updateField('stockUnitId', $event)">
                    <option [ngValue]="null">Select stock unit</option>
                    <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                  </select>
                </div>
                <div>
                  <label class="pos-label">Low stock threshold</label>
                  <input class="pos-input" type="number" placeholder="5" [ngModel]="form().lowStockThreshold" (ngModelChange)="updateNumber('lowStockThreshold', $event)" />
                </div>
              </div>
            </details>

            <details class="product-section-card product-accordion">
              <summary class="product-accordion-summary">
                <div>
                  <div class="product-section-title">Identifiers & advanced</div>
                  <div class="product-section-copy">Optional codes, variants, parent links, images, and advanced item types.</div>
                </div>
                <span class="product-accordion-hint">Expand</span>
              </summary>
              <div class="product-form-grid">
                <div>
                  <label class="pos-label">SKU</label>
                  <input class="pos-input" placeholder="Auto-generated if blank" [ngModel]="form().sku" (ngModelChange)="updateField('sku', $event)" />
                </div>
                <div>
                  <label class="pos-label">Barcode</label>
                  <input class="pos-input" placeholder="Auto-generated if blank" [ngModel]="form().barcode" (ngModelChange)="updateField('barcode', $event)" />
                </div>
                <div>
                  <label class="pos-label">Advanced product type</label>
                  <select class="pos-input" [ngModel]="form().productType" (ngModelChange)="selectProductType($event)">
                    <option *ngFor="let type of productTypes" [ngValue]="type">{{ typeLabel(type) }}</option>
                  </select>
                </div>
                <div>
                  <label class="pos-label">Variant label</label>
                  <input class="pos-input" placeholder="Size / flavor / color" [ngModel]="form().variantLabel" (ngModelChange)="updateField('variantLabel', $event)" />
                </div>
                <div>
                  <label class="pos-label">Parent product</label>
                  <select class="pos-input" [ngModel]="form().parentProductId" (ngModelChange)="updateField('parentProductId', $event)">
                    <option [ngValue]="null">No parent</option>
                    <option *ngFor="let product of inventoryProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
                  </select>
                </div>
              </div>

              <app-image-upload-field title="Primary product image" [value]="form().imageUrl" (valueChange)="updateField('imageUrl', $event)"></app-image-upload-field>

              <div class="product-form-label-row">
                <label class="pos-label">Additional images</label>
                <button class="pos-secondary-button min-h-0 px-3 py-2" type="button" (click)="addImage()">
                  <app-icon name="add_photo_alternate" size="1rem" ariaHidden="true"></app-icon>
                  Add Image
                </button>
              </div>
              <div *ngIf="form().images.length === 0" class="text-xs text-slate-400">No extra images added.</div>
              <div *ngFor="let img of form().images; let i = index" class="product-image-row">
                <app-image-upload-field title="Additional image" [value]="img.url" (valueChange)="updateImageUrl(i, $event)"></app-image-upload-field>
                <button class="pos-secondary-button" [ngClass]="img.primary ? 'border-emerald-300 text-emerald-700' : ''" type="button" (click)="setPrimary(i)">
                  {{ img.primary ? 'Primary' : 'Set Primary' }}
                </button>
                <button class="pos-secondary-button" type="button" (click)="removeImage(i)">Remove</button>
              </div>
            </details>

            <details class="product-section-card product-accordion" *ngIf="form().productType === 'BUNDLE'" open>
              <summary class="product-accordion-summary">
                <div>
                  <div class="product-section-title">Bundle components</div>
                  <div class="product-section-copy">Define which stocked items are inside this bundle.</div>
                </div>
                <span class="product-accordion-hint">Expand</span>
              </summary>
              <div>
                <label class="pos-label">Bundle mode</label>
                <select class="pos-input" [ngModel]="form().bundleMode" (ngModelChange)="updateField('bundleMode', $event)">
                  <option [ngValue]="''">Select bundle mode</option>
                  <option *ngFor="let mode of bundleModes" [ngValue]="mode">{{ typeLabel(mode) }}</option>
                </select>
              </div>
              <div class="product-form-label-row">
                <div class="product-section-copy">Add the child items and their quantities.</div>
                <button class="pos-secondary-button min-h-0 px-3 py-2" type="button" (click)="addBundleComponent()">Add Component</button>
              </div>
              <div class="product-bundle-list" *ngIf="form().bundleComponents.length > 0">
                <div *ngFor="let component of form().bundleComponents; let i = index" class="product-bundle-row">
                  <select class="pos-input" [ngModel]="component.componentProductId" (ngModelChange)="updateBundleComponent(i, 'componentProductId', $event)">
                    <option [ngValue]="0">Select component</option>
                    <option *ngFor="let product of inventoryProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
                  </select>
                  <input class="pos-input" type="number" [ngModel]="component.componentQuantity" (ngModelChange)="updateBundleComponent(i, 'componentQuantity', $event)" />
                  <button class="pos-secondary-button" type="button" (click)="removeBundleComponent(i)">Remove</button>
                </div>
              </div>
              <div *ngIf="form().bundleComponents.length === 0" class="text-xs text-slate-400">No bundle components added.</div>
            </details>

            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Product-specific conversion rules can still be added after saving from the main product list workspace.
            </div>

            <div class="product-form-footer">
              <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">Reset</button>
              <button class="pos-button" (click)="save()" [disabled]="loading()">
                <app-icon name="add_circle" size="1rem" ariaHidden="true"></app-icon>
                {{ isEditMode() ? 'Save' : 'Add Product' }}
              </button>
            </div>
          </div>

          <aside class="product-create-side">
            <div class="product-summary-card">
              <div class="product-section-title">Item summary</div>
              <div class="product-summary-name">{{ form().nameEn || form().nameKm || 'New product' }}</div>
              <div class="product-summary-type">{{ typeLabel(form().productType) }}</div>

              <div class="product-summary-grid">
                <div>
                  <span>Price</span>
                  <strong>{{ form().price || 0 }} KHR</strong>
                </div>
                <div>
                  <span>Cost</span>
                  <strong>{{ form().cost || 0 }} KHR</strong>
                </div>
                <div>
                  <span>Sales unit</span>
                  <strong>{{ selectedUnitLabel(form().saleUnitId) }}</strong>
                </div>
                <div>
                  <span>Category</span>
                  <strong>{{ selectedCategoryLabel() }}</strong>
                </div>
              </div>

              <div class="product-checklist">
                <div class="product-checklist-item" [class.product-checklist-done]="hasName()">
                  <app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon>
                  <span>Name ready</span>
                </div>
                <div class="product-checklist-item" [class.product-checklist-done]="!!form().categoryId">
                  <app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon>
                  <span>Category selected</span>
                </div>
                <div class="product-checklist-item" [class.product-checklist-done]="form().sellable ? !!form().saleUnitId : true">
                  <app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon>
                  <span>Sales setup complete</span>
                </div>
                <div class="product-checklist-item" [class.product-checklist-done]="form().trackInventory ? !!form().stockUnitId : true">
                  <app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon>
                  <span>Stock setup complete</span>
                </div>
              </div>
            </div>

            <div class="product-summary-card product-summary-card-muted">
              <div class="product-section-title">Internal codes</div>
              <div class="product-section-copy">Leave SKU and barcode blank if you want the system to generate them during save.</div>
              <div class="product-code-preview">
                <span>SKU preview</span>
                <strong>{{ generatedSkuPreview() }}</strong>
              </div>
              <div class="product-code-preview">
                <span>Barcode preview</span>
                <strong>{{ generatedBarcodePreview() }}</strong>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div *ngIf="showQuickCategory() && canManageCategory()" class="pos-modal" (click)="cancelQuickCategory()">
        <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">Category</div>
              <div class="text-lg font-semibold text-slate-900">Quick Add</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="cancelQuickCategory()">Close</button>
          </div>

          <div class="mt-6 grid gap-3">
            <div>
              <label class="pos-label">Name (KM)</label>
              <input class="pos-input" placeholder="Category name (KM)" [ngModel]="quickCategoryKm()" (ngModelChange)="quickCategoryKm.set($event)" />
            </div>
            <div>
              <label class="pos-label">Name (EN)</label>
              <input class="pos-input" placeholder="Category name (EN)" [ngModel]="quickCategoryEn()" (ngModelChange)="quickCategoryEn.set($event)" />
            </div>
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="cancelQuickCategory()">Cancel</button>
            <button class="pos-button" (click)="createQuickCategory()" [disabled]="loading()">Add</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .product-form-page {
      max-width: 1320px;
      margin: 0 auto;
    }

    .product-form-shell {
      display: grid;
      gap: 1.25rem;
    }

    .product-form-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .product-form-header-actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .product-create-layout {
      display: grid;
      gap: 1.25rem;
      grid-template-columns: minmax(0, 1.7fr) minmax(280px, 0.85fr);
      align-items: start;
    }

    .product-create-main,
    .product-create-side {
      display: grid;
      gap: 1.25rem;
    }

    .product-section-card {
      display: grid;
      gap: 1rem;
      padding: 1.2rem;
      border-radius: 1.25rem;
      border: 1px solid #d7e0dc;
      background: rgba(255, 255, 255, 0.92);
    }

    .product-section-copy {
      color: #6b7f78;
      font-size: 0.94rem;
      line-height: 1.5;
      margin-top: 0.15rem;
    }

    .product-section-title {
      color: #35574d;
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
    }

    .product-type-grid {
      display: grid;
      gap: 0.9rem;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    }

    .product-type-card {
      border: 1px solid #d7e0dc;
      background: linear-gradient(180deg, #ffffff 0%, #f7fbf9 100%);
      border-radius: 1.1rem;
      padding: 1rem;
      text-align: left;
      display: grid;
      gap: 0.35rem;
      transition: border-color 120ms ease, box-shadow 120ms ease, transform 120ms ease;
    }

    .product-type-card:hover {
      border-color: #8fb5aa;
      box-shadow: 0 12px 30px rgba(17, 24, 39, 0.08);
      transform: translateY(-1px);
    }

    .product-type-card-active {
      border-color: #20735c;
      background: linear-gradient(180deg, rgba(32, 115, 92, 0.08) 0%, rgba(32, 115, 92, 0.02) 100%);
      box-shadow: inset 0 0 0 1px rgba(32, 115, 92, 0.12);
    }

    .product-type-name {
      color: #18362e;
      font-size: 1rem;
      font-weight: 800;
    }

    .product-type-copy {
      color: #60756d;
      font-size: 0.88rem;
      line-height: 1.45;
    }

    .product-form-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .product-form-span-2 {
      grid-column: 1 / -1;
    }

    .product-name-input {
      min-height: 3.4rem;
      font-size: 1.05rem;
      font-weight: 700;
    }

    .product-form-label-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .product-toggle-grid {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }

    .toggle-card {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.9rem 1rem;
      border-radius: 1rem;
      border: 1px solid #d7e0dc;
      background: #f8fbf9;
      color: #29483f;
      font-weight: 600;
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
      padding-top: 0.95rem;
    }

    .product-accordion-summary {
      list-style: none;
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      cursor: pointer;
    }

    .product-accordion-summary::-webkit-details-marker {
      display: none;
    }

    .product-accordion-hint {
      color: #6b7f78;
      font-size: 0.82rem;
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
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .product-summary-card {
      display: grid;
      gap: 1rem;
      border-radius: 1.25rem;
      border: 1px solid #d7e0dc;
      background: linear-gradient(180deg, rgba(242, 248, 245, 0.98) 0%, rgba(255, 255, 255, 0.96) 100%);
      padding: 1.2rem;
      position: sticky;
      top: 1rem;
    }

    .product-summary-card-muted {
      position: static;
      background: #fbfcfb;
    }

    .product-summary-name {
      color: #17362d;
      font-size: 1.45rem;
      font-weight: 800;
      line-height: 1.2;
    }

    .product-summary-type {
      color: #60756d;
      font-size: 0.92rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }

    .product-summary-grid {
      display: grid;
      gap: 0.9rem;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .product-summary-grid span,
    .product-code-preview span {
      display: block;
      color: #6b7f78;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 0.2rem;
    }

    .product-summary-grid strong,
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

      .product-summary-grid {
        grid-template-columns: 1fr;
      }

      .product-summary-card {
        position: static;
      }
    }
  `]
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
  productTypes = ['SALE_ITEM', 'STOCK_ITEM', 'SERVICE', 'INGREDIENT', 'CONVERSION_ONLY', 'VARIANT_PARENT', 'VARIANT', 'BUNDLE'];
  bundleModes = ['ASSEMBLED_ON_SALE', 'PREBUILT_STOCK'];
  quickTypeOptions = [
    { type: 'SALE_ITEM', label: 'Sales item', description: 'Simple retail item sold in POS without stock tracking by default.' },
    { type: 'STOCK_ITEM', label: 'Inventory item', description: 'Tracked item with stock, purchase, and low-stock control.' },
    { type: 'SERVICE', label: 'Service', description: 'Non-stock service such as repair, fee, or labor.' },
    { type: 'BUNDLE', label: 'Bundle', description: 'Sell a group of products together as one item.' }
  ];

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
      next: (product) => {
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
            componentQuantity: component.componentQuantity
          }))
        });
      },
      error: () => {
        this.toast.error('Failed to load product data');
        this.router.navigateByUrl('/products');
      },
      complete: () => this.loading.set(false)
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
      bundleComponents: []
    };
  }

  loadCategories() {
    this.api.get<Category[]>('/api/categories').subscribe({
      next: (res) => this.categories.set(res || [])
    });
  }

  loadUnits() {
    this.api.get<any>('/api/units?size=500&active=true').subscribe({
      next: (res) => {
        const unitsArray: Unit[] = Array.isArray(res) ? res : (res?.content || []);
        this.units.set(unitsArray);
        const defaultUnit = unitsArray.find(unit => unit.code === 'EACH') || unitsArray[0];
        if (!defaultUnit) {
          return;
        }
        this.form.update((current) => current.saleUnitId
          ? current
          : {
              ...current,
              saleUnitId: defaultUnit.id,
              purchaseUnitId: defaultUnit.id,
              stockUnitId: defaultUnit.id
            });
      }
    });
  }

  loadInventoryProducts() {
    this.api.get<Product[]>('/api/products/inventory-catalog').subscribe({
      next: (res) => this.inventoryProducts.set(res || [])
    });
  }

  typeLabel(type: string) {
    return type.replaceAll('_', ' ');
  }

  hasName() {
    return !!this.form().nameEn.trim() || !!this.form().nameKm.trim();
  }

  unitDisplay(unit: Unit) {
    const primary = this.i18n.lang() === 'km'
      ? (unit.nameKm || unit.nameEn || unit.name || unit.code)
      : (unit.nameEn || unit.name || unit.nameKm || unit.code);
    return `${unit.code} • ${primary}`;
  }

  selectedUnitLabel(unitId: number | null) {
    if (!unitId) {
      return 'Not set';
    }
    const unit = this.units().find((item) => item.id === unitId);
    return unit ? this.unitDisplay(unit) : 'Not set';
  }

  selectedCategoryLabel() {
    const category = this.categories().find((item) => item.id === this.form().categoryId);
    if (!category) {
      return 'Not set';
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
    if (images.length > 0 && !images.some(img => img.primary)) {
      images[0] = { ...images[0], primary: true };
    }
    this.form.set({ ...this.form(), images });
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
      bundleComponents: this.form().bundleComponents.filter((_, componentIndex) => componentIndex !== index)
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
    const base = this.slugify((this.form().nameEn || this.form().nameKm || 'ITEM')) || 'ITEM';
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
      this.toast.error('Please enter both category names');
      return;
    }
    this.api.post<Category>('/api/categories', { nameKm, nameEn, active: true }).subscribe({
      next: (category) => {
        this.categories.set([category, ...this.categories()]);
        this.updateField('categoryId', category.id);
        this.toast.success('Category added');
        this.cancelQuickCategory();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to add category')
    });
  }

  resetForm() {
    this.form.set(this.emptyForm());
    this.generatedSeed.set(this.newGeneratedSeed());
    const defaultUnit = this.units().find(unit => unit.code === 'EACH') || this.units()[0];
    if (defaultUnit) {
      this.form.update((current) => ({
        ...current,
        saleUnitId: defaultUnit.id,
        purchaseUnitId: defaultUnit.id,
        stockUnitId: defaultUnit.id
      }));
    }
  }

  save() {
    const payload = this.form();
    if (!payload.nameEn.trim() && !payload.nameKm.trim()) {
      this.toast.error('Please enter at least one product name');
      return;
    }
    if (!payload.categoryId) {
      this.toast.error('Please select a category');
      return;
    }
    if (payload.sellable && !payload.saleUnitId) {
      this.toast.error('Sellable products require a sale unit');
      return;
    }
    if (payload.trackInventory && (!payload.stockUnitId || payload.lowStockThreshold === null || payload.lowStockThreshold === undefined)) {
      this.toast.error('Tracked products require stock unit and threshold');
      return;
    }
    if (payload.purchasable && !payload.purchaseUnitId) {
      this.toast.error('Purchasable products require a purchase unit');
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
    // Validate ID for edit mode
    if (this.isEditMode() && (!this.form().id || isNaN(Number(this.form().id)))) {
      this.toast.error('Product ID is missing or invalid. Cannot update product.');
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
        this.toast.success(this.form().id ? 'Product updated' : 'Product created');
        this.router.navigateByUrl('/products');
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to save product');
        console.error('Product save error:', err);
      },
      complete: () => this.loading.set(false)
    });
  }
}
