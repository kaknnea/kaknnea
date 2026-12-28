import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgClass } from '@angular/common';
import { Product } from '../models/product.model';

@Component({
  selector: 'pos-product-card',
  imports: [NgClass],
  styleUrls: ['./product-card.component.css'],
  template: `
    <div
      class="product-card"
      [ngClass]="{
        'out-of-stock': product.outOfStock,
        'in-stock': !product.outOfStock,
      }"
      tabindex="0"
      role="button"
      (click)="select()"
      (keydown.enter)="select()"
      (keydown.space)="select()"
    >
      <!-- Product Image with Overlay -->
      <div class="product-image-container">
        <div class="product-image">
          @if (image) {
            <img [src]="image" [alt]="product.nameEn" class="image" loading="lazy" />
          } @else {
            <div class="placeholder-icon">
              {{ getPlaceholderIcon() }}
            </div>
          }
        </div>

        <!-- Stock Status Badge -->
        @if (!product.outOfStock) {
          <div class="stock-badge">
            <span class="stock-dot"></span>
            <span class="stock-text">In Stock</span>
          </div>
        }

        <!-- View Image Button -->
        @if (image) {
          <button
            class="view-image-btn"
            type="button"
            (click)="onViewImage($event)"
            aria-label="View image"
          >
            🔍
          </button>
        }

        <!-- Quick Add Button -->
        @if (!product.outOfStock) {
          <button
            class="quick-add-btn"
            (click)="select(); $event.stopPropagation()"
            aria-label="Add to cart"
          >
            <span class="add-icon">+</span>
          </button>
        }
      </div>

      <!-- Product Info -->
      <div class="product-info">
        <div class="product-name">
          <div class="name-primary" [title]="product.nameKm">{{ product.nameKm }}</div>
          <div class="name-secondary">{{ product.nameEn }}</div>
        </div>

        <div class="product-meta">
          <div class="category-tag">
            <span class="category-icon">{{ getCategoryIcon(product.categoryId) }}</span>
            <span class="category-name">{{ getCategoryName(product.categoryId) }}</span>
          </div>
        </div>

        <div class="product-price">
          <div class="price-amount">{{ formatMoney(product.price) }}</div>
          <div class="price-label">per item</div>
        </div>
      </div>

      <!-- Out of Stock Overlay -->
      @if (product.outOfStock) {
        <div class="out-of-stock-overlay">
          <div class="overlay-content">
            <div class="warning-icon">⚠️</div>
            <div class="warning-text">Out of Stock</div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProductCardComponent {
  @Input() product!: Product;
  @Input() currency = 'KHR';
  @Output() add = new EventEmitter<Product>();
  @Output() viewImage = new EventEmitter<string>();

  get image() {
    return this.product.imageUrl || this.product.images?.find(i => i.primary)?.url || null;
  }

  select() {
    if (this.product.outOfStock) return;
    this.add.emit(this.product);
  }

  onViewImage(event: MouseEvent) {
    event.stopPropagation();
    if (this.image) {
      this.viewImage.emit(this.image);
    }
  }

  formatMoney(value: number): string {
    if (this.currency === 'KHR') {
      return `៛ ${Math.round(value).toLocaleString('en-US')}`;
    }
    return `$ ${value.toFixed(2)}`;
  }

  getPlaceholderIcon(): string {
    const name = `${this.product?.nameEn || ''} ${this.product?.nameKm || ''}`.toLowerCase();
    if (name.includes('coffee') || name.includes('កាហ្វេ') || name.includes('espresso'))
      return '☕';
    if (name.includes('tea') || name.includes('តែ')) return '🍵';
    if (
      name.includes('bakery') ||
      name.includes('នំ') ||
      name.includes('muffin') ||
      name.includes('croissant')
    )
      return '🥐';
    if (
      name.includes('snack') ||
      name.includes('fry') ||
      name.includes('chips') ||
      name.includes('ដំឡូង')
    )
      return '🍟';
    return '🍽️';
  }

  getCategoryIcon(categoryId: number | string | null | undefined): string {
    if (categoryId == null) return '📦';
    const categoryIconMap: { [key: string]: string } = {
      1: '☕', // Beverages
      2: '🥐', // Bakery
      3: '🍿', // Snacks
      4: '🍽️', // Meals
      5: '📦', // Other
    };
    return categoryIconMap[categoryId] || '📦';
  }

  getCategoryName(categoryId: number | string | null | undefined): string {
    if (categoryId == null) return 'Other';
    const categoryMap: { [key: string]: string } = {
      1: 'Beverages',
      2: 'Bakery',
      3: 'Snacks',
      4: 'Meals',
      5: 'Other',
    };
    return categoryMap[categoryId] || 'Other';
  }
}
