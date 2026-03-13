import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgIf, NgClass } from '@angular/common';
import { Product } from '../models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'pos-product-card',
  standalone: true,
  imports: [NgIf, NgClass, IconComponent],
  styleUrls: ['./product-card.component.css'],
  template: `
    <div
      class="product-card"
      [ngClass]="{
        'out-of-stock': product.outOfStock,
        'in-stock': !product.outOfStock
      }"
      tabindex="0"
      role="button"
      (click)="select()"
      (keydown.enter)="select()"
      (keydown.space)="select()"
    >
      <div class="product-image-container">
        <div class="product-image">
          <img *ngIf="product.imageUrl; else productPlaceholder" class="product-photo" [src]="product.imageUrl" [alt]="product.nameEn || product.nameKm" />
          <ng-template #productPlaceholder>
            <div class="placeholder-icon">
              <app-icon [name]="getPlaceholderIcon()" size="2rem" ariaHidden="true"></app-icon>
            </div>
          </ng-template>
        </div>

        <!-- Stock Status Badge -->
        <div class="stock-badge low-stock" *ngIf="lowStock()">
          <app-icon name="warning" size="1rem" color="#92400e" ariaHidden="true"></app-icon>
          <span class="stock-text">Low Stock</span>
        </div>
        <div class="stock-badge in-stock" *ngIf="product.outOfStock === false && !lowStock() && product.trackInventory">
          <app-icon name="check_circle" size="1rem" color="#16a34a" ariaHidden="true"></app-icon>
          <span class="stock-text">In Stock</span>
        </div>

        <!-- Quick Add Button -->
        <button
          class="quick-add-btn"
          *ngIf="!product.outOfStock"
          (click)="select(); $event.stopPropagation()"
          aria-label="Add to cart"
        >
          <app-icon name="add" size="1.25rem" ariaHidden="true"></app-icon>
        </button>
      </div>

      <!-- Product Info -->
      <div class="product-info">
        <div class="product-name">
          <div class="name-primary" [title]="product.nameKm">{{ product.nameKm }}</div>
          <div class="name-secondary">{{ product.nameEn }}</div>
        </div>

        <div class="product-meta">
          <div class="category-tag">
            <app-icon [name]="getCategoryIcon(product.categoryId)" size="1rem" ariaHidden="true" class="category-icon"></app-icon>
            <span class="category-name">{{ getCategoryName(product.categoryId) }}</span>
          </div>
        </div>

        <div class="product-price">
          <div class="price-amount">{{ formatMoney(product.price) }}</div>
          <div class="price-label">per item</div>
        </div>
      </div>

      <!-- Out of Stock Overlay -->
      <div class="out-of-stock-overlay" *ngIf="product.outOfStock">
        <div class="overlay-content">
          <app-icon name="block" size="2rem" ariaHidden="true" class="warning-icon"></app-icon>
          <div class="warning-text">Out of Stock</div>
        </div>
      </div>
    </div>
  `
})
export class ProductCardComponent {
  @Input() product!: Product;
  @Input() currency = 'KHR';
  @Output() add = new EventEmitter<Product>();

  select() {
    if (this.product.outOfStock) return;
    this.add.emit(this.product);
  }

  formatMoney(value: number): string {
    if (this.currency === 'KHR') {
      return `៛ ${Math.round(value).toLocaleString('en-US')}`;
    }
    return `$ ${value.toFixed(2)}`;
  }

  lowStock(): boolean {
    return !!this.product.trackInventory && (this.product.stock ?? 0) > 0 && (this.product.stock ?? 0) <= 5;
  }

  getPlaceholderIcon(): string {
    const name = `${this.product?.nameEn || ''} ${this.product?.nameKm || ''}`.toLowerCase();
    if (name.includes('coffee') || name.includes('កាហ្វេ') || name.includes('espresso')) return 'coffee';
    if (name.includes('tea') || name.includes('តែ')) return 'local_cafe';
    if (name.includes('bakery') || name.includes('នំ') || name.includes('muffin') || name.includes('croissant')) return 'bakery_dining';
    if (name.includes('snack') || name.includes('fry') || name.includes('chips') || name.includes('ដំឡូង')) return 'fastfood';
    return 'restaurant';
  }

  getCategoryIcon(categoryId: number | string | null | undefined): string {
    const map: { [key: string]: string } = {
      1: 'coffee',
      2: 'bakery_dining',
      3: 'fastfood',
      4: 'restaurant',
      5: 'inventory'
    };
    if (categoryId == null) return map['5'];
    return map[categoryId] || map['5'];
  }

  getCategoryName(categoryId: number | string | null | undefined): string {
    if (categoryId == null) return 'Other';
    const categoryMap: { [key: string]: string } = {
      1: 'Beverages',
      2: 'Bakery',
      3: 'Snacks',
      4: 'Meals',
      5: 'Other'
    };
    return categoryMap[categoryId] || 'Other';
  }
}
