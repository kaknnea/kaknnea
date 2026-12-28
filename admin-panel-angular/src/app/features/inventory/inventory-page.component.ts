import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type InventoryWorkspaceTab = 'stock' | 'count' | 'movements';
type InventoryPageMode =
  | 'dashboard'
  | 'stock'
  | 'adjustments'
  | 'adjustment-entry'
  | 'count'
  | 'history';
type StockActionType = 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT';
type InventoryStockStatusFilter = 'ALL' | 'LOW' | 'OUT';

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
  /** System quantity when the count was started (the snapshot). */
  expectedQuantity: number;
  /** System quantity at the moment the physical count was submitted; null until counted. */
  expectedAtCount?: number | null;
  countedQuantity: number | null;
  countedAt?: string | null;
  countedBy?: string | null;
  /** counted - expectedAtCount; fixed when the count is submitted. */
  varianceQuantity: number | null;
  /** The correction added to stock when posted; null until posted. */
  appliedVariance?: number | null;
  postedAt?: string | null;
  postedBy?: string | null;
  countStatus: string | null;
  notes: string | null;
}

interface StoreOption {
  id: number;
  name: string;
}
interface TrackedProduct {
  id: number;
  nameEn: string;
  nameKm?: string | null;
  stockUnitCode?: string;
}
interface AdjustmentLine {
  productId: number | null;
  newQuantity: number;
  changeQuantity: number;
}

