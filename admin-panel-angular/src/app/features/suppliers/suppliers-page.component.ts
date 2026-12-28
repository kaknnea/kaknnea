import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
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
  imports: [FormsModule, NgClass, DecimalPipe, DatePipe, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <section class="vendor-hero">
        <div class="vendor-hero-top">
          <h1>{{ t('suppliers.heading') }}</h1>
          <div class="vendor-hero-actions">
            <button class="qb-outline-button" type="button">
              {{ t('suppliers.toolbar.prepare_1099') }}
              <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            @if (canManageSuppliers()) {
              <button class="qb-green-split-button" type="button" (click)="openSupplierDrawer()">
                <span>{{ t('suppliers.toolbar.new_vendor') }}</span>
                <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
              </button>
            }
          </div>
        </div>

        <div class="vendor-kpi-bar" aria-label="Vendor summary">
          <div class="vendor-kpi-segment vendor-kpi-blue">
            <div class="vendor-kpi-caption">{{ t('suppliers.kpi.unbilled') }}</div>
            <div class="vendor-kpi-value">{{ money(0) }}</div>
            <div class="vendor-kpi-sub">0 {{ t('suppliers.kpi.purchase_orders') }}</div>
          </div>
          <div class="vendor-kpi-segment vendor-kpi-orange">
            <div class="vendor-kpi-caption">{{ t('suppliers.kpi.unpaid') }}</div>
            <div class="vendor-kpi-value">{{ money(totalOpenPayable()) }}</div>
            <div class="vendor-kpi-sub">
              {{ vendorsWithOpenBalance() }} {{ t('suppliers.kpi.open_bills') }}
            </div>
          </div>
          <div class="vendor-kpi-segment vendor-kpi-gray">
            <div class="vendor-kpi-caption">{{ t('suppliers.kpi.vendor_count') }}</div>
            <div class="vendor-kpi-value">{{ activeVendorCount() }}</div>
            <div class="vendor-kpi-sub">{{ t('suppliers.kpi.active_vendors') }}</div>
          </div>
          <div class="vendor-kpi-segment vendor-kpi-green">
            <div class="vendor-kpi-caption">{{ t('suppliers.kpi.paid') }}</div>
            <div class="vendor-kpi-value">{{ money(0) }}</div>
            <div class="vendor-kpi-sub">0 {{ t('suppliers.kpi.paid_last_30') }}</div>
          </div>
        </div>
      </section>

      <section class="vendor-list-card">
        <div class="vendor-toolbar">
          <button class="qb-batch-button" type="button">
            {{ t('suppliers.toolbar.batch_actions') }}
            <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
          </button>

          <div class="vendor-search">
            <app-icon name="search" size="1.2rem" ariaHidden="true"></app-icon>
            <input
              [placeholder]="t('suppliers.toolbar.find_vendor')"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
            />
          </div>

          <select
            class="vendor-status-select"
            [ngModel]="statusFilter()"
            (ngModelChange)="statusFilter.set($event)"
          >
            <option [ngValue]="'all'">{{ t('suppliers.toolbar.status_all') }}</option>
            <option [ngValue]="'active'">{{ t('suppliers.toolbar.status_active') }}</option>
            <option [ngValue]="'inactive'">{{ t('suppliers.toolbar.status_inactive') }}</option>
          </select>

          <div class="vendor-toolbar-spacer"></div>

          <div class="vendor-icon-actions">
            <button
              type="button"
              class="qb-icon-button"
              (click)="loadSuppliers()"
              [attr.aria-label]="t('suppliers.toolbar.refresh')"
            >
              <app-icon name="refresh" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            <button
              type="button"
              class="qb-icon-button"
              [attr.aria-label]="t('suppliers.toolbar.print')"
            >
              <app-icon name="print" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            <button
              type="button"
              class="qb-icon-button"
              [attr.aria-label]="t('suppliers.toolbar.export')"
            >
              <app-icon name="upload" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            <button
              type="button"
              class="qb-icon-button"
              [attr.aria-label]="t('suppliers.toolbar.settings')"
            >
              <app-icon name="settings" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>

        @if (filteredSuppliers().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">
              <app-icon name="storefront" size="5rem" ariaHidden="true"></app-icon>
            </div>
            <div class="mt-3 text-sm font-semibold text-slate-600">
              {{ t('suppliers.empty.title') }}
            </div>
            <div class="text-xs text-slate-400">{{ t('suppliers.empty.adjust_filters') }}</div>
          </div>
        }

        @if (filteredSuppliers().length > 0) {
          <div class="supplier-table-shell">
            <div class="vendor-table-header">
              <div class="vendor-checkbox-cell"><input type="checkbox" /></div>
              <div>{{ t('suppliers.table.vendor_company') }}</div>
              <div>{{ t('suppliers.table.phone') }}</div>
              <div>{{ t('suppliers.table.email') }}</div>
              <div class="text-right">{{ t('suppliers.table.open_balance') }}</div>
              <div class="text-right">{{ t('suppliers.table.actions') }}</div>
            </div>
            <div class="vendor-table-body">
              @for (supplier of filteredSuppliers(); track supplier) {
                <div class="vendor-table-row">
                  <div class="vendor-checkbox-cell"><input type="checkbox" /></div>
                  <div class="min-w-0">
                    <a
                      class="supplier-row-link line-clamp-1"
                      [routerLink]="['/suppliers', supplier.id]"
                      >{{ supplier.name }}</a
                    >
                    <div class="vendor-company-sub line-clamp-1">
                      {{
                        supplier.contactPerson || supplier.address || t('suppliers.row.no_contact')
                      }}
                    </div>
                    <div class="vendor-company-meta line-clamp-1">
                      <span>{{ supplier.defaultCurrency || t('suppliers.row.khr') }}</span>
                      @if (supplier.paymentTerms) {
                        <span> • {{ supplier.paymentTerms }}</span>
                      }
                      @if (supplier.taxId) {
                        <span> • {{ t('suppliers.row.tax') }} {{ supplier.taxId }}</span>
                      }
                    </div>
                  </div>
                  <div class="vendor-muted">{{ supplier.phone || '—' }}</div>
                  <div class="vendor-muted">{{ supplier.email || '—' }}</div>
                  <div class="vendor-open-balance">{{ money(supplier.openPayable || 0) }}</div>
                  <div>
                    <div class="supplier-action-anchor">
                      <div class="vendor-row-action">
                        <a
                          class="vendor-primary-action"
                          [routerLink]="
                            supplier.openPayable > 0
                              ? ['/purchases/payments']
                              : ['/purchases/bills/new']
                          "
                          [queryParams]="
                            supplier.openPayable > 0
                              ? { supplierId: supplier.id, create: '1' }
                              : { supplierId: supplier.id }
                          "
                        >
                          {{
                            supplier.openPayable > 0
                              ? t('suppliers.table.make_payment')
                              : t('suppliers.table.create_bill')
                          }}
                        </a>
                        <button
                          type="button"
                          class="vendor-action-caret supplier-more-trigger"
                          [attr.data-supplier-id]="supplier.id"
                          (click)="toggleActionMenu(supplier.id)"
                          aria-label="More vendor actions"
                        >
                          <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
                        </button>
                      </div>
                      @if (actionMenuSupplierId() === supplier.id) {
                        <div class="supplier-action-menu">
                          <a
                            class="supplier-action-menu-item"
                            [routerLink]="['/suppliers', supplier.id]"
                            (click)="actionMenuSupplierId.set(null)"
                            >{{ t('common.view') }}</a
                          >
                          <a
                            class="supplier-action-menu-item"
                            [routerLink]="['/purchases/bills/new']"
                            [queryParams]="{ supplierId: supplier.id }"
                            (click)="actionMenuSupplierId.set(null)"
                            >{{ t('suppliers.table.create_bill') }}</a
                          >
                          <a
                            class="supplier-action-menu-item"
                            [routerLink]="['/purchases/payments']"
                            [queryParams]="{ supplierId: supplier.id, create: '1' }"
                            (click)="actionMenuSupplierId.set(null)"
                            >{{ t('suppliers.table.make_payment') }}</a
                          >
                          <button
                            class="supplier-action-menu-item"
                            (click)="openCatalogDrawer(supplier)"
                          >
                            {{ t('suppliers.table.catalog') }}
                          </button>
                          @if (canManageSuppliers()) {
                            <button
                              class="supplier-action-menu-item"
                              (click)="openSupplierDrawer(supplier)"
                            >
                              {{ t('common.edit') }}
                            </button>
                          }
                          @if (canManageSuppliers()) {
                            <button
                              class="supplier-action-menu-item supplier-action-menu-item-danger"
                              (click)="deleteSupplier(supplier)"
                            >
                              {{ t('common.delete') }}
                            </button>
                          }
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <div class="vendor-list-footer">
          {{ filteredSuppliers().length }} {{ t('suppliers.toolbar.results') }}
        </div>
      </section>

      <!-- Delete confirmation strip -->
      @if (deleteConfirmSupplier()) {
        <div
          class="pos-section"
          style="background:#fff7ed;border:1px solid #fed7aa;border-radius:0.875rem;padding:1rem 1.25rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;"
        >
          <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.25rem"
            >warning</span
          >
          <p style="flex:1;font-size:0.875rem;color:#431407;margin:0;">
            {{ t('suppliers.delete.prefix') }} <strong>{{ deleteConfirmSupplier()?.name }}</strong
            >{{ t('suppliers.delete.confirm') }}
          </p>
          <div style="display:flex;gap:0.5rem;">
            <button class="pos-secondary-button" (click)="deleteConfirmSupplier.set(null)">
              {{ t('suppliers.delete.cancel') }}
            </button>
            <button
              class="pos-button"
              style="background:#dc2626;border-color:#dc2626;"
              (click)="confirmDeleteSupplier()"
            >
              {{ t('suppliers.delete.delete') }}
            </button>
          </div>
        </div>
      }

      @if (supplierDrawerOpen()) {
        <div class="drawer-overlay" (click)="closeSupplierDrawer()"></div>
      }
      @if (supplierDrawerOpen()) {
        <aside class="side-drawer" (click)="$event.stopPropagation()">
          <div class="drawer-header">
            <div>
              <div class="pos-label">{{ t('suppliers.form.label') }}</div>
              <div class="text-xl font-semibold text-slate-900">
                {{ supplierForm.id ? t('suppliers.form.edit') : t('suppliers.form.new') }}
              </div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeSupplierDrawer()">
              {{ t('suppliers.form.close') }}
            </button>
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
                  <input
                    class="pos-input"
                    [(ngModel)]="supplierForm.paymentTerms"
                    [placeholder]="t('suppliers.form.payment_terms_placeholder')"
                  />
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
                  <textarea
                    class="pos-input min-h-[100px]"
                    [(ngModel)]="supplierForm.address"
                  ></textarea>
                </div>
                <div>
                  <label class="pos-label">{{ t('suppliers.form.notes') }}</label>
                  <textarea
                    class="pos-input min-h-[100px]"
                    [(ngModel)]="supplierForm.notes"
                  ></textarea>
                </div>
                <label class="toggle-card">
                  <input type="checkbox" [(ngModel)]="supplierForm.active" />
                  <span>{{ t('suppliers.form.status_active') }}</span>
                </label>
              </div>
            </div>
          </div>
          <div class="drawer-footer">
            <button class="pos-secondary-button" (click)="closeSupplierDrawer()">
              {{ t('suppliers.form.cancel') }}
            </button>
            <button class="pos-button" (click)="saveSupplier()">
              {{ t('suppliers.form.save') }}
            </button>
          </div>
        </aside>
      }

      @if (catalogDrawerOpen()) {
        <div class="drawer-overlay" (click)="closeCatalogDrawer()"></div>
      }
      @if (catalogDrawerOpen()) {
        <aside class="side-drawer side-drawer-wide" (click)="$event.stopPropagation()">
          <div class="drawer-header">
            <div>
              <div class="pos-label">{{ t('suppliers.catalog.label') }}</div>
              <div class="text-xl font-semibold text-slate-900">{{ selectedSupplier()?.name }}</div>
            </div>
            <div class="flex gap-2">
              @if (canManageCatalog()) {
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="addCatalogItem()">
                  {{ t('suppliers.catalog.add_item') }}
                </button>
              }
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeCatalogDrawer()">
                {{ t('suppliers.catalog.close') }}
              </button>
            </div>
          </div>
          <div class="drawer-body">
            @if (!catalogDependenciesLoaded() && canManageCatalog()) {
              <div
                class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
              >
                {{ t('suppliers.catalog.loading_note') }}
              </div>
            }
            <div class="grid gap-3 mt-4">
              @for (item of catalogItems(); track item; let i = $index) {
                <div class="rounded-2xl border border-slate-200 bg-white/90 p-4">
                  <div class="grid gap-3 md:grid-cols-[1.3fr_0.8fr_0.75fr_0.75fr_0.75fr_auto]">
                    <select
                      class="pos-input"
                      [ngModel]="item.productId"
                      (ngModelChange)="updateCatalogItem(i, 'productId', $event)"
                      [disabled]="!canManageCatalog()"
                    >
                      <option [ngValue]="null">{{ t('suppliers.catalog.select_product') }}</option>
                      @for (product of purchasableProducts(); track product) {
                        <option [ngValue]="product.id">{{ product.nameEn }}</option>
                      }
                    </select>
                    <input
                      class="pos-input"
                      [ngModel]="item.supplierSku"
                      (ngModelChange)="updateCatalogItem(i, 'supplierSku', $event)"
                      [placeholder]="t('suppliers.catalog.sku')"
                      [disabled]="!canManageCatalog()"
                    />
                    <select
                      class="pos-input"
                      [ngModel]="item.purchaseUnitId"
                      (ngModelChange)="updateCatalogItem(i, 'purchaseUnitId', $event)"
                      [disabled]="!canManageCatalog()"
                    >
                      <option [ngValue]="null">{{ t('suppliers.catalog.unit') }}</option>
                      @for (unit of units(); track unit) {
                        <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                      }
                    </select>
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="item.lastCost"
                      (ngModelChange)="updateCatalogItem(i, 'lastCost', $event)"
                      [placeholder]="t('suppliers.catalog.last_cost')"
                      [disabled]="!canManageCatalog()"
                    />
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="item.minimumOrderQuantity"
                      (ngModelChange)="updateCatalogItem(i, 'minimumOrderQuantity', $event)"
                      [placeholder]="t('suppliers.catalog.min_qty')"
                      [disabled]="!canManageCatalog()"
                    />
                    @if (canManageCatalog()) {
                      <button class="pos-secondary-button" (click)="saveCatalogItem(item)">
                        {{ t('suppliers.catalog.save') }}
                      </button>
                    }
                  </div>
                  <div class="mt-3 grid gap-3 md:grid-cols-3">
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="item.leadTimeDays"
                      (ngModelChange)="updateCatalogItem(i, 'leadTimeDays', $event)"
                      [placeholder]="t('suppliers.catalog.lead_days')"
                      [disabled]="!canManageCatalog()"
                    />
                    <input
                      class="pos-input"
                      type="number"
                      [ngModel]="item.packSize"
                      (ngModelChange)="updateCatalogItem(i, 'packSize', $event)"
                      [placeholder]="t('suppliers.catalog.pack_size')"
                      [disabled]="!canManageCatalog()"
                    />
                    <label class="toggle-card">
                      <input
                        type="checkbox"
                        [ngModel]="item.active"
                        (ngModelChange)="updateCatalogItem(i, 'active', $event)"
                        [disabled]="!canManageCatalog()"
                      />
                      <span>{{ t('suppliers.catalog.catalog_item_active') }}</span>
                    </label>
                  </div>
                </div>
              }
              @if (catalogItems().length === 0) {
                <div class="text-sm text-slate-400">{{ t('suppliers.catalog.no_rows') }}</div>
              }
            </div>
          </div>
        </aside>
      }
    </div>
  `,
  styles: [
    `
      .vendor-hero {
        margin: -0.75rem -0.75rem 0;
        padding: 1.5rem 1.5rem 2rem;
        background: #eef3f5;
        border-bottom: 1px solid #dbe4ea;
      }

      .vendor-hero-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 2.25rem;
      }

      .vendor-hero h1 {
        margin: 0;
        color: #1f2933;
        font-size: clamp(2rem, 3vw, 3.1rem);
        font-weight: 500;
        letter-spacing: 0;
      }

      .vendor-hero-actions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }

      .qb-outline-button,
      .qb-green-split-button,
      .qb-batch-button,
      .qb-icon-button {
        border: 1px solid #a9b5bd;
        background: #fff;
        color: #1f2933;
        min-height: 2.75rem;
        padding: 0 1.1rem;
        border-radius: 999px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        transition:
          background 120ms ease,
          border-color 120ms ease,
          color 120ms ease;
      }

      .qb-outline-button:hover,
      .qb-batch-button:hover,
      .qb-icon-button:hover {
        border-color: #6b7280;
        background: #f8fafc;
      }

      .qb-green-split-button {
        border-color: #2ca01c;
        background: #2ca01c;
        color: #fff;
        padding-right: 0.85rem;
      }

      .qb-green-split-button:hover {
        background: #238b18;
        border-color: #238b18;
      }

      .vendor-kpi-bar {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr 1fr;
        gap: 0.45rem;
        align-items: stretch;
      }

      .vendor-kpi-segment {
        min-height: 6rem;
        padding: 1rem 1.2rem;
        color: #fff;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }

      .vendor-kpi-caption {
        margin-bottom: 0.55rem;
        color: rgba(255, 255, 255, 0.86);
        font-size: 0.9rem;
        font-weight: 700;
      }

      .vendor-kpi-value {
        font-size: clamp(1.6rem, 2.4vw, 2.25rem);
        line-height: 1;
        font-weight: 500;
      }

      .vendor-kpi-sub {
        margin-top: 0.45rem;
        color: rgba(255, 255, 255, 0.92);
        font-size: 0.82rem;
        font-weight: 800;
        text-transform: uppercase;
      }

      .vendor-kpi-blue {
        background: #0d7fc8;
      }
      .vendor-kpi-orange {
        background: #ff8000;
      }
      .vendor-kpi-gray {
        background: #b7bbc1;
      }
      .vendor-kpi-green {
        background: #63b800;
      }

      .vendor-list-card {
        margin-top: 1.5rem;
        padding: 1.5rem;
        background: #fff;
        border: 1px solid #dde5ea;
        border-radius: 0.25rem;
        box-shadow: 0 12px 26px rgba(15, 23, 42, 0.06);
      }

      .vendor-toolbar {
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1rem;
      }

      .qb-batch-button {
        min-width: 12rem;
        border-color: #1f2933;
        color: #1f2933;
        font-size: 1rem;
      }

      .vendor-search {
        width: min(28rem, 100%);
        height: 2.85rem;
        border: 1px solid #cbd5e1;
        background: #fff;
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0 0.9rem;
      }

      .vendor-search input {
        width: 100%;
        border: 0;
        outline: 0;
        color: #111827;
        font-size: 1rem;
        background: transparent;
      }

      .vendor-search input::placeholder {
        color: #9aa4b2;
        font-style: italic;
      }

      .vendor-status-select {
        min-height: 2.85rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.25rem;
        background: #fff;
        padding: 0 0.8rem;
        color: #334155;
        font-weight: 700;
      }

      .vendor-toolbar-spacer {
        flex: 1;
      }

      .vendor-icon-actions {
        display: flex;
        align-items: center;
        gap: 0.45rem;
      }

      .qb-icon-button {
        width: 2.55rem;
        min-height: 2.55rem;
        padding: 0;
        border-radius: 0.25rem;
        color: #60717b;
      }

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
        border-radius: 0;
        background: #fff;
        box-shadow: none;
        overflow: visible;
      }

      .vendor-table-header,
      .vendor-table-row {
        display: grid;
        grid-template-columns: 3rem minmax(18rem, 1.6fr) minmax(9rem, 0.9fr) minmax(
            14rem,
            1.2fr
          ) minmax(9rem, 0.8fr) minmax(12rem, 0.85fr);
        align-items: center;
        gap: 0.75rem;
      }

      .vendor-table-header {
        min-width: 66rem;
        background: #f0f2f5;
        border-bottom: 1px solid #cfd8df;
        color: #334155;
        font-size: 0.9rem;
        font-weight: 800;
        text-transform: uppercase;
      }

      .vendor-table-header > div {
        min-height: 3.3rem;
        display: flex;
        align-items: center;
        padding: 0 0.75rem;
        border-right: 1px solid #d7dde3;
      }

      .vendor-table-header > div:last-child {
        justify-content: flex-end;
        border-right: 0;
      }

      .vendor-table-body {
        min-width: 66rem;
        background: #fff;
      }

      .vendor-table-row {
        min-height: 5.2rem;
        border-bottom: 1px solid #dce2e7;
        color: #374151;
      }

      .vendor-table-row:hover {
        background: #f8fbfa;
      }

      .vendor-table-row > div {
        padding: 0 0.75rem;
      }

      .vendor-checkbox-cell {
        justify-content: center !important;
        display: flex;
        align-items: center;
      }

      .vendor-checkbox-cell input {
        width: 1.45rem;
        height: 1.45rem;
        border: 1px solid #b6c0c8;
      }

      .vendor-company-sub {
        margin-top: 0.25rem;
        color: #6b7280;
        font-size: 0.92rem;
      }

      .vendor-company-meta {
        margin-top: 0.15rem;
        color: #9ca3af;
        font-size: 0.82rem;
      }

      .vendor-muted {
        color: #6b7280;
        font-size: 0.98rem;
      }

      .vendor-open-balance {
        color: #4b5563;
        text-align: right;
        font-weight: 700;
      }

      .vendor-row-action {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.4rem;
      }

      .vendor-primary-action {
        color: #0b6f8f;
        text-decoration: none;
        font-weight: 800;
        white-space: nowrap;
      }

      .vendor-primary-action:hover {
        color: #084f64;
        text-decoration: underline;
      }

      .vendor-action-caret {
        width: 2rem;
        height: 2rem;
        border: 0;
        background: transparent;
        color: #4b5563;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .vendor-list-footer {
        padding-top: 0.8rem;
        color: #64748b;
        font-size: 0.85rem;
        font-weight: 700;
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

        .vendor-hero-top,
        .vendor-toolbar {
          align-items: flex-start;
          flex-direction: column;
        }

        .vendor-kpi-bar {
          grid-template-columns: 1fr 1fr;
        }

        .vendor-list-card {
          overflow-x: auto;
        }
      }

      @media (max-width: 640px) {
        .vendor-kpi-bar {
          grid-template-columns: 1fr;
        }

        .vendor-hero {
          margin-inline: -0.5rem;
          padding: 1rem;
        }
      }
    `,
  ],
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
  query = signal('');
  supplierForm: any = this.emptySupplierForm();

  filteredSuppliers = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.suppliers().filter(supplier => {
      if (this.statusFilter() === 'active' && !supplier.active) return false;
      if (this.statusFilter() === 'inactive' && supplier.active) return false;
      if (!q) return true;
      return [
        supplier.name,
        supplier.contactPerson,
        supplier.phone,
        supplier.email,
        supplier.address,
        supplier.taxId,
      ].some((value: string) => (value || '').toLowerCase().includes(q));
    });
  });

  totalOpenPayable = computed(() =>
    this.suppliers().reduce((sum, supplier) => sum + Number(supplier.openPayable || 0), 0)
  );
  vendorsWithOpenBalance = computed(
    () => this.suppliers().filter(supplier => Number(supplier.openPayable || 0) > 0).length
  );
  activeVendorCount = computed(() => this.suppliers().filter(supplier => supplier.active).length);

  canManageSuppliers = computed(
    () =>
      this.hasPermission('SUPPLIER_MANAGE') ||
      this.hasPermission('PURCHASE_MANAGE') ||
      this.hasRole('OWNER') ||
      this.hasRole('MANAGER') ||
      this.hasRole('ADMIN')
  );
  canManageCatalog = computed(
    () =>
      this.hasPermission('SUPPLIER_MANAGE') ||
      this.hasPermission('PURCHASE_MANAGE') ||
      this.hasRole('OWNER') ||
      this.hasRole('MANAGER') ||
      this.hasRole('ADMIN')
  );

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
    if (this.supplierDrawerOpen()) this.closeSupplierDrawer();
    if (this.catalogDrawerOpen()) this.closeCatalogDrawer();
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
      notes: '',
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
      next: res => this.suppliers.set(res || []),
      error: err => this.toast.error(err.error?.message || this.t('suppliers.toast.load_failed')),
    });
  }

  clearFilters() {
    this.query.set('');
    this.statusFilter.set('all');
  }

  money(value: number | string | null | undefined) {
    const amount = Number(value || 0);
    return `${this.currency.symbol()} ${amount.toLocaleString(undefined, {
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }

  ensureCatalogDependencies() {
    if (this.catalogDependenciesLoaded()) {
      return;
    }
    this.api.get<Product[]>('/api/products/purchasable-catalog').subscribe({
      next: res => {
        this.purchasableProducts.set(res || []);
        this.catalogDependenciesLoaded.set(true);
      },
      error: () => this.purchasableProducts.set([]),
    });
    this.api.get<any>('/api/units?size=500&active=true').subscribe({
      next: res => this.units.set(Array.isArray(res) ? res : res?.content || []),
      error: () => this.units.set([]),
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
      defaultCurrency: (this.supplierForm.defaultCurrency || this.currency.code())
        .trim()
        .toUpperCase(),
      active: !!this.supplierForm.active,
      notes: this.supplierForm.notes?.trim() || null,
    };
    const request = this.supplierForm.id
      ? this.api.put(`/api/suppliers/${this.supplierForm.id}`, payload)
      : this.api.post('/api/suppliers', payload);
    request.subscribe({
      next: () => {
        this.toast.success(
          this.supplierForm.id
            ? this.t('suppliers.toast.updated')
            : this.t('suppliers.toast.created')
        );
        this.closeSupplierDrawer();
        this.loadSuppliers();
      },
      error: err => this.toast.error(err.error?.message || this.t('suppliers.toast.save_failed')),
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
      error: err => this.toast.error(err.error?.message || this.t('suppliers.toast.delete_failed')),
    });
  }

  openCatalogDrawer(supplier: any) {
    this.actionMenuSupplierId.set(null);
    this.selectedSupplier.set(supplier);
    this.catalogDrawerOpen.set(true);
    this.ensureCatalogDependencies();
    this.api.get<any[]>(`/api/supplier-catalog?supplierId=${supplier.id}`).subscribe({
      next: res => this.catalogItems.set(res || []),
      error: err =>
        this.toast.error(err.error?.message || this.t('suppliers.toast.catalog_loaded_failed')),
    });
  }

  closeCatalogDrawer() {
    this.catalogDrawerOpen.set(false);
    this.selectedSupplier.set(null);
    this.catalogItems.set([]);
  }

  toggleActionMenu(supplierId: number) {
    this.actionMenuSupplierId.update(current => (current === supplierId ? null : supplierId));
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
        active: true,
      },
      ...this.catalogItems(),
    ]);
  }

  updateCatalogItem(index: number, field: string, value: any) {
    this.catalogItems.set(
      this.catalogItems().map((item, i) =>
        i === index
          ? {
              ...item,
              [field]: [
                'lastCost',
                'purchaseUnitId',
                'productId',
                'leadTimeDays',
                'minimumOrderQuantity',
                'packSize',
              ].includes(field)
                ? value === '' || value === null
                  ? null
                  : Number(value)
                : value,
            }
          : item
      )
    );
  }

  unitDisplay(unit: Unit) {
    const primary =
      this.i18n.lang() === 'km'
        ? unit.nameKm || unit.nameEn || unit.name || unit.code
        : unit.nameEn || unit.name || unit.nameKm || unit.code;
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
      active: item.active ?? true,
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
      error: err =>
        this.toast.error(err.error?.message || this.t('suppliers.toast.catalog_save_failed')),
    });
  }
}
