import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type InventoryWorkspaceTab = 'stock' | 'count' | 'movements';

interface StockRow {
  id: number;
  productId: number;
  productNameEn: string;
  productNameKm: string | null;
  productCode: string | null;
  quantity: number;
  lowStockThreshold: number | null;
  storeId: number;
  storeName: string | null;
  stockUnitCode: string;
  updatedAt: string | null;
}

interface MovementRow {
  id: number;
  productId: number;
  productNameEn: string;
  storeId: number | null;
  storeName: string | null;
  movementType: string;
  quantity: number;
  reason: string | null;
  createdBy: string | null;
  createdAt: string | null;
}

interface CountEntryRow {
  snapshotId: number;
  productId: number;
  productNameEn: string;
  productNameKm: string | null;
  expectedQuantity: number;
  countedQuantity: number | null;
  varianceQuantity: number | null;
  countStatus: string | null;
  notes: string | null;
}

interface StoreOption { id: number; name: string; }
interface TrackedProduct { id: number; nameEn: string; stockUnitCode?: string; }

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, DecimalPipe, DatePipe, IconComponent, RouterLink],
  template: `
    <div class="pos-page">
      <div class="pos-section">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="inventory" size="1.2rem" ariaHidden="true"></app-icon> Daily inventory</div>
            <div class="pos-heading">Inventory Workspace</div>
            <div class="pos-subtitle">Review stock levels by store, post day-to-day stock corrections, run counts, and audit movement history from one place.</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select class="pos-input !min-h-0 w-auto px-3 py-2" [(ngModel)]="selectedStoreId" (ngModelChange)="onStoreChange($event)">
              <option *ngFor="let store of stores()" [ngValue]="store.id">{{ store.name }}</option>
            </select>
            <button class="pos-secondary-button" (click)="load()"><app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh</button>
            <button class="pos-button" (click)="createSnapshot()"><app-icon name="inventory" size="1rem" ariaHidden="true"></app-icon> Start Count</button>
          </div>
        </div>
        <div class="workspace-switch mt-4">
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'stock'" (click)="tab.set('stock')">Stock Levels</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'count'" (click)="tab.set('count')">Inventory Count</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'movements'" (click)="tab.set('movements')">
            Inventory History
          </button>
        </div>
      </div>

      <div class="grid gap-4 md:grid-cols-4">
        <div class="pos-section">
          <div class="text-xs text-slate-500">Tracked Items</div>
          <div class="text-2xl font-semibold text-slate-900">{{ stocks().length }}</div>
          <div class="text-xs text-slate-400">{{ selectedStoreName() }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Inventory Value</div>
          <div class="text-2xl font-semibold text-slate-900">{{ currencySymbol() }} {{ valuation().totalValue | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">Weighted stock value</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Low Stock Items</div>
          <div class="text-2xl font-semibold text-amber-700">{{ lowStockCount() }}</div>
          <div class="text-xs text-slate-400">Need replenishment review</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Movement Rows</div>
          <div class="text-2xl font-semibold text-slate-900">{{ filteredMovements().length }}</div>
          <div class="text-xs text-slate-400">After current filters</div>
        </div>
      </div>

      <!-- Stock Levels Tab -->
      <div *ngIf="tab() === 'stock'" class="grid gap-4 xl:grid-cols-[0.95fr_1.35fr]">
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">Stock Action</div>
              <div class="text-lg font-semibold text-slate-900">Stock in or adjust</div>
            </div>
          </div>
          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">Action Type</label>
              <div class="workspace-switch">
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="stockAction() === 'STOCK_IN'" (click)="stockAction.set('STOCK_IN')">Stock In</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="stockAction() === 'ADJUSTMENT'" (click)="stockAction.set('ADJUSTMENT')">Adjustment</button>
              </div>
            </div>
            <div>
              <label class="pos-label">Tracked Product</label>
              <select class="pos-input" [(ngModel)]="stockForm.productId">
                <option *ngFor="let product of trackedProducts()" [ngValue]="product.id">{{ product.nameEn }} • {{ product.stockUnitCode || 'EACH' }}</option>
              </select>
            </div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">Quantity</label>
                <input class="pos-input" type="number" [(ngModel)]="stockForm.quantity" />
              </div>
              <div>
                <label class="pos-label">Reason</label>
                <input class="pos-input" [(ngModel)]="stockForm.reason" />
              </div>
            </div>
            <button class="pos-button" (click)="saveStockAction()">
              {{ stockAction() === 'STOCK_IN' ? 'Post Stock In' : 'Post Adjustment' }}
            </button>
            <div class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Use <strong>Stock In</strong> for manual intake or opening balances. Use <strong>Adjustment</strong> for shrinkage, breakage, or audit corrections. Purchase receipts, transfers, and production post through their own modules.
            </div>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="pos-label">Stock Levels</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedStoreName() }}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label class="inline-flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" [(ngModel)]="showLowStockOnly" />
                Low stock only
              </label>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="exportStockCsv()">Export CSV</button>
              <a class="pos-secondary-button min-h-0 px-3 py-2" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PO' }">Replenish</a>
            </div>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th class="pb-2 pr-3 font-medium">Product</th>
                  <th class="pb-2 pr-3 font-medium">SKU</th>
                  <th class="pb-2 pr-3 text-right font-medium">Qty</th>
                  <th class="pb-2 pr-3 text-right font-medium">Threshold</th>
                  <th class="pb-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let stock of displayedStocks()" class="border-b border-slate-100 last:border-0">
                  <td class="py-2 pr-3">
                    <div class="font-medium text-slate-900">{{ stock.productNameEn }}</div>
                    <div *ngIf="stock.productNameKm" class="text-xs text-slate-400">{{ stock.productNameKm }}</div>
                    <div class="text-xs text-slate-400">{{ stock.storeName || ('Store #' + stock.storeId) }}</div>
                  </td>
                  <td class="py-2 pr-3 text-xs text-slate-500">{{ stock.productCode || '—' }}</td>
                  <td class="py-2 pr-3 text-right">
                    <span class="font-semibold" [class.text-amber-700]="isLowStock(stock)" [class.text-slate-900]="!isLowStock(stock)">
                      {{ stock.quantity | number:'1.0-2' }}
                    </span>
                    <span class="ml-1 text-xs text-slate-400">{{ stock.stockUnitCode || 'EACH' }}</span>
                  </td>
                  <td class="py-2 pr-3 text-right text-xs text-slate-500">{{ stock.lowStockThreshold ?? '—' }}</td>
                  <td class="py-2 text-xs text-slate-400">{{ stock.updatedAt | date:'MMM d, HH:mm' }}</td>
                </tr>
                <tr *ngIf="displayedStocks().length === 0">
                  <td colspan="5" class="py-4 text-center text-sm text-slate-400">No stock rows match the current store and filter.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Inventory Count Tab -->
      <div *ngIf="tab() === 'count'" class="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">Count Session</div>
              <div class="text-lg font-semibold text-slate-900">Cycle count controls</div>
            </div>
            <input class="pos-input !min-h-0 w-auto px-3 py-2" type="date" [(ngModel)]="countDate" (change)="loadCounts()" />
          </div>
          <div class="mt-4 grid gap-3">
            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Start a count snapshot for one store and date, record counted quantities, then post only after review. Posted variances update live stock and create count movements.
            </div>
            <button class="pos-button" (click)="createSnapshot()">Start Count Snapshot</button>
            <button class="pos-secondary-button" (click)="loadCounts()">Reload Count Entries</button>
            <a class="pos-secondary-button" [routerLink]="['/transfers']">Review Transfers</a>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">Count Entries</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedStoreName() }} • {{ countDate }}</div>
            </div>
            <div class="pos-tag">{{ countEntries().length }} rows</div>
          </div>
          <div *ngIf="countEntries().length === 0" class="mt-4 text-sm text-slate-400">No count snapshot loaded for this store and date.</div>
          <div class="mt-4" *ngIf="countEntries().length > 0">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th class="pb-2 pr-3 font-medium">Product</th>
                  <th class="pb-2 pr-3 text-right font-medium">Expected</th>
                  <th class="pb-2 pr-3 text-right font-medium">Counted</th>
                  <th class="pb-2 pr-3 text-right font-medium">Variance</th>
                  <th class="pb-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let entry of countEntries()" class="border-b border-slate-100 last:border-0">
                  <td class="py-2 pr-3">
                    <div class="font-medium text-slate-900">{{ entry.productNameEn }}</div>
                    <div *ngIf="entry.productNameKm" class="text-xs text-slate-400">{{ entry.productNameKm }}</div>
                  </td>
                  <td class="py-2 pr-3 text-right text-slate-600">{{ entry.expectedQuantity }}</td>
                  <td class="py-2 pr-3">
                    <input class="pos-input !min-h-0 w-24 px-2 py-1 text-right" type="number" [ngModel]="entry.countedQuantity" (ngModelChange)="entry.countedQuantity = $event" />
                  </td>
                  <td class="py-2 pr-3 text-right text-xs" [class.text-amber-700]="(entry.varianceQuantity ?? 0) !== 0" [class.text-slate-400]="(entry.varianceQuantity ?? 0) === 0">
                    {{ entry.varianceQuantity ?? '—' }}
                  </td>
                  <td class="py-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1 text-xs" (click)="recordCount(entry)">Save</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="mt-4 flex items-center gap-3">
              <button class="pos-button" (click)="postCounts()">Post Count Variances</button>
              <div *ngIf="lastPostResult()" class="text-sm text-slate-600">
                {{ lastPostResult()!.itemsPosted }} items posted, {{ lastPostResult()!.variancesApplied }} variances applied.
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Movements Tab -->
      <div *ngIf="tab() === 'movements'" class="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">Movement Filters</div>
              <div class="text-lg font-semibold text-slate-900">Audit stock history</div>
            </div>
          </div>
          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">Movement Type</label>
              <select class="pos-input" [(ngModel)]="movFilter.type">
                <option value="">All types</option>
                <option value="GRN">GRN</option>
                <option value="SALE">Sale</option>
                <option value="RETURN">Return</option>
                <option value="PURCHASE_RETURN">Purchase Return</option>
                <option value="ADJUSTMENT">Adjustment</option>
                <option value="STOCK_IN">Stock In</option>
                <option value="TRANSFER_OUT">Transfer Out</option>
                <option value="TRANSFER_IN">Transfer In</option>
                <option value="COUNT">Count</option>
                <option value="PRODUCTION_IN">Production In</option>
                <option value="PRODUCTION_OUT">Production Out</option>
                <option value="WASTE">Waste</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Product</label>
              <select class="pos-input" [(ngModel)]="movFilter.productId">
                <option [ngValue]="null">All products</option>
                <option *ngFor="let product of trackedProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
              </select>
            </div>
            <button class="pos-secondary-button" (click)="clearMovFilter()">Clear Filters</button>
            <button class="pos-secondary-button" (click)="exportMovementCsv()">Export CSV</button>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">Inventory History</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedStoreName() }}</div>
            </div>
            <div class="pos-tag">{{ filteredMovements().length }} rows</div>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th class="pb-2 pr-3 font-medium">Product</th>
                  <th class="pb-2 pr-3 font-medium">Type</th>
                  <th class="pb-2 pr-3 text-right font-medium">Qty</th>
                  <th class="pb-2 pr-3 font-medium">Reason / By</th>
                  <th class="pb-2 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let movement of filteredMovements()" class="border-b border-slate-100 last:border-0">
                  <td class="py-2 pr-3">
                    <div class="font-medium text-slate-900">{{ movement.productNameEn || ('Product #' + movement.productId) }}</div>
                    <div class="text-xs text-slate-400">{{ movement.storeName || ('Store #' + movement.storeId) }}</div>
                  </td>
                  <td class="py-2 pr-3">
                    <span class="rounded-full px-2 py-0.5 text-xs font-medium"
                      [class.bg-green-100]="movement.quantity > 0"
                      [class.text-green-800]="movement.quantity > 0"
                      [class.bg-red-100]="movement.quantity < 0"
                      [class.text-red-800]="movement.quantity < 0"
                      [class.bg-slate-100]="movement.quantity === 0"
                      [class.text-slate-600]="movement.quantity === 0">
                      {{ movement.movementType }}
                    </span>
                  </td>
                  <td class="py-2 pr-3 text-right font-semibold" [class.text-green-700]="movement.quantity > 0" [class.text-red-700]="movement.quantity < 0">
                    {{ movement.quantity > 0 ? '+' : '' }}{{ movement.quantity | number:'1.0-2' }}
                  </td>
                  <td class="py-2 pr-3">
                    <div class="text-xs text-slate-600">{{ movement.reason || '—' }}</div>
                    <div *ngIf="movement.createdBy" class="text-xs text-slate-400">{{ movement.createdBy }}</div>
                  </td>
                  <td class="py-2 text-xs text-slate-400">{{ movement.createdAt | date:'MMM d, HH:mm' }}</td>
                </tr>
                <tr *ngIf="filteredMovements().length === 0">
                  <td colspan="5" class="py-4 text-center text-sm text-slate-400">No movements match the current store and filters.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `
})
export class InventoryPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;

  tab = signal<InventoryWorkspaceTab>('stock');
  stockAction = signal<'STOCK_IN' | 'ADJUSTMENT'>('STOCK_IN');
  stocks = signal<StockRow[]>([]);
  trackedProducts = signal<TrackedProduct[]>([]);
  countEntries = signal<CountEntryRow[]>([]);
  valuation = signal<{ totalValue: number; items: StockRow[]; valuedAt?: string }>({ totalValue: 0, items: [] });
  movements = signal<MovementRow[]>([]);
  stores = signal<StoreOption[]>([{ id: 1, name: 'Main Store' }]);
  lastPostResult = signal<{ itemsPosted: number; variancesApplied: number } | null>(null);

  selectedStoreId = 1;
  countDate = new Date().toISOString().slice(0, 10);
  stockForm: { productId: number | null; quantity: number; reason: string } = {
    productId: null,
    quantity: 1,
    reason: 'Opening or manual stock intake'
  };
  movFilter: { type: string; productId: number | null } = { type: '', productId: null };
  showLowStockOnly = false;

  selectedStoreName = computed(() =>
    this.stores().find(s => s.id === this.selectedStoreId)?.name ?? `Store #${this.selectedStoreId}`
  );
  lowStockCount = computed(() => this.stocks().filter(s => this.isLowStock(s)).length);
  displayedStocks = computed(() =>
    this.showLowStockOnly ? this.stocks().filter(s => this.isLowStock(s)) : this.stocks()
  );
  filteredMovements = computed(() =>
    this.movements().filter(m => {
      if (this.movFilter.type && m.movementType !== this.movFilter.type) return false;
      if (this.movFilter.productId && m.productId !== this.movFilter.productId) return false;
      return true;
    })
  );

  constructor() {
    this.currency.load();
    this.loadStores();
    this.loadTrackedProducts();
    this.load();
    this.loadCounts();
  }

  loadStores(): void {
    this.api.get<StoreOption[]>('/api/stores').subscribe({
      next: (res) => {
        const stores = res?.length ? res : [{ id: 1, name: 'Main Store' }];
        this.stores.set(stores);
        if (!stores.some(s => s.id === this.selectedStoreId)) {
          this.selectedStoreId = stores[0].id;
        }
      },
      error: () => this.stores.set([{ id: 1, name: 'Main Store' }])
    });
  }

  loadTrackedProducts(): void {
    this.api.get<TrackedProduct[]>('/api/products/inventory-catalog').subscribe({
      next: (res) => {
        this.trackedProducts.set(res || []);
        if (!this.stockForm.productId && res?.length) {
          this.stockForm.productId = res[0].id;
        }
      }
    });
  }

  onStoreChange(storeId: number): void {
    this.selectedStoreId = Number(storeId) || 1;
    this.load();
    this.loadCounts();
  }

  load(): void {
    this.api.get<StockRow[]>(`/api/inventory/stocks?storeId=${this.selectedStoreId}`).subscribe({
      next: (res) => this.stocks.set(res || []),
      error: (err) => this.toast.error(err.error?.message || 'Failed to load stock')
    });
    this.api.get<{ totalValue: number; items: StockRow[]; valuedAt?: string }>(
      `/api/inventory/valuation?storeId=${this.selectedStoreId}`
    ).subscribe({
      next: (res) => this.valuation.set(res || { totalValue: 0, items: [] }),
      error: () => this.valuation.set({ totalValue: 0, items: [] })
    });
    this.api.get<MovementRow[]>(`/api/inventory/movements?storeId=${this.selectedStoreId}`).subscribe({
      next: (res) => this.movements.set(res || []),
      error: () => this.movements.set([])
    });
  }

  loadCounts(): void {
    this.api.get<CountEntryRow[]>(
      `/api/inventory/counts?date=${this.countDate}&storeId=${this.selectedStoreId}`
    ).subscribe({
      next: (res) => this.countEntries.set(res || []),
      error: () => this.countEntries.set([])
    });
  }

  saveStockAction(): void {
    const payload = { ...this.stockForm, storeId: this.selectedStoreId, quantity: Number(this.stockForm.quantity) };
    const request$ = this.stockAction() === 'STOCK_IN'
      ? this.api.post<StockRow>('/api/inventory/stocks/in', payload)
      : this.api.post<StockRow>('/api/inventory/stocks/adjust', payload);
    request$.subscribe({
      next: () => {
        this.toast.success(this.stockAction() === 'STOCK_IN' ? 'Stock received' : 'Stock adjusted');
        this.load();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to save stock action')
    });
  }

  createSnapshot(): void {
    this.api.post(`/api/inventory/snapshots?date=${this.countDate}&storeId=${this.selectedStoreId}`, {}).subscribe({
      next: () => {
        this.toast.success(`Count snapshot created for ${this.selectedStoreName()}`);
        this.loadCounts();
        this.tab.set('count');
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to create snapshot')
    });
  }

  recordCount(entry: CountEntryRow): void {
    this.api.post<CountEntryRow>('/api/inventory/counts/entry', {
      snapshotDate: this.countDate,
      storeId: this.selectedStoreId,
      snapshotId: entry.snapshotId,
      countedQuantity: Number(entry.countedQuantity ?? 0),
      notes: 'Cycle count'
    }).subscribe({
      next: () => {
        this.toast.success('Count saved');
        this.loadCounts();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to save count')
    });
  }

  postCounts(): void {
    this.lastPostResult.set(null);
    this.api.post<{ itemsPosted: number; variancesApplied: number }>(
      '/api/inventory/counts/post',
      { snapshotDate: this.countDate, storeId: this.selectedStoreId }
    ).subscribe({
      next: (res) => {
        this.lastPostResult.set(res);
        this.toast.success(`Posted ${res?.itemsPosted ?? 0} items, ${res?.variancesApplied ?? 0} variances applied`);
        this.load();
        this.loadCounts();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to post count')
    });
  }

  isLowStock(stock: StockRow): boolean {
    return Number(stock.quantity ?? 0) <= Number(stock.lowStockThreshold ?? 0);
  }

  clearMovFilter(): void {
    this.movFilter = { type: '', productId: null };
  }

  exportStockCsv(): void {
    const rows = this.displayedStocks();
    const header = 'Product,SKU,Store,Qty,Threshold,Unit';
    const lines = rows.map(s =>
      [s.productNameEn, s.productCode ?? '', s.storeName ?? `Store #${s.storeId}`, s.quantity, s.lowStockThreshold ?? '', s.stockUnitCode].join(',')
    );
    this.downloadCsv(`stock-${this.selectedStoreId}-${this.countDate}.csv`, [header, ...lines].join('\n'));
  }

  exportMovementCsv(): void {
    const rows = this.filteredMovements();
    const header = 'Date,Product,Store,Type,Qty,Reason,Posted By';
    const lines = rows.map(m =>
      [m.createdAt ?? '', m.productNameEn, m.storeName ?? `Store #${m.storeId}`, m.movementType, m.quantity, m.reason ?? '', m.createdBy ?? ''].join(',')
    );
    this.downloadCsv(`movements-${this.selectedStoreId}-${this.countDate}.csv`, [header, ...lines].join('\n'));
  }

  private downloadCsv(filename: string, content: string): void {
    const blob = new Blob([content], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
