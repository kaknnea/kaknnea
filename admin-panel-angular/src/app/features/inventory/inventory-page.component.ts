import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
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
interface TrackedProduct { id: number; nameEn: string; nameKm?: string | null; stockUnitCode?: string; }

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, DecimalPipe, DatePipe, IconComponent, RouterLink],
  template: `
    <div class="pos-page">
      <div class="pos-section">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="inventory" size="1.2rem" ariaHidden="true"></app-icon> {{ t('inventory.hero.label') }}</div>
            <div class="pos-heading">{{ t('inventory.heading') }}</div>
            <div class="pos-subtitle">{{ t('inventory.subtitle') }}</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select class="pos-input !min-h-0 w-auto px-3 py-2" [(ngModel)]="selectedStoreId" (ngModelChange)="onStoreChange($event)">
              <option *ngFor="let store of stores()" [ngValue]="store.id">{{ store.name }}</option>
            </select>
            <button class="pos-secondary-button" (click)="load()"><app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> {{ t('inventory.toolbar.refresh') }}</button>
            <button class="pos-button" (click)="createSnapshot()"><app-icon name="inventory" size="1rem" ariaHidden="true"></app-icon> {{ t('inventory.toolbar.start_count') }}</button>
          </div>
        </div>
        <div class="workspace-switch mt-4">
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'stock'" (click)="tab.set('stock')">{{ t('inventory.tabs.stock') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'count'" (click)="tab.set('count')">{{ t('inventory.tabs.count') }}</button>
          <button class="workspace-switch-button" [class.workspace-switch-button-active]="tab() === 'movements'" (click)="tab.set('movements')">
            {{ t('inventory.tabs.movements') }}
          </button>
        </div>
      </div>

      <div class="grid gap-4 md:grid-cols-4">
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('inventory.stats.tracked_items') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ stocks().length }}</div>
          <div class="text-xs text-slate-400">{{ selectedStoreName() }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('inventory.stats.inventory_value') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ currencySymbol() }} {{ valuation().totalValue | number:'1.2-2' }}</div>
          <div class="text-xs text-slate-400">{{ t('inventory.stats.inventory_value_hint') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('inventory.stats.low_stock_items') }}</div>
          <div class="text-2xl font-semibold text-amber-700">{{ lowStockCount() }}</div>
          <div class="text-xs text-slate-400">{{ t('inventory.stats.low_stock_items_hint') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('inventory.stats.movement_rows') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ filteredMovements().length }}</div>
          <div class="text-xs text-slate-400">{{ t('inventory.stats.movement_rows_hint') }}</div>
        </div>
      </div>

      <!-- Stock Levels Tab -->
      <div *ngIf="tab() === 'stock'" class="grid gap-4 xl:grid-cols-[0.95fr_1.35fr]">
        <div class="pos-section">
          <div class="section-head">
            <div>
              <div class="pos-label">{{ t('inventory.stock_action.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('inventory.stock_action.title') }}</div>
            </div>
          </div>
          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">{{ t('inventory.stock_action.type') }}</label>
              <div class="workspace-switch">
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="stockAction() === 'STOCK_IN'" (click)="stockAction.set('STOCK_IN')">{{ t('inventory.movement_type.STOCK_IN') }}</button>
                <button class="workspace-switch-button" [class.workspace-switch-button-active]="stockAction() === 'ADJUSTMENT'" (click)="stockAction.set('ADJUSTMENT')">{{ t('inventory.movement_type.ADJUSTMENT') }}</button>
              </div>
            </div>
            <div>
              <label class="pos-label">{{ t('inventory.stock_action.product') }}</label>
              <select class="pos-input" [(ngModel)]="stockForm.productId">
                <option *ngFor="let product of trackedProducts()" [ngValue]="product.id">{{ trackedProductLabel(product) }} • {{ product.stockUnitCode || t('inventory.common.each') }}</option>
              </select>
            </div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('inventory.common.quantity') }}</label>
                <input class="pos-input" type="number" [(ngModel)]="stockForm.quantity" />
              </div>
              <div>
                <label class="pos-label">{{ t('inventory.common.reason') }}</label>
                <input class="pos-input" [(ngModel)]="stockForm.reason" />
              </div>
            </div>
            <button class="pos-button" (click)="saveStockAction()">
              {{ stockAction() === 'STOCK_IN' ? t('inventory.stock_action.post_stock_in') : t('inventory.stock_action.post_adjustment') }}
            </button>
            <div class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {{ t('inventory.stock_action.help') }}
            </div>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('inventory.stock_levels.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedStoreName() }}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label class="inline-flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" [(ngModel)]="showLowStockOnly" />
                {{ t('inventory.stock_levels.low_stock_only') }}
              </label>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="exportStockCsv()">{{ t('inventory.common.export_csv') }}</button>
              <a class="pos-secondary-button min-h-0 px-3 py-2" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PO' }">{{ t('inventory.stock_levels.replenish') }}</a>
            </div>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.product') }}</th>
                  <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.sku') }}</th>
                  <th class="pb-2 pr-3 text-right font-medium">{{ t('inventory.table.qty') }}</th>
                  <th class="pb-2 pr-3 text-right font-medium">{{ t('inventory.table.threshold') }}</th>
                  <th class="pb-2 font-medium">{{ t('inventory.table.updated') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let stock of displayedStocks()" class="border-b border-slate-100 last:border-0">
                  <td class="py-2 pr-3">
                    <div class="font-medium text-slate-900">{{ stockDisplayName(stock) }}</div>
                    <div *ngIf="stockSecondaryName(stock)" class="text-xs text-slate-400">{{ stockSecondaryName(stock) }}</div>
                    <div class="text-xs text-slate-400">{{ stock.storeName || storeLabel(stock.storeId) }}</div>
                  </td>
                  <td class="py-2 pr-3 text-xs text-slate-500">{{ stock.productCode || '—' }}</td>
                  <td class="py-2 pr-3 text-right">
                    <span class="font-semibold" [class.text-amber-700]="isLowStock(stock)" [class.text-slate-900]="!isLowStock(stock)">
                      {{ stock.quantity | number:'1.0-2' }}
                    </span>
                    <span class="ml-1 text-xs text-slate-400">{{ stock.stockUnitCode || t('inventory.common.each') }}</span>
                  </td>
                  <td class="py-2 pr-3 text-right text-xs text-slate-500">{{ stock.lowStockThreshold ?? '—' }}</td>
                  <td class="py-2 text-xs text-slate-400">{{ stock.updatedAt | date:'MMM d, HH:mm' }}</td>
                </tr>
                <tr *ngIf="displayedStocks().length === 0">
                  <td colspan="5" class="py-4 text-center text-sm text-slate-400">{{ t('inventory.stock_levels.empty') }}</td>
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
              <div class="pos-label">{{ t('inventory.count.label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('inventory.count.title') }}</div>
            </div>
            <input class="pos-input !min-h-0 w-auto px-3 py-2" type="date" [(ngModel)]="countDate" (change)="loadCounts()" />
          </div>
          <div class="mt-4 grid gap-3">
            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              {{ t('inventory.count.help') }}
            </div>
            <button class="pos-button" (click)="createSnapshot()">{{ t('inventory.count.start_snapshot') }}</button>
            <button class="pos-secondary-button" (click)="loadCounts()">{{ t('inventory.count.reload_entries') }}</button>
            <a class="pos-secondary-button" [routerLink]="['/transfers']">{{ t('inventory.count.review_transfers') }}</a>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('inventory.count.entries') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedStoreName() }} • {{ countDate }}</div>
            </div>
            <div class="pos-tag">{{ countEntries().length }} {{ t('inventory.common.rows') }}</div>
          </div>
          <div *ngIf="countEntries().length === 0" class="mt-4 text-sm text-slate-400">{{ t('inventory.count.empty') }}</div>
          <div class="mt-4" *ngIf="countEntries().length > 0">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.product') }}</th>
                  <th class="pb-2 pr-3 text-right font-medium">{{ t('inventory.count.expected') }}</th>
                  <th class="pb-2 pr-3 text-right font-medium">{{ t('inventory.count.counted') }}</th>
                  <th class="pb-2 pr-3 text-right font-medium">{{ t('inventory.count.variance') }}</th>
                  <th class="pb-2 font-medium">{{ t('inventory.table.action') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let entry of countEntries()" class="border-b border-slate-100 last:border-0">
                  <td class="py-2 pr-3">
                    <div class="font-medium text-slate-900">{{ countEntryDisplayName(entry) }}</div>
                    <div *ngIf="countEntrySecondaryName(entry)" class="text-xs text-slate-400">{{ countEntrySecondaryName(entry) }}</div>
                  </td>
                  <td class="py-2 pr-3 text-right text-slate-600">{{ entry.expectedQuantity }}</td>
                  <td class="py-2 pr-3">
                    <input class="pos-input !min-h-0 w-24 px-2 py-1 text-right" type="number" [ngModel]="entry.countedQuantity" (ngModelChange)="entry.countedQuantity = $event" />
                  </td>
                  <td class="py-2 pr-3 text-right text-xs" [class.text-amber-700]="(entry.varianceQuantity ?? 0) !== 0" [class.text-slate-400]="(entry.varianceQuantity ?? 0) === 0">
                    {{ entry.varianceQuantity ?? '—' }}
                  </td>
                  <td class="py-2">
                    <button class="pos-secondary-button min-h-0 px-3 py-1 text-xs" (click)="recordCount(entry)">{{ t('common.save') }}</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="mt-4 flex items-center gap-3">
              <button class="pos-button" (click)="postCounts()">{{ t('inventory.count.post_variances') }}</button>
              <div *ngIf="lastPostResult()" class="text-sm text-slate-600">
                {{ t('inventory.count.post_result').replace('{items}', String(lastPostResult()!.itemsPosted)).replace('{variances}', String(lastPostResult()!.variancesApplied)) }}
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
              <div class="pos-label">{{ t('inventory.movements.filters_label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ t('inventory.movements.title') }}</div>
            </div>
          </div>
          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">{{ t('inventory.movements.type') }}</label>
              <select class="pos-input" [(ngModel)]="movFilter.type">
                <option value="">{{ t('inventory.movements.all_types') }}</option>
                <option value="GRN">{{ t('inventory.movement_type.GRN') }}</option>
                <option value="SALE">{{ t('inventory.movement_type.SALE') }}</option>
                <option value="RETURN">{{ t('inventory.movement_type.RETURN') }}</option>
                <option value="PURCHASE_RETURN">{{ t('inventory.movement_type.PURCHASE_RETURN') }}</option>
                <option value="ADJUSTMENT">{{ t('inventory.movement_type.ADJUSTMENT') }}</option>
                <option value="STOCK_IN">{{ t('inventory.movement_type.STOCK_IN') }}</option>
                <option value="TRANSFER_OUT">{{ t('inventory.movement_type.TRANSFER_OUT') }}</option>
                <option value="TRANSFER_IN">{{ t('inventory.movement_type.TRANSFER_IN') }}</option>
                <option value="COUNT">{{ t('inventory.movement_type.COUNT') }}</option>
                <option value="PRODUCTION_IN">{{ t('inventory.movement_type.PRODUCTION_IN') }}</option>
                <option value="PRODUCTION_OUT">{{ t('inventory.movement_type.PRODUCTION_OUT') }}</option>
                <option value="WASTE">{{ t('inventory.movement_type.WASTE') }}</option>
              </select>
            </div>
            <div>
              <label class="pos-label">{{ t('inventory.table.product') }}</label>
              <select class="pos-input" [(ngModel)]="movFilter.productId">
                <option [ngValue]="null">{{ t('inventory.movements.all_products') }}</option>
                <option *ngFor="let product of trackedProducts()" [ngValue]="product.id">{{ trackedProductLabel(product) }}</option>
              </select>
            </div>
            <button class="pos-secondary-button" (click)="clearMovFilter()">{{ t('inventory.movements.clear_filters') }}</button>
            <button class="pos-secondary-button" (click)="exportMovementCsv()">{{ t('inventory.common.export_csv') }}</button>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('inventory.movements.history_label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ selectedStoreName() }}</div>
            </div>
            <div class="pos-tag">{{ filteredMovements().length }} {{ t('inventory.common.rows') }}</div>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.product') }}</th>
                  <th class="pb-2 pr-3 font-medium">{{ t('inventory.movements.type') }}</th>
                  <th class="pb-2 pr-3 text-right font-medium">{{ t('inventory.table.qty') }}</th>
                  <th class="pb-2 pr-3 font-medium">{{ t('inventory.movements.reason_by') }}</th>
                  <th class="pb-2 font-medium">{{ t('inventory.table.date') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let movement of filteredMovements()" class="border-b border-slate-100 last:border-0">
                  <td class="py-2 pr-3">
                    <div class="font-medium text-slate-900">{{ movementDisplayName(movement) }}</div>
                    <div *ngIf="movementSecondaryName(movement)" class="text-xs text-slate-400">{{ movementSecondaryName(movement) }}</div>
                    <div class="text-xs text-slate-400">{{ movement.storeName || storeLabel(movement.storeId) }}</div>
                  </td>
                  <td class="py-2 pr-3">
                    <span class="rounded-full px-2 py-0.5 text-xs font-medium"
                      [class.bg-green-100]="movement.quantity > 0"
                      [class.text-green-800]="movement.quantity > 0"
                      [class.bg-red-100]="movement.quantity < 0"
                      [class.text-red-800]="movement.quantity < 0"
                      [class.bg-slate-100]="movement.quantity === 0"
                      [class.text-slate-600]="movement.quantity === 0">
                      {{ movementTypeLabel(movement.movementType) }}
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
                  <td colspan="5" class="py-4 text-center text-sm text-slate-400">{{ t('inventory.movements.empty') }}</td>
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
  private i18n = inject(I18nService);
  readonly currencySymbol = this.currency.symbol;

  tab = signal<InventoryWorkspaceTab>('stock');
  stockAction = signal<'STOCK_IN' | 'ADJUSTMENT'>('STOCK_IN');
  stocks = signal<StockRow[]>([]);
  trackedProducts = signal<TrackedProduct[]>([]);
  countEntries = signal<CountEntryRow[]>([]);
  valuation = signal<{ totalValue: number; items: StockRow[]; valuedAt?: string }>({ totalValue: 0, items: [] });
  movements = signal<MovementRow[]>([]);
  stores = signal<StoreOption[]>([{ id: 1, name: this.t('inventory.store.main') }]);
  lastPostResult = signal<{ itemsPosted: number; variancesApplied: number } | null>(null);

  selectedStoreId = 1;
  countDate = new Date().toISOString().slice(0, 10);
  stockForm: { productId: number | null; quantity: number; reason: string } = {
    productId: null,
    quantity: 1,
    reason: ''
  };
  movFilter: { type: string; productId: number | null } = { type: '', productId: null };
  showLowStockOnly = false;

  selectedStoreName = computed(() =>
    this.stores().find(s => s.id === this.selectedStoreId)?.name ?? this.storeLabel(this.selectedStoreId)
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
        const stores = res?.length ? res : [{ id: 1, name: this.t('inventory.store.main') }];
        this.stores.set(stores);
        if (!stores.some(s => s.id === this.selectedStoreId)) {
          this.selectedStoreId = stores[0].id;
        }
      },
      error: () => this.stores.set([{ id: 1, name: this.t('inventory.store.main') }])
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
      error: (err) => this.toast.error(err.error?.message || this.t('inventory.toast.load_stock_failed'))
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
        this.toast.success(this.stockAction() === 'STOCK_IN' ? this.t('inventory.toast.stock_received') : this.t('inventory.toast.stock_adjusted'));
        this.load();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('inventory.toast.save_stock_action_failed'))
    });
  }

  createSnapshot(): void {
    this.api.post(`/api/inventory/snapshots?date=${this.countDate}&storeId=${this.selectedStoreId}`, {}).subscribe({
      next: () => {
        this.toast.success(this.t('inventory.toast.snapshot_created').replace('{store}', this.selectedStoreName()));
        this.loadCounts();
        this.tab.set('count');
      },
      error: (err) => this.toast.error(err.error?.message || this.t('inventory.toast.snapshot_failed'))
    });
  }

  recordCount(entry: CountEntryRow): void {
    this.api.post<CountEntryRow>('/api/inventory/counts/entry', {
      snapshotDate: this.countDate,
      storeId: this.selectedStoreId,
      snapshotId: entry.snapshotId,
      countedQuantity: Number(entry.countedQuantity ?? 0),
      notes: this.t('inventory.count.cycle_note')
    }).subscribe({
      next: () => {
        this.toast.success(this.t('inventory.toast.count_saved'));
        this.loadCounts();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('inventory.toast.count_save_failed'))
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
        this.toast.success(this.t('inventory.toast.count_posted')
          .replace('{items}', String(res?.itemsPosted ?? 0))
          .replace('{variances}', String(res?.variancesApplied ?? 0)));
        this.load();
        this.loadCounts();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('inventory.toast.count_post_failed'))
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
    const header = [
      this.t('inventory.table.product'),
      this.t('inventory.table.sku'),
      this.t('inventory.table.store'),
      this.t('inventory.table.qty'),
      this.t('inventory.table.threshold'),
      this.t('inventory.table.unit')
    ].join(',');
    const lines = rows.map(s =>
      [this.stockDisplayName(s), s.productCode ?? '', s.storeName ?? this.storeLabel(s.storeId), s.quantity, s.lowStockThreshold ?? '', s.stockUnitCode].join(',')
    );
    this.downloadCsv(`stock-${this.selectedStoreId}-${this.countDate}.csv`, [header, ...lines].join('\n'));
  }

  exportMovementCsv(): void {
    const rows = this.filteredMovements();
    const header = [
      this.t('inventory.table.date'),
      this.t('inventory.table.product'),
      this.t('inventory.table.store'),
      this.t('inventory.movements.type'),
      this.t('inventory.table.qty'),
      this.t('inventory.common.reason'),
      this.t('inventory.movements.posted_by')
    ].join(',');
    const lines = rows.map(m =>
      [m.createdAt ?? '', this.movementDisplayName(m), m.storeName ?? this.storeLabel(m.storeId), this.movementTypeLabel(m.movementType), m.quantity, m.reason ?? '', m.createdBy ?? ''].join(',')
    );
    this.downloadCsv(`movements-${this.selectedStoreId}-${this.countDate}.csv`, [header, ...lines].join('\n'));
  }

  movementTypeLabel(type: string): string {
    return this.t(`inventory.movement_type.${type}`, type);
  }

  storeLabel(storeId: number | null | undefined): string {
    return this.t('inventory.store.label').replace('{id}', String(storeId ?? ''));
  }

  productLabel(productId: number | null | undefined): string {
    return this.t('inventory.product.label').replace('{id}', String(productId ?? ''));
  }

  trackedProductLabel(product: TrackedProduct | null | undefined): string {
    if (!product) return this.productLabel(null);
    const lang = this.i18n.lang();
    return lang === 'km'
      ? (product.nameKm || product.nameEn || this.productLabel(product.id))
      : (product.nameEn || product.nameKm || this.productLabel(product.id));
  }

  stockDisplayName(stock: StockRow | null | undefined): string {
    if (!stock) return this.productLabel(null);
    const lang = this.i18n.lang();
    return lang === 'km'
      ? (stock.productNameKm || stock.productNameEn || this.productLabel(stock.productId))
      : (stock.productNameEn || stock.productNameKm || this.productLabel(stock.productId));
  }

  stockSecondaryName(stock: StockRow | null | undefined): string {
    if (!stock) return '';
    const lang = this.i18n.lang();
    const secondary = lang === 'km' ? stock.productNameEn : stock.productNameKm;
    return secondary && secondary !== this.stockDisplayName(stock) ? secondary : '';
  }

  countEntryDisplayName(entry: CountEntryRow | null | undefined): string {
    if (!entry) return this.productLabel(null);
    const lang = this.i18n.lang();
    return lang === 'km'
      ? (entry.productNameKm || entry.productNameEn || this.productLabel(entry.productId))
      : (entry.productNameEn || entry.productNameKm || this.productLabel(entry.productId));
  }

  countEntrySecondaryName(entry: CountEntryRow | null | undefined): string {
    if (!entry) return '';
    const lang = this.i18n.lang();
    const secondary = lang === 'km' ? entry.productNameEn : entry.productNameKm;
    return secondary && secondary !== this.countEntryDisplayName(entry) ? secondary : '';
  }

  movementDisplayName(movement: MovementRow | null | undefined): string {
    if (!movement) return this.productLabel(null);
    const tracked = this.trackedProducts().find(product => product.id === movement.productId);
    if (tracked) return this.trackedProductLabel(tracked);
    return movement.productNameEn || this.productLabel(movement.productId);
  }

  movementSecondaryName(movement: MovementRow | null | undefined): string {
    if (!movement) return '';
    const tracked = this.trackedProducts().find(product => product.id === movement.productId);
    if (!tracked) return '';
    const lang = this.i18n.lang();
    const primary = this.movementDisplayName(movement);
    const secondary = lang === 'km' ? tracked.nameEn : tracked.nameKm;
    return secondary && secondary !== primary ? secondary : '';
  }

  t(key: string, fallback?: string): string {
    const value = this.i18n.t(key);
    return value === key && fallback ? fallback : value;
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
