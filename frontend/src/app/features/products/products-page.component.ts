import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { authSignal } from '../../core/auth/auth.store';
import { Category, Product } from '../../pos/models/product.model';

@Component({
  selector: 'app-products-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, NgClass],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">📦 Catalog</div>
            <div class="pos-heading">Products</div>
            <div class="pos-subtitle">Create, edit, and manage the items you sell.</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="pos-tag bg-amber-100 text-amber-700 border-amber-200">📦 {{ totalElements() }} items</div>
            <button class="pos-secondary-button" (click)="openCreateModal()">➕ Add Product</button>
            <button class="pos-secondary-button" (click)="loadProducts()">🔄 Refresh</button>
          </div>
        </div>
      </div>

      <!-- List Section -->
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">📋 Product List</div>
            <div class="text-lg font-semibold text-slate-900">Inventory items</div>
          </div>
          <div class="pos-tag bg-amber-100 text-amber-700 border-amber-200">📦 {{ products().length }} items</div>
        </div>

        <div class="mt-4 grid gap-3 lg:grid-cols-[1.4fr_1fr_0.7fr_auto]">
          <div>
            <label class="pos-label">Search</label>
            <input class="pos-input" placeholder="Search by SKU, barcode, or name" [(ngModel)]="query" (keyup.enter)="applyFilters()" />
          </div>
          <div>
            <label class="pos-label">Category</label>
            <select class="pos-input" [(ngModel)]="categoryFilter" (change)="applyFilters()">
              <option [ngValue]="null">All categories</option>
              <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Status</label>
            <select class="pos-input" [(ngModel)]="statusFilter" (change)="applyFilters()">
              <option [ngValue]="'ALL'">All</option>
              <option [ngValue]="'ACTIVE'">Active</option>
              <option [ngValue]="'INACTIVE'">Inactive</option>
            </select>
          </div>
          <div class="flex items-end gap-2">
            <button class="pos-button" (click)="applyFilters()">Search</button>
            <button class="pos-secondary-button" (click)="clearFilters()">Clear</button>
          </div>
        </div>
        
        <div *ngIf="products().length === 0" class="mt-6 flex flex-col items-center justify-center py-12 text-center">
          <div class="text-5xl opacity-30">📦</div>
          <div class="mt-3 text-sm font-semibold text-slate-600">No products yet</div>
          <div class="text-xs text-slate-400">Add your first product using the form above</div>
        </div>
        
        <div class="mt-4 overflow-hidden rounded-2xl border border-slate-200/70">
          <div class="grid grid-cols-[1.6fr_0.7fr_0.7fr_0.7fr_0.9fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            <div>Product</div>
            <div>Pricing</div>
            <div>Status</div>
            <div>Category</div>
            <div class="text-right">Actions</div>
          </div>

          <div class="max-h-96 divide-y divide-slate-200/70 overflow-y-auto bg-white/70">
            <div *ngFor="let p of filteredProducts()" class="group grid grid-cols-[1.6fr_0.7fr_0.7fr_0.7fr_0.9fr] items-center gap-3 px-4 py-3 transition hover:bg-amber-50/40">
              <div class="flex items-center gap-3 min-w-0">
                <div class="h-10 w-10 rounded-xl bg-slate-100 text-xl flex items-center justify-center overflow-hidden">
                  <img *ngIf="p.imageUrl" [src]="p.imageUrl" [alt]="p.nameEn" class="h-full w-full object-cover" />
                  <span *ngIf="!p.imageUrl">🍩</span>
                </div>
                <div class="min-w-0">
                  <div class="font-semibold text-slate-900 line-clamp-1">{{ p.nameEn }} / {{ p.nameKm }}</div>
                  <div class="text-xs text-slate-500 line-clamp-1">SKU: {{ p.sku }} • Barcode: {{ p.barcode }}</div>
                </div>
              </div>

              <div>
                <div class="text-xs text-slate-500">Cost (KHR)</div>
                <div class="font-semibold text-slate-700">៛ {{ p.cost }}</div>
                <div class="mt-1 text-xs text-slate-500">Price (KHR)</div>
                <div class="text-sm font-bold text-blue-600">៛ {{ p.price }}</div>
              </div>

              <div>
                <span class="pos-pill" [ngClass]="p.active ? 'pos-pill-success' : 'pos-pill-danger'">
                  {{ p.active ? 'Active' : 'Inactive' }}
                </span>
              </div>

              <div class="text-xs text-slate-500">
                <div *ngIf="p.categoryId">#{{ p.categoryId }}</div>
                <div *ngIf="!p.categoryId" class="text-slate-400">Unassigned</div>
              </div>

              <div class="flex justify-end gap-2">
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="openEditModal(p)">Edit</button>
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="remove(p)">Delete</button>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-xs text-slate-400">Page {{ page() + 1 }} of {{ totalPages() || 1 }}</div>
          <div class="flex gap-2">
            <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">Prev</button>
            <button class="pos-secondary-button" (click)="nextPage()" [disabled]="page() + 1 >= totalPages()">Next</button>
          </div>
        </div>
      </div>

      <div *ngIf="showFormModal()" class="pos-modal" (click)="closeFormModal()">
        <div class="pos-modal-card" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">🧾 Product Form</div>
              <div class="text-lg font-semibold text-slate-900">{{ isEditing() ? 'Edit Product' : 'Add Product' }}</div>
            </div>
            <div class="flex items-center gap-2">
              <div *ngIf="isEditing()" class="pos-tag bg-blue-100 text-blue-700 border-blue-200">Editing #{{ form().id }}</div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeFormModal()">Close</button>
            </div>
          </div>

          <div class="mt-6 grid gap-3 md:grid-cols-2">
            <div>
              <label class="pos-label">SKU</label>
              <input class="pos-input" placeholder="e.g., PROD001" [ngModel]="form().sku" (ngModelChange)="updateField('sku', $event)" />
            </div>
            <div>
              <label class="pos-label">Barcode</label>
              <input class="pos-input" placeholder="e.g., 8901234567890" [ngModel]="form().barcode" (ngModelChange)="updateField('barcode', $event)" />
            </div>
            <div>
              <label class="pos-label">Name (EN)</label>
              <input class="pos-input" placeholder="Product English name" [ngModel]="form().nameEn" (ngModelChange)="updateField('nameEn', $event)" />
            </div>
            <div>
              <label class="pos-label">Name (KM)</label>
              <input class="pos-input" placeholder="ឈ្មោះផលិតផល" [ngModel]="form().nameKm" (ngModelChange)="updateField('nameKm', $event)" />
            </div>
            <div>
              <label class="pos-label">Cost (KHR)</label>
              <input class="pos-input" placeholder="0" type="number" [ngModel]="form().cost" (ngModelChange)="updateNumber('cost', $event)" />
            </div>
            <div>
              <label class="pos-label">Price (KHR)</label>
              <input class="pos-input" placeholder="0" type="number" [ngModel]="form().price" (ngModelChange)="updateNumber('price', $event)" />
            </div>
            <div>
              <div class="flex items-center justify-between">
                <label class="pos-label">Category</label>
                <button
                  *ngIf="canManageCategory()"
                  class="pos-secondary-button min-h-0 px-2.5 py-1.5"
                  (click)="openQuickCategoryModal()"
                  title="Quick add category"
                >
                  ＋
                </button>
                <span *ngIf="!canManageCategory()" class="text-[10px] text-slate-400">No access</span>
              </div>
              <select class="pos-input" [ngModel]="form().categoryId" (ngModelChange)="updateField('categoryId', $event)">
                <option [ngValue]="null">Select category</option>
                <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.nameKm }} • {{ c.nameEn }}</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Active</label>
              <div class="flex items-center gap-2">
                <input type="checkbox" class="h-4 w-4" [checked]="form().active" (change)="updateField('active', $event.target.checked)" />
                <span class="text-sm text-slate-600">Available for sale</span>
              </div>
            </div>
            <div class="md:col-span-2">
              <label class="pos-label">Primary Image URL</label>
              <input class="pos-input" placeholder="https://..." [ngModel]="form().imageUrl" (ngModelChange)="updateField('imageUrl', $event)" />
            </div>
          </div>

          <div class="mt-4">
            <div class="flex items-center justify-between">
              <label class="pos-label">Additional Images</label>
              <button class="pos-secondary-button" (click)="addImage()">➕ Add Image</button>
            </div>
            <div *ngIf="form().images.length === 0" class="mt-2 text-xs text-slate-400">No extra images added.</div>
            <div *ngFor="let img of form().images; let i = index" class="mt-2 grid gap-2 md:grid-cols-[1fr_auto_auto]">
              <input class="pos-input" placeholder="https://..." [ngModel]="form().images[i].url" (ngModelChange)="updateImageUrl(i, $event)" />
              <button class="pos-secondary-button" [ngClass]="img.primary ? 'border-blue-300 text-blue-700' : ''" (click)="setPrimary(i)">
                {{ img.primary ? 'Primary' : 'Set Primary' }}
              </button>
              <button class="pos-secondary-button" (click)="removeImage(i)">Remove</button>
            </div>
          </div>

          <div class="mt-6 flex flex-wrap justify-end gap-2">
            <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">Reset</button>
            <button class="pos-button" (click)="save()" [disabled]="loading()">{{ isEditing() ? '💾 Save Changes' : '✨ Add Product' }}</button>
          </div>
        </div>
      </div>

      <div *ngIf="showQuickCategory() && canManageCategory()" class="pos-modal" (click)="cancelQuickCategory()">
        <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">Category</div>
              <div class="text-lg font-semibold text-slate-900">Quick Add</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="cancelQuickCategory()">Close</button>
          </div>

          <div class="mt-6 grid gap-3">
            <div>
              <label class="pos-label">Name (KM)</label>
              <input class="pos-input" placeholder="Category name (KM)" [ngModel]="quickCategoryKm()" (ngModelChange)="quickCategoryKm.set($event)" />
            </div>
            <div>
              <label class="pos-label">Name (EN)</label>
              <input class="pos-input" placeholder="Category name (EN)" [ngModel]="quickCategoryEn()" (ngModelChange)="quickCategoryEn.set($event)" />
            </div>
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="cancelQuickCategory()">Cancel</button>
            <button class="pos-button" (click)="createQuickCategory()" [disabled]="loading()">Add</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ProductsPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  authSignal = authSignal;

  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  loading = signal(false);
  query = '';
  categoryFilter: number | null = null;
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';
  page = signal(0);
  totalPages = signal(0);
  totalElements = signal(0);
  size = 20;

  form = signal(this.emptyForm());
  isEditing = computed(() => !!this.form().id);
  filteredProducts = computed(() => {
    const status = this.statusFilter;
    if (status === 'ALL') return this.products();
    return this.products().filter(p => (status === 'ACTIVE' ? p.active : !p.active));
  });
  showFormModal = signal(false);
  showQuickCategory = signal(false);
  quickCategoryKm = signal('');
  quickCategoryEn = signal('');

  canManageCategory = computed(() => {
    const perms = this.authSignal().user?.permissions || [];
    return perms.includes('CATEGORY_MANAGE') || perms.includes('PERM_CATEGORY_MANAGE');
  });

  constructor() {
    this.loadCategories();
    this.loadProducts();
  }

  private emptyForm() {
    return {
      id: null as number | null,
      sku: '',
      barcode: '',
      nameEn: '',
      nameKm: '',
      cost: 0,
      price: 0,
      active: true,
      categoryId: null as number | null,
      imageUrl: '',
      images: [] as { url: string; primary: boolean }[]
    };
  }

  loadCategories() {
    this.api.get<Category[]>('/api/categories').subscribe(res => this.categories.set(res || []));
  }

  loadProducts() {
    this.loading.set(true);
    const params: string[] = [];
    if (this.query) params.push(`q=${encodeURIComponent(this.query)}`);
    if (this.categoryFilter) params.push(`categoryId=${this.categoryFilter}`);
    params.push(`page=${this.page()}`);
    params.push(`size=${this.size}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    this.api.get<any>(`/api/products${qs}`).subscribe({
      next: res => {
        const content = res?.content || [];
        this.products.set(content);
        this.totalPages.set(res?.totalPages ?? 0);
        this.totalElements.set(res?.totalElements ?? content.length);
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to load products');
      },
      complete: () => this.loading.set(false)
    });
  }

  applyFilters() {
    this.page.set(0);
    this.loadProducts();
  }

  clearFilters() {
    this.query = '';
    this.categoryFilter = null;
    this.statusFilter = 'ALL';
    this.applyFilters();
  }

  previousPage() {
    if (this.page() === 0) return;
    this.page.set(this.page() - 1);
    this.loadProducts();
  }

  nextPage() {
    if (this.page() + 1 >= this.totalPages()) return;
    this.page.set(this.page() + 1);
    this.loadProducts();
  }

  updateField(field: string, value: any) {
    this.form.set({ ...this.form(), [field]: value });
  }

  updateNumber(field: string, value: any) {
    const num = value === '' ? 0 : Number(value);
    this.form.set({ ...this.form(), [field]: Number.isNaN(num) ? 0 : num });
  }

  addImage() {
    const images = [...this.form().images, { url: '', primary: this.form().images.length === 0 }];
    this.form.set({ ...this.form(), images });
  }

  updateImageUrl(index: number, value: string) {
    const images = this.form().images.map((img, i) => (i === index ? { ...img, url: value } : img));
    this.form.set({ ...this.form(), images });
  }

  setPrimary(index: number) {
    const images = this.form().images.map((img, i) => ({ ...img, primary: i === index }));
    this.form.set({ ...this.form(), images });
  }

  removeImage(index: number) {
    const images = this.form().images.filter((_, i) => i !== index);
    if (images.length > 0 && !images.some(img => img.primary)) {
      images[0].primary = true;
    }
    this.form.set({ ...this.form(), images });
  }

  resetForm() {
    this.form.set(this.emptyForm());
  }

  openCreateModal() {
    this.resetForm();
    this.showFormModal.set(true);
  }

  openEditModal(product: Product) {
    this.edit(product);
    this.showFormModal.set(true);
  }

  closeFormModal() {
    this.showFormModal.set(false);
  }

  openQuickCategoryModal() {
    if (!this.canManageCategory()) {
      this.toast.error('Access denied: missing category permission');
      return;
    }
    this.showQuickCategory.set(true);
  }

  cancelQuickCategory() {
    this.showQuickCategory.set(false);
    this.quickCategoryKm.set('');
    this.quickCategoryEn.set('');
  }

  createQuickCategory() {
    if (!this.canManageCategory()) {
      this.toast.error('Access denied: missing category permission');
      return;
    }
    const nameKm = this.quickCategoryKm().trim();
    const nameEn = this.quickCategoryEn().trim();
    if (!nameKm || !nameEn) {
      this.toast.error('Please enter both category names');
      return;
    }
    this.loading.set(true);
    this.api.post<any>('/api/categories', { nameKm, nameEn, active: true }).subscribe({
      next: (category) => {
        this.categories.set([category, ...this.categories()]);
        this.updateField('categoryId', category.id);
        this.toast.success('Category added');
        this.cancelQuickCategory();
      },
      error: (err: any) => {
        this.toast.error(err.error?.message || 'Failed to add category');
      },
      complete: () => this.loading.set(false)
    });
  }

  edit(product: Product) {
    const images = (product.images || []).map(img => ({
      url: img.url,
      primary: !!img.primary
    }));
    const imageUrl = product.imageUrl || images.find(img => img.primary)?.url || '';
    this.form.set({
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      nameEn: product.nameEn,
      nameKm: product.nameKm,
      cost: product.cost || 0,
      price: product.price,
      active: product.active ?? true,
      categoryId: product.categoryId ?? null,
      imageUrl,
      images
    });
  }

  save() {
    const payload = this.form();
    if (!payload.sku.trim() || !payload.barcode.trim() || !payload.nameEn.trim() || !payload.nameKm.trim()) {
      this.toast.error('Please fill in SKU, barcode, and names');
      return;
    }
    if (!payload.categoryId) {
      this.toast.error('Please select a category');
      return;
    }

    const images = payload.images
      .filter(img => img.url && img.url.trim())
      .map(img => ({ url: img.url.trim(), primary: img.primary }));
    if (images.length > 0 && !images.some(img => img.primary)) {
      images[0].primary = true;
    }

    const request = {
      sku: payload.sku.trim(),
      barcode: payload.barcode.trim(),
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      cost: payload.cost,
      price: payload.price,
      active: payload.active,
      categoryId: payload.categoryId,
      imageUrl: payload.imageUrl?.trim() || null,
      images
    };

    this.loading.set(true);
    const action = payload.id
      ? this.api.put(`/api/products/${payload.id}`, request)
      : this.api.post('/api/products', request);

    action.subscribe({
      next: () => {
        this.toast.success(payload.id ? 'Product updated' : 'Product created');
        this.resetForm();
        this.loadProducts();
        this.closeFormModal();
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to save product');
      },
      complete: () => this.loading.set(false)
    });
  }

  remove(product: Product) {
    if (!confirm(`Delete ${product.nameEn}?`)) return;
    this.api.delete(`/api/products/${product.id}`).subscribe({
      next: () => {
        this.toast.success('Product deleted');
        this.loadProducts();
      },
      error: (err: any) => {
        this.toast.error(err.error?.message || 'Failed to delete product');
      }
    });
  }
}
