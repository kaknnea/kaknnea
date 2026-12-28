import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface PriceListItemRow {
  id?: number;
  productId: number | null;
  productNameEn?: string;
  productNameKm?: string;
  price: number;
  minimumOrderQty: number | null;
}

interface PriceListRow {
  id: number;
  name: string;
  customerGroup: string | null;
  currencyCode: string;
  storeId: number | null;
  storeName: string | null;
  priority: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  items: PriceListItemRow[];
}

interface ProductOption {
  id: number;
  nameEn: string;
  nameKm?: string;
}

interface StoreOption {
  id: number;
  name: string;
}

@Component({
  selector: 'app-price-lists-page',
  imports: [FormsModule, NgClass, DatePipe, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Header -->
      <div class="pos-section">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="sell" size="1.25rem" ariaHidden="true"></app-icon> Pricing
            </div>
            <div class="pos-heading">Price Lists</div>
            <div class="pos-subtitle">Wholesale / Retail tier pricing with MOQ enforcement.</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">
              {{ priceLists().length }} lists
            </div>
            <button class="pos-button" (click)="openNew()">
              <app-icon name="add" size="1.1rem" ariaHidden="true"></app-icon> New Price List
            </button>
            <button class="pos-secondary-button" (click)="load()">
              <app-icon name="refresh" size="1.25rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>
      </div>

      <!-- Price list cards -->
      <div class="pos-section">
        @if (!priceLists().length) {
          <div class="flex flex-col items-center py-16 text-center">
            <app-icon name="sell" size="4rem" ariaHidden="true" class="text-slate-300"></app-icon>
            <div class="mt-3 text-sm font-semibold text-slate-500">No price lists yet</div>
            <div class="mt-1 text-xs text-slate-400">
              Create one to enable tier pricing for WHOLESALE or RETAIL customers
            </div>
            <button class="pos-button mt-4" (click)="openNew()">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon> Create Price List
            </button>
          </div>
        }

        @if (priceLists().length) {
          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            @for (pl of priceLists(); track pl) {
              <div
                class="relative rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md cursor-pointer"
                [ngClass]="pl.active ? 'border-slate-200' : 'border-slate-200 opacity-60'"
                (click)="openEdit(pl)"
              >
                <!-- Status dot -->
                <div class="absolute right-4 top-4 flex items-center gap-1.5">
                  <span
                    class="h-2 w-2 rounded-full"
                    [ngClass]="pl.active ? 'bg-emerald-500' : 'bg-slate-300'"
                  ></span>
                  <span
                    class="text-xs font-semibold"
                    [ngClass]="pl.active ? 'text-emerald-700' : 'text-slate-400'"
                  >
                    {{ pl.active ? 'Active' : 'Inactive' }}
                  </span>
                </div>
                <div class="pr-16">
                  <div class="text-base font-bold text-slate-900">{{ pl.name }}</div>
                  <div class="mt-1 flex flex-wrap items-center gap-1.5">
                    <span class="pos-pill" [ngClass]="groupClass(pl.customerGroup)">
                      {{ pl.customerGroup || 'All' }}
                    </span>
                    <span class="pos-pill bg-slate-100 text-slate-600 border-slate-200">
                      {{ pl.currencyCode }}
                    </span>
                    <span class="pos-pill bg-violet-100 text-violet-700 border-violet-200">
                      P{{ pl.priority }}
                    </span>
                  </div>
                </div>
                <div class="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div class="text-slate-400">Valid from</div>
                    <div class="font-semibold text-slate-700">
                      {{ pl.startsAt ? (pl.startsAt | date: 'd MMM y') : '—' }}
                    </div>
                  </div>
                  <div>
                    <div class="text-slate-400">Valid until</div>
                    <div class="font-semibold text-slate-700">
                      {{ pl.endsAt ? (pl.endsAt | date: 'd MMM y') : 'Open-ended' }}
                    </div>
                  </div>
                </div>
                <div class="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>{{ pl.items.length }} product{{ pl.items.length !== 1 ? 's' : '' }}</span>
                  @if (pl.storeName) {
                    <span class="text-slate-400">{{ pl.storeName }}</span>
                  }
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- ── CREATE / EDIT MODAL ───────────────────────────────── -->
      @if (showModal()) {
        <div class="pos-modal" (click)="closeModal()">
          <div class="pos-modal-card max-w-3xl" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between">
              <div>
                <div class="pos-label">
                  <app-icon name="sell" size="1.1rem" ariaHidden="true"></app-icon>
                  {{ editingId() ? 'Edit Price List' : 'New Price List' }}
                </div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ form.name || 'Unnamed list' }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="closeModal()"
              >
                ✕
              </button>
            </div>
            <!-- Header fields -->
            <div class="mt-5 grid gap-3 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label class="pos-label">Name <span class="text-rose-500">*</span></label>
                <input
                  class="pos-input"
                  placeholder="e.g. Wholesale KHR 2025"
                  [(ngModel)]="form.name"
                />
              </div>
              <div>
                <label class="pos-label">Customer Group <span class="text-rose-500">*</span></label>
                <select class="pos-input" [(ngModel)]="form.customerGroup">
                  <option value="">— All customers —</option>
                  <option value="WHOLESALE">Wholesale</option>
                  <option value="RETAIL">Retail</option>
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="BUSINESS">Business</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Currency</label>
                <input
                  class="pos-input font-mono uppercase"
                  placeholder="KHR"
                  [(ngModel)]="form.currencyCode"
                />
              </div>
              <div>
                <label class="pos-label"
                  >Priority <span class="text-xs text-slate-400">(higher = first)</span></label
                >
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  step="1"
                  [(ngModel)]="form.priority"
                />
              </div>
              <div>
                <label class="pos-label">Store</label>
                <select class="pos-input" [(ngModel)]="form.storeId">
                  <option [ngValue]="null">— All stores —</option>
                  @for (s of stores(); track s) {
                    <option [ngValue]="s.id">{{ s.name }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="pos-label">Valid From</label>
                <input class="pos-input" type="date" [(ngModel)]="form.startsAtDate" />
              </div>
              <div>
                <label class="pos-label">Valid Until</label>
                <input class="pos-input" type="date" [(ngModel)]="form.endsAtDate" />
              </div>
              <div
                class="sm:col-span-2 flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3"
              >
                <input
                  id="plActiveCheck"
                  type="checkbox"
                  class="h-4 w-4 rounded"
                  [(ngModel)]="form.active"
                />
                <label for="plActiveCheck" class="cursor-pointer">
                  <span class="text-sm font-semibold text-slate-700">Active</span>
                  <div class="text-xs text-slate-400">Only active lists are applied to sales</div>
                </label>
              </div>
            </div>
            <!-- Items -->
            <div class="mt-6">
              <div class="flex items-center justify-between">
                <div class="pos-label">Price List Items</div>
                <button class="pos-secondary-button text-xs" (click)="addItem()">
                  <app-icon name="add" size="0.9rem" ariaHidden="true"></app-icon> Add Product
                </button>
              </div>
              @if (!form.items.length) {
                <div
                  class="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400"
                >
                  No items yet — click "Add Product" to define prices
                </div>
              }
              @if (form.items.length) {
                <div class="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                  <table class="min-w-full divide-y divide-slate-200 text-sm">
                    <thead class="bg-slate-50">
                      <tr>
                        <th
                          class="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Product
                        </th>
                        <th
                          class="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Price
                        </th>
                        <th
                          class="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Min Qty
                        </th>
                        <th class="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 bg-white">
                      @for (item of form.items; track item; let i = $index) {
                        <tr>
                          <td class="px-3 py-2">
                            <select class="pos-input !text-xs" [(ngModel)]="item.productId">
                              <option [ngValue]="null" disabled>Select product</option>
                              @for (p of products(); track p) {
                                <option [ngValue]="p.id">
                                  {{ p.nameEn }}
                                  @if (p.nameKm) {
                                    <span> / {{ p.nameKm }}</span>
                                  }
                                </option>
                              }
                            </select>
                          </td>
                          <td class="px-3 py-2">
                            <input
                              class="pos-input !text-xs text-right"
                              type="number"
                              min="0"
                              step="1"
                              placeholder="0"
                              [(ngModel)]="item.price"
                            />
                          </td>
                          <td class="px-3 py-2">
                            <input
                              class="pos-input !text-xs text-right"
                              type="number"
                              min="0"
                              step="0.001"
                              placeholder="None"
                              [(ngModel)]="item.minimumOrderQty"
                            />
                          </td>
                          <td class="px-3 py-2 text-right">
                            <button
                              class="text-rose-400 hover:text-rose-600"
                              (click)="removeItem(i)"
                            >
                              <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeModal()">Cancel</button>
              <button
                class="pos-button"
                (click)="save()"
                [disabled]="saving() || !form.name.trim()"
              >
                <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
                {{ saving() ? 'Saving…' : editingId() ? 'Save Changes' : 'Create' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class PriceListsPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private currency = inject(CurrencyService);

  priceLists = signal<PriceListRow[]>([]);
  products = signal<ProductOption[]>([]);
  stores = signal<StoreOption[]>([]);
  saving = signal(false);
  showModal = signal(false);
  editingId = signal<number | null>(null);

  form: {
    name: string;
    customerGroup: string;
    currencyCode: string;
    storeId: number | null;
    priority: number;
    active: boolean;
    startsAtDate: string;
    endsAtDate: string;
    items: { productId: number | null; price: number; minimumOrderQty: number | null }[];
  } = this.blankForm();

  constructor() {
    this.currency.load();
    this.load();
    this.api
      .get<ProductOption[]>('/api/products/inventory-catalog')
      .subscribe({ next: res => this.products.set(res || []) });
    this.api
      .get<StoreOption[]>('/api/stores')
      .subscribe({ next: res => this.stores.set(res || []) });
  }

  load(): void {
    this.api
      .get<PriceListRow[]>('/api/price-lists')
      .subscribe({ next: res => this.priceLists.set(res || []) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form = this.blankForm();
    this.showModal.set(true);
  }

  openEdit(pl: PriceListRow): void {
    this.editingId.set(pl.id);
    this.form = {
      name: pl.name,
      customerGroup: pl.customerGroup || '',
      currencyCode: pl.currencyCode || this.currency.code(),
      storeId: pl.storeId ?? null,
      priority: pl.priority ?? 0,
      active: pl.active,
      startsAtDate: pl.startsAt ? pl.startsAt.substring(0, 10) : '',
      endsAtDate: pl.endsAt ? pl.endsAt.substring(0, 10) : '',
      items: pl.items.map(i => ({
        productId: i.productId,
        price: Number(i.price),
        minimumOrderQty: i.minimumOrderQty != null ? Number(i.minimumOrderQty) : null,
      })),
    };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  addItem(): void {
    this.form.items = [...this.form.items, { productId: null, price: 0, minimumOrderQty: null }];
  }

  removeItem(index: number): void {
    this.form.items = this.form.items.filter((_, i) => i !== index);
  }

  save(): void {
    if (!this.form.name.trim()) {
      this.toast.error('Name is required');
      return;
    }

    const validItems = this.form.items.filter(i => i.productId != null && i.price > 0);
    const payload = {
      name: this.form.name.trim(),
      customerGroup: this.form.customerGroup || null,
      currencyCode: (this.form.currencyCode || this.currency.code()).trim().toUpperCase(),
      storeId: this.form.storeId ?? null,
      priority: Number(this.form.priority) || 0,
      active: this.form.active,
      startsAt: this.form.startsAtDate ? new Date(this.form.startsAtDate).toISOString() : null,
      endsAt: this.form.endsAtDate ? new Date(this.form.endsAtDate).toISOString() : null,
      items: validItems.map(i => ({
        productId: Number(i.productId),
        price: Number(i.price),
        minimumOrderQty: i.minimumOrderQty != null ? Number(i.minimumOrderQty) : null,
      })),
    };

    this.saving.set(true);
    const id = this.editingId();
    const req = id
      ? this.api.put(`/api/price-lists/${id}`, payload)
      : this.api.post('/api/price-lists', payload);

    req.subscribe({
      next: () => {
        this.toast.success(id ? 'Price list updated' : 'Price list created');
        this.closeModal();
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to save'),
      complete: () => this.saving.set(false),
    });
  }

  groupClass(group: string | null): string {
    switch (group) {
      case 'WHOLESALE':
        return 'bg-violet-100 text-violet-700 border-violet-200';
      case 'RETAIL':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'BUSINESS':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'INDIVIDUAL':
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  }

  private blankForm() {
    return {
      name: '',
      customerGroup: 'WHOLESALE',
      currencyCode: this.currency.code(),
      storeId: null as number | null,
      priority: 0,
      active: true,
      startsAtDate: '',
      endsAtDate: '',
      items: [] as { productId: number | null; price: number; minimumOrderQty: number | null }[],
    };
  }
}
