import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Product, ProductHistoryEntry } from '../../pos/models/product.model';

@Component({
  selector: 'app-product-detail-page',
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page product-detail-page">
      <section class="product-detail-hero">
        <div class="product-detail-title-row">
          <a class="product-detail-back" routerLink="/products">
            <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
            Products
          </a>
          @if (product(); as item) {
            <div class="product-detail-actions">
              <a class="product-detail-secondary" [routerLink]="['/products', item.id, 'edit']">
                <app-icon name="edit" size="1rem" ariaHidden="true"></app-icon>
                Edit
              </a>
            </div>
          }
        </div>

        @if (product(); as item) {
          <div class="product-detail-head">
            <div class="product-detail-image">
              @if (item.imageUrl) {
                <img [src]="secureImageUrl(item.imageUrl)" [alt]="item.nameEn" />
              } @else {
                <app-icon name="inventory_2" size="2rem" ariaHidden="true"></app-icon>
              }
            </div>
            <div class="product-detail-main">
              <div class="product-detail-eyebrow">PRODUCT</div>
              <h1>{{ displayName(item) }}</h1>
              <div class="product-detail-code">
                {{ item.sku || 'NO-SKU' }}
                @if (item.barcode) {
                  <span> · {{ item.barcode }}</span>
                }
              </div>
              <div class="product-detail-pills">
                <span class="product-pill" [class.product-pill-muted]="!item.active">{{
                  item.active === false ? 'Inactive' : 'Active'
                }}</span>
                <span class="product-pill">{{ typeLabel(item.productType || 'SALE_ITEM') }}</span>
                <span class="product-pill">{{
                  item.categoryNameEn || item.categoryNameKm || 'Unassigned'
                }}</span>
              </div>
            </div>
          </div>
        }
      </section>

      @if (product(); as item) {
        <section class="product-detail-grid">
          <div class="product-detail-card">
            <div class="product-detail-card-label">Selling price</div>
            <div class="product-detail-card-value">
              {{ currencySymbol() }} {{ item.price || 0 | number: '1.2-2' }}
            </div>
            <div class="product-detail-card-note">
              Cost {{ currencySymbol() }} {{ item.cost || 0 | number: '1.2-2' }}
            </div>
          </div>
          <div class="product-detail-card">
            <div class="product-detail-card-label">Stock on hand</div>
            <div class="product-detail-card-value">
              {{ item.stock ?? 0 }} {{ item.stockUnitCode || 'EACH' }}
            </div>
            <div class="product-detail-card-note">{{ stockStatus(item) }}</div>
          </div>
          <div class="product-detail-card">
            <div class="product-detail-card-label">Inventory tracking</div>
            <div class="product-detail-card-value">
              {{ item.trackInventory ? 'Tracked' : 'Not tracked' }}
            </div>
            <div class="product-detail-card-note">
              Low stock threshold {{ item.lowStockThreshold ?? '-' }}
            </div>
          </div>
          <div class="product-detail-card">
            <div class="product-detail-card-label">Usage</div>
            <div class="product-detail-card-value">
              {{ item.sellable ? 'Sellable' : 'Not sellable' }}
            </div>
            <div class="product-detail-card-note">
              {{ item.purchasable ? 'Purchasable' : 'Not purchasable' }}
            </div>
          </div>
        </section>
      }

      @if (product(); as item) {
        <section class="product-detail-body">
          <div class="product-detail-panel">
            <div class="product-detail-panel-title">Product Details</div>
            <dl class="product-detail-list">
              <div>
                <dt>Khmer name</dt>
                <dd>{{ item.nameKm || '-' }}</dd>
              </div>
              <div>
                <dt>Sale unit</dt>
                <dd>{{ item.saleUnitCode || '-' }}</dd>
              </div>
              <div>
                <dt>Purchase unit</dt>
                <dd>{{ item.purchaseUnitCode || '-' }}</dd>
              </div>
              <div>
                <dt>Stock unit</dt>
                <dd>{{ item.stockUnitCode || '-' }}</dd>
              </div>
              <div>
                <dt>Parent product</dt>
                <dd>{{ item.parentProductNameEn || '-' }}</dd>
              </div>
              <div>
                <dt>Variant</dt>
                <dd>{{ item.variantLabel || '-' }}</dd>
              </div>
            </dl>
          </div>
          <div class="product-detail-panel">
            <div class="product-detail-panel-title">Recent Inventory History</div>
            @if (history().length) {
              <div class="product-history-list">
                @for (entry of history(); track entry) {
                  <div class="product-history-row">
                    <div>
                      <strong>{{ entry.eventType || entry.source }}</strong>
                      <span>{{ entry.notes || entry.source }}</span>
                    </div>
                    <div
                      [class.text-green-700]="entry.quantity > 0"
                      [class.text-red-700]="entry.quantity < 0"
                    >
                      {{ entry.quantity > 0 ? '+' : '' }}{{ entry.quantity | number: '1.0-2' }}
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="product-empty">No inventory history yet.</div>
            }
          </div>
        </section>
      }

      @if (loading()) {
        <div class="product-empty">Loading product...</div>
      }
    </div>
  `,
  styles: [
    `
      :host ::ng-deep .pos-page.product-detail-page {
        max-width: none;
      }
      .product-detail-page {
        gap: 1rem;
        color: #111827;
      }
      .product-detail-hero,
      .product-detail-card,
      .product-detail-panel {
        border: 1px solid #dbe4ee;
        border-radius: 0.75rem;
        background: #fff;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
      }
      .product-detail-hero {
        padding: 1.25rem;
        background: #eef3f4;
      }
      .product-detail-title-row,
      .product-detail-head,
      .product-detail-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .product-detail-head {
        justify-content: flex-start;
        margin-top: 1rem;
      }
      .product-detail-back,
      .product-detail-secondary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        min-height: 2.35rem;
        padding: 0 0.9rem;
        border-radius: 0.3rem;
        border: 1px solid #b9c4cc;
        background: #fff;
        color: #334155;
        text-decoration: none;
        font-weight: 800;
      }
      .product-detail-image {
        width: 5rem;
        height: 5rem;
        border-radius: 0.75rem;
        background: #dff5eb;
        color: #27695c;
        display: grid;
        place-items: center;
        overflow: hidden;
        flex: 0 0 auto;
      }
      .product-detail-image img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .product-detail-main {
        min-width: 0;
      }
      .product-detail-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 900;
        letter-spacing: 0.12em;
      }
      .product-detail-main h1 {
        margin: 0.2rem 0;
        font-size: clamp(1.6rem, 2.5vw, 2.35rem);
        line-height: 1.1;
        font-weight: 900;
      }
      .product-detail-code {
        color: #64748b;
        font-family:
          ui-monospace,
          SFMono-Regular,
          Menlo,
          Monaco,
          Consolas,
          Liberation Mono,
          Courier New,
          monospace;
        font-size: 0.86rem;
        font-weight: 750;
      }
      .product-detail-pills {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        margin-top: 0.8rem;
      }
      .product-pill {
        border-radius: 999px;
        border: 1px solid #a7f3d0;
        background: #ecfdf5;
        color: #047857;
        padding: 0.35rem 0.7rem;
        font-size: 0.78rem;
        font-weight: 850;
      }
      .product-pill-muted {
        border-color: #cbd5e1;
        background: #f8fafc;
        color: #64748b;
      }
      .product-detail-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 1rem;
      }
      .product-detail-card {
        padding: 1rem;
      }
      .product-detail-card-label {
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 850;
        text-transform: uppercase;
        letter-spacing: 0.07em;
      }
      .product-detail-card-value {
        margin-top: 0.45rem;
        color: #111827;
        font-size: 1.35rem;
        font-weight: 900;
      }
      .product-detail-card-note {
        margin-top: 0.25rem;
        color: #64748b;
        font-size: 0.86rem;
        font-weight: 650;
      }
      .product-detail-body {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 1rem;
      }
      .product-detail-panel {
        padding: 1.1rem;
      }
      .product-detail-panel-title {
        color: #111827;
        font-size: 1.05rem;
        font-weight: 900;
        margin-bottom: 1rem;
      }
      .product-detail-list {
        display: grid;
        gap: 0.8rem;
        margin: 0;
      }
      .product-detail-list div,
      .product-history-row {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        border-bottom: 1px solid #e2e8f0;
        padding-bottom: 0.75rem;
      }
      .product-detail-list dt {
        color: #64748b;
        font-size: 0.84rem;
        font-weight: 800;
      }
      .product-detail-list dd {
        margin: 0;
        color: #111827;
        text-align: right;
        font-weight: 750;
      }
      .product-history-list {
        display: grid;
        gap: 0.8rem;
      }
      .product-history-row strong,
      .product-history-row span {
        display: block;
      }
      .product-history-row span {
        margin-top: 0.2rem;
        color: #64748b;
        font-size: 0.84rem;
      }
      .product-history-row > div:last-child {
        font-weight: 900;
        white-space: nowrap;
      }
      .product-empty {
        border: 1px dashed #cbd5e1;
        border-radius: 0.75rem;
        padding: 1.5rem;
        color: #94a3b8;
        text-align: center;
        background: #fff;
      }
      @media (max-width: 1100px) {
        .product-detail-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .product-detail-body {
          grid-template-columns: 1fr;
        }
      }
      @media (max-width: 640px) {
        .product-detail-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ProductDetailPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);

  readonly currencySymbol = this.currency.symbol;
  product = signal<Product | null>(null);
  history = signal<ProductHistoryEntry[]>([]);
  loading = signal(false);
  productId = computed(() => Number(this.route.snapshot.paramMap.get('id') || 0));

  constructor() {
    this.currency.load();
    this.loadProduct();
  }

  loadProduct(): void {
    const id = this.productId();
    if (!id) return;
    this.loading.set(true);
    this.api.get<Product>(`/api/products/${id}`).subscribe({
      next: product => {
        this.product.set(product);
        this.loadHistory(id);
      },
      error: err => this.toast.error(err.error?.message || 'Could not load product.'),
      complete: () => this.loading.set(false),
    });
  }

  loadHistory(productId: number): void {
    this.api
      .get<{ entries: ProductHistoryEntry[] }>(`/api/products/${productId}/history`)
      .subscribe({
        next: res => this.history.set((res?.entries || []).slice(0, 8)),
        error: () => this.history.set([]),
      });
  }

  displayName(product: Product): string {
    return this.i18n.lang() === 'km'
      ? product.nameKm || product.nameEn || product.sku
      : product.nameEn || product.nameKm || product.sku;
  }

  typeLabel(type: string): string {
    return type.replaceAll('_', ' ');
  }

  stockStatus(product: Product): string {
    if (!product.trackInventory) return 'Inventory tracking off';
    if (product.outOfStock || Number(product.stock || 0) <= 0) return 'Out of stock';
    if (product.lowStock) return 'Low stock';
    return 'In stock';
  }

  secureImageUrl(url: string | null | undefined): string {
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
}
