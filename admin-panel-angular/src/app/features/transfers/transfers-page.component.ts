import { Component, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface TransferLine {
  productId: number;
  productNameEn?: string;
  quantity: number;
  stockUnitCode?: string;
}

interface TransferRow {
  id: number;
  transferNumber?: string;
  fromStoreId: number;
  fromStoreName: string;
  toStoreId: number;
  toStoreName: string;
  status: string;
  notes?: string;
  lines: TransferLine[];
  completedAt?: string | null;
  createdAt?: string | null;
}

interface StoreOption {
  id: number;
  name: string;
}
interface TrackedProduct {
  id: number;
  nameEn: string;
  stockUnitCode?: string;
}

@Component({
  selector: 'app-transfers-page',
  imports: [FormsModule, NgClass, IconComponent, DatePipe, DecimalPipe],
  template: `
    <div class="pos-page">
      <!-- Header -->
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="swap_horiz" size="1.2rem" ariaHidden="true"></app-icon> Logistics
            </div>
            <div class="pos-heading">Stock Transfers</div>
            <div class="pos-subtitle">
              Move tracked products between stores while preserving stock-unit consistency.
            </div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ transfers().length }} transfer(s)</div>
            <button class="pos-secondary-button" (click)="load()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
          </div>
        </div>
      </div>

      <!-- Create Form -->
      <div class="pos-section">
        <div class="section-head">
          <div>
            <div class="pos-label">New Transfer</div>
            <div class="text-lg font-semibold text-slate-900">Move stock between stores</div>
          </div>
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label class="pos-label">From Store</label>
            <select class="pos-input" [(ngModel)]="fromStoreId">
              @for (store of stores(); track store) {
                <option [ngValue]="store.id">{{ store.name }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">To Store</label>
            <select class="pos-input" [(ngModel)]="toStoreId">
              @for (store of stores(); track store) {
                <option [ngValue]="store.id">{{ store.name }}</option>
              }
            </select>
          </div>
        </div>

        @if (sameStoreError) {
          <div class="mt-3">
            <div
              class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              Source and destination store must be different.
            </div>
          </div>
        }

        <div class="mt-4">
          <label class="pos-label">Reason / Notes</label>
          <input
            class="pos-input"
            type="text"
            [(ngModel)]="notes"
            placeholder="e.g. Replenish branch store, seasonal adjustment"
          />
        </div>

        <!-- Line Staging -->
        <div class="mt-4">
          <div class="section-head">
            <div class="pos-label !mb-0">Lines to Transfer</div>
          </div>
          <div class="mt-3 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
            <select class="pos-input" [(ngModel)]="stagingLine.productId">
              <option [ngValue]="null" disabled>Select product</option>
              @for (product of trackedProducts(); track product) {
                <option [ngValue]="product.id">
                  {{ product.nameEn }} • {{ product.stockUnitCode || 'EACH' }}
                </option>
              }
            </select>
            <input
              class="pos-input w-24"
              type="number"
              min="1"
              [(ngModel)]="stagingLine.quantity"
              placeholder="Qty"
            />
            <button
              class="pos-secondary-button"
              (click)="addLine()"
              [disabled]="!stagingLine.productId || stagingLine.quantity <= 0"
            >
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon> Add Line
            </button>
          </div>

          <!-- Staged lines preview -->
          @if (pendingLines().length > 0) {
            <div class="mt-3 grid gap-2">
              @for (line of pendingLines(); track line; let i = $index) {
                <div
                  class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <span class="font-medium text-slate-900">{{
                      productName(line.productId)
                    }}</span>
                    <span class="ml-2 text-xs text-slate-500">{{
                      productUnit(line.productId)
                    }}</span>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="font-semibold text-slate-900">{{
                      line.quantity | number: '1.0-2'
                    }}</span>
                    <button class="text-slate-400 hover:text-rose-500" (click)="removeLine(i)">
                      <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                </div>
              }
            </div>
          }

          @if (pendingLines().length === 0) {
            <div
              class="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-400"
            >
              No transfer lines staged. Select a product and click "Add Line".
            </div>
          }
        </div>

        <div class="mt-4 flex items-center gap-3">
          <button
            class="pos-button"
            (click)="create()"
            [disabled]="sameStoreError || pendingLines().length === 0"
          >
            <app-icon name="send" size="1rem" ariaHidden="true"></app-icon> Create Transfer
          </button>
          @if (pendingLines().length > 0) {
            <button class="pos-secondary-button" (click)="clearForm()">Clear</button>
          }
        </div>
      </div>

      <!-- Transfers Table -->
      <div class="pos-section">
        <div class="section-head">
          <div>
            <div class="pos-label">Transfer History</div>
            <div class="text-lg font-semibold text-slate-900">All stock movement requests</div>
          </div>
          <div class="pos-tag">{{ transfers().length }} transfers</div>
        </div>
        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Ref #</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Route</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Lines</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Notes</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Created</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Completed</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              @for (transfer of transfers(); track transfer) {
                <tr class="align-middle hover:bg-slate-50">
                  <td class="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                    {{ transfer.transferNumber || 'TRF-' + transfer.id }}
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-medium text-slate-900">
                      {{ transfer.fromStoreName || 'Store #' + transfer.fromStoreId }}
                    </div>
                    <div class="flex items-center gap-1 text-xs text-slate-500">
                      <app-icon name="arrow_forward" size="0.85rem" ariaHidden="true"></app-icon>
                      {{ transfer.toStoreName || 'Store #' + transfer.toStoreId }}
                    </div>
                  </td>
                  <td class="px-4 py-3 text-slate-500">
                    @for (line of transfer.lines; track line) {
                      <div class="text-xs">
                        {{ line.productNameEn || 'Product #' + line.productId }}
                        <span class="font-semibold text-slate-700">
                          × {{ line.quantity | number: '1.0-2' }}</span
                        >
                        <span class="text-slate-400"> {{ line.stockUnitCode || 'EACH' }}</span>
                      </div>
                    }
                    @if (!transfer.lines?.length) {
                      <div class="text-slate-400">—</div>
                    }
                  </td>
                  <td class="px-4 py-3 text-xs text-slate-500">{{ transfer.notes || '—' }}</td>
                  <td class="px-4 py-3">
                    <span class="pos-pill" [ngClass]="transferStatusClass(transfer.status)">{{
                      transfer.status
                    }}</span>
                  </td>
                  <td class="px-4 py-3 text-xs text-slate-500">
                    {{ transfer.createdAt ? (transfer.createdAt | date: 'd MMM y, HH:mm') : '—' }}
                  </td>
                  <td class="px-4 py-3 text-xs text-slate-500">
                    {{
                      transfer.completedAt ? (transfer.completedAt | date: 'd MMM y, HH:mm') : '—'
                    }}
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex justify-end gap-2">
                      @if (transfer.status === 'DRAFT') {
                        <button
                          class="pos-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="complete(transfer.id)"
                        >
                          Complete
                        </button>
                      }
                      @if (transfer.status === 'DRAFT') {
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="cancel(transfer.id)"
                        >
                          Cancel
                        </button>
                      }
                      @if (transfer.status === 'COMPLETED') {
                        <span class="text-xs text-slate-400">Done</span>
                      }
                      @if (transfer.status === 'CANCELLED') {
                        <span class="text-xs text-slate-400">Cancelled</span>
                      }
                    </div>
                  </td>
                </tr>
              }
              @if (!transfers().length) {
                <tr>
                  <td colspan="8" class="px-4 py-8 text-center text-sm text-slate-400">
                    No stock transfers found.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
    `,
  ],
})
export class TransfersPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  transfers = signal<TransferRow[]>([]);
  trackedProducts = signal<TrackedProduct[]>([]);
  stores = signal<StoreOption[]>([{ id: 1, name: 'Main Store' }]);

  // Form state (plain properties — simpler since form is not shared across views)
  fromStoreId = 1;
  toStoreId = 1;
  notes = '';
  stagingLine: { productId: number | null; quantity: number } = { productId: null, quantity: 1 };
  pendingLines = signal<{ productId: number; quantity: number }[]>([]);

  get sameStoreError(): boolean {
    return this.fromStoreId === this.toStoreId;
  }

  constructor() {
    this.load();
    this.loadProducts();
    this.loadStores();
  }

  load(): void {
    this.api.get<TransferRow[]>('/api/inventory/transfers').subscribe({
      next: res => this.transfers.set(res || []),
      error: err => this.toast.error(err.error?.message || 'Failed to load transfers'),
    });
  }

  loadProducts(): void {
    this.api.get<TrackedProduct[]>('/api/products/inventory-catalog').subscribe({
      next: res => {
        this.trackedProducts.set(res || []);
        if (!this.stagingLine.productId && res?.length) {
          this.stagingLine.productId = res[0].id;
        }
      },
    });
  }

  loadStores(): void {
    this.api.get<StoreOption[]>('/api/stores').subscribe({
      next: res => {
        const stores = res?.length ? res : [{ id: 1, name: 'Main Store' }];
        this.stores.set(stores);
        if (stores.length >= 2) {
          this.fromStoreId = stores[0].id;
          this.toStoreId = stores[1].id;
        } else if (stores.length === 1) {
          this.fromStoreId = stores[0].id;
          this.toStoreId = stores[0].id;
        }
      },
      error: () => this.stores.set([{ id: 1, name: 'Main Store' }]),
    });
  }

  addLine(): void {
    if (!this.stagingLine.productId || this.stagingLine.quantity <= 0) return;
    this.pendingLines.update(lines => [
      ...lines,
      { productId: this.stagingLine.productId!, quantity: Number(this.stagingLine.quantity) },
    ]);
    this.stagingLine = { productId: this.stagingLine.productId, quantity: 1 };
  }

  removeLine(index: number): void {
    this.pendingLines.update(lines => lines.filter((_, i) => i !== index));
  }

  clearForm(): void {
    this.pendingLines.set([]);
    this.notes = '';
    this.stagingLine = { productId: this.stagingLine.productId, quantity: 1 };
  }

  create(): void {
    if (this.fromStoreId === this.toStoreId) {
      this.toast.error('Source and destination store must be different');
      return;
    }
    if (!this.pendingLines().length) {
      this.toast.error('Add at least one transfer line');
      return;
    }
    const payload = {
      fromStoreId: this.fromStoreId,
      toStoreId: this.toStoreId,
      notes: this.notes?.trim() || null,
      lines: this.pendingLines().map(l => ({ productId: l.productId, quantity: l.quantity })),
    };
    this.api.post('/api/inventory/transfers', payload).subscribe({
      next: () => {
        this.toast.success('Transfer created');
        this.clearForm();
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to create transfer'),
    });
  }

  complete(id: number): void {
    if (!window.confirm('Complete this transfer and move stock between stores?')) return;
    this.api.post(`/api/inventory/transfers/${id}/complete`, {}).subscribe({
      next: () => {
        this.toast.success('Transfer completed');
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to complete transfer'),
    });
  }

  cancel(id: number): void {
    if (!window.confirm('Cancel this draft transfer? No stock will be moved.')) return;
    this.api.post(`/api/inventory/transfers/${id}/cancel`, {}).subscribe({
      next: () => {
        this.toast.success('Transfer cancelled');
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to cancel transfer'),
    });
  }

  productName(productId: number): string {
    return this.trackedProducts().find(p => p.id === productId)?.nameEn ?? `Product #${productId}`;
  }

  productUnit(productId: number): string {
    return this.trackedProducts().find(p => p.id === productId)?.stockUnitCode ?? 'EACH';
  }

  transferStatusClass(status?: string): string {
    switch ((status || '').toUpperCase()) {
      case 'DRAFT':
        return 'pos-pill-warning';
      case 'COMPLETED':
        return 'pos-pill-success';
      case 'CANCELLED':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }
}
