import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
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
            <div class="pos-label"><app-icon name="storefront" size="1.25rem" ariaHidden="true"></app-icon> {{ t('suppliers.label') }}</div>
            <div class="pos-heading">{{ t('suppliers.heading') }}</div>
            <div class="pos-subtitle">{{ t('suppliers.subtitle') }}</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200"><app-icon name="storefront" size="1rem" ariaHidden="true"></app-icon> {{ suppliers().length }} {{ t('suppliers.vendors_count') }}</div>
            <button class="pos-secondary-button" (click)="loadSuppliers()"><app-icon name="refresh" size="1.1rem" ariaHidden="true"></app-icon> {{ t('suppliers.toolbar.refresh') }}</button>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="list" size="1.25rem" ariaHidden="true"></app-icon> {{ t('suppliers.toolbar.vendor_list') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.toolbar.current_suppliers') }}</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button *ngIf="canManageSuppliers()" class="pos-button" (click)="openSupplierDrawer()"><app-icon name="add_business" size="1.1rem" ariaHidden="true"></app-icon> {{ t('suppliers.toolbar.add') }}</button>
          </div>
        </div>

        <div class="mt-4 supplier-toolbar">
          <div>
            <label class="pos-label">{{ t('suppliers.toolbar.search') }}</label>
            <input class="pos-input" [placeholder]="t('suppliers.toolbar.search_placeholder')" [(ngModel)]="query" />
          </div>
          <div>
            <label class="pos-label">{{ t('suppliers.toolbar.status') }}</label>
            <select class="pos-input" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
              <option [ngValue]="'all'">{{ t('suppliers.toolbar.status_all') }}</option>
              <option [ngValue]="'active'">{{ t('suppliers.toolbar.status_active') }}</option>
              <option [ngValue]="'inactive'">{{ t('suppliers.toolbar.status_inactive') }}</option>
            </select>
          </div>
          <div class="supplier-toolbar-actions">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">{{ filteredSuppliers().length }} {{ t('suppliers.toolbar.results') }}</div>
            <button class="pos-secondary-button" (click)="clearFilters()">{{ t('suppliers.toolbar.clear') }}</button>
          </div>
        </div>

        <div *ngIf="filteredSuppliers().length === 0" class="mt-6 flex flex-col items-center justify-center py-12 text-center">
          <div class="text-5xl opacity-30"><app-icon name="storefront" size="5rem" ariaHidden="true"></app-icon></div>
          <div class="mt-3 text-sm font-semibold text-slate-600">{{ t('suppliers.empty.title') }}</div>
          <div class="text-xs text-slate-400">{{ t('suppliers.empty.adjust_filters') }}</div>
        </div>

        <div class="mt-4 supplier-table-shell overflow-hidden">
          <div class="grid grid-cols-[1.45fr_1fr_0.9fr_0.7fr_0.8fr_0.9fr_0.7fr_0.7fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            <div>{{ t('suppliers.table.supplier') }}</div>
            <div>{{ t('suppliers.table.contact') }}</div>
            <div>{{ t('suppliers.table.terms') }}</div>
            <div>{{ t('suppliers.table.catalog') }}</div>
            <div>{{ t('suppliers.table.ap') }}</div>
            <div>{{ t('suppliers.table.last_purchase') }}</div>
            <div>{{ t('suppliers.table.status') }}</div>
            <div class="text-right">{{ t('suppliers.table.actions') }}</div>
          </div>

          <div class="max-h-[32rem] divide-y divide-slate-200/70 overflow-y-auto bg-white/70">
            <div *ngFor="let supplier of filteredSuppliers()" class="group grid grid-cols-[1.45fr_1fr_0.9fr_0.7fr_0.8fr_0.9fr_0.7fr_0.7fr] items-center gap-3 px-4 py-3 transition hover:bg-blue-50/40">
              <div class="min-w-0">
                <a class="supplier-row-link line-clamp-1" [routerLink]="['/suppliers', supplier.id]">{{ supplier.name }}</a>
                <div class="text-xs text-slate-500 line-clamp-1">{{ supplier.defaultCurrency || t('suppliers.row.khr') }}<span *ngIf="supplier.taxId"> • {{ t('suppliers.row.tax') }} {{ supplier.taxId }}</span></div>
                <div class="text-xs text-slate-400 line-clamp-1">{{ supplier.address || t('suppliers.row.no_address') }}</div>
              </div>
              <div class="min-w-0 text-xs text-slate-500">
                <div class="line-clamp-1">{{ supplier.contactPerson || t('suppliers.row.no_contact') }}</div>
                <div class="line-clamp-1">{{ supplier.phone || t('suppliers.row.no_phone') }}</div>
                <div class="line-clamp-1">{{ supplier.email || t('suppliers.row.no_email') }}</div>
              </div>
              <div class="text-xs text-slate-500">
                <div class="line-clamp-1">{{ supplier.paymentTerms || t('suppliers.row.no_terms') }}</div>
                <div class="line-clamp-1">{{ t('suppliers.row.lead') }} {{ supplier.leadTimeDays || 0 }} {{ t('suppliers.row.day') }}</div>
              </div>
              <div>
                <div class="text-sm font-semibold text-slate-700">{{ supplier.catalogItemCount || 0 }}</div>
                <div class="text-xs text-slate-500">{{ t('suppliers.row.linked_items') }}</div>
              </div>
              <div>
                <div class="text-sm font-semibold text-slate-700">{{ supplier.openPayable | number:'1.2-2' }}</div>
                <div class="text-xs text-slate-500">{{ t('suppliers.row.open_payable') }}</div>
              </div>
              <div class="text-xs text-slate-500">{{ supplier.lastPurchaseDate ? (supplier.lastPurchaseDate | date:'mediumDate') : '—' }}</div>
              <div class="flex flex-wrap items-center gap-1">
                <span class="pos-pill" [ngClass]="supplier.active ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-slate-200 text-slate-600 border-slate-300'">
                  {{ supplier.active ? t('suppliers.row.active') : t('suppliers.row.inactive') }}
                </span>
              </div>
              <div class="relative flex justify-end">
                <div class="supplier-action-anchor">
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2 text-xs supplier-more-trigger"
                    [attr.data-supplier-id]="supplier.id"
                    (click)="toggleActionMenu(supplier.id)"
                  >
                    {{ t('suppliers.table.more') }}
                  </button>
                  <div *ngIf="actionMenuSupplierId() === supplier.id" class="supplier-action-menu">
                    <a class="supplier-action-menu-item" [routerLink]="['/suppliers', supplier.id]" (click)="actionMenuSupplierId.set(null)">{{ t('common.view') }}</a>
                    <button class="supplier-action-menu-item" (click)="openCatalogDrawer(supplier)">{{ t('suppliers.table.catalog') }}</button>
                    <button *ngIf="canManageSuppliers()" class="supplier-action-menu-item" (click)="openSupplierDrawer(supplier)">{{ t('common.edit') }}</button>
                    <button *ngIf="canManageSuppliers()" class="supplier-action-menu-item supplier-action-menu-item-danger" (click)="deleteSupplier(supplier)">{{ t('common.delete') }}</button>
                  </div>
                </div>
              </div>
            </div>
          <div>
            <div *ngIf="filteredSuppliers().length === 0" class="px-4 py-8 text-center text-sm text-slate-400">{{ t('suppliers.row.no_match') }}</div>
          </div>
        </div>

        <div class="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          {{ t('suppliers.tip') }}
        </div>
      </div>

      <!-- Delete confirmation strip -->
      <div *ngIf="deleteConfirmSupplier()" class="pos-section" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:0.875rem;padding:1rem 1.25rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
        <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.25rem">warning</span>
        <p style="flex:1;font-size:0.875rem;color:#431407;margin:0;">{{ t('suppliers.delete.prefix') }} <strong>{{ deleteConfirmSupplier()?.name }}</strong>{{ t('suppliers.delete.confirm') }}</p>
        <div style="display:flex;gap:0.5rem;">
          <button class="pos-secondary-button" (click)="deleteConfirmSupplier.set(null)">{{ t('suppliers.delete.cancel') }}</button>
          <button class="pos-button" style="background:#dc2626;border-color:#dc2626;" (click)="confirmDeleteSupplier()">{{ t('suppliers.delete.delete') }}</button>
        </div>
      </div>

      <div *ngIf="supplierDrawerOpen()" class="drawer-overlay" (click)="closeSupplierDrawer()"></div>
      <aside *ngIf="supplierDrawerOpen()" class="side-drawer" (click)="$event.stopPropagation()">
        <div class="drawer-header">
          <div>
            <div class="pos-label">{{ t('suppliers.form.label') }}</div>
            <div class="text-xl font-semibold text-slate-900">{{ supplierForm.id ? t('suppliers.form.edit') : t('suppliers.form.new') }}</div>
          </div>
          <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeSupplierDrawer()">{{ t('suppliers.form.close') }}</button>
        </div>

        <div class="drawer-body">
          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('suppliers.form.basics') }}</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('suppliers.form.name') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.name" />
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.contact_person') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.contactPerson" />
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.phone') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.phone" />
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.email') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.email" />
              </div>
            </div>
          </div>

          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('suppliers.form.commercial') }}</div>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">{{ t('suppliers.form.payment_terms') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.paymentTerms" [placeholder]="t('suppliers.form.payment_terms_placeholder')" />
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.lead_time') }}</label>
                <input class="pos-input" type="number" [(ngModel)]="supplierForm.leadTimeDays" />
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.tax_id') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.taxId" />
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.currency') }}</label>
                <input class="pos-input" [(ngModel)]="supplierForm.defaultCurrency" />
              </div>
            </div>
          </div>

          <div class="drawer-section">
            <div class="drawer-section-title">{{ t('suppliers.form.notes_status') }}</div>
            <div class="grid gap-3">
              <div>
                <label class="pos-label">{{ t('suppliers.form.address') }}</label>
                <textarea class="pos-input min-h-[100px]" [(ngModel)]="supplierForm.address"></textarea>
              </div>
              <div>
                <label class="pos-label">{{ t('suppliers.form.notes') }}</label>
                <textarea class="pos-input min-h-[100px]" [(ngModel)]="supplierForm.notes"></textarea>
              </div>
              <label class="toggle-card">
                <input type="checkbox" [(ngModel)]="supplierForm.active" />
                <span>{{ t('suppliers.form.status_active') }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="drawer-footer">
          <button class="pos-secondary-button" (click)="closeSupplierDrawer()">{{ t('suppliers.form.cancel') }}</button>
          <button class="pos-button" (click)="saveSupplier()">{{ t('suppliers.form.save') }}</button>
        </div>
      </aside>

      <div *ngIf="catalogDrawerOpen()" class="drawer-overlay" (click)="closeCatalogDrawer()"></div>
      <aside *ngIf="catalogDrawerOpen()" class="side-drawer side-drawer-wide" (click)="$event.stopPropagation()">
        <div class="drawer-header">
          <div>
            <div class="pos-label">{{ t('suppliers.catalog.label') }}</div>
            <div class="text-xl font-semibold text-slate-900">{{ selectedSupplier()?.name }}</div>
          </div>
          <div class="flex gap-2">
            <button *ngIf="canManageCatalog()" class="pos-secondary-button min-h-0 px-3 py-2" (click)="addCatalogItem()">{{ t('suppliers.catalog.add_item') }}</button>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeCatalogDrawer()">{{ t('suppliers.catalog.close') }}</button>
          </div>
        </div>

        <div class="drawer-body">
          <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600" *ngIf="!catalogDependenciesLoaded() && canManageCatalog()">
            {{ t('suppliers.catalog.loading_note') }}
          </div>
          <div class="grid gap-3 mt-4">
            <div *ngFor="let item of catalogItems(); let i = index" class="rounded-2xl border border-slate-200 bg-white/90 p-4">
              <div class="grid gap-3 md:grid-cols-[1.3fr_0.8fr_0.75fr_0.75fr_0.75fr_auto]">
                <select class="pos-input" [ngModel]="item.productId" (ngModelChange)="updateCatalogItem(i, 'productId', $event)" [disabled]="!canManageCatalog()">
                  <option [ngValue]="null">{{ t('suppliers.catalog.select_product') }}</option>
                  <option *ngFor="let product of purchasableProducts()" [ngValue]="product.id">{{ product.nameEn }}</option>
                </select>
                <input class="pos-input" [ngModel]="item.supplierSku" (ngModelChange)="updateCatalogItem(i, 'supplierSku', $event)" [placeholder]="t('suppliers.catalog.sku')" [disabled]="!canManageCatalog()" />
                <select class="pos-input" [ngModel]="item.purchaseUnitId" (ngModelChange)="updateCatalogItem(i, 'purchaseUnitId', $event)" [disabled]="!canManageCatalog()">
                  <option [ngValue]="null">{{ t('suppliers.catalog.unit') }}</option>
                  <option *ngFor="let unit of units()" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                </select>
                <input class="pos-input" type="number" [ngModel]="item.lastCost" (ngModelChange)="updateCatalogItem(i, 'lastCost', $event)" [placeholder]="t('suppliers.catalog.last_cost')" [disabled]="!canManageCatalog()" />
                <input class="pos-input" type="number" [ngModel]="item.minimumOrderQuantity" (ngModelChange)="updateCatalogItem(i, 'minimumOrderQuantity', $event)" [placeholder]="t('suppliers.catalog.min_qty')" [disabled]="!canManageCatalog()" />
                <button *ngIf="canManageCatalog()" class="pos-secondary-button" (click)="saveCatalogItem(item)">{{ t('suppliers.catalog.save') }}</button>
              </div>
              <div class="mt-3 grid gap-3 md:grid-cols-3">
                <input class="pos-input" type="number" [ngModel]="item.leadTimeDays" (ngModelChange)="updateCatalogItem(i, 'leadTimeDays', $event)" [placeholder]="t('suppliers.catalog.lead_days')" [disabled]="!canManageCatalog()" />
                <input class="pos-input" type="number" [ngModel]="item.packSize" (ngModelChange)="updateCatalogItem(i, 'packSize', $event)" [placeholder]="t('suppliers.catalog.pack_size')" [disabled]="!canManageCatalog()" />
                <label class="toggle-card">
                  <input type="checkbox" [ngModel]="item.active" (ngModelChange)="updateCatalogItem(i, 'active', $event)" [disabled]="!canManageCatalog()" />
                  <span>{{ t('suppliers.catalog.catalog_item_active') }}</span>
                </label>
              </div>
            </div>
            <div *ngIf="catalogItems().length === 0" class="text-sm text-slate-400">{{ t('suppliers.catalog.no_rows') }}</div>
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
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  t = (key: string) => this.i18n.t(key);

  authSignal = authSignal;
  suppliers = signal<any[]>([]);
  purchasableProducts = signal<Product[]>([]);
  units = signal<Unit[]>([]);
  catalogItems = signal<any[]>([]);
  selectedSupplier = signal<any | null>(null);
  actionMenuSupplierId = signal<number | null>(null);
  deleteConfirmSupplier = signal<any | null>(null);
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
    this.currency.load();
    this.loadSuppliers();
    if (this.route.snapshot.queryParamMap.get('create') === '1') {
      this.openSupplierDrawer();
    }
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
      defaultCurrency: this.currency.code(),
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
      error: (err) => this.toast.error(err.error?.message || this.t('suppliers.toast.load_failed'))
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
      this.toast.error(this.t('suppliers.toast.no_permission_manage'));
      return;
    }
    if (!this.supplierForm.name?.trim()) {
      this.toast.error(this.t('suppliers.toast.name_required'));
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
      defaultCurrency: (this.supplierForm.defaultCurrency || this.currency.code()).trim().toUpperCase(),
      active: !!this.supplierForm.active,
      notes: this.supplierForm.notes?.trim() || null
    };
    const request = this.supplierForm.id
      ? this.api.put(`/api/suppliers/${this.supplierForm.id}`, payload)
      : this.api.post('/api/suppliers', payload);
    request.subscribe({
      next: () => {
        this.toast.success(this.supplierForm.id ? this.t('suppliers.toast.updated') : this.t('suppliers.toast.created'));
        this.closeSupplierDrawer();
        this.loadSuppliers();
      },
      error: (err) => this.toast.error(err.error?.message || this.t('suppliers.toast.save_failed'))
    });
  }

  deleteSupplier(supplier: any) {
    this.actionMenuSupplierId.set(null);
    if (!this.canManageSuppliers()) {
      this.toast.error(this.t('suppliers.toast.no_permission_delete'));
      return;
    }
    this.deleteConfirmSupplier.set(supplier);
  }

  confirmDeleteSupplier() {
    const supplier = this.deleteConfirmSupplier();
    if (!supplier) return;
    this.deleteConfirmSupplier.set(null);
    this.api.delete(`/api/suppliers/${supplier.id}`).subscribe({
      next: () => {
        this.toast.success(this.t('suppliers.toast.deleted'));
        this.loadSuppliers();
        if (this.selectedSupplier()?.id === supplier.id) {
          this.closeCatalogDrawer();
        }
      },
      error: (err) => this.toast.error(err.error?.message || this.t('suppliers.toast.delete_failed'))
    });
  }

  openCatalogDrawer(supplier: any) {
    this.actionMenuSupplierId.set(null);
    this.selectedSupplier.set(supplier);
    this.catalogDrawerOpen.set(true);
    this.ensureCatalogDependencies();
    this.api.get<any[]>(`/api/supplier-catalog?supplierId=${supplier.id}`).subscribe({
      next: (res) => this.catalogItems.set(res || []),
      error: (err) => this.toast.error(err.error?.message || this.t('suppliers.toast.catalog_loaded_failed'))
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
      this.toast.error(this.t('suppliers.toast.catalog_no_permission'));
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
        this.toast.success(this.t('suppliers.toast.catalog_saved'));
        if (this.selectedSupplier()) {
          this.openCatalogDrawer(this.selectedSupplier());
          this.loadSuppliers();
        }
      },
      error: (err) => this.toast.error(err.error?.message || this.t('suppliers.toast.catalog_save_failed'))
    });
  }
}
