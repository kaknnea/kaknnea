import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ViewChild,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product } from '../models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'pos-product-card',
  imports: [NgClass, FormsModule, IconComponent],
  styleUrls: ['./product-card.component.css'],
  template: `
    <div
      class="product-card"
      [ngClass]="{
        'out-of-stock': effectiveOutOfStock(),
        'in-stock': !effectiveOutOfStock(),
      }"
      tabindex="0"
      role="button"
      (click)="select()"
      (keydown.enter)="select()"
      (keydown.space)="select()"
    >
      <!-- Image -->
      <div class="product-image-container">
        <div class="product-image">
          @if (product.imageUrl) {
            <img
              class="product-photo"
              [src]="product.imageUrl"
              [alt]="product.nameEn || product.nameKm"
            />
          } @else {
            <div class="placeholder-fill">
              <app-icon [name]="getPlaceholderIcon()" size="3.5rem" ariaHidden="true"></app-icon>
            </div>
          }
        </div>

        <!-- Stock qty chip -->
        @if (product.trackInventory && !effectiveOutOfStock()) {
          <div class="stock-qty-chip" [ngClass]="lowStock() ? 'stock-qty-low' : 'stock-qty-ok'">
            {{ lowStock() ? '⚠ ' : '' }}{{ formatQuantity(displayStockQty()) }}
            @if (displayStockUnitCode()) {
              <span> {{ displayStockUnitCode() }}</span>
            }
          </div>
        }

        <!-- Bestseller badge -->
        @if (product.bestseller) {
          <div class="bestseller-badge">🔥 Best</div>
        }

        <!-- Cart qty badge (shown when item is in cart) -->
        @if (cartQty > 0) {
          <div class="cart-qty-overlay">
            <span class="cart-qty-count">{{ formatQuantity(cartQty) }}</span>
          </div>
        }

        <!-- Quick Add Button -->
        @if (!effectiveOutOfStock()) {
          <button
            class="quick-add-btn"
            (click)="select(); $event.stopPropagation()"
            aria-label="Add to cart"
          >
            <app-icon name="add" size="1.4rem" ariaHidden="true"></app-icon>
          </button>
        }
      </div>

      <!-- Info -->
      <div class="product-info">
        <div class="product-name">
          <div class="name-primary" [title]="product.nameKm || product.nameEn">
            {{ product.nameKm || product.nameEn }}
          </div>
          <div class="name-secondary">
            {{ product.nameEn !== product.nameKm ? product.nameEn : '' }}
          </div>
          @if (product.variantLabel) {
            <div class="name-variant">{{ product.variantLabel }}</div>
          }
        </div>

        <div class="product-meta">
          <div class="category-tag">
            <app-icon [name]="getCategoryIcon()" size="0.95rem" ariaHidden="true"></app-icon>
            <span>{{ product.categoryNameEn || product.categoryNameKm || 'Other' }}</span>
          </div>
        </div>

        <!-- Editable price -->
        <div class="product-price" (click)="startEdit($event)">
          @if (!editing) {
            <div class="price-display">
              <span class="price-currency">{{ currency === 'KHR' ? '៛' : '$' }}</span>
              <span class="price-amount">{{ formatNumber(localPrice) }}</span>
            </div>
          }
          @if (editing) {
            <div class="price-edit-shell" (click)="$event.stopPropagation()">
              <span class="price-currency">{{ currency === 'KHR' ? '៛' : '$' }}</span>
              <input
                class="price-input"
                type="number"
                min="0"
                step="100"
                [(ngModel)]="localPrice"
                (keydown.enter)="commitEdit($event)"
                (keydown.escape)="cancelEdit($event)"
                (blur)="commitEdit($event)"
                #priceInput
                autocomplete="off"
              />
            </div>
          }
          <div class="price-label">/ {{ product.saleUnitCode || 'item' }}</div>
        </div>
      </div>

      <!-- Out of Stock Overlay -->
      @if (effectiveOutOfStock()) {
        <div class="out-of-stock-overlay">
          <div class="overlay-content">
            <app-icon name="block" size="2rem" ariaHidden="true"></app-icon>
            <div class="warning-text">Out of Stock</div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProductCardComponent implements OnChanges {
  @Input() product!: Product;
  @Input() currency = 'KHR';
  @Input() cartQty = 0;
  @Input() subtractCartQty = true;
  @Output() add = new EventEmitter<Product>();
  @ViewChild('priceInput') priceInputRef?: ElementRef<HTMLInputElement>;

  localPrice = 0;
  editing = false;

  ngOnChanges() {
    if (!this.editing) {
      this.localPrice = this.product?.price ?? 0;
    }
  }

  select() {
    if (this.effectiveOutOfStock()) return;
    if (this.editing) return; // don't add while editing price
    this.add.emit({ ...this.product, price: this.localPrice });
  }

  startEdit(event: MouseEvent) {
    if (this.effectiveOutOfStock()) return;
    event.stopPropagation();
    this.editing = true;
    setTimeout(() => this.priceInputRef?.nativeElement?.select(), 10);
  }

  commitEdit(event: Event) {
    event.stopPropagation();
    if (this.localPrice < 0 || isNaN(this.localPrice)) {
      this.localPrice = this.product.price;
    }
    this.editing = false;
  }

  cancelEdit(event: Event) {
    event.stopPropagation();
    this.localPrice = this.product.price;
    this.editing = false;
  }

  formatNumber(value: number): string {
    return Math.round(value).toLocaleString('en-US');
  }

  formatQuantity(value: number): string {
    if (!Number.isFinite(value)) return '0';
    return value % 1 === 0
      ? String(value)
      : value.toFixed(value < 10 ? 2 : 1).replace(/\.?0+$/, '');
  }

  displayStockQty(): number {
    if (!this.product?.trackInventory) {
      return Number(this.product?.stock ?? 0);
    }
    const raw = Number(this.product?.availableSaleQty ?? this.product?.stock);
    if (!Number.isFinite(raw)) {
      return 0;
    }
    const reservedInCart = this.subtractCartQty ? Number(this.cartQty || 0) : 0;
    return Math.max(0, Math.round((raw - reservedInCart) * 1000) / 1000);
  }

  displayStockUnitCode(): string {
    return this.product?.saleUnitCode || this.product?.stockUnitCode || '';
  }

  effectiveOutOfStock(): boolean {
    if (!this.product?.trackInventory) {
      return !!this.product?.outOfStock;
    }
    return this.displayStockQty() <= 0;
  }

  lowStock(): boolean {
    return (
      !!this.product.trackInventory && this.displayStockQty() > 0 && this.displayStockQty() <= 5
    );
  }

  getPlaceholderIcon(): string {
    const name =
      `${this.product?.nameEn || ''} ${this.product?.nameKm || ''} ${this.product?.categoryNameEn || ''}`.toLowerCase();
    // Beverages
    if (
      name.includes('coffee') ||
      name.includes('កាហ្វេ') ||
      name.includes('latte') ||
      name.includes('espresso')
    )
      return 'coffee';
    if (name.includes('tea') || name.includes('តែ') || name.includes('bubble')) return 'local_cafe';
    if (
      name.includes('juice') ||
      name.includes('smoothie') ||
      name.includes('drink') ||
      name.includes('beverage') ||
      name.includes('ភេសជ្ជៈ')
    )
      return 'local_drink';
    if (name.includes('water') || name.includes('ទឹក')) return 'water_drop';
    if (name.includes('beer') || name.includes('wine') || name.includes('alcohol'))
      return 'wine_bar';
    // Bakery & desserts
    if (
      name.includes('cake') ||
      name.includes('bakery') ||
      name.includes('bread') ||
      name.includes('pastry') ||
      name.includes('នំ')
    )
      return 'bakery_dining';
    if (name.includes('ice cream') || name.includes('dessert')) return 'icecream';
    // Meats & proteins
    if (
      name.includes('beef') ||
      name.includes('steak') ||
      name.includes('burger') ||
      name.includes('hamburger')
    )
      return 'lunch_dining';
    if (
      name.includes('fish') ||
      name.includes('seafood') ||
      name.includes('shrimp') ||
      name.includes('prawn') ||
      name.includes('ត្រី')
    )
      return 'set_meal';
    if (
      name.includes('chicken') ||
      name.includes('pork') ||
      name.includes('meat') ||
      name.includes('sausage') ||
      name.includes('meatball')
    )
      return 'kebab_dining';
    // Rice & noodles
    if (
      name.includes('rice') ||
      name.includes('noodle') ||
      name.includes('pasta') ||
      name.includes('បាយ')
    )
      return 'rice_bowl';
    // Pizza
    if (name.includes('pizza')) return 'local_pizza';
    // Snacks & fast food
    if (
      name.includes('snack') ||
      name.includes('chips') ||
      name.includes('fries') ||
      name.includes('fast food')
    )
      return 'fastfood';
    // Fruit & vegetables
    if (
      name.includes('fruit') ||
      name.includes('ផ្លែ') ||
      name.includes('apple') ||
      name.includes('mango')
    )
      return 'nutrition';
    if (name.includes('salad') || name.includes('vegetable') || name.includes('veg')) return 'eco';
    // Packages & boxes
    if (
      name.includes('box') ||
      name.includes('pack') ||
      name.includes('bundle') ||
      name.includes('set')
    )
      return 'inventory_2';
    // Category fallbacks
    if (
      name.includes('meal') ||
      name.includes('food') ||
      name.includes('អាហារ') ||
      name.includes('restaurant')
    )
      return 'dinner_dining';
    return 'inventory_2';
  }

  getCategoryIcon(): string {
    const name =
      `${this.product?.categoryNameEn || ''} ${this.product?.categoryNameKm || ''}`.toLowerCase();
    if (
      name.includes('beverage') ||
      name.includes('drink') ||
      name.includes('coffee') ||
      name.includes('ភេសជ្ជៈ')
    )
      return 'coffee';
    if (name.includes('bakery') || name.includes('bread') || name.includes('នំ'))
      return 'bakery_dining';
    if (name.includes('snack') || name.includes('fast')) return 'fastfood';
    if (
      name.includes('meal') ||
      name.includes('food') ||
      name.includes('rice') ||
      name.includes('អាហារ')
    )
      return 'restaurant';
    if (name.includes('fruit') || name.includes('veg') || name.includes('ផ្លែ')) return 'nutrition';
    return 'inventory_2';
  }
}
