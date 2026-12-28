import { Component, inject, signal } from '@angular/core';

import { ProductService } from '../services/product.service';
import { SearchService } from '../../core/services/search.service';
import { Product } from '../models/product.model';
import { FormsModule } from '@angular/forms';
import { CurrencyService } from '../../core/services/currency.service';

interface QrCartItem {
  product: Product;
  qty: number;
}

@Component({
  selector: 'app-qr-menu-page',
  imports: [FormsModule],
  template: `
    <div class="min-h-screen bg-slate-50 p-4">
      <div class="mx-auto max-w-3xl space-y-4">
        <div class="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm">
          <div class="text-lg font-semibold text-slate-900">ម៉ឺនុយ QR</div>
          <div class="text-sm text-slate-500">
            សូមជ្រើសរើសមុខម្ហូប ហើយបញ្ជូនទៅកាន់កន្លែងបង់ប្រាក់។
          </div>
          <input
            class="pos-input"
            placeholder="Search"
            [(ngModel)]="query"
            (input)="loadProducts()"
          />
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          @for (p of productService.products(); track p) {
            <div class="rounded-2xl border border-slate-200/70 bg-white p-3 shadow-sm">
              <div class="text-sm font-semibold text-slate-900">{{ p.nameKm }}</div>
              <div class="text-[11px] text-slate-500">{{ p.nameEn }}</div>
              <div class="mt-2 flex items-center justify-between">
                <div class="text-sm font-semibold">{{ currencySymbol() }} {{ p.price }}</div>
                <button class="pos-secondary-button min-h-[40px] px-3" (click)="add(p)">Add</button>
              </div>
            </div>
          }
        </div>

        <div class="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm">
          <div class="text-sm font-semibold text-slate-900">Cart</div>
          <div class="mt-3 space-y-2">
            @for (item of cart(); track item) {
              <div class="flex items-center justify-between">
                <div class="text-sm">{{ item.product.nameKm }}</div>
                <div class="text-sm">x{{ item.qty }}</div>
              </div>
            }
          </div>
          <div class="mt-3 flex items-center justify-between">
            <div class="text-sm text-slate-600">Total</div>
            <div class="text-lg font-semibold">{{ currencySymbol() }} {{ total().toFixed(2) }}</div>
          </div>
          <button class="pos-button mt-3 w-full" (click)="submitOrder()">Submit to Counter</button>
        </div>
      </div>
    </div>
  `,
})
export class QrMenuPageComponent {
  productService = inject(ProductService);
  searchService = inject(SearchService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  query = '';
  cart = signal<QrCartItem[]>([]);
  total = signal(0);

  constructor() {
    this.productService.loadProducts();
  }

  loadProducts() {
    // Use SearchService to debounce input, then load via productService
    this.searchService.searchProducts(this.query);
  }

  add(product: Product) {
    const existing = this.cart().find(i => i.product.id === product.id);
    if (existing) {
      existing.qty += 1;
      this.cart.set([...this.cart()]);
    } else {
      this.cart.set([...this.cart(), { product, qty: 1 }]);
    }
    this.computeTotal();
  }

  computeTotal() {
    const total = this.cart().reduce((sum, i) => sum + i.product.price * i.qty, 0);
    this.total.set(total);
  }

  submitOrder() {
    if (!this.cart().length) return;
    alert('Order submitted. Please proceed to counter.');
    this.cart.set([]);
    this.total.set(0);
  }
}
