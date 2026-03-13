import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { authSignal } from '../../core/auth/auth.store';
import { Product, Unit } from '../../pos/models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-suppliers-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, NgClass, DecimalPipe, DatePipe, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="storefront" size="1.25rem" ariaHidden="true"></app-icon> Vendor Management</div>
            <div class="pos-heading">Suppliers</div>
            <div class="pos-subtitle">Track approved vendors, purchasing terms, and supplier catalog links.</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200"><app-icon name="storefront" size="1rem" ariaHidden="true"></app-icon> {{ suppliers().length }} vendors</div>
            <button class="pos-secondary-button" (click)="loadSuppliers()"><app-icon name="refresh" size="1.1rem" ariaHidden="true"></app-icon> Refresh</button>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="list" size="1.25rem" ariaHidden="true"></app-icon> Vendor List</div>
            <div class="text-lg font-semibold text-slate-900">Current suppliers</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button *ngIf="canManageSuppliers()" class="pos-button" (click)="openSupplierDrawer()"><app-icon name="add_business" size="1.1rem" ariaHidden="true"></app-icon> Add Supplier</button>
          </div>
        </div>

        <div class="mt-4 supplier-toolbar">
          <div>
            <label class="pos-label">Search</label>
            <input class="pos-input" placeholder="Search supplier, contact, phone, email, or tax ID" [(ngModel)]="query" />
          </div>
          <div>
            <label class="pos-label">Status</label>
            <select class="pos-input" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
              <option [ngValue]="'all'">All</option>
              <option [ngValue]="'active'">Active</option>
              <option [ngValue]="'inactive'">Inactive</option>
            </select>
          </div>
          <div class="supplier-toolbar-actions">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">{{ filteredSuppliers().length }} results</div>
            <button class="pos-secondary-button" (click)="clearFilters()">Clear</button>
          </div>
        </div>

        <div *ngIf="filteredSuppliers().length === 0" class="mt-6 flex flex-col items-center justify-center py-12 text-center">
          <div class="text-5xl opacity-30"><app-icon name="storefront" size="5rem" ariaHidden="true"></app-icon></div>
          <div class="mt-3 text-sm font-semibold text-slate-600">No suppliers found</div>
          <div class="text-xs text-slate-400">Adjust the filters or add a new supplier</div>
        </div>

        <div class="mt-4 supplier-table-shell overflow-hidden">
          <div class="grid grid-cols-[1.45fr_1fr_0.9fr_0.7fr_0.8fr_0.9fr_0.7fr_0.7fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            <div>Supplier</div>
            <div>Contact</div>
            <div>Terms</div>
            <div>Catalog</div>
            <div>AP</div>
            <div>Last Purchase</div>
            <div>Status</div>
            <div class="text-right">Actions</div>
          </div>

          <div class="max-h-[32rem] divide-y divide-slate-200/70 overflow-y-auto bg-white/70">
            <div *ngFor="let supplier of filteredSuppliers()" class="group grid grid-cols-[1.45fr_1fr_0.9fr_0.7fr_0.8fr_0.9fr_0.7fr_0.7fr] items-center gap-3 px-4 py-3 transition hover:bg-blue-50/40">
              <div class="min-w-0">
                <a class="supplier-row-link line-clamp-1" [routerLink]="['/suppliers', supplier.id]">{{ supplier.name }}</a>
                <div class="text-xs text-slate-500 line-clamp-1">{{ supplier.defaultCurrency || 'KHR' }}<span *ngIf="supplier.taxId"> • Tax {{ supplier.taxId }}</span></div>
                <div class="text-xs text-slate-400 line-clamp-1">{{ supplier.address || 'No address' }}</div>
              </div>
              <div class="min-w-0 text-xs text-slate-500">
                <div class="line-clamp-1">{{ supplier.contactPerson || 'No contact' }}</div>
                <div class="line-clamp-1">{{ supplier.phone || 'No phone' }}</div>
                <div class="line-clamp-1">{{ supplier.email || 'No email' }}</div>
              </div>
              <div class="text-xs text-slate-500">
                <div class="line-clamp-1">{{ supplier.paymentTerms || 'No terms' }}</div>
                <div class="line-clamp-1">Lead {{ supplier.leadTimeDays || 0 }} day(s)</div>
              </div>
              <div>
                <div class="text-sm font-semibold text-slate-700">{{ supplier.catalogItemCount || 0 }}</div>
                <div class="text-xs text-slate-500">linked items</div>
              </div>
              <div>
                <div class="text-sm font-semibold text-slate-700">{{ supplier.openPayable | number:'1.2-2' }}</div>
                <div class="text-xs text-slate-500">open payable</div>
              </div>
              <div class="text-xs text-slate-500">{{ supplier.lastPurchaseDate ? (supplier.lastPurchaseDate | date:'mediumDate') : '—' }}</div>
              <div class="flex flex-wrap items-center gap-1">
                <span class="pos-pill" [ngClass]="supplier.active ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-slate-200 text-slate-600 border-slate-300'">
                  {{ supplier.active ? 'Active' : 'Inactive' }}
                </span>
              </div>
              <div class="relative flex justify-end">
                <div class="supplier-action-anchor">
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2 text-xs supplier-more-trigger"
                    [attr.data-supplier-id]="supplier.id"
                    (click)="toggleActionMenu(supplier.id)"
                  >
                    More
                  </button>
                  <div *ngIf="actionMenuSupplierId() === supplier.id" class="supplier-action-menu">
                    <a class="supplier-action-menu-item" [routerLink]="['/suppliers', supplier.id]" (click)="actionMenuSupplierId.set(null)">View</a>
                    <button class="supplier-action-menu-item" (click)="openCatalogDrawer(supplier)">Catalog</button>
                    <button *ngIf="canManageSuppliers()" class="supplier-action-menu-item" (click)="openSupplierDrawer(supplier)">Edit</button>
                    <button *ngIf="canManageSuppliers()" class="supplier-action-menu-item supplier-action-menu-item-danger" (click)="deleteSupplier(supplier)">Delete</button>
                  </div>
                </div>
              </div>
            </div>
          <div>
            <div *ngIf="filteredSuppliers().length === 0" class="px-4 py-8 text-center text-sm text-slate-400">No suppliers match the current search and filter.</div>
          </div>
        </div>

        <div class="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Supplier maintenance is separated from supplier catalog mapping. Open a supplier first, then manage purchasable items, SKU, purchase unit, and last cost in the catalog drawer.
        </div>
      </div>

      <div *ngIf="supplierDrawerOpen()" class="drawer-overlay" (click)="closeSupplierDrawer()"></div>
      <aside *ngIf="supplierDrawerOpen()" class="side-drawer" (click)="$event.stopPropagation()">
        <div class="drawer-header">
          <div>
            <div class="pos-label">Supplier</div>
            <div class="text-xl font-semibold text-slate-900">{{ supplierForm.id ? 'Edit Supplier' : 'New Supplier' }}</div>
          </div>
          <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeSupplierDrawer()">Close</button>
        </div>

        <div class="drawer-body">
          <div class="drawer-section">
            <div class="drawer-section-title">Basics</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">Supplier Name</label>
                <input class="pos-input" [(ngModel)]="supplierForm.name" />
              </div>
              <div>
                <label class="pos-label">Contact Person</label>
                <input class="pos-input" [(ngModel)]="supplierForm.contactPerson" />
              </div>
              <div>
                <label class="pos-label">Phone</label>
                <input class="pos-input" [(ngModel)]="supplierForm.phone" />
              </div>
              <div>
                <label class="pos-label">Email</label>
                <input class="pos-input" [(ngModel)]="supplierForm.email" />
              </div>
            </div>
          </div>

          <div class="drawer-section">
            <div class="drawer-section-title">Commercial</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">Payment Terms</label>
                <input class="pos-input" [(ngModel)]="supplierForm.paymentTerms" placeholder="Net 30, COD..." />
              </div>
              <div>
                <label class="pos-label">Lead Time (days)</label>
                <input class="pos-input" type="number" [(ngModel)]="supplierForm.leadTimeDays" />
              </div>
              <div>
                <label class="pos-label">Tax ID</label>
                <input class="pos-input" [(ngModel)]="supplierForm.taxId" />
              </div>
              <div>
                <label class="pos-label">Default Currency</label>
                <input class="pos-input" [(ngModel)]="supplierForm.defaultCurrency" />
              </div>
            </div>
          </div>

          <div class="drawer-section">
            <div class="drawer-section-title">Notes & Status</div>
            <div class="grid gap-3">
              <div>
                <label class="pos-label">Address</label>
                <textarea class="pos-input min-h-[100px]" [(ngModel)]="supplierForm.address"></textarea>
              </div>
              <div>
                <label class="pos-label">Notes</label>
                <textarea class="pos-input min-h-[100px]" [(ngModel)]="supplierForm.notes"></textarea>
              </div>
              <label class="toggle-card">
                <input type="checkbox" [(ngModel)]="supplierForm.active" />
                <span>Supplier active</span>
              </label>
            </div>
          </div>
        </div>

        <div class="drawer-footer">
          <button class="pos-secondary-button" (click)="closeSupplierDrawer()">Cancel</button>
          <button class="pos-button" (click)="saveSupplier()">Save Supplier</button>
        </div>
      </aside>

      <div *ngIf="catalogDrawerOpen()" class="drawer-overlay" (click)="closeCatalogDrawer()"></div>
      <aside *ngIf="catalogDrawerOpen()" class="side-drawer side-drawer-wide" (click)="$event.stopPropagation()">
        <div class="drawer-header">
          <div>
            <div class="pos-label">Supplier Catalog</div>
            <div class="text-xl font-semibold text-slate-900">{{ selectedSupplier()?.name }}</div>
          </div>
          <div class="flex gap-2">
            <button *ngIf="canManageCatalog()" class="pos-secondary-button min-h-0 px-3 py-2" (click)="addCatalogItem()">Add Item</button>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeCatalogDrawer()">Close</button>
          </div>
        </div>

        <div class="drawer-body">
          <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600" *ngIf="!catalogDependenciesLoaded() && canManageCatalog()">
            Loading purchasable products and units only when the catalog drawer is opened avoids unnecessary permission failures on the supplier list.
          </div>
          <div class="grid gap-3 mt-4">
            <div *ngFor="let item of catalogItems(); let i = index" class="rounded-2xl border border-slate-200 bg-white/90 p-4">
              <div class="grid gap-3 md:grid-cols-[1.3fr_0.8fr_0.75fr_0.75fr_0.75fr_auto]">
                <select class="pos-input" [ngModel]="item.productId" (ngModelChange)="updateCatalogItem(i, 'productId', $event)" [disabled]="!canManageCatalog()">
                  <option [ngValue]="null">Select product</option>
                  <option *ngFor="let product of purchasableProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
                </select>
                <input class="pos-input" [ngModel]="item.supplierSku" (ngModelChange)="updateCatalogItem(i, 'supplierSku', $event)" placeholder="Supplier SKU" [disabled]="!canManageCatalog()" />
                <select class="pos-input" [ngModel]="item.purchaseUnitId" (ngModelChange)="updateCatalogItem(i, 'purchaseUnitId', $event)" [disabled]="!canManageCatalog()">
                  <option [ngValue]="null">Unit</option>
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
                <input class="pos-input" type="number" [ngModel]="item.lastCost" (ngModelChange)="updateCatalogItem(i, 'lastCost', $event)" placeholder="Last cost" [disabled]="!canManageCatalog()" />
                <input class="pos-input" type="number" [ngModel]="item.minimumOrderQuantity" (ngModelChange)="updateCatalogItem(i, 'minimumOrderQuantity', $event)" placeholder="Min qty" [disabled]="!canManageCatalog()" />
                <button *ngIf="canManageCatalog()" class="pos-secondary-button" (click)="saveCatalogItem(item)">Save</button>
              </div>
              <div class="mt-3 grid gap-3 md:grid-cols-3">
                <input class="pos-input" type="number" [ngModel]="item.leadTimeDays" (ngModelChange)="updateCatalogItem(i, 'leadTimeDays', $event)" placeholder="Lead days" [disabled]="!canManageCatalog()" />
                <input class="pos-input" type="number" [ngModel]="item.packSize" (ngModelChange)="updateCatalogItem(i, 'packSize', $event)" placeholder="Pack size" [disabled]="!canManageCatalog()" />
                <label class="toggle-card">
                  <input type="checkbox" [ngModel]="item.active" (ngModelChange)="updateCatalogItem(i, 'active', $event)" [disabled]="!canManageCatalog()" />
                  <span>Catalog item active</span>
                </label>
              </div>
            </div>
            <div *ngIf="catalogItems().length === 0" class="text-sm text-slate-400">No supplier catalog rows yet.</div>
          </div>
        </div>
      </aside>
    </div>
  `,
  styles: [`
    .supplier-toolbar {
      display: grid;
      gap: 0.75rem;
      align-items: end;
      grid-template-columns: minmax(0, 1.35fr) minmax(11rem, 0.7fr) auto;
    }

    .supplier-toolbar-actions {
      display: flex;
      align-items: end;
      gap: 0.5rem;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .supplier-table-shell {
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      background: linear-gradient(180deg, #ffffff, #f8fafc);
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.05);
    }

    .supplier-row-link {
      color: #0f172a;
      text-decoration: none;
      font-weight: 700;
      transition: color 160ms ease;
    }

    .supplier-row-link:hover {
      color: #0f766e;
    }

    .drawer-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.42);
      z-index: 60;
    }

    .side-drawer {
      position: fixed;
      top: 0;
      right: 0;
      height: 100vh;
      width: min(640px, 100vw);
      background: #f8fafc;
      border-left: 1px solid #dbe4ee;
      box-shadow: -24px 0 48px rgba(15, 23, 42, 0.18);
      z-index: 61;
      display: flex;
      flex-direction: column;
    }

    .side-drawer-wide {
      width: min(900px, 100vw);
    }

    .drawer-header,
    .drawer-footer {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid #dbe4ee;
      background: rgba(255, 255, 255, 0.92);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .drawer-footer {
      border-top: 1px solid #dbe4ee;
      border-bottom: 0;
      justify-content: flex-end;
    }

    .drawer-body {
      flex: 1;
      overflow: auto;
      padding: 1.25rem;
      display: grid;
      gap: 1rem;
    }

    .drawer-section {
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid #dbe4ee;
      border-radius: 1rem;
      padding: 1rem;
    }

    .drawer-section-title {
      margin-bottom: 0.85rem;
      font-size: 0.75rem;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #64748b;
    }

    .supplier-action-anchor {
      position: relative;
    }

    .supplier-action-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 0.45rem);
      z-index: 30;
      display: grid;
      gap: 0.2rem;
      min-width: 12rem;
      padding: 0.45rem;
      border-radius: 1rem;
      border: 1px solid rgba(39, 105, 92, 0.12);
      background: rgba(255, 255, 255, 0.98);
      box-shadow: 0 16px 34px rgba(20, 46, 38, 0.14);
    }

    .supplier-action-menu-item {
      width: 100%;
      text-align: left;
      border-radius: 0.8rem;
      padding: 0.72rem 0.85rem;
      font-weight: 700;
      color: #16362d;
    }

    .supplier-action-menu-item:hover {
      background: #eef6f2;
    }

    .supplier-action-menu-item-danger {
      color: #b91c1c;
    }

    @media (max-width: 768px) {
      .side-drawer,
      .side-drawer-wide {
        width: 100vw;
      }
    }

    @media (max-width: 1024px) {
      .supplier-toolbar {
        grid-template-columns: 1fr;
      }

      .supplier-toolbar-actions {
        justify-content: flex-start;
      }
    }
  `]
})
export class SuppliersPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);

  authSignal = authSignal;
  suppliers = signal<any[]>([]);
  purchasableProducts = signal<Product[]>([]);
  units = signal<Unit[]>([]);
  catalogItems = signal<any[]>([]);
  selectedSupplier = signal<any | null>(null);
  actionMenuSupplierId = signal<number | null>(null);
  supplierDrawerOpen = signal(false);
  catalogDrawerOpen = signal(false);
  catalogDependenciesLoaded = signal(false);
  statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  query = '';
  supplierForm: any = this.emptySupplierForm();

  filteredSuppliers = computed(() => {
    const q = this.query.trim().toLowerCase();
    return this.suppliers().filter((supplier) => {
      if (this.statusFilter() === 'active' && !supplier.active) return false;
      if (this.statusFilter() === 'inactive' && supplier.active) return false;
      if (!q) return true;
      return [supplier.name, supplier.contactPerson, supplier.phone, supplier.email, supplier.address, supplier.taxId]
        .some((value: string) => (value || '').toLowerCase().includes(q));
    });
  });

  canManageSuppliers = computed(() => this.hasPermission('SUPPLIER_MANAGE') || this.hasPermission('PURCHASE_MANAGE') || this.hasRole('OWNER') || this.hasRole('MANAGER') || this.hasRole('ADMIN'));
  canManageCatalog = computed(() => this.hasPermission('SUPPLIER_MANAGE') || this.hasPermission('PURCHASE_MANAGE') || this.hasRole('OWNER') || this.hasRole('MANAGER') || this.hasRole('ADMIN'));

  constructor() {
    this.loadSuppliers();
  }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }
    if (!target.closest('.supplier-action-menu') && !target.closest('.supplier-more-trigger')) {
      this.actionMenuSupplierId.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  handleEscape() {
    this.actionMenuSupplierId.set(null);
  }

  private emptySupplierForm() {
    return {
      id: null,
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      paymentTerms: '',
      leadTimeDays: 0,
      taxId: '',
      defaultCurrency: 'KHR',
      active: true,
      notes: ''
    };
  }

  private hasPermission(permission: string) {
    const permissions = this.authSignal().user?.permissions || [];
    return permissions.includes(permission) || permissions.includes(`PERM_${permission}`);
  }

  private hasRole(role: string) {
    return !!this.authSignal().user?.roles?.includes(role);
  }

  loadSuppliers() {
    this.api.get<any[]>('/api/suppliers').subscribe({
      next: (res) => this.suppliers.set(res || []),
      error: (err) => this.toast.error(err.error?.message || 'Failed to load suppliers')
    });
  }

  clearFilters() {
    this.query = '';
    this.statusFilter.set('all');
  }

  ensureCatalogDependencies() {
    if (this.catalogDependenciesLoaded()) {
      return;
    }
    this.api.get<Product[]>('/api/products/purchasable-catalog').subscribe({
      next: (res) => {
        this.purchasableProducts.set(res || []);
        this.catalogDependenciesLoaded.set(true);
      },
      error: () => this.purchasableProducts.set([])
    });
    this.api.get<any>('/api/units?size=500&active=true').subscribe({
      next: (res) => this.units.set(Array.isArray(res) ? res : (res?.content || [])),
      error: () => this.units.set([])
    });
  }

  openSupplierDrawer(supplier?: any) {
    this.actionMenuSupplierId.set(null);
    this.supplierForm = supplier ? { ...supplier } : this.emptySupplierForm();
    this.supplierDrawerOpen.set(true);
  }

  closeSupplierDrawer() {
    this.supplierDrawerOpen.set(false);
    this.supplierForm = this.emptySupplierForm();
  }

  saveSupplier() {
    if (!this.canManageSuppliers()) {
      this.toast.error('You do not have permission to manage suppliers');
      return;
    }
    if (!this.supplierForm.name?.trim()) {
      this.toast.error('Supplier name is required');
      return;
    }
    const payload = {
      name: this.supplierForm.name.trim(),
      contactPerson: this.supplierForm.contactPerson?.trim() || null,
      phone: this.supplierForm.phone?.trim() || null,
      email: this.supplierForm.email?.trim() || null,
      address: this.supplierForm.address?.trim() || null,
      paymentTerms: this.supplierForm.paymentTerms?.trim() || null,
      leadTimeDays: Number(this.supplierForm.leadTimeDays || 0),
      taxId: this.supplierForm.taxId?.trim() || null,
      defaultCurrency: (this.supplierForm.defaultCurrency || 'KHR').trim().toUpperCase(),
      active: !!this.supplierForm.active,
      notes: this.supplierForm.notes?.trim() || null
    };
    const request = this.supplierForm.id
      ? this.api.put(`/api/suppliers/${this.supplierForm.id}`, payload)
      : this.api.post('/api/suppliers', payload);
    request.subscribe({
      next: () => {
        this.toast.success(this.supplierForm.id ? 'Supplier updated' : 'Supplier created');
        this.closeSupplierDrawer();
        this.loadSuppliers();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to save supplier')
    });
  }

  deleteSupplier(supplier: any) {
    this.actionMenuSupplierId.set(null);
    if (!this.canManageSuppliers()) {
      this.toast.error('You do not have permission to delete suppliers');
      return;
    }
    if (!window.confirm(`Delete supplier "${supplier.name}"?`)) {
      return;
    }
    this.api.delete(`/api/suppliers/${supplier.id}`).subscribe({
      next: () => {
        this.toast.success('Supplier deleted');
        this.loadSuppliers();
        if (this.selectedSupplier()?.id === supplier.id) {
          this.closeCatalogDrawer();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to delete supplier')
    });
  }

  openCatalogDrawer(supplier: any) {
    this.actionMenuSupplierId.set(null);
    this.selectedSupplier.set(supplier);
    this.catalogDrawerOpen.set(true);
    this.ensureCatalogDependencies();
    this.api.get<any[]>(`/api/supplier-catalog?supplierId=${supplier.id}`).subscribe({
      next: (res) => this.catalogItems.set(res || []),
      error: (err) => this.toast.error(err.error?.message || 'Failed to load supplier catalog')
    });
  }

  closeCatalogDrawer() {
    this.catalogDrawerOpen.set(false);
    this.selectedSupplier.set(null);
    this.catalogItems.set([]);
  }

  toggleActionMenu(supplierId: number) {
    this.actionMenuSupplierId.update((current) => current === supplierId ? null : supplierId);
  }

  addCatalogItem() {
    const supplier = this.selectedSupplier();
    if (!supplier || !this.canManageCatalog()) {
      return;
    }
    this.catalogItems.set([
      {
        supplierId: supplier.id,
        productId: null,
        supplierSku: '',
        purchaseUnitId: null,
        lastCost: 0,
        leadTimeDays: null,
        minimumOrderQuantity: null,
        packSize: null,
        active: true
      },
      ...this.catalogItems()
    ]);
  }

  updateCatalogItem(index: number, field: string, value: any) {
    this.catalogItems.set(this.catalogItems().map((item, i) => i === index
      ? {
          ...item,
          [field]: ['lastCost', 'purchaseUnitId', 'productId', 'leadTimeDays', 'minimumOrderQuantity', 'packSize'].includes(field)
            ? (value === '' || value === null ? null : Number(value))
            : value
        }
      : item));
  }

  unitDisplay(unit: Unit) {
    const primary = this.i18n.lang() === 'km'
      ? (unit.nameKm || unit.nameEn || unit.name || unit.code)
      : (unit.nameEn || unit.name || unit.nameKm || unit.code);
    return `${unit.code} • ${primary}`;
  }

  saveCatalogItem(item: any) {
    if (!this.canManageCatalog()) {
      this.toast.error('You do not have permission to manage supplier catalog');
      return;
    }
    const payload = {
      supplierId: item.supplierId || this.selectedSupplier()?.id,
      productId: item.productId,
      supplierSku: item.supplierSku?.trim() || null,
      purchaseUnitId: item.purchaseUnitId || null,
      lastCost: Number(item.lastCost || 0),
      leadTimeDays: item.leadTimeDays || null,
      minimumOrderQuantity: item.minimumOrderQuantity || null,
      packSize: item.packSize || null,
      active: item.active ?? true
    };
    const request = item.id
      ? this.api.put(`/api/supplier-catalog/${item.id}`, payload)
      : this.api.post('/api/supplier-catalog', payload);
    request.subscribe({
      next: () => {
        this.toast.success('Supplier catalog saved');
        if (this.selectedSupplier()) {
          this.openCatalogDrawer(this.selectedSupplier());
          this.loadSuppliers();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to save supplier catalog')
    });
  }
}
