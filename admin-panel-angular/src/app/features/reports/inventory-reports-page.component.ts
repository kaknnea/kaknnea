import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgFor, NgIf } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-inventory-reports-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Header -->
      <div class="pos-section bg-gradient-to-br from-green-50/50 to-white/50">
        <div>
          <div class="pos-label"><app-icon name="inventory" size="1.25rem" ariaHidden="true"></app-icon> Inventory Analytics</div>
          <div class="pos-heading">Stock Reports</div>
          <div class="pos-subtitle">Monitor inventory value, movements, and stock levels.</div>
        </div>

        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">Report Period</label>
            <div class="flex gap-2">
              <input class="pos-input flex-1" type="date" [(ngModel)]="fromDate" />
              <span class="text-slate-400 self-center">to</span>
              <input class="pos-input flex-1" type="date" [(ngModel)]="toDate" />
            </div>
          </div>
          <button class="pos-button min-h-[48px]" (click)="loadReports()"><app-icon name="refresh" size="1.25rem" ariaHidden="true"></app-icon> Load Reports</button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportStockMovements()"><app-icon name="download" size="1.25rem" ariaHidden="true"></app-icon> Export Movements</button>
        </div>
      </div>

      <!-- Stock Valuation -->
      <div *ngIf="valuation()" class="pos-section">
        <div class="pos-label"><app-icon name="payments" size="1.25rem" ariaHidden="true"></app-icon> Stock Valuation</div>
        <div class="text-lg font-semibold text-slate-900 mb-4">Current Inventory Value</div>
        <div class="grid gap-3 md:grid-cols-3">
          <div class="rounded-2xl bg-gradient-to-br from-green-50 to-white border-2 border-green-200 p-4 hover:shadow-lg transition-all">
            <div class="text-xs font-semibold text-green-600 uppercase tracking-wider">Total Value</div>
            <div class="mt-2 text-3xl font-bold text-green-700">{{ formatMoney(valuation()?.totalValue) }}</div>
          </div>
          <div class="rounded-2xl bg-gradient-to-br from-blue-50 to-white border-2 border-blue-200 p-4 hover:shadow-lg transition-all">
            <div class="text-xs font-semibold text-blue-600 uppercase tracking-wider">Total Items</div>
            <div class="mt-2 text-3xl font-bold text-blue-700">{{ valuation()?.totalItems || 0 }}</div>
          </div>
          <div class="rounded-2xl bg-gradient-to-br from-amber-50 to-white border-2 border-amber-200 p-4 hover:shadow-lg transition-all">
            <div class="text-xs font-semibold text-amber-600 uppercase tracking-wider">Low Stock Items</div>
            <div class="mt-2 text-3xl font-bold text-amber-700">{{ lowStockCount() }}</div>
          </div>
        </div>

        <!-- Top Valued Items -->
        <div class="mt-6" *ngIf="valuation()?.items?.length">
          <div class="text-sm font-semibold text-slate-700 mb-3">Top Valued Items</div>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            <div *ngFor="let item of valuation()?.items?.slice(0, 10)" class="animate-scaleIn pos-list-item hover:border-green-300 hover:bg-green-50/50">
              <div class="flex-1 min-w-0">
                <div class="font-semibold text-slate-900 line-clamp-1">{{ item.productNameEn }} / {{ item.productNameKm }}</div>
                <div class="text-xs text-slate-500">Qty: {{ item.quantity }} × {{ formatMoney(item.unitCost) }}</div>
              </div>
              <div class="text-right whitespace-nowrap">
                <div class="text-lg font-bold text-green-600">{{ formatMoney(item.totalValue) }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Stock Movements -->
      <div *ngIf="movements().length" class="pos-section">
        <div class="pos-label"><app-icon name="bar_chart" size="1.25rem" ariaHidden="true"></app-icon> Stock Movements</div>
        <div class="text-lg font-semibold text-slate-900 mb-4">Recent Inventory Changes</div>
        <div class="space-y-2 max-h-96 overflow-y-auto">
          <div *ngFor="let m of movements()" class="animate-scaleIn pos-list-item hover:border-blue-300 hover:bg-blue-50/50">
            <div class="flex-1 min-w-0">
              <div class="font-semibold text-slate-900 line-clamp-1">{{ m.productNameEn }} / {{ m.productNameKm }}</div>
              <div class="text-xs text-slate-500">
                {{ m.movementType }} • {{ m.reference }} • {{ formatDate(m.createdAt) }}
              </div>
            </div>
            <div class="text-right whitespace-nowrap">
              <div class="text-lg font-bold" [ngClass]="m.quantity > 0 ? 'text-green-600' : 'text-red-600'">
                {{ m.quantity > 0 ? '+' : '' }}{{ m.quantity }}
              </div>
              <div class="text-xs text-slate-500">Balance: {{ m.balance }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Low Stock Alert -->
      <div *ngIf="lowStockItems().length" class="pos-section">
        <div class="pos-label"><app-icon name="warning" size="1.25rem" ariaHidden="true"></app-icon> Low Stock Alert</div>
        <div class="text-lg font-semibold text-slate-900 mb-4">Items Below Minimum Stock</div>
        <div class="space-y-2">
          <div *ngFor="let item of lowStockItems()" class="animate-scaleIn pos-list-item border-l-4 border-l-red-400 hover:border-red-300 hover:bg-red-50/50">
            <div class="flex-1 min-w-0">
              <div class="font-semibold text-slate-900 line-clamp-1">{{ item.productNameEn }} / {{ item.productNameKm }}</div>
              <div class="text-xs text-slate-500">Min: {{ item.minStock }} • Current: {{ item.quantity }}</div>
            </div>
            <div class="text-right whitespace-nowrap">
              <div class="text-lg font-bold text-red-600">{{ item.quantity }}</div>
              <div class="text-xs text-slate-500">Reorder needed</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class InventoryReportsPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;

  fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10); // 30 days ago
  toDate = new Date().toISOString().substring(0, 10);
  valuation = signal<any>(null);
  movements = signal<any[]>([]);
  businessSettings = signal<any>({ currency: 'KHR' });

  constructor() {
    this.currency.load();
    this.loadReports();
    this.loadBusinessSettings();
  }

  loadReports() {
    // Load stock valuation
    this.api.get<any>('/api/reports/inventory-valuation').subscribe({
      next: (res) => this.valuation.set(res),
      error: () => this.valuation.set(null)
    });

    // Load stock movements
    this.api.get<any[]>(`/api/reports/stock-movements?from=${this.fromDate}&to=${this.toDate}`).subscribe({
      next: (res) => this.movements.set(res || []),
      error: () => this.movements.set([])
    });
  }

  exportStockMovements() {
    const url = `/api/reports/stock-movements.csv?from=${this.fromDate}&to=${this.toDate}`;
    this.downloadBlob(url, `stock-movements-${this.fromDate}-to-${this.toDate}.csv`);
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: (res) => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {}
    });
  }

  lowStockCount() {
    return this.valuation()?.items?.filter((item: any) => item.quantity <= item.minStock).length || 0;
  }

  lowStockItems() {
    return this.valuation()?.items?.filter((item: any) => item.quantity <= item.minStock) || [];
  }

  formatMoney(value: number) {
    const numeric = Number(value || 0);
    const sym = this.currencySymbol();
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `${sym} ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `${sym} ${numeric.toFixed(2)}`;
  }

  formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString();
  }

  private downloadBlob(url: string, filename: string) {
    this.api.getBlob(url).subscribe({
      next: (blob) => {
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        a.click();
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      }
    });
  }
}
