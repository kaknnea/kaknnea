import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-inventory-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-label">Stock control</div>
        <div class="pos-heading">Inventory</div>
        <div class="pos-subtitle">Receive, adjust, and track your stock levels.</div>
        <div class="mt-4 grid gap-3 md:grid-cols-3">
          <input
            class="pos-input"
            placeholder="Product ID"
            type="number"
            [(ngModel)]="stockForm.productId"
          />
          <input
            class="pos-input"
            placeholder="Quantity"
            type="number"
            [(ngModel)]="stockForm.quantity"
          />
          <input class="pos-input" placeholder="Reason" [(ngModel)]="stockForm.reason" />
        </div>
        <div class="mt-4 flex gap-2">
          <button class="pos-button" (click)="stockIn()">Stock In</button>
          <button class="pos-secondary-button" (click)="adjust()">Adjust</button>
        </div>
      </div>

      <div class="pos-panel">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">Stock List</div>
            <div class="text-lg font-semibold text-slate-900">Current quantities</div>
          </div>
          <div class="pos-pill border-slate-200 bg-slate-50 text-slate-600">
            {{ stocks().length }} items
          </div>
        </div>
        <div class="mt-4 pos-list">
          @for (s of stocks(); track s) {
            <div class="pos-list-item">
              <div>
                <div class="font-semibold text-slate-900">
                  {{ s.productNameEn }} / {{ s.productNameKm }}
                </div>
                <div class="text-xs text-slate-500">Qty: {{ s.quantity }}</div>
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class InventoryPageComponent {
  private api = inject(ApiService);
  stocks = signal<any[]>([]);
  selectedStoreId = 1;
  stockForm: any = { productId: 1, quantity: 1, reason: '', storeId: 1 };

  constructor() {
    this.load();
  }

  load() {
    this.stockForm.storeId = this.selectedStoreId;
    this.api
      .get<any>(`/api/inventory/stocks?storeId=${this.selectedStoreId}`)
      .subscribe(res => this.stocks.set(res || []));
  }

  stockIn() {
    this.stockForm.storeId = this.selectedStoreId;
    this.api.post('/api/inventory/stocks/in', this.stockForm).subscribe(() => this.load());
  }

  adjust() {
    this.stockForm.storeId = this.selectedStoreId;
    this.api.post('/api/inventory/stocks/adjust', this.stockForm).subscribe(() => this.load());
  }
}
