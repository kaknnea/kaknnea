import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency } from '../../core/utils/currency.util';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-customers-page',
  imports: [FormsModule, NgClass, RouterLink, IconComponent],
  template: `
    <div class="pos-page customers-qb-page animate-slideUp" (click)="closeActionMenu()">
      <div class="pos-section customers-qb-header">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-heading">{{ t('customers.page.title') }}</div>
            <div class="pos-subtitle">{{ t('customers.page.subtitle') }}</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              class="pos-secondary-button customers-qb-icon-btn"
              (click)="load()"
              title="{{ t('common.refresh') }}"
            >
              <app-icon name="refresh" size="1.15rem" ariaHidden="true"></app-icon>
            </button>
            <a class="pos-button customers-qb-primary" routerLink="/customers/new"
              ><app-icon name="add" size="1.1rem" ariaHidden="true"></app-icon>
              {{ t('customers.new_title') }}</a
            >
          </div>
        </div>
      </div>

      <div class="customers-qb-summary">
        <button class="customers-qb-summary-item" (click)="clearFilters()">
          <div class="customers-qb-summary-value">{{ customers().length }}</div>
          <div class="customers-qb-summary-label">{{ t('customers.summary.customers') }}</div>
          <div class="customers-qb-summary-bar bg-sky-400"></div>
        </button>
        <button class="customers-qb-summary-item" (click)="updateStatusFilter('ALL')">
          <div class="customers-qb-summary-value">{{ formatCurrency(totalCreditLimit()) }}</div>
          <div class="customers-qb-summary-label">{{ t('customers.summary.credit_limit') }}</div>
          <div class="customers-qb-summary-bar bg-violet-500"></div>
        </button>
        <button class="customers-qb-summary-item" (click)="updateStatusFilter('ALL')">
          <div class="customers-qb-summary-value">{{ formatCurrency(totalOpeningBalance()) }}</div>
          <div class="customers-qb-summary-label">{{ t('customers.summary.opening_balance') }}</div>
          <div class="customers-qb-summary-bar bg-orange-500"></div>
        </button>
        <button class="customers-qb-summary-item" (click)="updateStatusFilter('ALL')">
          <div class="customers-qb-summary-value">{{ formatCurrency(totalCurrentBalance()) }}</div>
          <div class="customers-qb-summary-label">{{ t('customers.summary.current_balance') }}</div>
          <div class="customers-qb-summary-bar bg-slate-300"></div>
        </button>
        <button class="customers-qb-summary-item" (click)="updateStatusFilter('ALL')">
          <div class="customers-qb-summary-value">{{ recentlyPaidCount() }}</div>
          <div class="customers-qb-summary-label">{{ t('customers.summary.recently_paid') }}</div>
          <div class="customers-qb-summary-bar bg-green-600"></div>
        </button>
      </div>

      <div class="pos-section customers-qb-list-panel">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="text-lg font-semibold text-slate-900">{{ t('customers.list.title') }}</div>
          </div>
          <div class="customers-qb-table-tools">
            <button
              class="customers-qb-tool-btn"
              (click)="openImportCustomers()"
              title="{{ t('customers.import') }}"
            >
              <app-icon name="upload" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            <button
              class="customers-qb-tool-btn"
              (click)="load()"
              title="{{ t('common.refresh') }}"
            >
              <app-icon name="refresh" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            <button class="customers-qb-tool-btn" title="{{ t('common.print') }}">
              <app-icon name="print" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
            <button class="customers-qb-tool-btn" title="{{ t('common.settings') }}">
              <app-icon name="settings" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>

        <div class="mt-4 customer-toolbar customers-qb-toolbar">
          <div class="customers-qb-search">
            <app-icon name="search" size="1.35rem" ariaHidden="true"></app-icon>
            <input
              class="customers-qb-search-input"
              placeholder="{{ t('customers.search.placeholder') }}"
              [ngModel]="query()"
              (ngModelChange)="updateQuery($event)"
            />
          </div>
          <div class="customers-qb-filter">
            <select
              class="pos-input"
              [ngModel]="typeFilter()"
              (ngModelChange)="updateTypeFilter($event)"
              aria-label="Customer type"
            >
              <option [ngValue]="'ALL'">{{ t('common.all') }}</option>
              <option [ngValue]="'INDIVIDUAL'">{{ t('customers.filters.type_individual') }}</option>
              <option [ngValue]="'BUSINESS'">{{ t('customers.filters.type_business') }}</option>
              <option [ngValue]="'RETAIL'">{{ t('customers.filters.type_retail') }}</option>
              <option [ngValue]="'WHOLESALE'">{{ t('customers.filters.type_wholesale') }}</option>
            </select>
          </div>
          <div class="customers-qb-filter">
            <select
              class="pos-input"
              [ngModel]="statusFilter()"
              (ngModelChange)="updateStatusFilter($event)"
              aria-label="Customer status"
            >
              <option [ngValue]="'ALL'">{{ t('common.all') }}</option>
              <option [ngValue]="'ACTIVE'">{{ t('customers.filters.status_active') }}</option>
              <option [ngValue]="'INACTIVE'">{{ t('customers.filters.status_inactive') }}</option>
            </select>
          </div>
          <div class="customer-toolbar-actions">
            <div class="customers-qb-result-count">
              {{ filteredCustomers().length }} {{ t('customers.filters.results') }}
            </div>
            <button class="customers-qb-link-button" (click)="clearFilters()">
              {{ t('common.clear') }}
            </button>
          </div>
        </div>

        @if (filteredCustomers().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">
              <app-icon name="people" size="5rem" ariaHidden="true"></app-icon>
            </div>
            <div class="mt-3 text-sm font-semibold text-slate-600">
              {{ t('customers.empty.title') }}
            </div>
            <div class="text-xs text-slate-400">{{ t('customers.empty.subtitle') }}</div>
          </div>
        }

        <div class="mt-4 customer-table-shell w-full">
          <div class="customer-table-scroll">
            <div class="customer-ledger-grid customer-ledger-head px-4">
              <div class="customer-select-cell">
                <input type="checkbox" [attr.aria-label]="t('customers.table.select_all')" />
              </div>
              <div class="customer-sort-head">
                {{ t('customers.table.code') }} <span aria-hidden="true">↕</span>
              </div>
              <div class="customer-sort-head">
                {{ t('customers.table.name') }} <span aria-hidden="true">↑</span>
              </div>
              <div>{{ t('customers.table.phone') }}</div>
              <div>{{ t('customers.table.type') }}</div>
              <div class="text-right">{{ t('customers.table.credit_limit') }}</div>
              <div class="text-right">{{ t('customers.table.opening_balance') }}</div>
              <div class="text-right customer-sort-head justify-end">
                {{ t('customers.table.current_balance') }} <span aria-hidden="true">↕</span>
              </div>
              <div>{{ t('customers.table.last_payment') }}</div>
              <div>{{ t('customers.table.status') }}</div>
              <div class="text-right">{{ t('customers.table.actions') }}</div>
            </div>

            <div class="divide-y divide-slate-200/70 overflow-visible bg-white/70">
              @for (c of pagedCustomers(); track c; let i = $index) {
                <div
                  class="group customer-row customer-ledger-grid items-center px-4 py-3 transition hover:bg-blue-50/40"
                  [class.customer-row-menu-open]="actionMenuOpen() === c.id"
                >
                  <div class="customer-select-cell">
                    <input type="checkbox" [attr.aria-label]="'Select ' + customerDisplayName(c)" />
                  </div>
                  <div class="text-sm font-semibold text-slate-700">{{ customerCode(c) }}</div>
                  <div class="min-w-0">
                    <a class="customer-row-link line-clamp-1" [routerLink]="['/customers', c.id]">{{
                      customerDisplayName(c)
                    }}</a>
                    <div class="text-xs text-slate-500 line-clamp-1">
                      @if (c.contactPerson) {
                        <span>{{ c.contactPerson }}</span>
                      }
                      @if (!c.contactPerson) {
                        <span>{{ c.email || '—' }}</span>
                      }
                    </div>
                  </div>
                  <div class="text-xs text-slate-500">{{ c.phone || '—' }}</div>
                  <div class="text-xs font-semibold text-slate-600">{{ customerTypeLabel(c) }}</div>
                  <div class="text-right text-sm font-semibold text-slate-700">
                    {{ formatCurrency(c.creditLimit) }}
                  </div>
                  <div class="text-right text-sm font-semibold text-slate-700">
                    {{ formatOptionalCurrency(openingBalance(c)) }}
                  </div>
                  <div class="text-right">
                    <div
                      class="text-sm font-semibold"
                      [ngClass]="
                        toNumber(c.creditBalance) > 0 ? 'text-amber-700' : 'text-emerald-700'
                      "
                    >
                      {{ formatCurrency(c.creditBalance) }}
                    </div>
                    @if (toNumber(c.creditLimit) > 0) {
                      <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          class="h-full rounded-full transition-all"
                          [style.width]="creditUsedPct(c) + '%'"
                          [ngClass]="creditUsedPct(c) >= 90 ? 'bg-rose-500' : 'bg-amber-400'"
                        ></div>
                      </div>
                    }
                  </div>
                  <div class="text-xs text-slate-500">{{ lastPaymentDate(c) }}</div>
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="pos-pill" [ngClass]="customerStatusClass(c)">
                      {{ customerStatusLabel(c) }}
                    </span>
                    @if (c.creditHold) {
                      <span class="pos-pill bg-rose-100 text-rose-700 border-rose-200">{{
                        t('customers.table.hold')
                      }}</span>
                    }
                  </div>
                  <div class="relative flex justify-end">
                    <a class="customer-view-action" [routerLink]="['/customers', c.id]">{{
                      t('customers.actions.view')
                    }}</a>
                    <button
                      class="customer-row-more"
                      type="button"
                      (click)="toggleActionMenu(c.id); $event.stopPropagation()"
                      aria-label="More customer actions"
                    >
                      <app-icon name="keyboard_arrow_down" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                    @if (actionMenuOpen() === c.id) {
                      <div
                        class="customer-action-menu"
                        [class.customer-action-menu-up]="shouldOpenMenuUp(i)"
                        (click)="$event.stopPropagation()"
                      >
                        <a class="customer-action-item" [routerLink]="['/customers', c.id]">{{
                          t('customers.actions.view')
                        }}</a>
                        <button class="customer-action-item" (click)="openRepaymentModal(c)">
                          {{ t('customers.actions.collect_payment') }}
                        </button>
                        <button class="customer-action-item" (click)="viewInPos(c)">
                          {{ t('customers.actions.open_in_pos') }}
                        </button>
                        <button class="customer-action-item" (click)="openEditModal(c)">
                          {{ t('common.edit') }}
                        </button>
                        <button class="customer-action-item" (click)="toggleCustomerStatus(c)">
                          {{
                            c.status === 'INACTIVE' ? t('common.activate') : t('common.deactivate')
                          }}
                        </button>
                        <button
                          class="customer-action-item customer-action-item-danger"
                          (click)="remove(c)"
                        >
                          {{ t('common.delete') }}
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-xs text-slate-400">
            {{ t('common.page') }} {{ page() + 1 }} {{ t('common.of') }} {{ totalPages() || 1 }}
          </div>
          <div class="flex gap-2">
            <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">
              {{ t('common.prev') }}
            </button>
            <button
              class="pos-secondary-button"
              (click)="nextPage()"
              [disabled]="page() + 1 >= totalPages()"
            >
              {{ t('common.next') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Delete confirmation strip -->
      @if (deleteConfirmCustomer()) {
        <div
          class="pos-section"
          style="background:#fff7ed;border:1px solid #fed7aa;border-radius:0.875rem;padding:1rem 1.25rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;"
        >
          <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.25rem"
            >warning</span
          >
          <p style="flex:1;font-size:0.875rem;color:#431407;margin:0;">
            {{ t('customers.delete_confirm') }}
            <strong>{{ deleteConfirmCustomer()?.nameEn }}</strong
            >?
          </p>
          <div style="display:flex;gap:0.5rem;">
            <button class="pos-secondary-button" (click)="deleteConfirmCustomer.set(null)">
              {{ t('common.cancel') }}
            </button>
            <button
              class="pos-button"
              style="background:#dc2626;border-color:#dc2626;"
              (click)="confirmDeleteCustomer()"
            >
              {{ t('common.delete') }}
            </button>
          </div>
        </div>
      }

      @if (showFormModal()) {
        <div class="pos-modal" (click)="closeFormModal()">
          <div class="pos-modal-card max-w-2xl" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">
                  <app-icon name="people" size="1.25rem" ariaHidden="true"></app-icon> Customer Form
                </div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ isEditing() ? 'Edit Customer' : 'Add Customer' }}
                </div>
              </div>
              <div class="flex items-center gap-2">
                @if (isEditing()) {
                  <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">
                    Editing #{{ form().id }}
                  </div>
                }
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeFormModal()">
                  Close
                </button>
              </div>
            </div>
            <div class="mt-6 grid gap-3 md:grid-cols-2">
              <div>
                <label class="pos-label">Customer Code</label>
                <input
                  class="pos-input"
                  placeholder="Auto-generated if blank"
                  [ngModel]="form().code"
                  (ngModelChange)="updateField('code', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Name (EN)</label>
                <input
                  class="pos-input"
                  placeholder="Enter English name"
                  [ngModel]="form().nameEn"
                  (ngModelChange)="updateField('nameEn', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Name (KM)</label>
                <input
                  class="pos-input"
                  placeholder="ឈ្មោះខ្មែរ"
                  [ngModel]="form().nameKm"
                  (ngModelChange)="updateField('nameKm', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Display Name</label>
                <input
                  class="pos-input"
                  placeholder="Preferred customer name"
                  [ngModel]="form().displayName"
                  (ngModelChange)="updateField('displayName', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Phone</label>
                <input
                  class="pos-input"
                  placeholder="+855 XX XXX XXX"
                  [ngModel]="form().phone"
                  (ngModelChange)="updateField('phone', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Email</label>
                <input
                  class="pos-input"
                  placeholder="customer@email.com"
                  [ngModel]="form().email"
                  (ngModelChange)="updateField('email', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Type</label>
                <select
                  class="pos-input"
                  [ngModel]="form().type"
                  (ngModelChange)="updateField('type', $event)"
                >
                  <option [ngValue]="'INDIVIDUAL'">Individual</option>
                  <option [ngValue]="'BUSINESS'">Business</option>
                  <option [ngValue]="'RETAIL'">Retail</option>
                  <option [ngValue]="'WHOLESALE'">Wholesale</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Status</label>
                <select
                  class="pos-input"
                  [ngModel]="form().status"
                  (ngModelChange)="updateField('status', $event)"
                >
                  <option [ngValue]="'ACTIVE'">Active</option>
                  <option [ngValue]="'INACTIVE'">Inactive</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Contact Person</label>
                <input
                  class="pos-input"
                  placeholder="Business contact"
                  [ngModel]="form().contactPerson"
                  (ngModelChange)="updateField('contactPerson', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Payment Terms</label>
                <input
                  class="pos-input"
                  placeholder="Net 30"
                  [ngModel]="form().paymentTerms"
                  (ngModelChange)="updateField('paymentTerms', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Tax Number</label>
                <input
                  class="pos-input"
                  placeholder="Optional tax number"
                  [ngModel]="form().taxNumber"
                  (ngModelChange)="updateField('taxNumber', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Credit Limit ({{ currencySymbol() }})</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="0"
                  [ngModel]="form().creditLimit"
                  (ngModelChange)="updateNumber('creditLimit', $event)"
                />
              </div>
              <div class="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                <input
                  id="creditHoldCheck"
                  type="checkbox"
                  class="h-4 w-4 rounded text-rose-600"
                  [ngModel]="form().creditHold"
                  (ngModelChange)="updateField('creditHold', $event)"
                />
                <label for="creditHoldCheck" class="cursor-pointer">
                  <span class="text-sm font-semibold text-slate-700">Credit Hold</span>
                  <div class="text-xs text-slate-400">Block new credit sales for this customer</div>
                </label>
              </div>
              <div class="md:col-span-2">
                <label class="pos-label">Address</label>
                <textarea
                  class="pos-input min-h-[80px]"
                  placeholder="Customer address"
                  [ngModel]="form().address"
                  (ngModelChange)="updateField('address', $event)"
                ></textarea>
              </div>
              <div class="md:col-span-2">
                <label class="pos-label">Notes</label>
                <textarea
                  class="pos-input min-h-[100px]"
                  placeholder="Internal notes"
                  [ngModel]="form().notes"
                  (ngModelChange)="updateField('notes', $event)"
                ></textarea>
              </div>
            </div>
            <div class="mt-6 flex flex-wrap justify-end gap-2">
              <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">
                Reset
              </button>
              <button class="pos-button" (click)="save()" [disabled]="loading()">
                <app-icon
                  [name]="isEditing() ? 'save' : 'person_add'"
                  size="1rem"
                  ariaHidden="true"
                ></app-icon>
                {{ isEditing() ? 'Save Changes' : 'Add Customer' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .customers-qb-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0;
        background: #f3f7f8;
      }

      .customers-qb-page .pos-section {
        border-radius: 0;
        border-color: #d9e2ea;
        background: #fff;
        box-shadow: none;
      }

      .customers-qb-header {
        border-bottom: 0;
        padding: 1.1rem 1.5rem;
        background: #edf4f6 !important;
      }

      .customers-qb-primary {
        min-height: 2.4rem;
        border-color: #2ca01c;
        border-radius: 0.35rem;
        background: #2ca01c;
        color: #fff;
        box-shadow: none;
      }

      .customers-qb-icon-btn {
        min-height: 2.4rem;
        width: 2.4rem;
        border-radius: 0.35rem;
        padding: 0;
      }

      .customers-qb-summary {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 0.15rem;
        padding: 1.05rem 1.5rem 1.3rem;
        background: #edf4f6;
      }

      .customers-qb-summary-item {
        position: relative;
        min-height: 6.2rem;
        overflow: hidden;
        border: 0;
        background: transparent;
        padding: 0.45rem 0.9rem 1.6rem;
        color: #1f2933;
        text-align: left;
      }

      .customers-qb-summary-item:hover {
        background: rgba(255, 255, 255, 0.44);
      }

      .customers-qb-summary-value {
        font-size: 1.35rem;
        font-weight: 800;
        line-height: 1.15;
        color: #1f2933;
      }

      .customers-qb-summary-label {
        margin-top: 0.25rem;
        color: #5f6b76;
        font-size: 0.86rem;
        font-weight: 650;
      }

      .customers-qb-summary-bar {
        position: absolute;
        right: 0;
        bottom: 0;
        left: 0;
        height: 1.15rem;
        border-radius: 0.15rem;
      }

      .customers-qb-list-panel {
        margin-top: 0;
        padding: 1rem 1.5rem 1.25rem;
        border-top: 1px solid #d9e2ea;
      }

      .customer-toolbar {
        display: grid;
        gap: 0.75rem;
        align-items: end;
        grid-template-columns: minmax(18rem, 24rem) minmax(10rem, 0.45fr) minmax(10rem, 0.45fr) auto;
      }

      .customers-qb-toolbar {
        align-items: center;
      }

      .customers-qb-search {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 2.7rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        padding: 0 0.65rem;
        color: #475569;
      }

      .customers-qb-search:focus-within {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }

      .customers-qb-search-input {
        min-width: 0;
        flex: 1;
        border: 0;
        outline: 0;
        background: transparent;
        color: #111827;
        font-size: 0.95rem;
        font-weight: 500;
      }

      .customers-qb-filter .pos-input {
        min-height: 2.7rem;
        border-radius: 0.25rem;
        border-color: #b8c4ce;
      }

      .customer-toolbar-actions {
        display: flex;
        align-items: end;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }

      .customers-qb-result-count {
        color: #53616f;
        font-size: 0.86rem;
        font-weight: 700;
      }

      .customers-qb-link-button {
        border: 0;
        background: transparent;
        color: #1f6f8b;
        font-size: 0.86rem;
        font-weight: 800;
      }

      .customers-qb-link-button:hover {
        color: #0f4f68;
        text-decoration: underline;
      }

      .customers-qb-table-tools {
        display: flex;
        align-items: center;
        gap: 0.35rem;
      }

      .customers-qb-tool-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        border: 0;
        border-radius: 0.25rem;
        background: transparent;
        color: #374151;
      }

      .customers-qb-tool-btn:hover {
        background: #eef2f5;
      }

      .customer-table-shell {
        border: 0;
        border-top: 1px solid #d9e2ea;
        border-radius: 0;
        background: #fff;
        box-shadow: none;
        overflow: visible;
      }

      .customer-table-scroll {
        overflow-x: auto;
        overflow-y: visible;
      }

      .customer-ledger-grid {
        display: grid;
        grid-template-columns: 2.4rem 7.5rem minmax(
            13rem,
            1.35fr
          ) 8.5rem 8rem 8.5rem 9rem 9rem 8.5rem 8rem 7rem;
        gap: 0.7rem;
        min-width: 95rem;
      }

      .customer-ledger-head {
        min-height: 3rem;
        align-items: center;
        border-bottom: 2px solid #cfd8df;
        background: #fff;
        color: #333942;
        font-size: 0.8rem;
        font-weight: 800;
        letter-spacing: 0;
      }

      .customer-sort-head {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        white-space: nowrap;
      }

      .customer-sort-head span {
        color: #6b7280;
        font-size: 0.78rem;
        font-weight: 900;
      }

      .customer-select-cell {
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .customer-select-cell input {
        width: 1.15rem;
        height: 1.15rem;
        border: 1px solid #aeb8c2;
        border-radius: 0.2rem;
        accent-color: #2ca01c;
      }

      .customer-row {
        position: relative;
        z-index: 1;
        min-height: 3.35rem;
        border-bottom: 1px solid #e2e8f0;
      }

      .customer-row-menu-open {
        z-index: 30;
      }

      .customer-row-link {
        color: #1f2933;
        text-decoration: none;
        font-weight: 700;
        transition: color 160ms ease;
      }

      .customer-row-link:hover {
        color: #0f766e;
      }

      .customer-view-action {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2rem;
        padding: 0 0.45rem;
        color: #1f6f8b;
        font-size: 0.86rem;
        font-weight: 800;
        text-decoration: none;
      }

      .customer-view-action:hover {
        color: #0f4f68;
        text-decoration: underline;
      }

      .customer-row-more {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.8rem;
        height: 2rem;
        border: 0;
        border-left: 1px solid #e2e8f0;
        background: transparent;
        color: #64748b;
      }

      .customer-row-more:hover {
        color: #0f172a;
        background: #f8fafc;
      }

      .customer-action-menu {
        position: absolute;
        top: calc(100% + 0.45rem);
        right: 0;
        z-index: 40;
        min-width: 12rem;
        border: 1px solid #e2e8f0;
        border-radius: 0.25rem;
        background: #fff;
        padding: 0.45rem;
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
      }

      .customer-action-menu-up {
        top: auto;
        bottom: calc(100% + 0.45rem);
      }

      .customer-action-item {
        display: flex;
        width: 100%;
        align-items: center;
        border: 0;
        border-radius: 0.2rem;
        background: transparent;
        padding: 0.6rem 0.75rem;
        color: #334155;
        text-align: left;
        text-decoration: none;
        font-size: 0.85rem;
        font-weight: 600;
        transition:
          background-color 160ms ease,
          color 160ms ease;
      }

      .customer-action-item:hover {
        background: #f8fafc;
        color: #0f172a;
      }

      .customer-action-item-danger {
        color: #b91c1c;
      }

      .customer-action-item-danger:hover {
        background: #fef2f2;
        color: #991b1b;
      }

      @media (max-width: 1024px) {
        .customers-qb-summary {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .customer-toolbar {
          grid-template-columns: 1fr;
        }

        .customer-toolbar-actions {
          justify-content: flex-start;
        }
      }

      @media (max-width: 640px) {
        .customers-qb-summary {
          grid-template-columns: 1fr;
        }

        .customers-qb-header,
        .customers-qb-list-panel,
        .customers-qb-summary {
          padding-right: 1rem;
          padding-left: 1rem;
        }
      }
    `,
  ],
})
export class CustomersPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private i18n = inject(I18nService);

  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  customers = signal<any[]>([]);
  loading = signal(false);

  query = signal('');
  typeFilter = signal<'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'RETAIL' | 'WHOLESALE'>('ALL');
  statusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  page = signal(0);
  pageSize = 8;
  businessSettings = signal<any>({ currency: 'KHR' });

  showFormModal = signal(false);
  isEditing = signal(false);
  form = signal<any>({
    id: null,
    code: '',
    nameEn: '',
    nameKm: '',
    displayName: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
    type: 'INDIVIDUAL',
    status: 'ACTIVE',
    contactPerson: '',
    paymentTerms: '',
    taxNumber: '',
    creditLimit: 0,
    creditHold: false,
  });

  actionMenuOpen = signal<number | null>(null);
  deleteConfirmCustomer = signal<any | null>(null);

  filteredCustomers = computed(() => {
    const query = this.query().trim().toLowerCase();
    const type = this.typeFilter();
    return this.customers().filter(customer => {
      const matchesQuery =
        !query ||
        this.customerCode(customer).toLowerCase().includes(query) ||
        customer.nameEn?.toLowerCase().includes(query) ||
        customer.nameKm?.toLowerCase().includes(query) ||
        customer.displayName?.toLowerCase().includes(query) ||
        customer.phone?.toLowerCase().includes(query) ||
        customer.email?.toLowerCase().includes(query);
      const matchesType = type === 'ALL' || (customer.type || 'RETAIL') === type;
      const matchesStatus =
        this.statusFilter() === 'ALL' || (customer.status || 'ACTIVE') === this.statusFilter();
      return matchesQuery && matchesType && matchesStatus;
    });
  });

  totalPages = computed(() => Math.ceil(this.filteredCustomers().length / this.pageSize));
  pagedCustomers = computed(() => {
    const start = this.page() * this.pageSize;
    return this.filteredCustomers().slice(start, start + this.pageSize);
  });
  totalCreditLimit = computed(() =>
    this.customers().reduce((sum, customer) => sum + this.toNumber(customer?.creditLimit), 0)
  );
  totalOpeningBalance = computed(() =>
    this.customers().reduce((sum, customer) => sum + this.toNumber(customer?.openingBalance), 0)
  );
  totalCurrentBalance = computed(() =>
    this.customers().reduce((sum, customer) => sum + this.toNumber(customer?.creditBalance), 0)
  );
  recentlyPaidCount = computed(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    return this.customers().filter(customer => {
      const value =
        customer?.lastPaymentDate ||
        customer?.lastPaymentAt ||
        customer?.lastPaidAt ||
        customer?.lastPayment;
      if (!value) return false;
      const date = new Date(value);
      return !Number.isNaN(date.getTime()) && date >= cutoff;
    }).length;
  });

  constructor() {
    this.currency.load();
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
    });
    this.load();
  }

  load() {
    const params = new URLSearchParams();
    if (this.query().trim()) params.set('q', this.query().trim());
    if (this.typeFilter() !== 'ALL') params.set('type', this.typeFilter());
    if (this.statusFilter() !== 'ALL') params.set('status', this.statusFilter());
    const url = params.toString() ? `/api/customers?${params.toString()}` : '/api/customers';
    this.api.get<any>(url).subscribe({
      next: res => {
        this.customers.set(res || []);
        this.page.set(0);
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load customers'),
    });
  }

  applyFilters() {
    this.load();
  }

  clearFilters() {
    this.query.set('');
    this.typeFilter.set('ALL');
    this.statusFilter.set('ALL');
    this.page.set(0);
    this.load();
  }

  updateQuery(value: string) {
    this.query.set(value);
    this.page.set(0);
  }

  updateTypeFilter(value: 'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'RETAIL' | 'WHOLESALE') {
    this.typeFilter.set(value);
    this.page.set(0);
  }

  updateStatusFilter(value: 'ALL' | 'ACTIVE' | 'INACTIVE') {
    this.statusFilter.set(value);
    this.page.set(0);
  }

  nextPage() {
    if (this.page() + 1 < this.totalPages()) this.page.set(this.page() + 1);
  }

  previousPage() {
    if (this.page() > 0) this.page.set(this.page() - 1);
  }

  openCreateModal() {
    this.router.navigate(['/customers/new']);
  }

  openEditModal(customer: any) {
    if (!customer?.id) return;
    this.router.navigate(['/customers', customer.id, 'edit']);
  }

  closeFormModal() {
    this.showFormModal.set(false);
  }

  openRepaymentModal(customer: any) {
    this.closeActionMenu();
    if (!customer?.id) return;
    this.router.navigate(['/customers', customer.id], { queryParams: { collect: 1 } });
  }

  openImportCustomers() {
    this.router.navigate(['/settings/import-export']);
  }

  toggleActionMenu(customerId: number) {
    this.actionMenuOpen.set(this.actionMenuOpen() === customerId ? null : customerId);
  }

  closeActionMenu() {
    this.actionMenuOpen.set(null);
  }

  viewInPos(customer: any) {
    this.closeActionMenu();
    this.router.navigate(['/pos'], { queryParams: { customerId: customer.id } });
  }

  remove(customer: any) {
    this.closeActionMenu();
    this.deleteConfirmCustomer.set(customer);
  }

  confirmDeleteCustomer() {
    const customer = this.deleteConfirmCustomer();
    if (!customer) return;
    this.deleteConfirmCustomer.set(null);
    this.api.delete(`/api/customers/${customer.id}`).subscribe({
      next: () => {
        this.toast.success(this.t('customers.deleted_msg'));
        this.load();
      },
      error: err => this.toast.error(err.error?.message || this.t('customers.error_delete')),
    });
  }

  resetForm() {
    if (this.isEditing()) {
      return;
    }
    this.openCreateModal();
  }

  updateField(field: string, value: any) {
    this.form.set({ ...this.form(), [field]: value });
  }

  updateNumber(field: string, value: any) {
    const nextValue = value === '' || value === null ? 0 : Number(value);
    this.form.set({ ...this.form(), [field]: nextValue });
  }

  save() {
    const payload = this.form();
    if (
      !String(payload.nameEn || '').trim() &&
      !String(payload.nameKm || '').trim() &&
      !String(payload.displayName || '').trim()
    ) {
      this.toast.error('Please enter at least one customer name');
      return;
    }
    this.loading.set(true);
    const request = {
      code: payload.code?.trim() || null,
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      displayName: payload.displayName?.trim() || null,
      phone: payload.phone?.trim() || null,
      email: payload.email?.trim() || null,
      address: payload.address?.trim() || null,
      notes: payload.notes?.trim() || null,
      type: payload.type || 'RETAIL',
      status: payload.status || 'ACTIVE',
      contactPerson: payload.contactPerson?.trim() || null,
      paymentTerms: payload.paymentTerms?.trim() || null,
      taxNumber: payload.taxNumber?.trim() || null,
      creditLimit: Number(payload.creditLimit) || 0,
      creditHold: payload.creditHold === true,
    };
    const action = payload.id
      ? this.api.put(`/api/customers/${payload.id}`, request)
      : this.api.post('/api/customers', request);

    action.subscribe({
      next: () => {
        this.toast.success(payload.id ? 'Customer updated' : 'Customer created');
        this.showFormModal.set(false);
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to save customer'),
      complete: () => this.loading.set(false),
    });
  }

  customerCode(customer: any): string {
    return customer?.code || `CUST${String(customer?.id || '').padStart(3, '0')}`;
  }

  customerDisplayName(customer: any): string {
    return customer?.displayName || customer?.nameEn || customer?.nameKm || 'Customer';
  }

  customerTypeLabel(customer: any): string {
    const raw = String(customer?.type || 'RETAIL').trim();
    if (!raw) return 'Retail';
    return raw
      .toLowerCase()
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  customerStatusLabel(customer: any): string {
    if ((customer?.status || 'ACTIVE') === 'INACTIVE') {
      return 'Inactive';
    }
    if (this.isOverdueCustomer(customer)) {
      return 'Overdue';
    }
    return Number(customer?.creditBalance || 0) > 0 ? 'Outstanding' : 'Active';
  }

  customerStatusClass(customer: any): string {
    if ((customer?.status || 'ACTIVE') === 'INACTIVE') {
      return 'pos-pill-muted';
    }
    if (this.isOverdueCustomer(customer)) {
      return 'pos-pill-danger';
    }
    return Number(customer?.creditBalance || 0) > 0 ? 'pos-pill-warning' : 'pos-pill-success';
  }

  toggleCustomerStatus(customer: any) {
    this.closeActionMenu();
    this.isEditing.set(true);
    this.form.set({
      ...customer,
      code: customer.code || '',
      displayName: customer.displayName || '',
      email: customer.email || '',
      address: customer.address || '',
      notes: customer.notes || '',
      status: customer.status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE',
      contactPerson: customer.contactPerson || '',
      paymentTerms: customer.paymentTerms || '',
      taxNumber: customer.taxNumber || '',
      creditHold: customer.creditHold || false,
    });
    this.save();
  }

  getCurrency(): string {
    return this.businessSettings()?.currency || 'KHR';
  }

  formatCurrency(value: any, currency?: string): string {
    return formatCurrency(value, currency || this.getCurrency());
  }

  formatUsd(value: any): string {
    return this.formatCurrency(value, this.getCurrency());
  }

  formatOptionalCurrency(value: any): string {
    return value === null || value === undefined ? '—' : this.formatCurrency(value);
  }

  openingBalance(customer: any): number | null {
    const candidates = [
      customer?.openingBalance,
      customer?.openingBalanceAmount,
      customer?.originalOpeningBalance,
      customer?.customerOpeningBalance,
    ];
    const found = candidates.find(value => value !== null && value !== undefined && value !== '');
    return found === undefined ? null : this.toNumber(found);
  }

  lastPaymentDate(customer: any): string {
    const value =
      customer?.lastPaymentDate ||
      customer?.lastPaymentAt ||
      customer?.lastPaidAt ||
      customer?.lastPayment;
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
      .format(date)
      .replace(/ /g, '-');
  }

  toNumber(value: any): number {
    const num = Number(value ?? 0);
    return Number.isFinite(num) ? num : 0;
  }

  isOverdueCustomer(customer: any): boolean {
    const dueDateValue = customer?.oldestDueDate || customer?.dueDate || customer?.overdueSince;
    if (customer?.overdue === true || customer?.hasOverdue === true) return true;
    if (!dueDateValue || this.toNumber(customer?.creditBalance) <= 0) return false;
    const dueDate = new Date(dueDateValue);
    if (Number.isNaN(dueDate.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < today;
  }

  creditUsedPct(customer: any): number {
    const balance = this.toNumber(customer?.creditBalance);
    const limit = this.toNumber(customer?.creditLimit);
    if (limit <= 0) return 0;
    return Math.min(100, (balance / limit) * 100);
  }

  shouldOpenMenuUp(rowIndex: number): boolean {
    const rows = this.pagedCustomers();
    return rowIndex >= Math.max(0, rows.length - 3);
  }
}