@Component({
  selector: 'app-inventory-page',
  imports: [FormsModule, DecimalPipe, DatePipe, IconComponent, RouterLink],
  template: `
    <div class="pos-page inventory-dashboard-page">
      <div class="inventory-topbar">
        <div>
          <div class="inventory-page-title">{{ pageTitle() }}</div>
          <div class="inventory-page-subtitle">{{ pageSubtitle() }}</div>
        </div>
        <div class="inventory-top-actions">
          @if (page() !== 'dashboard') {
            <a class="inventory-btn inventory-btn-secondary" routerLink="/inventory">
              <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
              Dashboard
            </a>
          }
          @if (page() === 'adjustment-entry') {
            <a
              class="inventory-btn inventory-btn-secondary"
              routerLink="/inventory/stock-adjustments"
            >
              <app-icon name="list" size="1rem" ariaHidden="true"></app-icon>
              Adjustment List
            </a>
          }
          @if (page() === 'adjustments') {
            <a
              class="inventory-btn inventory-btn-primary"
              routerLink="/inventory/stock-adjustments/new"
            >
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              New Adjustment
            </a>
          }
          @if (page() !== 'adjustments' && page() !== 'adjustment-entry') {
            <a class="inventory-btn inventory-btn-primary" routerLink="/products/new">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              {{ t('products.btn.new_product') }}
            </a>
          }
          <button class="inventory-btn inventory-btn-success" (click)="exportStockCsv()">
            <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            {{ t('inventory.common.export_csv') }}
          </button>
          <button class="inventory-btn inventory-btn-warning" (click)="printDashboard()">
            <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
            Print
          </button>
        </div>
      </div>

      @if (page() === 'dashboard') {
        <section class="inventory-filter-section">
          <div class="inventory-filter-item">
            <label>Date Range</label>
            <select [(ngModel)]="dateRange">
              <option value="TODAY">Today</option>
              <option value="THIS_WEEK">This Week</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="THIS_YEAR">This Year</option>
            </select>
          </div>
          <div class="inventory-filter-item">
            <label>Warehouse</label>
            <select [(ngModel)]="selectedStoreId" (ngModelChange)="onStoreChange($event)">
              @for (store of stores(); track store) {
                <option [ngValue]="store.id">{{ store.name }}</option>
              }
            </select>
          </div>
          <div class="inventory-filter-item">
            <label>Status</label>
            <select [(ngModel)]="stockStatusFilter">
              <option value="ALL">All Stock</option>
              <option value="LOW">Low Stock</option>
              <option value="OUT">Out of Stock</option>
            </select>
          </div>
          <div class="inventory-filter-item">
            <label>Search Product</label>
            <input type="text" placeholder="Search product..." [(ngModel)]="inventorySearch" />
          </div>
          <div class="inventory-filter-buttons">
            <button class="inventory-btn inventory-btn-primary" (click)="load()">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              Filter
            </button>
            <button class="inventory-btn inventory-btn-secondary" (click)="resetDashboardFilters()">
              Reset
            </button>
          </div>
        </section>
        <section class="inventory-qb-summary-card">
          <div class="inventory-qb-summary">
            <div class="inventory-qb-metric">
              <strong>{{ stocks().length }}</strong>
              <span>Total Products</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ activeStockCount() }}</strong>
              <span>Active</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ lowStockCount() }}</strong>
              <span>Low Stock</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ currencySymbol() }} {{ valuation().totalValue | number: '1.0-0' }}</strong>
              <span>Est. Stock Value</span>
            </div>
          </div>
          <div class="inventory-qb-bar">
            <span class="inventory-qb-bar-blue"></span>
            <span class="inventory-qb-bar-green"></span>
            <span class="inventory-qb-bar-orange"></span>
            <span class="inventory-qb-bar-gray"></span>
          </div>
        </section>
        <section class="inventory-chart-grid">
          <div class="inventory-card">
            <div class="inventory-card-title">Stock In vs Stock Out</div>
            <div class="inventory-chart-panel">
              <div class="inventory-flow-row">
                <span>Stock In</span>
                <div class="inventory-flow-track">
                  <div
                    class="inventory-flow-fill stock-in-fill"
                    [style.width.%]="stockInShare()"
                  ></div>
                </div>
                <strong>{{ stockInTotal() | number: '1.0-0' }}</strong>
              </div>
              <div class="inventory-flow-row">
                <span>Stock Out</span>
                <div class="inventory-flow-track">
                  <div
                    class="inventory-flow-fill stock-out-fill"
                    [style.width.%]="stockOutShare()"
                  ></div>
                </div>
                <strong>{{ stockOutTotal() | number: '1.0-0' }}</strong>
              </div>
              <div class="inventory-chart-note">
                Based on loaded movement history for {{ selectedStoreName() }}.
              </div>
            </div>
          </div>
          <div class="inventory-card">
            <div class="inventory-card-title">Warehouse Summary</div>
            <table class="inventory-table">
              <thead>
                <tr>
                  <th>Warehouse</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                @for (row of warehouseSummary(); track row) {
                  <tr>
                    <td>{{ row.name }}</td>
                    <td>{{ row.value }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
        <section class="inventory-table-grid">
          <div class="inventory-card">
            <div class="inventory-card-title">Low Stock Alerts</div>
            <table class="inventory-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (stock of lowStockRows(); track stock) {
                  <tr>
                    <td>{{ stockDisplayName(stock) }}</td>
                    <td>
                      {{ stock.quantity | number: '1.0-2' }}
                      {{ stock.stockUnitCode || t('inventory.common.each') }}
                    </td>
                    <td>
                      <span
                        class="inventory-badge"
                        [class.badge-out]="isOutOfStock(stock)"
                        [class.badge-low]="!isOutOfStock(stock)"
                        >{{ isOutOfStock(stock) ? 'Out' : 'Low' }}</span
                      >
                    </td>
                  </tr>
                }
                @if (lowStockRows().length === 0) {
                  <tr>
                    <td colspan="3" class="inventory-empty">No low stock alerts.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="inventory-card">
            <div class="inventory-card-title">Count Variance Alerts</div>
            <table class="inventory-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Variance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (entry of varianceRows(); track entry) {
                  <tr>
                    <td>{{ countEntryDisplayName(entry) }}</td>
                    <td>{{ entry.varianceQuantity ?? 0 }}</td>
                    <td><span class="inventory-badge badge-expiry">Review</span></td>
                  </tr>
                }
                @if (varianceRows().length === 0) {
                  <tr>
                    <td colspan="3" class="inventory-empty">
                      No count variances for selected date.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
        <section class="inventory-card">
          <div class="inventory-card-title">Recent Stock Movements</div>
          <ul class="inventory-movement-list">
            @for (movement of recentMovements(); track movement) {
              <li>
                <div class="inventory-movement-left">
                  <div
                    class="inventory-movement-icon"
                    [class.movement-out-icon]="movement.quantity < 0"
                  >
                    <app-icon name="trending_up" size="1.15rem" ariaHidden="true"></app-icon>
                  </div>
                  <div>
                    <strong>{{ movementDisplayName(movement) }}</strong>
                    <small
                      >{{ movementTypeLabel(movement.movementType) }} •
                      {{ movement.createdAt | date: 'MMM d, HH:mm' }}</small
                    >
                  </div>
                </div>
                <div
                  [class.stock-in]="movement.quantity > 0"
                  [class.stock-out]="movement.quantity < 0"
                >
                  {{ movement.quantity > 0 ? '+' : '' }}{{ movement.quantity | number: '1.0-2' }}
                </div>
              </li>
            }
            @if (recentMovements().length === 0) {
              <li class="inventory-empty">No recent movements.</li>
            }
          </ul>
        </section>
        <section class="inventory-card inventory-workspace-card">
          <div class="workspace-switch">
            <a class="workspace-switch-button" routerLink="/inventory/stock-levels">Stock Levels</a>
            <a class="workspace-switch-button" routerLink="/inventory/stock-adjustments"
              >Stock Adjustments</a
            >
            <a class="workspace-switch-button" routerLink="/inventory/count">Inventory Count</a>
            <a class="workspace-switch-button" routerLink="/inventory/history">Inventory History</a>
          </div>
        </section>
      }

      @if (page() === 'adjustments') {
        <section class="inventory-qb-summary-card">
          <div class="inventory-qb-summary">
            <div class="inventory-qb-metric">
              <strong>{{ adjustmentMovements().length }}</strong>
              <span>adjustments</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ adjustmentIncreaseTotal() | number: '1.0-2' }}</strong>
              <span>quantity increased</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ adjustmentDecreaseTotal() | number: '1.0-2' }}</strong>
              <span>quantity decreased</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ selectedStoreName() }}</strong>
              <span>warehouse</span>
            </div>
          </div>
          <div class="inventory-qb-bar">
            <span class="inventory-qb-bar-blue"></span>
            <span class="inventory-qb-bar-green"></span>
            <span class="inventory-qb-bar-orange"></span>
            <span class="inventory-qb-bar-gray"></span>
          </div>
        </section>
        <section class="inventory-card">
          <div class="inventory-list-toolbar">
            <div class="inventory-filter-item">
              <label>Warehouse</label>
              <select [(ngModel)]="selectedStoreId" (ngModelChange)="onStoreChange($event)">
                @for (store of stores(); track store) {
                  <option [ngValue]="store.id">{{ store.name }}</option>
                }
              </select>
            </div>
            <div class="inventory-filter-item">
              <label>Product</label>
              <select [(ngModel)]="movFilter.productId">
                <option [ngValue]="null">All products</option>
                @for (product of trackedProducts(); track product) {
                  <option [ngValue]="product.id">{{ trackedProductLabel(product) }}</option>
                }
              </select>
            </div>
            <div class="inventory-filter-buttons">
              <button class="inventory-btn inventory-btn-secondary" (click)="clearMovFilter()">
                Clear
              </button>
              <button class="inventory-btn inventory-btn-success" (click)="exportMovementCsv()">
                <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
                Export CSV
              </button>
            </div>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="inventory-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Reason</th>
                  <th class="text-right">Change</th>
                  <th>Posted by</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                @for (movement of adjustmentMovements(); track movement; let i = $index) {
                  <tr>
                    <td class="font-semibold text-slate-900">
                      {{ adjustmentReferenceLabel(movement, i) }}
                    </td>
                    <td>{{ movement.createdAt | date: 'dd-MM-yyyy, HH:mm' }}</td>
                    <td>
                      <div class="font-semibold text-slate-900">
                        {{ movementDisplayName(movement) }}
                      </div>
                      <div class="text-xs text-slate-400">
                        {{ movement.storeName || storeLabel(movement.storeId) }}
                      </div>
                    </td>
                    <td>{{ movement.reason || 'Inventory adjustment' }}</td>
                    <td class="text-right">
                      <span
                        [class.stock-in]="movement.quantity > 0"
                        [class.stock-out]="movement.quantity < 0"
                      >
                        {{ movement.quantity > 0 ? '+' : ''
                        }}{{ movement.quantity | number: '1.0-2' }}
                      </span>
                    </td>
                    <td>{{ movement.createdBy || 'System' }}</td>
                    <td>
                      <a
                        class="pos-secondary-button min-h-0 px-3 py-1 text-xs"
                        routerLink="/inventory/history"
                        >View history</a
                      >
                    </td>
                  </tr>
                }
                @if (adjustmentMovements().length === 0) {
                  <tr>
                    <td colspan="7" class="inventory-empty">No stock adjustments found.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <!-- Stock Levels / Adjustment Entry -->
      @if (page() === 'stock' || page() === 'adjustment-entry') {
        <div
          class="inventory-stock-workspace"
          [class.inventory-adjustment-entry-layout]="page() === 'adjustment-entry'"
        >
          <div class="pos-section">
            <div class="section-head">
              <div>
                <div class="pos-label">{{ t('inventory.stock_action.label') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{
                    stockAction() === 'ADJUSTMENT'
                      ? 'Inventory Quantity Adjustment'
                      : t('inventory.stock_action.title')
                  }}
                </div>
              </div>
            </div>
            <div class="mt-4 grid gap-3">
              @if (page() === 'stock') {
                <div>
                  <label class="pos-label">{{ t('inventory.stock_action.type') }}</label>
                  <div class="workspace-switch">
                    <button
                      class="workspace-switch-button"
                      [class.workspace-switch-button-active]="stockAction() === 'STOCK_IN'"
                      (click)="stockAction.set('STOCK_IN')"
                    >
                      {{ t('inventory.movement_type.STOCK_IN') }}
                    </button>
                    <button
                      class="workspace-switch-button"
                      [class.workspace-switch-button-active]="stockAction() === 'STOCK_OUT'"
                      (click)="stockAction.set('STOCK_OUT')"
                    >
                      {{ t('inventory.movement_type.STOCK_OUT') }}
                    </button>
                    <a
                      class="workspace-switch-button"
                      routerLink="/inventory/stock-adjustments/new"
                      >{{ t('inventory.movement_type.ADJUSTMENT') }}</a
                    >
                  </div>
                </div>
              }
              @if (page() === 'stock' && stockAction() !== 'ADJUSTMENT') {
                <div>
                  <label class="pos-label">{{ t('inventory.stock_action.product') }}</label>
                  <select class="pos-input" [(ngModel)]="stockForm.productId">
                    @for (product of trackedProducts(); track product) {
                      <option [ngValue]="product.id">
                        {{ trackedProductLabel(product) }} •
                        {{ product.stockUnitCode || t('inventory.common.each') }}
                      </option>
                    }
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
                  {{
                    stockAction() === 'STOCK_IN'
                      ? t('inventory.stock_action.post_stock_in')
                      : t('inventory.stock_action.post_stock_out')
                  }}
                </button>
                <div
                  class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  {{ t('inventory.stock_action.help') }}
                </div>
              } @else {
                <div
                  class="inventory-adjustment-form"
                  [class.inventory-adjustment-document]="page() === 'adjustment-entry'"
                >
                  @if (page() === 'adjustment-entry') {
                    <div class="inventory-adjustment-document-title">
                      <div>
                        <div class="inventory-adjustment-eyebrow">Adjustment details</div>
                        <strong>Inventory Quantity Adjustment</strong>
                      </div>
                      <div class="inventory-adjustment-balance">
                        <span>Rows</span>
                        <strong>{{ validAdjustmentLineCount() }}</strong>
                      </div>
                    </div>
                  }
                  <div class="inventory-adjustment-meta">
                    <div>
                      <label>Adjustment date</label>
                      <input type="date" [(ngModel)]="adjustmentDate" />
                    </div>
                    <div>
                      <label>Reference no.</label>
                      <input type="text" [(ngModel)]="adjustmentReference" placeholder="Auto" />
                    </div>
                    <div>
                      <label>Adjustment account</label>
                      <select [(ngModel)]="adjustmentAccount">
                        <option value="Inventory Shrinkage">Inventory Shrinkage</option>
                        <option value="Opening Quantity">Opening Quantity</option>
                        <option value="Damage / Waste">Damage / Waste</option>
                        <option value="Stock Count Correction">Stock Count Correction</option>
                      </select>
                    </div>
                    <div>
                      <label>Warehouse</label>
                      <select [(ngModel)]="selectedStoreId" (ngModelChange)="onStoreChange($event)">
                        @for (store of stores(); track store) {
                          <option [ngValue]="store.id">{{ store.name }}</option>
                        }
                      </select>
                    </div>
                  </div>
                  <div class="inventory-adjustment-table">
                    <div class="inventory-adjustment-head">
                      <div>#</div>
                      <div>Product</div>
                      <div>Qty on hand</div>
                      <div>New qty</div>
                      <div>Change in qty</div>
                      <div></div>
                    </div>
                    @for (line of adjustmentLines(); track line; let i = $index) {
                      <div class="inventory-adjustment-row">
                        <div class="inventory-row-number">{{ i + 1 }}</div>
                        <div>
                          <select
                            [(ngModel)]="line.productId"
                            (ngModelChange)="onAdjustmentProductChange(i, $event)"
                          >
                            <option [ngValue]="null">Select product</option>
                            @for (product of trackedProducts(); track product) {
                              <option [ngValue]="product.id">
                                {{ trackedProductLabel(product) }} •
                                {{ product.stockUnitCode || t('inventory.common.each') }}
                              </option>
                            }
                          </select>
                        </div>
                        <div class="inventory-adjustment-number">
                          {{ currentQty(line.productId) | number: '1.0-2' }}
                        </div>
                        <div>
                          <input
                            type="number"
                            [ngModel]="line.newQuantity"
                            (ngModelChange)="updateAdjustmentNewQty(i, $event)"
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            [ngModel]="line.changeQuantity"
                            (ngModelChange)="updateAdjustmentChangeQty(i, $event)"
                          />
                        </div>
                        <button
                          type="button"
                          class="inventory-adjustment-delete"
                          (click)="removeAdjustmentLine(i)"
                          title="Remove line"
                        >
                          <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                        </button>
                      </div>
                    }
                  </div>
                  <div class="inventory-adjustment-actions">
                    <button
                      type="button"
                      class="inventory-adjustment-secondary"
                      (click)="addAdjustmentLine()"
                    >
                      Add lines
                    </button>
                    <button
                      type="button"
                      class="inventory-adjustment-secondary"
                      (click)="clearAdjustmentLines()"
                    >
                      Clear all lines
                    </button>
                  </div>
                  <div>
                    <label class="inventory-adjustment-label">Memo</label>
                    <textarea
                      class="inventory-adjustment-memo"
                      [(ngModel)]="adjustmentMemo"
                      placeholder="Reason for this stock correction"
                    ></textarea>
                  </div>
                  <div class="inventory-adjustment-footer">
                    <button
                      type="button"
                      class="inventory-adjustment-secondary"
                      routerLink="/inventory/stock-adjustments"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      class="inventory-adjustment-secondary"
                      (click)="clearAdjustmentForm()"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      class="inventory-adjustment-save"
                      (click)="saveAdjustmentDocument()"
                    >
                      Save and close
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
          @if (page() === 'stock') {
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
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="exportStockCsv()">
                    {{ t('inventory.common.export_csv') }}
                  </button>
                  <a
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    [routerLink]="['/purchases']"
                    [queryParams]="{ tab: 'PO' }"
                    >{{ t('inventory.stock_levels.replenish') }}</a
                  >
                </div>
              </div>
              <div class="mt-4 overflow-x-auto">
                <table class="w-full text-sm">
                  <thead>
                    <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.product') }}</th>
                      <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.sku') }}</th>
                      <th class="pb-2 pr-3 text-right font-medium">
                        {{ t('inventory.table.qty') }}
                      </th>
                      <th class="pb-2 pr-3 text-right font-medium">
                        {{ t('inventory.table.threshold') }}
                      </th>
                      <th class="pb-2 font-medium">{{ t('inventory.table.updated') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (stock of displayedStocks(); track stock) {
                      <tr class="border-b border-slate-100 last:border-0">
                        <td class="py-2 pr-3">
                          <div class="font-medium text-slate-900">
                            {{ stockDisplayName(stock) }}
                          </div>
                          @if (stockSecondaryName(stock)) {
                            <div class="text-xs text-slate-400">
                              {{ stockSecondaryName(stock) }}
                            </div>
                          }
                          <div class="text-xs text-slate-400">
                            {{ stock.storeName || storeLabel(stock.storeId) }}
                          </div>
                        </td>
                        <td class="py-2 pr-3 text-xs text-slate-500">
                          {{ stock.productCode || '—' }}
                        </td>
                        <td class="py-2 pr-3 text-right">
                          <span
                            class="font-semibold"
                            [class.text-amber-700]="isLowStock(stock)"
                            [class.text-slate-900]="!isLowStock(stock)"
                          >
                            {{ stock.quantity | number: '1.0-2' }}
                          </span>
                          <span class="ml-1 text-xs text-slate-400">{{
                            stock.stockUnitCode || t('inventory.common.each')
                          }}</span>
                        </td>
                        <td class="py-2 pr-3 text-right text-xs text-slate-500">
                          {{ stock.lowStockThreshold ?? '—' }}
                        </td>
                        <td class="py-2 text-xs text-slate-400">
                          {{ stock.updatedAt | date: 'MMM d, HH:mm' }}
                        </td>
                      </tr>
                    }
                    @if (displayedStocks().length === 0) {
                      <tr>
                        <td colspan="5" class="py-4 text-center text-sm text-slate-400">
                          {{ t('inventory.stock_levels.empty') }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        </div>
      }

      <!-- Inventory Count Tab -->
      @if (page() === 'count') {
        <div class="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
          <div class="pos-section">
            <div class="section-head">
              <div>
                <div class="pos-label">{{ t('inventory.count.label') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ t('inventory.count.title') }}
                </div>
              </div>
              <input
                class="pos-input !min-h-0 w-auto px-3 py-2"
                type="date"
                [(ngModel)]="countDate"
                (change)="loadCounts()"
              />
            </div>
            <div class="mt-4 grid gap-3">
              <div
                class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
              >
                {{ t('inventory.count.help') }}
              </div>
              <button class="pos-button" (click)="createSnapshot()">
                {{ t('inventory.count.start_snapshot') }}
              </button>
              <button class="pos-secondary-button" (click)="loadCounts()">
                {{ t('inventory.count.reload_entries') }}
              </button>
              <a class="pos-secondary-button" [routerLink]="['/transfers']">{{
                t('inventory.count.review_transfers')
              }}</a>
            </div>
          </div>
          <div class="pos-section">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="pos-label">{{ t('inventory.count.entries') }}</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ selectedStoreName() }} • {{ countDate }}
                </div>
              </div>
              <div class="pos-tag">
                {{ countEntries().length }} {{ t('inventory.common.rows') }}
              </div>
            </div>
            @if (countEntries().length === 0) {
              <div class="mt-4 text-sm text-slate-400">{{ t('inventory.count.empty') }}</div>
            }
            @if (countEntries().length > 0) {
              <div class="mt-4">
                <table class="w-full text-sm">
                  <thead>
                    <tr class="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th class="pb-2 pr-3 font-medium">{{ t('inventory.table.product') }}</th>
                      <th class="pb-2 pr-3 text-right font-medium">
                        {{ t('inventory.count.expected') }}
                      </th>
                      <th class="pb-2 pr-3 text-right font-medium">
                        {{ t('inventory.count.counted') }}
                      </th>
                      <th class="pb-2 pr-3 text-right font-medium">
                        {{ t('inventory.count.variance') }}
                      </th>
                      <th class="pb-2 font-medium">{{ t('inventory.table.action') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (entry of countEntries(); track entry) {
                      <tr class="border-b border-slate-100 last:border-0">
                        <td class="py-2 pr-3">
                          <div class="font-medium text-slate-900">
                            {{ countEntryDisplayName(entry) }}
                          </div>
                          @if (countEntrySecondaryName(entry)) {
                            <div class="text-xs text-slate-400">
                              {{ countEntrySecondaryName(entry) }}
                            </div>
                          }
                        </td>
                        <td
                          class="py-2 pr-3 text-right text-slate-600"
                          [attr.title]="'Snapshot: ' + entry.expectedQuantity"
                        >
                          {{ entry.expectedAtCount ?? entry.expectedQuantity }}
                        </td>
                        <td class="py-2 pr-3">
                          <input
                            class="pos-input !min-h-0 w-24 px-2 py-1 text-right"
                            type="number"
                            [ngModel]="entry.countedQuantity"
                            (ngModelChange)="entry.countedQuantity = $event"
                            [disabled]="entry.countStatus === 'POSTED'"
                          />
                        </td>
                        <td
                          class="py-2 pr-3 text-right text-xs"
                          [class.text-amber-700]="(entry.varianceQuantity ?? 0) !== 0"
                          [class.text-slate-400]="(entry.varianceQuantity ?? 0) === 0"
                        >
                          {{ entry.varianceQuantity ?? '—' }}
                        </td>
                        <td class="py-2">
                          <button
                            class="pos-secondary-button min-h-0 px-3 py-1 text-xs"
                            (click)="recordCount(entry)"
                            [disabled]="entry.countStatus === 'POSTED'"
                          >
                            {{ t('common.save') }}
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
                <div class="mt-4 flex items-center gap-3">
                  <button class="pos-button" (click)="postCounts()">
                    {{ t('inventory.count.post_variances') }}
                  </button>
                  @if (lastPostResult()) {
                    <div class="text-sm text-slate-600">
                      {{
                        t('inventory.count.post_result')
                          .replace('{items}', String(lastPostResult()!.itemsPosted))
                          .replace('{variances}', String(lastPostResult()!.variancesApplied))
                      }}
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Inventory History -->
      @if (page() === 'history') {
        <section class="inventory-qb-summary-card inventory-history-summary">
          <div class="inventory-qb-summary">
            <div class="inventory-qb-metric">
              <strong>{{ filteredMovements().length }}</strong>
              <span>movements</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ historyStockInTotal() | number: '1.0-2' }}</strong>
              <span>quantity in</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ historyStockOutTotal() | number: '1.0-2' }}</strong>
              <span>quantity out</span>
            </div>
            <div class="inventory-qb-metric">
              <strong>{{ selectedStoreName() }}</strong>
              <span>warehouse</span>
            </div>
          </div>
          <div class="inventory-qb-bar">
            <span class="inventory-qb-bar-blue"></span>
            <span class="inventory-qb-bar-green"></span>
            <span class="inventory-qb-bar-orange"></span>
            <span class="inventory-qb-bar-gray"></span>
          </div>
        </section>
        <section class="inventory-history-list">
          <div class="inventory-history-toolbar">
            <div class="inventory-search">
              <app-icon name="search" size="1.05rem" ariaHidden="true"></app-icon>
              <input
                type="text"
                [ngModel]="inventorySearch"
                (ngModelChange)="onHistorySearchChange($event)"
                placeholder="Search product, reason, or posted by"
              />
              @if (inventorySearch) {
                <button type="button" (click)="onHistorySearchChange('')" title="Clear search">
                  <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon>
                </button>
              }
            </div>
            <select
              class="inventory-history-filter"
              [ngModel]="movFilter.type"
              (ngModelChange)="onHistoryTypeChange($event)"
            >
              <option value="">{{ t('inventory.movements.all_types') }}</option>
              <option value="GRN">{{ t('inventory.movement_type.GRN') }}</option>
              <option value="SALE">{{ t('inventory.movement_type.SALE') }}</option>
              <option value="RETURN">{{ t('inventory.movement_type.RETURN') }}</option>
              <option value="PURCHASE_RETURN">
                {{ t('inventory.movement_type.PURCHASE_RETURN') }}
              </option>
              <option value="ADJUSTMENT">{{ t('inventory.movement_type.ADJUSTMENT') }}</option>
              <option value="STOCK_IN">{{ t('inventory.movement_type.STOCK_IN') }}</option>
              <option value="TRANSFER_OUT">{{ t('inventory.movement_type.TRANSFER_OUT') }}</option>
              <option value="TRANSFER_IN">{{ t('inventory.movement_type.TRANSFER_IN') }}</option>
              <option value="COUNT">{{ t('inventory.movement_type.COUNT') }}</option>
              <option value="PRODUCTION_IN">
                {{ t('inventory.movement_type.PRODUCTION_IN') }}
              </option>
              <option value="PRODUCTION_OUT">
                {{ t('inventory.movement_type.PRODUCTION_OUT') }}
              </option>
              <option value="WASTE">{{ t('inventory.movement_type.WASTE') }}</option>
            </select>
            <select
              class="inventory-history-filter"
              [ngModel]="movFilter.productId"
              (ngModelChange)="onHistoryProductChange($event)"
            >
              <option [ngValue]="null">{{ t('inventory.movements.all_products') }}</option>
              @for (product of trackedProducts(); track product) {
                <option [ngValue]="product.id">{{ trackedProductLabel(product) }}</option>
              }
            </select>
            <button
              type="button"
              class="inventory-qb-icon-btn"
              (click)="clearMovFilter()"
              title="Clear filters"
            >
              <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
            </button>
            <button
              type="button"
              class="inventory-qb-icon-btn"
              (click)="exportMovementCsv()"
              title="Export"
            >
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
          <div class="inventory-history-subtoolbar">
            <div class="inventory-date-range">
              <app-icon name="calendar_today" size="0.9rem" ariaHidden="true"></app-icon>
              <span>Loaded history</span>
            </div>
            <span>{{ historyRangeLabel() }}</span>
          </div>
          <div class="inventory-history-table-wrap">
            <table class="inventory-history-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th>Reason / Source</th>
                  <th class="text-right">Qty</th>
                  <th>Posted by</th>
                  <th>Store</th>
                </tr>
              </thead>
              <tbody>
                @for (movement of pagedHistoryMovements(); track movement) {
                  <tr>
                    <td>
                      <div class="inventory-history-date">
                        {{ movement.createdAt | date: 'dd-MM-yyyy' }}
                      </div>
                      <div class="inventory-history-muted">
                        {{ movement.createdAt | date: 'HH:mm' }}
                      </div>
                    </td>
                    <td>
                      <div class="inventory-history-product">
                        {{ movementDisplayName(movement) }}
                      </div>
                      @if (movementSecondaryName(movement)) {
                        <div class="inventory-history-muted">
                          {{ movementSecondaryName(movement) }}
                        </div>
                      }
                    </td>
                    <td>
                      <span
                        class="inventory-history-type"
                        [class.inventory-history-type-in]="movement.quantity > 0"
                        [class.inventory-history-type-out]="movement.quantity < 0"
                      >
                        {{ movementTypeLabel(movement.movementType) }}
                      </span>
                    </td>
                    <td>
                      <div>{{ movement.reason || '—' }}</div>
                    </td>
                    <td class="text-right">
                      <span
                        class="inventory-history-qty"
                        [class.stock-in]="movement.quantity > 0"
                        [class.stock-out]="movement.quantity < 0"
                      >
                        {{ movement.quantity > 0 ? '+' : ''
                        }}{{ movement.quantity | number: '1.0-2' }}
                      </span>
                    </td>
                    <td>{{ movement.createdBy || 'System' }}</td>
                    <td>{{ movement.storeName || storeLabel(movement.storeId) }}</td>
                  </tr>
                }
                @if (filteredMovements().length === 0) {
                  <tr>
                    <td colspan="7" class="inventory-empty">
                      {{ t('inventory.movements.empty') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (filteredMovements().length > 0) {
            <div class="inventory-history-pagination">
              <label>
                Rows per page
                <select
                  [ngModel]="historyRowsPerPage()"
                  (ngModelChange)="setHistoryRowsPerPage($event)"
                >
                  <option [ngValue]="25">25</option>
                  <option [ngValue]="50">50</option>
                  <option [ngValue]="100">100</option>
                  <option [ngValue]="200">200</option>
                  <option [ngValue]="500">500</option>
                  <option [ngValue]="'ALL'">All</option>
                </select>
              </label>
              <div class="inventory-history-page-actions">
                <button
                  type="button"
                  class="inventory-qb-icon-btn"
                  [disabled]="historyPage() <= 1"
                  (click)="previousHistoryPage()"
                  title="Previous page"
                >
                  <app-icon name="chevron_left" size="1rem" ariaHidden="true"></app-icon>
                </button>
                <strong>Page {{ historyPage() }} of {{ historyTotalPages() }}</strong>
                <button
                  type="button"
                  class="inventory-qb-icon-btn"
                  [disabled]="historyPage() >= historyTotalPages()"
                  (click)="nextHistoryPage()"
                  title="Next page"
                >
                  <app-icon name="chevron_right" size="1rem" ariaHidden="true"></app-icon>
                </button>
              </div>
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: [
    `
      :host ::ng-deep .pos-page.inventory-dashboard-page {
        max-width: none;
      }
      .inventory-dashboard-page {
        background: #f4f6f9;
        color: #333;
        gap: 1.25rem;
      }
      .inventory-topbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
      }
      .inventory-page-title {
        color: #111827;
        font-size: clamp(1.8rem, 2.4vw, 2.25rem);
        line-height: 1.1;
        font-weight: 800;
      }
      .inventory-page-subtitle {
        margin-top: 0.35rem;
        color: #64748b;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .inventory-top-actions,
      .inventory-filter-buttons {
        display: flex;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .inventory-filter-buttons {
        align-items: end;
      }
      .inventory-btn {
        border: none;
        min-height: 2.55rem;
        padding: 0 1rem;
        border-radius: 0.5rem;
        cursor: pointer;
        font-size: 0.88rem;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        text-decoration: none;
        white-space: nowrap;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
      }
      .inventory-btn-primary {
        background: #007bff;
        color: #fff;
      }
      .inventory-btn-success {
        background: #28a745;
        color: #fff;
      }
      .inventory-btn-warning {
        background: #fd7e14;
        color: #fff;
      }
      .inventory-btn-secondary {
        background: #6c757d;
        color: #fff;
      }
      .inventory-filter-section {
        background: #fff;
        padding: 1.25rem;
        border-radius: 0.75rem;
        margin-bottom: 0.25rem;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        gap: 0.95rem;
        align-items: end;
      }
      .inventory-list-toolbar {
        display: grid;
        grid-template-columns: minmax(220px, 1fr) minmax(220px, 1fr) auto;
        gap: 0.95rem;
        align-items: end;
      }
      .inventory-history-summary {
        border-radius: 0;
        box-shadow: none;
      }
      .inventory-history-list {
        background: #fff;
        border-radius: 0.35rem;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
        overflow: hidden;
      }
      .inventory-history-toolbar {
        display: grid;
        grid-template-columns: minmax(18rem, 1fr) minmax(12rem, 0.35fr) minmax(
            14rem,
            0.4fr
          ) auto auto;
        gap: 0.75rem;
        align-items: center;
        padding: 1rem 1.2rem 0.8rem;
        border-bottom: 1px solid #e2e8f0;
      }
      .inventory-search {
        min-height: 2.6rem;
        display: flex;
        align-items: center;
        gap: 0.55rem;
        border: 1px solid #d7dee8;
        border-radius: 0.35rem;
        padding: 0 0.7rem;
        background: #fff;
        color: #64748b;
      }
      .inventory-search input {
        width: 100%;
        border: 0;
        outline: 0;
        color: #111827;
        font-weight: 700;
      }
      .inventory-search button,
      .inventory-qb-icon-btn {
        border: 0;
        background: transparent;
        color: #64748b;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .inventory-history-filter {
        min-height: 2.6rem;
        border: 1px solid #d7dee8;
        border-radius: 0.35rem;
        background: #fff;
        color: #111827;
        padding: 0 0.75rem;
        font-weight: 750;
        outline: none;
      }
      .inventory-qb-icon-btn {
        width: 2.6rem;
        height: 2.6rem;
        border: 1px solid #d7dee8;
        border-radius: 0.35rem;
        background: #f8fafc;
      }
      .inventory-qb-icon-btn:hover {
        background: #eef6f2;
        border-color: #9dc8b6;
        color: #0f766e;
      }
      .inventory-qb-icon-btn:disabled {
        cursor: not-allowed;
        opacity: 0.45;
      }
      .inventory-history-subtoolbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        padding: 0 1.2rem 0.8rem;
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 800;
      }
      .inventory-date-range {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
      }
      .inventory-history-pagination {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        padding: 0.9rem 1.2rem;
        border-top: 1px solid #e5e7eb;
        color: #475569;
        font-size: 0.82rem;
        font-weight: 850;
      }
      .inventory-history-pagination label,
      .inventory-history-page-actions {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
      }
      .inventory-history-pagination select {
        height: 2.3rem;
        border: 1px solid #d7dee8;
        border-radius: 0.35rem;
        background: #fff;
        color: #111827;
        padding: 0 0.55rem;
        font-weight: 800;
      }
      .inventory-history-table-wrap {
        overflow-x: auto;
      }
      .inventory-history-table {
        width: 100%;
        min-width: 920px;
        border-collapse: collapse;
      }
      .inventory-history-table th {
        height: 2.85rem;
        padding: 0.7rem 1rem;
        background: #fbfcfd;
        border-top: 1px solid #e2e8f0;
        border-bottom: 1px solid #d7dee8;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.06em;
        text-align: left;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .inventory-history-table td {
        padding: 0.85rem 1rem;
        border-bottom: 1px solid #e5e7eb;
        color: #334155;
        font-size: 0.88rem;
        vertical-align: middle;
      }
      .inventory-history-date,
      .inventory-history-product {
        color: #111827;
        font-weight: 900;
        white-space: nowrap;
      }
      .inventory-history-muted {
        margin-top: 0.18rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 650;
      }
      .inventory-history-type {
        display: inline-flex;
        align-items: center;
        border: 1px solid #cbd5e1;
        border-radius: 0.35rem;
        background: #f8fafc;
        color: #475569;
        padding: 0.35rem 0.55rem;
        font-size: 0.75rem;
        font-weight: 850;
        white-space: nowrap;
      }
      .inventory-history-type-in {
        background: #dcfce7;
        border-color: #86efac;
        color: #15803d;
      }
      .inventory-history-type-out {
        background: #fee2e2;
        border-color: #fca5a5;
        color: #b91c1c;
      }
      .inventory-history-qty {
        font-weight: 950;
        white-space: nowrap;
      }
      .inventory-filter-item {
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
      }
      .inventory-filter-item label {
        color: #475569;
        font-size: 0.84rem;
        font-weight: 800;
      }
      .inventory-filter-item input,
      .inventory-filter-item select {
        height: 2.65rem;
        border: 1px solid #d7dee8;
        border-radius: 0.5rem;
        padding: 0 0.75rem;
        outline: none;
        color: #111827;
        background: #fff;
        font-weight: 650;
      }
      .inventory-filter-item input:focus,
      .inventory-filter-item select:focus {
        border-color: #007bff;
        box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.12);
      }
      .inventory-qb-summary-card {
        display: grid;
        gap: 1.25rem;
        padding: 1.25rem 0.95rem 0.35rem;
        background: #eef3f4;
        border-radius: 0.15rem;
      }
      .inventory-qb-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
      }
      .inventory-qb-metric {
        min-width: 0;
        padding-right: 1.25rem;
      }
      .inventory-qb-metric strong {
        display: block;
        color: #111827;
        font-size: clamp(1.35rem, 2vw, 1.85rem);
        line-height: 1.1;
        font-weight: 900;
        white-space: nowrap;
      }
      .inventory-qb-metric span {
        display: block;
        margin-top: 0.45rem;
        color: #4b5563;
        font-size: 0.92rem;
        font-weight: 800;
      }
      .inventory-qb-bar {
        display: grid;
        grid-template-columns: 2.6fr 1.45fr 0.9fr 1.15fr;
        gap: 2px;
        height: 1.45rem;
        overflow: hidden;
        border-radius: 0.2rem;
        background: #cfd8dc;
      }
      .inventory-qb-bar span {
        min-width: 0;
      }
      .inventory-qb-bar-blue {
        background: #61a8e8;
      }
      .inventory-qb-bar-green {
        background: #2ca01c;
      }
      .inventory-qb-bar-orange {
        background: #ff7a00;
      }
      .inventory-qb-bar-gray {
        background: #b9c0c4;
      }
      .inventory-card {
        background: #fff;
        border-radius: 0.75rem;
        padding: 1.25rem;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
      }
      .inventory-card-title {
        color: #111827;
        font-size: 1.08rem;
        font-weight: 800;
        margin-bottom: 1.1rem;
      }
      .inventory-chart-grid {
        display: grid;
        grid-template-columns: 2fr 1fr;
        gap: 1.25rem;
      }
      .inventory-chart-panel {
        min-height: 18.75rem;
        background: #eef2f7;
        border-radius: 0.65rem;
        padding: 1.35rem;
        display: grid;
        align-content: center;
        gap: 1rem;
      }
      .inventory-flow-row {
        display: grid;
        grid-template-columns: 6rem 1fr 5rem;
        align-items: center;
        gap: 0.85rem;
        color: #475569;
        font-size: 0.92rem;
        font-weight: 800;
      }
      .inventory-flow-track {
        height: 1.2rem;
        border-radius: 999px;
        overflow: hidden;
        background: #d7dee8;
      }
      .inventory-flow-fill {
        height: 100%;
        min-width: 0.4rem;
        border-radius: inherit;
      }
      .stock-in-fill {
        background: #28a745;
      }
      .stock-out-fill {
        background: #dc3545;
      }
      .inventory-chart-note {
        margin-top: 0.5rem;
        color: #64748b;
        font-size: 0.85rem;
        font-weight: 650;
      }
      .inventory-table-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.25rem;
      }
      .inventory-table {
        width: 100%;
        border-collapse: collapse;
      }
      .inventory-table th {
        background: #f1f3f5;
        padding: 0.75rem;
        text-align: left;
        color: #334155;
        font-size: 0.84rem;
        font-weight: 850;
      }
      .inventory-table td {
        padding: 0.75rem;
        border-bottom: 1px solid #eee;
        color: #334155;
        font-size: 0.88rem;
        vertical-align: middle;
      }
      .inventory-stock-workspace {
        display: grid;
        gap: 1rem;
      }
      @media (min-width: 1280px) {
        .inventory-stock-workspace {
          grid-template-columns: 0.95fr 1.35fr;
        }
        .inventory-stock-workspace.inventory-adjustment-entry-layout {
          grid-template-columns: 1fr;
        }
      }
      .inventory-adjustment-entry-layout .pos-section {
        border: 1px solid #d7dee8;
        border-radius: 0.45rem;
        background: #fff;
        overflow: hidden;
        box-shadow: none;
      }
      .inventory-adjustment-entry-layout .section-head {
        padding: 1rem 1.2rem;
        background: #eef3f4;
        border-bottom: 1px solid #d7dee8;
      }
      .inventory-badge {
        padding: 0.3rem 0.65rem;
        border-radius: 999px;
        font-size: 0.75rem;
        color: #fff;
        font-weight: 850;
        white-space: nowrap;
      }
      .badge-low {
        background: #fd7e14;
      }
      .badge-out {
        background: #dc3545;
      }
      .badge-expiry {
        background: #ffc107;
        color: #111827;
      }
      .badge-normal {
        background: #28a745;
      }
      .inventory-empty {
        color: #94a3b8;
        font-size: 0.9rem;
        text-align: center;
        padding: 1rem;
      }
      .inventory-movement-list {
        list-style: none;
        display: grid;
        gap: 0;
        margin: 0;
        padding: 0;
      }
      .inventory-movement-list li {
        padding: 0.95rem 0;
        border-bottom: 1px solid #eee;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
      }
      .inventory-movement-list li:last-child {
        border-bottom: 0;
      }
      .inventory-movement-left {
        display: flex;
        gap: 0.8rem;
        align-items: center;
        min-width: 0;
      }
      .inventory-movement-left strong {
        display: block;
        color: #111827;
        font-size: 0.95rem;
        font-weight: 850;
      }
      .inventory-movement-left small {
        display: block;
        margin-top: 0.18rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 650;
      }
      .inventory-movement-icon {
        width: 2.8rem;
        height: 2.8rem;
        border-radius: 0.65rem;
        background: #007bff;
        color: #fff;
        display: flex;
        justify-content: center;
        align-items: center;
        flex: 0 0 auto;
      }
      .movement-out-icon {
        background: #dc3545;
      }
      .stock-in {
        color: #28a745;
        font-weight: 900;
      }
      .stock-out {
        color: #dc3545;
        font-weight: 900;
      }
      .inventory-workspace-card {
        padding: 0.75rem;
      }
      .inventory-adjustment-form {
        display: grid;
        gap: 1rem;
        margin: 0 -0.25rem;
        color: #1f2937;
      }
      .inventory-adjustment-document {
        gap: 0;
        margin: 0;
        padding-bottom: 4.75rem;
        background: #fff;
      }
      .inventory-adjustment-document-title {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        padding: 1rem 1.2rem;
        background: #eef3f4;
        border-bottom: 1px solid #d7dee8;
      }
      .inventory-adjustment-document-title strong {
        display: block;
        margin-top: 0.2rem;
        color: #111827;
        font-size: 1.35rem;
        font-weight: 900;
      }
      .inventory-adjustment-eyebrow {
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .inventory-adjustment-balance {
        text-align: right;
      }
      .inventory-adjustment-balance span {
        display: block;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .inventory-adjustment-balance strong {
        color: #111827;
        font-size: 2rem;
        line-height: 1.1;
        font-weight: 900;
      }
      .inventory-adjustment-meta {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
        align-items: end;
        padding: 0.85rem;
        border-radius: 0.45rem;
        background: #eef3f4;
      }
      .inventory-adjustment-document .inventory-adjustment-meta {
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 1rem;
        padding: 1.15rem 1.2rem 1.25rem;
        border-radius: 0;
        border-bottom: 1px solid #d7dee8;
        background: #eef3f4;
      }
      .inventory-adjustment-meta label,
      .inventory-adjustment-label {
        display: block;
        margin-bottom: 0.35rem;
        color: #475569;
        font-size: 0.76rem;
        font-weight: 850;
      }
      .inventory-adjustment-meta input,
      .inventory-adjustment-meta select,
      .inventory-adjustment-row select,
      .inventory-adjustment-row input,
      .inventory-adjustment-memo {
        width: 100%;
        min-height: 2.55rem;
        border: 1px solid #cfdbe5;
        border-radius: 0.25rem;
        background: #fff;
        color: #142033;
        font-weight: 700;
        padding: 0 0.7rem;
        outline: none;
      }
      .inventory-adjustment-meta input:focus,
      .inventory-adjustment-meta select:focus,
      .inventory-adjustment-row select:focus,
      .inventory-adjustment-row input:focus,
      .inventory-adjustment-memo:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px rgba(44, 160, 28, 0.18);
      }
      .inventory-adjustment-table {
        border: 1px solid #dbe5e0;
        border-radius: 0.35rem;
        overflow-x: auto;
        background: #fff;
      }
      .inventory-adjustment-document .inventory-adjustment-table {
        border-inline: 0;
        border-radius: 0;
        border-left: 0;
        border-right: 0;
        border-color: #d7dee8;
      }
      .inventory-adjustment-head,
      .inventory-adjustment-row {
        display: grid;
        grid-template-columns: 42px minmax(220px, 1.5fr) minmax(92px, 0.75fr) minmax(
            92px,
            0.75fr
          ) minmax(112px, 0.85fr) 42px;
        align-items: center;
        gap: 0;
        min-width: 720px;
      }
      .inventory-adjustment-head {
        background: #fbfcfd;
        border-bottom: 2px solid #2ca01c;
        color: #334155;
        font-size: 0.72rem;
        font-weight: 850;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .inventory-adjustment-head > div,
      .inventory-adjustment-row > div,
      .inventory-adjustment-delete {
        min-height: 3.25rem;
        padding: 0.45rem 0.55rem;
        border-right: 1px solid #dbe5e0;
      }
      .inventory-adjustment-head > div:last-child,
      .inventory-adjustment-row > div:last-of-type,
      .inventory-adjustment-delete {
        border-right: 0;
      }
      .inventory-adjustment-row {
        border-bottom: 1px solid #e2e8f0;
      }
      .inventory-adjustment-row:last-child {
        border-bottom: 0;
      }
      .inventory-row-number,
      .inventory-adjustment-number {
        color: #475569;
        font-weight: 850;
        text-align: right;
      }
      .inventory-adjustment-row input {
        text-align: right;
      }
      .inventory-adjustment-delete {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
      }
      .inventory-adjustment-delete:hover {
        color: #dc2626;
        background: #fff5f5;
      }
      .inventory-adjustment-actions,
      .inventory-adjustment-footer {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .inventory-adjustment-document .inventory-adjustment-actions {
        padding: 0.7rem 1.2rem;
        border-bottom: 1px solid #d7dee8;
        background: #fff;
      }
      .inventory-adjustment-footer {
        justify-content: flex-end;
        padding-top: 0.85rem;
        border-top: 1px solid #dbe5e0;
      }
      .inventory-adjustment-document .inventory-adjustment-footer {
        position: sticky;
        bottom: 0;
        z-index: 20;
        min-height: 4.25rem;
        margin: 0;
        padding: 0.75rem 1.2rem;
        border-top: 0;
        background: #242628;
        box-shadow: 0 -10px 30px rgba(15, 23, 42, 0.16);
      }
      .inventory-adjustment-secondary,
      .inventory-adjustment-save {
        min-height: 2.45rem;
        border-radius: 0.35rem;
        padding: 0 0.95rem;
        font-weight: 850;
        cursor: pointer;
      }
      .inventory-adjustment-secondary {
        border: 1px solid #c9d7df;
        background: #fff;
        color: #334155;
      }
      .inventory-adjustment-document .inventory-adjustment-secondary {
        border: 2px solid rgba(255, 255, 255, 0.74);
        border-radius: 999px;
        background: transparent;
        color: #fff;
        min-width: 5.5rem;
      }
      .inventory-adjustment-save {
        border: 1px solid #1f8f19;
        background: #1f8f19;
        color: #fff;
      }
      .inventory-adjustment-document .inventory-adjustment-save {
        border: 0;
        border-radius: 999px;
        background: #2ca01c;
        min-width: 10rem;
        min-height: 2.45rem;
      }
      .inventory-adjustment-memo {
        min-height: 5rem;
        padding-top: 0.65rem;
        resize: vertical;
      }
      .inventory-adjustment-document .inventory-adjustment-label {
        margin: 1rem 1.2rem 0.4rem;
      }
      .inventory-adjustment-document .inventory-adjustment-memo {
        width: calc(100% - 2.4rem);
        margin: 0 1.2rem 1.1rem;
        max-width: 44rem;
      }
      @media (max-width: 992px) {
        .inventory-chart-grid,
        .inventory-table-grid {
          grid-template-columns: 1fr;
        }
        .inventory-qb-summary {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          row-gap: 1rem;
        }
        .inventory-topbar {
          flex-direction: column;
          align-items: flex-start;
        }
        .inventory-flow-row {
          grid-template-columns: 1fr;
        }
        .inventory-list-toolbar {
          grid-template-columns: 1fr;
        }
        .inventory-history-toolbar {
          grid-template-columns: 1fr;
        }
        .inventory-history-subtoolbar {
          flex-direction: column;
          align-items: flex-start;
        }
        .inventory-history-pagination {
          flex-direction: column;
          align-items: flex-start;
        }
      }
      @media (max-width: 640px) {
        .inventory-qb-summary {
          grid-template-columns: 1fr;
        }
      }
      @media print {
        .inventory-top-actions,
        .inventory-filter-section,
        .inventory-workspace-card,
        .pos-section {
          display: none !important;
        }
        .inventory-dashboard-page {
          background: #fff;
        }
        .inventory-card,
        .inventory-kpi-card {
          box-shadow: none;
          border: 1px solid #e5e7eb;
        }
      }
    `,
  ],
})
export class InventoryPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private route = inject(ActivatedRoute);
  readonly currencySymbol = this.currency.symbol;

  page = signal<InventoryPageMode>('dashboard');
  tab = signal<InventoryWorkspaceTab>('stock');
  stockAction = signal<StockActionType>('STOCK_IN');
  stocks = signal<StockRow[]>([]);
  trackedProducts = signal<TrackedProduct[]>([]);
  countEntries = signal<CountEntryRow[]>([]);
  valuation = signal<{ totalValue: number; items: StockRow[]; valuedAt?: string }>({
    totalValue: 0,
    items: [],
  });
  movements = signal<MovementRow[]>([]);
  stores = signal<StoreOption[]>([{ id: 1, name: this.t('inventory.store.main') }]);
  lastPostResult = signal<{ itemsPosted: number; variancesApplied: number } | null>(null);
  historyPage = signal(1);
  historyRowsPerPage = signal<number | 'ALL'>(25);

  selectedStoreId = 1;
  countDate = this.todayInputValue();
  dateRange = 'THIS_MONTH';
  inventorySearch = '';
  stockStatusFilter: InventoryStockStatusFilter = 'ALL';
  stockForm: { productId: number | null; quantity: number; reason: string } = {
    productId: null,
    quantity: 1,
    reason: '',
  };
  adjustmentDate = this.todayInputValue();
  adjustmentReference = '';
  adjustmentAccount = 'Inventory Shrinkage';
  adjustmentMemo = '';
  adjustmentLines = signal<AdjustmentLine[]>([
    { productId: null, newQuantity: 0, changeQuantity: 0 },
    { productId: null, newQuantity: 0, changeQuantity: 0 },
  ]);
  movFilter: { type: string; productId: number | null } = { type: '', productId: null };
  showLowStockOnly = false;

  selectedStoreName = computed(
    () =>
      this.stores().find(s => s.id === this.selectedStoreId)?.name ??
      this.storeLabel(this.selectedStoreId)
  );
  activeStockCount = computed(() => this.stocks().filter(s => Number(s.quantity ?? 0) > 0).length);
  lowStockCount = computed(() => this.stocks().filter(s => this.isLowStock(s)).length);
  outOfStockCount = computed(() => this.stocks().filter(s => this.isOutOfStock(s)).length);
  stockInTotal = computed(() =>
    this.filteredMovements().reduce(
      (sum, movement) => sum + Math.max(Number(movement.quantity || 0), 0),
      0
    )
  );
  stockOutTotal = computed(() =>
    Math.abs(
      this.filteredMovements().reduce(
        (sum, movement) => sum + Math.min(Number(movement.quantity || 0), 0),
        0
      )
    )
  );
  stockInShare = computed(() => {
    const total = this.stockInTotal() + this.stockOutTotal();
    return total ? Math.max(8, (this.stockInTotal() / total) * 100) : 0;
  });
  stockOutShare = computed(() => {
    const total = this.stockInTotal() + this.stockOutTotal();
    return total ? Math.max(8, (this.stockOutTotal() / total) * 100) : 0;
  });
  dashboardStocks = computed(() => {
    const query = this.inventorySearch.trim().toLowerCase();
    return this.stocks().filter(stock => {
      if (query) {
        const haystack = [
          stock.productNameEn,
          stock.productNameKm,
          stock.productCode,
          stock.storeName,
          stock.stockUnitCode,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (this.stockStatusFilter === 'LOW' && !this.isLowStock(stock)) return false;
      if (this.stockStatusFilter === 'OUT' && !this.isOutOfStock(stock)) return false;
      return true;
    });
  });
  displayedStocks = computed(() =>
    this.showLowStockOnly
      ? this.dashboardStocks().filter(s => this.isLowStock(s))
      : this.dashboardStocks()
  );
  filteredMovements = computed(() =>
    this.movements().filter(m => {
      if (this.movFilter.type && m.movementType !== this.movFilter.type) return false;
      if (this.movFilter.productId && m.productId !== this.movFilter.productId) return false;
      const query = this.inventorySearch.trim().toLowerCase();
      if (query) {
        const haystack = [m.productNameEn, m.storeName, m.movementType, m.reason, m.createdBy]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
  );
  historyStockInTotal = computed(() =>
    this.filteredMovements().reduce(
      (sum, movement) => sum + Math.max(Number(movement.quantity || 0), 0),
      0
    )
  );
  historyStockOutTotal = computed(() =>
    Math.abs(
      this.filteredMovements().reduce(
        (sum, movement) => sum + Math.min(Number(movement.quantity || 0), 0),
        0
      )
    )
  );
  historyTotalPages = computed(() => {
    const pageSize = this.historyRowsPerPage();
    if (pageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(this.filteredMovements().length / pageSize));
  });
  pagedHistoryMovements = computed(() => {
    const rows = this.filteredMovements();
    const pageSize = this.historyRowsPerPage();
    if (pageSize === 'ALL') return rows;
    const currentPage = Math.min(this.historyPage(), this.historyTotalPages());
    const start = (currentPage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  });
  historyRangeLabel = computed(() => {
    const total = this.filteredMovements().length;
    if (total === 0) return `0 ${this.t('inventory.common.rows')}`;
    const pageSize = this.historyRowsPerPage();
    if (pageSize === 'ALL') return `1-${total} of ${total} ${this.t('inventory.common.rows')}`;
    const page = Math.min(this.historyPage(), this.historyTotalPages());
    const start = (page - 1) * pageSize + 1;
    const end = Math.min(total, start + pageSize - 1);
    return `${start}-${end} of ${total} ${this.t('inventory.common.rows')}`;
  });
  adjustmentMovements = computed(() =>
    this.movements().filter(m => {
      if (m.movementType !== 'ADJUSTMENT') return false;
      if (this.movFilter.productId && m.productId !== this.movFilter.productId) return false;
      return true;
    })
  );
  adjustmentIncreaseTotal = computed(() =>
    this.adjustmentMovements().reduce(
      (sum, movement) => sum + Math.max(Number(movement.quantity || 0), 0),
      0
    )
  );
  adjustmentDecreaseTotal = computed(() =>
    Math.abs(
      this.adjustmentMovements().reduce(
        (sum, movement) => sum + Math.min(Number(movement.quantity || 0), 0),
        0
      )
    )
  );
  validAdjustmentLineCount = computed(
    () =>
      this.adjustmentLines().filter(
        line => line.productId && Number(line.changeQuantity || 0) !== 0
      ).length
  );
  recentMovements = computed(() => this.filteredMovements().slice(0, 5));
  lowStockRows = computed(() =>
    this.dashboardStocks()
      .filter(s => this.isLowStock(s))
      .slice(0, 6)
  );
  varianceRows = computed(() =>
    this.countEntries()
      .filter(entry => Number(entry.varianceQuantity || 0) !== 0)
      .slice(0, 6)
  );
  warehouseSummary = computed(() => [
    {
      name: this.selectedStoreName(),
      value: `${this.currencySymbol()} ${this.formatNumber(this.valuation().totalValue || 0)}`,
    },
    {
      name: 'Tracked items',
      value: `${this.stocks().length}`,
    },
    {
      name: 'Low stock',
      value: `${this.lowStockCount()}`,
    },
  ]);

  constructor() {
    this.currency.load();
    this.loadStores();
    this.loadTrackedProducts();
    this.load();
    this.loadCounts();
    this.route.url.subscribe(segments => {
      const path = segments.map(segment => segment.path).join('/');
      if (path.includes('stock-adjustments/new')) {
        this.page.set('adjustment-entry');
        this.tab.set('stock');
        this.stockAction.set('ADJUSTMENT');
        return;
      }
      if (path.includes('stock-adjustments')) {
        this.page.set('adjustments');
        this.tab.set('stock');
        this.stockAction.set('ADJUSTMENT');
        return;
      }
      if (path.includes('stock-levels')) {
        this.page.set('stock');
        this.tab.set('stock');
        if (this.stockAction() === 'ADJUSTMENT') this.stockAction.set('STOCK_IN');
        return;
      }
      if (path.includes('count')) {
        this.page.set('count');
        this.tab.set('count');
        return;
      }
      if (path.includes('history')) {
        this.page.set('history');
        this.tab.set('movements');
        return;
      }
      this.page.set('dashboard');
    });
    this.route.queryParamMap.subscribe(params => {
      const tab = params.get('tab');
      if (tab === 'count' || tab === 'movements' || tab === 'stock') {
        this.tab.set(tab);
        this.page.set(tab === 'movements' ? 'history' : tab);
      }
      const action = params.get('action');
      if (action === 'stock-in') {
        this.stockAction.set('STOCK_IN');
        this.page.set('stock');
      }
      if (action === 'stock-out') {
        this.stockAction.set('STOCK_OUT');
        this.page.set('stock');
      }
      if (action === 'adjustment') {
        this.stockAction.set('ADJUSTMENT');
        this.page.set('adjustment-entry');
      }
      this.showLowStockOnly = params.get('filter') === 'low-stock';
    });
  }

  pageTitle(): string {
    switch (this.page()) {
      case 'stock':
        return 'Stock Levels';
      case 'adjustments':
        return 'Stock Adjustments';
      case 'adjustment-entry':
        return 'New Stock Adjustment';
      case 'count':
        return 'Inventory Count';
      case 'history':
        return 'Inventory History';
      default:
        return this.t('inventory.heading');
    }
  }

  pageSubtitle(): string {
    switch (this.page()) {
      case 'stock':
        return 'Review item quantities and post stock in or stock out.';
      case 'adjustments':
        return 'Review stock corrections and audit quantity changes.';
      case 'adjustment-entry':
        return 'Correct stock quantity with reference, reason, and audit history.';
      case 'count':
        return 'Run physical counts and post approved variances.';
      case 'history':
        return 'Audit every stock movement by product, store, type, and date.';
      default:
        return this.t('inventory.subtitle');
    }
  }

  loadStores(): void {
    this.api.get<StoreOption[]>('/api/stores').subscribe({
      next: res => {
        const stores = res?.length ? res : [{ id: 1, name: this.t('inventory.store.main') }];
        this.stores.set(stores);
        if (!stores.some(s => s.id === this.selectedStoreId)) {
          this.selectedStoreId = stores[0].id;
        }
      },
      error: () => this.stores.set([{ id: 1, name: this.t('inventory.store.main') }]),
    });
  }

  loadTrackedProducts(): void {
    this.api.get<TrackedProduct[]>('/api/products/inventory-catalog').subscribe({
      next: res => {
        this.trackedProducts.set(res || []);
        if (!this.stockForm.productId && res?.length) {
          this.stockForm.productId = res[0].id;
        }
      },
    });
  }

  onStoreChange(storeId: number): void {
    this.selectedStoreId = Number(storeId) || 1;
    this.load();
    this.loadCounts();
  }

  load(): void {
    this.api.get<StockRow[]>(`/api/inventory/stocks?storeId=${this.selectedStoreId}`).subscribe({
      next: res => this.stocks.set(res || []),
      error: err =>
        this.toast.error(err.error?.message || this.t('inventory.toast.load_stock_failed')),
    });
    this.api
      .get<{
        totalValue: number;
        items: StockRow[];
        valuedAt?: string;
      }>(`/api/inventory/valuation?storeId=${this.selectedStoreId}`)
      .subscribe({
        next: res => this.valuation.set(res || { totalValue: 0, items: [] }),
        error: () => this.valuation.set({ totalValue: 0, items: [] }),
      });
    this.api
      .get<MovementRow[]>(`/api/inventory/movements?storeId=${this.selectedStoreId}`)
      .subscribe({
        next: res => this.movements.set(res || []),
        error: () => this.movements.set([]),
      });
  }

  loadCounts(): void {
    this.api
      .get<
        CountEntryRow[]
      >(`/api/inventory/counts?date=${this.countDate}&storeId=${this.selectedStoreId}`)
      .subscribe({
        next: res => this.countEntries.set(res || []),
        error: () => this.countEntries.set([]),
      });
  }

  saveStockAction(): void {
    const rawQuantity = Math.abs(Number(this.stockForm.quantity || 0));
    const quantity = this.stockAction() === 'STOCK_OUT' ? -rawQuantity : rawQuantity;
    const payload = { ...this.stockForm, storeId: this.selectedStoreId, quantity };
    const request$ =
      this.stockAction() === 'STOCK_IN'
        ? this.api.post<StockRow>('/api/inventory/stocks/in', payload)
        : this.api.post<StockRow>('/api/inventory/stocks/adjust', payload);
    request$.subscribe({
      next: () => {
        this.toast.success(
          this.stockAction() === 'STOCK_IN'
            ? this.t('inventory.toast.stock_received')
            : this.stockAction() === 'STOCK_OUT'
              ? this.t('inventory.toast.stock_removed')
              : this.t('inventory.toast.stock_adjusted')
        );
        this.load();
      },
      error: err =>
        this.toast.error(err.error?.message || this.t('inventory.toast.save_stock_action_failed')),
    });
  }

  currentQty(productId: number | null): number {
    if (!productId) return 0;
    return Number(
      this.stocks().find(stock => stock.productId === Number(productId))?.quantity || 0
    );
  }

  onAdjustmentProductChange(index: number, productId: number | null): void {
    const current = this.currentQty(productId);
    this.adjustmentLines.update(lines =>
      lines.map((line, i) =>
        i === index
          ? {
              ...line,
              productId: productId ? Number(productId) : null,
              newQuantity: current,
              changeQuantity: 0,
            }
          : line
      )
    );
  }

  updateAdjustmentNewQty(index: number, value: number | string | null): void {
    const newQuantity = Number(value || 0);
    this.adjustmentLines.update(lines =>
      lines.map((line, i) =>
        i === index
          ? { ...line, newQuantity, changeQuantity: newQuantity - this.currentQty(line.productId) }
          : line
      )
    );
  }

  updateAdjustmentChangeQty(index: number, value: number | string | null): void {
    const changeQuantity = Number(value || 0);
    this.adjustmentLines.update(lines =>
      lines.map((line, i) =>
        i === index
          ? {
              ...line,
              changeQuantity,
              newQuantity: this.currentQty(line.productId) + changeQuantity,
            }
          : line
      )
    );
  }

  addAdjustmentLine(): void {
    this.adjustmentLines.update(lines => [
      ...lines,
      { productId: null, newQuantity: 0, changeQuantity: 0 },
    ]);
  }

  removeAdjustmentLine(index: number): void {
    this.adjustmentLines.update(lines => {
      const next = lines.filter((_, i) => i !== index);
      return next.length ? next : [{ productId: null, newQuantity: 0, changeQuantity: 0 }];
    });
  }

  clearAdjustmentLines(): void {
    this.adjustmentLines.set([
      { productId: null, newQuantity: 0, changeQuantity: 0 },
      { productId: null, newQuantity: 0, changeQuantity: 0 },
    ]);
  }

  clearAdjustmentForm(): void {
    this.adjustmentDate = this.todayInputValue();
    this.adjustmentReference = '';
    this.adjustmentAccount = 'Inventory Shrinkage';
    this.adjustmentMemo = '';
    this.clearAdjustmentLines();
  }

  saveAdjustmentDocument(): void {
    const lines = this.adjustmentLines().filter(
      line => line.productId && Number(line.changeQuantity || 0) !== 0
    );
    if (!lines.length) {
      this.toast.error('Add at least one product with a quantity change.');
      return;
    }
    const reasonParts = [
      this.adjustmentAccount,
      this.adjustmentReference ? `Ref ${this.adjustmentReference}` : '',
      this.adjustmentMemo,
    ].filter(Boolean);
    const requests = lines.map(line =>
      this.api.post<StockRow>('/api/inventory/stocks/adjust', {
        productId: line.productId,
        storeId: this.selectedStoreId,
        quantity: Number(line.changeQuantity),
        reason: reasonParts.join(' • ') || 'Inventory quantity adjustment',
      })
    );
    forkJoin(requests).subscribe({
      next: () => {
        this.toast.success('Inventory adjustment saved');
        this.clearAdjustmentForm();
        this.load();
      },
      error: err =>
        this.toast.error(err.error?.message || this.t('inventory.toast.save_stock_action_failed')),
    });
  }

  createSnapshot(): void {
    this.api
      .post(`/api/inventory/snapshots?date=${this.countDate}&storeId=${this.selectedStoreId}`, {})
      .subscribe({
        next: () => {
          this.toast.success(
            this.t('inventory.toast.snapshot_created').replace('{store}', this.selectedStoreName())
          );
          this.loadCounts();
          this.tab.set('count');
          this.page.set('count');
        },
        error: err =>
          this.toast.error(err.error?.message || this.t('inventory.toast.snapshot_failed')),
      });
  }

  recordCount(entry: CountEntryRow): void {
    this.api
      .post<CountEntryRow>('/api/inventory/counts/entry', {
        snapshotDate: this.countDate,
        storeId: this.selectedStoreId,
        snapshotId: entry.snapshotId,
        countedQuantity: Number(entry.countedQuantity ?? 0),
        notes: this.t('inventory.count.cycle_note'),
      })
      .subscribe({
        next: () => {
          this.toast.success(this.t('inventory.toast.count_saved'));
          this.loadCounts();
        },
        error: err =>
          this.toast.error(err.error?.message || this.t('inventory.toast.count_save_failed')),
      });
  }

  postCounts(): void {
    this.lastPostResult.set(null);
    this.api
      .post<{
        itemsPosted: number;
        variancesApplied: number;
      }>('/api/inventory/counts/post', { snapshotDate: this.countDate, storeId: this.selectedStoreId })
      .subscribe({
        next: res => {
          this.lastPostResult.set(res);
          this.toast.success(
            this.t('inventory.toast.count_posted')
              .replace('{items}', String(res?.itemsPosted ?? 0))
              .replace('{variances}', String(res?.variancesApplied ?? 0))
          );
          this.load();
          this.loadCounts();
        },
        error: err =>
          this.toast.error(err.error?.message || this.t('inventory.toast.count_post_failed')),
      });
  }

  isLowStock(stock: StockRow): boolean {
    return Number(stock.quantity ?? 0) <= Number(stock.lowStockThreshold ?? 0);
  }

  isOutOfStock(stock: StockRow): boolean {
    return Number(stock.quantity ?? 0) <= 0;
  }

  resetDashboardFilters(): void {
    this.dateRange = 'THIS_MONTH';
    this.inventorySearch = '';
    this.stockStatusFilter = 'ALL';
    this.showLowStockOnly = false;
  }

  printDashboard(): void {
    window.print();
  }

  private formatNumber(value: number): string {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Number(value || 0));
  }

  private todayInputValue(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  clearMovFilter(): void {
    this.movFilter = { type: '', productId: null };
    this.inventorySearch = '';
    this.historyPage.set(1);
  }

  onHistorySearchChange(value: string): void {
    this.inventorySearch = value;
    this.historyPage.set(1);
  }

  onHistoryTypeChange(value: string): void {
    this.movFilter = { ...this.movFilter, type: value };
    this.historyPage.set(1);
  }

  onHistoryProductChange(value: number | null): void {
    this.movFilter = { ...this.movFilter, productId: value ? Number(value) : null };
    this.historyPage.set(1);
  }

  setHistoryRowsPerPage(value: number | 'ALL' | string): void {
    this.historyRowsPerPage.set(value === 'ALL' ? 'ALL' : Number(value));
    this.historyPage.set(1);
  }

  previousHistoryPage(): void {
    this.historyPage.set(Math.max(1, this.historyPage() - 1));
  }

  nextHistoryPage(): void {
    this.historyPage.set(Math.min(this.historyTotalPages(), this.historyPage() + 1));
  }

  exportStockCsv(): void {
    const rows = this.displayedStocks();
    const header = [
      this.t('inventory.table.product'),
      this.t('inventory.table.sku'),
      this.t('inventory.table.store'),
      this.t('inventory.table.qty'),
      this.t('inventory.table.threshold'),
      this.t('inventory.table.unit'),
    ].join(',');
    const lines = rows.map(s =>
      [
        this.stockDisplayName(s),
        s.productCode ?? '',
        s.storeName ?? this.storeLabel(s.storeId),
        s.quantity,
        s.lowStockThreshold ?? '',
        s.stockUnitCode,
      ].join(',')
    );
    this.downloadCsv(
      `stock-${this.selectedStoreId}-${this.countDate}.csv`,
      [header, ...lines].join('\n')
    );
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
      this.t('inventory.movements.posted_by'),
    ].join(',');
    const lines = rows.map(m =>
      [
        m.createdAt ?? '',
        this.movementDisplayName(m),
        m.storeName ?? this.storeLabel(m.storeId),
        this.movementTypeLabel(m.movementType),
        m.quantity,
        m.reason ?? '',
        m.createdBy ?? '',
      ].join(',')
    );
    this.downloadCsv(
      `movements-${this.selectedStoreId}-${this.countDate}.csv`,
      [header, ...lines].join('\n')
    );
  }

  adjustmentReferenceLabel(movement: MovementRow, index: number): string {
    const id = movement.id || index + 1;
    return `ADJ-${String(id).padStart(5, '0')}`;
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
      ? product.nameKm || product.nameEn || this.productLabel(product.id)
      : product.nameEn || product.nameKm || this.productLabel(product.id);
  }

  stockDisplayName(stock: StockRow | null | undefined): string {
    if (!stock) return this.productLabel(null);
    const lang = this.i18n.lang();
    return lang === 'km'
      ? stock.productNameKm || stock.productNameEn || this.productLabel(stock.productId)
      : stock.productNameEn || stock.productNameKm || this.productLabel(stock.productId);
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
      ? entry.productNameKm || entry.productNameEn || this.productLabel(entry.productId)
      : entry.productNameEn || entry.productNameKm || this.productLabel(entry.productId);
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
