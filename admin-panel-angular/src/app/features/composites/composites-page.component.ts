import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface BundleComponent {
  componentProductId: number;
  componentProductNameEn?: string;
  componentQuantity: number;
}

interface BundleProduct {
  id: number;
  sku: string;
  barcode: string;
  nameEn: string;
  nameKm: string;
  imageUrl: string | null;
  cost: number;
  price: number;
  active: boolean;
  sellable: boolean;
  purchasable: boolean;
  trackInventory: boolean;
  lowStockThreshold: number;
  productType: string;
  categoryId: number | null;
  bundleMode: string | null;
  bundleComponents: BundleComponent[];
  saleUnitId: number | null;
  purchaseUnitId: number | null;
  stockUnitId: number | null;
  stockUnitCode: string | null;
  stock: number | null;
}

interface InventoryProduct {
  id: number;
  nameEn: string;
  stock: number | null;
  stockUnitCode: string | null;
}

@Component({
  selector: 'app-composites-page',
  imports: [NgClass, FormsModule, DecimalPipe, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Header -->
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="deployed_code" size="1.2rem" ariaHidden="true"></app-icon>
              Catalog
            </div>
            <div class="pos-heading">Composite Items</div>
            <div class="pos-subtitle">
              Products assembled from multiple components. Configure bundle mode and ingredient
              ratios.
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button class="pos-secondary-button" (click)="loadAll()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
            <a class="pos-button" [routerLink]="['/products']">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon> New Bundle
            </a>
          </div>
        </div>
      </div>

      <!-- Stats -->
      <div class="grid gap-4 md:grid-cols-3">
        <div class="pos-section">
          <div class="text-xs text-slate-500">Total Bundles</div>
          <div class="text-2xl font-semibold text-slate-900">{{ bundles().length }}</div>
          <div class="text-xs text-slate-400">Composite products defined</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Assemblable Now</div>
          <div class="text-2xl font-semibold text-emerald-700">{{ availableCount() }}</div>
          <div class="text-xs text-slate-400">All components in stock</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Blocked (stock short)</div>
          <div class="text-2xl font-semibold text-rose-600">{{ blockedCount() }}</div>
          <div class="text-xs text-slate-400">One or more components insufficient</div>
        </div>
      </div>

      <!-- Edit panel (shown when editing) -->
      @if (editingId() !== null) {
        <div class="pos-section">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="pos-label">Edit Composite</div>
              <div class="text-lg font-semibold text-slate-900">{{ editForm.nameEn }}</div>
            </div>
            <button class="pos-secondary-button" (click)="cancelEdit()">
              <app-icon name="close" size="1rem" ariaHidden="true"></app-icon> Cancel
            </button>
          </div>
          <div class="mt-4">
            <label class="pos-label">Bundle Mode</label>
            <select class="pos-input md:w-80" [(ngModel)]="editForm.bundleMode">
              <option ngValue="ASSEMBLED_ON_SALE">
                Assembled on Sale — deduct components when sold
              </option>
              <option ngValue="PREBUILT_STOCK">
                Pre-built Stock — deduct finished bundle from stock
              </option>
            </select>
            <p class="mt-1 text-xs text-slate-400">
              @if (editForm.bundleMode === 'ASSEMBLED_ON_SALE') {
                <span>
                  Each time this bundle is sold, the component stock is reduced proportionally.
                </span>
              }
              @if (editForm.bundleMode === 'PREBUILT_STOCK') {
                <span>
                  The bundle itself must be stocked. Build it first via a Production order.
                </span>
              }
            </p>
          </div>
          <!-- Components -->
          <div class="mt-5">
            <div class="flex items-center justify-between">
              <div class="pos-label !mb-0">Components</div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="addEditLine()"
              >
                <app-icon name="add" size="0.9rem" ariaHidden="true"></app-icon> Add Component
              </button>
            </div>
            <div class="mt-3 grid gap-2">
              @for (line of editForm.lines; track line; let i = $index) {
                <div
                  class="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 lg:grid-cols-[1.6fr_0.6fr_auto]"
                >
                  <select
                    class="pos-input"
                    [(ngModel)]="line.componentProductId"
                    (ngModelChange)="line.componentProductId = $event"
                  >
                    <option [ngValue]="0" disabled>Select product</option>
                    @for (p of inventoryProducts(); track p) {
                      <option [ngValue]="p.id">
                        {{ p.nameEn }}{{ p.stockUnitCode ? ' • ' + p.stockUnitCode : '' }} ({{
                          stockOf(p.id) | number: '1.0-2'
                        }}
                        on hand)
                      </option>
                    }
                  </select>
                  <input
                    class="pos-input"
                    type="number"
                    min="0.001"
                    step="0.001"
                    [(ngModel)]="line.componentQuantity"
                    placeholder="Qty"
                  />
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2 text-xs text-rose-600"
                    (click)="removeEditLine(i)"
                  >
                    <app-icon name="delete_outline" size="1rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
              }
            </div>
            @if (editForm.lines.length === 0) {
              <div
                class="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-4 text-center text-sm text-slate-400"
              >
                No components. Add at least one ingredient.
              </div>
            }
          </div>
          <div class="mt-4 flex gap-3">
            <button
              class="pos-button"
              (click)="saveEdit()"
              [disabled]="saving() || editForm.lines.length === 0 || !editForm.bundleMode"
            >
              <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
              {{ saving() ? 'Saving…' : 'Save Changes' }}
            </button>
          </div>
        </div>
      }

      <!-- Bundles table -->
      <div class="pos-section">
        <div class="flex items-center justify-between gap-4">
          <div>
            <div class="pos-label">All Composite Products</div>
            <div class="text-lg font-semibold text-slate-900">Bundle definitions</div>
          </div>
          <div class="pos-tag">{{ bundles().length }} bundles</div>
        </div>

        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Product</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Mode</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Components</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Eff. Stock</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              @for (bundle of bundles(); track bundle) {
                <tr
                  class="align-middle hover:bg-slate-50"
                  [ngClass]="editingId() === bundle.id ? 'bg-indigo-50/40' : ''"
                >
                  <td class="px-4 py-3">
                    <div class="font-medium text-slate-900">{{ bundle.nameEn }}</div>
                    <div class="text-xs text-slate-400">{{ bundle.sku }}</div>
                  </td>
                  <td class="px-4 py-3">
                    <span
                      class="pos-pill"
                      [ngClass]="
                        bundle.bundleMode === 'ASSEMBLED_ON_SALE'
                          ? 'pos-pill-info'
                          : 'pos-pill-muted'
                      "
                    >
                      {{
                        bundle.bundleMode === 'ASSEMBLED_ON_SALE'
                          ? 'Assembled'
                          : bundle.bundleMode === 'PREBUILT_STOCK'
                            ? 'Pre-built'
                            : '—'
                      }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    @for (comp of bundle.bundleComponents; track comp) {
                      <div class="text-xs text-slate-500">
                        {{ compName(comp.componentProductId) }}
                        <span class="font-semibold text-slate-700 ml-0.5"
                          >× {{ comp.componentQuantity | number: '1.0-4' }}</span
                        >
                        <span
                          class="ml-1"
                          [ngClass]="
                            stockOf(comp.componentProductId) >= comp.componentQuantity
                              ? 'text-emerald-600'
                              : 'text-rose-500'
                          "
                        >
                          ({{ stockOf(comp.componentProductId) | number: '1.0-2' }} on hand)
                        </span>
                      </div>
                    }
                    @if (!bundle.bundleComponents?.length) {
                      <span class="text-xs text-slate-400">No components</span>
                    }
                  </td>
                  <td class="px-4 py-3 text-right">
                    @if (bundle.bundleMode === 'ASSEMBLED_ON_SALE') {
                      <span
                        class="font-semibold"
                        [ngClass]="
                          (effectiveStock(bundle) ?? 0) > 0 ? 'text-slate-900' : 'text-rose-600'
                        "
                      >
                        {{ effectiveStock(bundle) ?? '—' }}
                      </span>
                      <div class="text-xs text-slate-400">assembl.</div>
                    }
                    @if (bundle.bundleMode !== 'ASSEMBLED_ON_SALE') {
                      <span class="text-slate-400 text-xs">see stock</span>
                    }
                  </td>
                  <td class="px-4 py-3">
                    <span
                      class="pos-pill"
                      [ngClass]="bundle.active ? 'pos-pill-success' : 'pos-pill-muted'"
                    >
                      {{ bundle.active ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex justify-end gap-2">
                      @if (editingId() !== bundle.id) {
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="startEdit(bundle)"
                        >
                          Edit
                        </button>
                      }
                      @if (editingId() === bundle.id) {
                        <span class="text-xs text-indigo-600 font-medium py-1.5 px-2"
                          >Editing…</span
                        >
                      }
                    </div>
                  </td>
                </tr>
              }
              @if (!bundles().length) {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-sm text-slate-400">
                    No composite products yet.
                    <a [routerLink]="['/products']" class="text-indigo-600 underline ml-1">
                      Go to Products and set a product type to BUNDLE.
                    </a>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [],
})
export class CompositesPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  bundles = signal<BundleProduct[]>([]);
  inventoryProducts = signal<InventoryProduct[]>([]);

  editingId = signal<number | null>(null);
  saving = signal(false);

  editForm: {
    nameEn: string;
    bundleMode: string;
    lines: { componentProductId: number; componentQuantity: number }[];
    _bundle: BundleProduct | null;
  } = { nameEn: '', bundleMode: 'ASSEMBLED_ON_SALE', lines: [], _bundle: null };

  // Computed stats (ASSEMBLED_ON_SALE only — pre-built doesn't have runtime assembly)
  availableCount = computed(
    () =>
      this.bundles().filter(
        b => b.bundleMode === 'ASSEMBLED_ON_SALE' && (this.effectiveStock(b) ?? 0) > 0
      ).length
  );

  blockedCount = computed(
    () =>
      this.bundles().filter(
        b =>
          b.bundleMode === 'ASSEMBLED_ON_SALE' &&
          (this.effectiveStock(b) ?? 0) <= 0 &&
          (b.bundleComponents?.length ?? 0) > 0
      ).length
  );

  constructor() {
    this.loadAll();
  }

  loadAll(): void {
    this.api
      .get<{ content: BundleProduct[] }>('/api/products?productType=BUNDLE&size=200')
      .subscribe({ next: res => this.bundles.set(res?.content || []) });

    this.api
      .get<InventoryProduct[]>('/api/products/inventory-catalog')
      .subscribe({ next: res => this.inventoryProducts.set(res || []) });
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  stockOf(productId: number): number {
    return Number(this.inventoryProducts().find(p => p.id === productId)?.stock ?? 0);
  }

  compName(productId: number): string {
    return this.inventoryProducts().find(p => p.id === productId)?.nameEn ?? `#${productId}`;
  }

  effectiveStock(bundle: BundleProduct): number | null {
    if (bundle.bundleMode !== 'ASSEMBLED_ON_SALE') return null;
    if (!bundle.bundleComponents?.length) return null;
    let min = Infinity;
    for (const comp of bundle.bundleComponents) {
      const qty = comp.componentQuantity;
      if (!qty || qty <= 0) continue;
      const onHand = this.stockOf(comp.componentProductId);
      const can = onHand / qty;
      if (can < min) min = can;
    }
    return min === Infinity ? 0 : Math.floor(min);
  }

  // -------------------------------------------------------------------------
  // Edit
  // -------------------------------------------------------------------------

  startEdit(bundle: BundleProduct): void {
    this.editingId.set(bundle.id);
    this.editForm = {
      nameEn: bundle.nameEn,
      bundleMode: bundle.bundleMode || 'ASSEMBLED_ON_SALE',
      lines: (bundle.bundleComponents || []).map(c => ({
        componentProductId: c.componentProductId,
        componentQuantity: Number(c.componentQuantity),
      })),
      _bundle: bundle,
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editForm = { nameEn: '', bundleMode: 'ASSEMBLED_ON_SALE', lines: [], _bundle: null };
  }

  addEditLine(): void {
    this.editForm.lines = [...this.editForm.lines, { componentProductId: 0, componentQuantity: 1 }];
  }

  removeEditLine(index: number): void {
    this.editForm.lines = this.editForm.lines.filter((_, i) => i !== index);
  }

  saveEdit(): void {
    const bundle = this.editForm._bundle;
    if (!bundle) return;
    const validLines = this.editForm.lines.filter(
      l => l.componentProductId && l.componentProductId > 0
    );
    if (!validLines.length) {
      this.toast.error('Add at least one component');
      return;
    }

    this.saving.set(true);

    // Reconstruct full ProductRequest preserving all existing product fields
    const payload = {
      sku: bundle.sku,
      barcode: bundle.barcode,
      nameEn: bundle.nameEn,
      nameKm: bundle.nameKm,
      imageUrl: bundle.imageUrl,
      cost: bundle.cost,
      price: bundle.price,
      active: bundle.active,
      sellable: bundle.sellable,
      purchasable: bundle.purchasable,
      trackInventory: bundle.trackInventory,
      productType: 'BUNDLE',
      lowStockThreshold: bundle.lowStockThreshold,
      categoryId: bundle.categoryId,
      saleUnitId: bundle.saleUnitId,
      purchaseUnitId: bundle.purchaseUnitId,
      stockUnitId: bundle.stockUnitId,
      bundleMode: this.editForm.bundleMode,
      bundleComponents: validLines.map(l => ({
        componentProductId: l.componentProductId,
        componentQuantity: Number(l.componentQuantity),
      })),
    };

    this.api.put(`/api/products/${bundle.id}`, payload).subscribe({
      next: () => {
        this.toast.success('Bundle updated');
        this.cancelEdit();
        this.loadAll();
        this.saving.set(false);
      },
      error: err => {
        this.toast.error(err.error?.message || 'Failed to update bundle');
        this.saving.set(false);
      },
    });
  }
}
