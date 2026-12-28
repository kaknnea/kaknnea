import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type SupplierDetailTab = 'OVERVIEW' | 'PO' | 'BILLS' | 'PAYMENTS' | 'PRODUCTS' | 'NOTES';

@Component({
  selector: 'app-supplier-detail-page',
  imports: [NgClass, RouterLink, DatePipe, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page supplier-detail-page animate-slideUp">
      <div class="pos-section supplier-detail-header">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-start gap-4">
            <div
              class="supplier-avatar flex h-14 w-14 shrink-0 items-center justify-center text-xl font-bold"
            >
              {{ supplierInitials() }}
            </div>
            <div>
              <div class="pos-label">
                <app-icon name="storefront" size="1.1rem" ariaHidden="true"></app-icon>
                {{ t('suppliers.detail.label') }}
              </div>
              <div class="pos-heading flex items-center gap-2">
                {{ supplier()?.name || t('suppliers.detail.heading') }}
                <span
                  class="pos-tag text-xs"
                  [ngClass]="
                    supplier()?.active
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  "
                >
                  {{
                    supplier()?.active
                      ? t('suppliers.detail.status.active')
                      : t('suppliers.detail.status.inactive')
                  }}
                </span>
              </div>
              <div class="pos-subtitle mt-0.5">
                {{ t('suppliers.detail.phone_prefix') }} {{ supplier()?.phone || '—' }}
                @if (supplier()?.email) {
                  <span> · {{ supplier()?.email }}</span>
                }
                @if (supplier()?.address) {
                  <span> · {{ supplier()?.address }}</span>
                }
              </div>
            </div>
          </div>
          <div class="supplier-header-actions">
            <a class="pos-secondary-button" routerLink="/suppliers"
              ><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
              {{ t('suppliers.detail.back') }}</a
            >
            <button class="pos-secondary-button" (click)="reload()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>
      </div>

      <div class="supplier-summary-strip grid gap-0 sm:grid-cols-2 xl:grid-cols-4">
        <section class="supplier-summary-panel cursor-pointer" (click)="activeTab.set('BILLS')">
          <div class="pos-label">{{ t('suppliers.detail.outstanding_payable') }}</div>
          <div
            class="mt-1 text-3xl font-bold"
            [ngClass]="outstandingAmount() > 0 ? 'text-amber-700' : 'text-emerald-700'"
          >
            {{ currencySymbol() }} {{ outstandingAmount() | number: '1.2-2' }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ openInvoices().length }} {{ t('suppliers.detail.open_bills') }}
          </div>
        </section>
        <section class="supplier-summary-panel cursor-pointer" (click)="activeTab.set('BILLS')">
          <div class="pos-label">{{ t('suppliers.detail.total_purchases') }}</div>
          <div class="mt-1 text-3xl font-bold text-slate-800">
            {{ currencySymbol() }} {{ totalPurchases() | number: '1.2-2' }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ recentInvoicesFull().length }} {{ t('suppliers.detail.recorded_bills') }}
          </div>
        </section>
        <section class="supplier-summary-panel cursor-pointer" (click)="activeTab.set('PAYMENTS')">
          <div class="pos-label">{{ t('suppliers.detail.total_paid') }}</div>
          <div class="mt-1 text-3xl font-bold text-emerald-700">
            {{ currencySymbol() }} {{ totalPayments() | number: '1.2-2' }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ recentPaymentsFull().length }} {{ t('suppliers.detail.settlement_records') }}
          </div>
        </section>
        <section class="supplier-summary-panel">
          <div class="pos-label">{{ t('suppliers.detail.credit_terms') }}</div>
          <div class="mt-1 text-2xl font-bold text-slate-700">
            {{ supplier()?.paymentTerms || t('suppliers.detail.not_set') }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ t('suppliers.detail.lead_time') }} {{ supplier()?.leadTimeDays || 0 }}
            {{ t('suppliers.detail.days') }}
          </div>
        </section>
      </div>

      <div class="pos-section supplier-tabs-section">
        <div class="supplier-tab-shell">
          <button
            class="supplier-tab-button"
            [class.supplier-tab-button-active]="activeTab() === 'OVERVIEW'"
            (click)="activeTab.set('OVERVIEW')"
          >
            <span>{{ t('suppliers.detail.tab.overview') }}</span>
          </button>
          <button
            class="supplier-tab-button"
            [class.supplier-tab-button-active]="activeTab() === 'PO'"
            (click)="activeTab.set('PO')"
          >
            <span>{{ t('suppliers.detail.tab.po') }}</span>
            <span class="supplier-tab-count">{{ recentOrdersFull().length }}</span>
          </button>
          <button
            class="supplier-tab-button"
            [class.supplier-tab-button-active]="activeTab() === 'BILLS'"
            (click)="activeTab.set('BILLS')"
          >
            <span>{{ t('suppliers.detail.tab.bills') }}</span>
            <span class="supplier-tab-count">{{ recentInvoicesFull().length }}</span>
          </button>
          <button
            class="supplier-tab-button"
            [class.supplier-tab-button-active]="activeTab() === 'PAYMENTS'"
            (click)="activeTab.set('PAYMENTS')"
          >
            <span>{{ t('suppliers.detail.tab.payments') }}</span>
            <span class="supplier-tab-count">{{ recentPaymentsFull().length }}</span>
          </button>
          <button
            class="supplier-tab-button"
            [class.supplier-tab-button-active]="activeTab() === 'PRODUCTS'"
            (click)="activeTab.set('PRODUCTS')"
          >
            <span>{{ t('suppliers.detail.tab.products') }}</span>
            <span class="supplier-tab-count">{{ recentCatalogItemsFull().length }}</span>
          </button>
          <button
            class="supplier-tab-button"
            [class.supplier-tab-button-active]="activeTab() === 'NOTES'"
            (click)="activeTab.set('NOTES')"
          >
            <span>{{ t('suppliers.detail.tab.notes') }}</span>
          </button>
        </div>
      </div>

      @if (activeTab() === 'OVERVIEW') {
        <div class="supplier-overview-grid grid gap-4 xl:grid-cols-[1fr_1fr]">
          <section class="pos-section">
            <div class="pos-label">{{ t('suppliers.detail.contact_information') }}</div>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div class="supplier-info-card">
                <div class="info-label">{{ t('suppliers.form.phone') }}</div>
                <div class="info-value">{{ supplier()?.phone || '—' }}</div>
              </div>
              <div class="supplier-info-card">
                <div class="info-label">{{ t('suppliers.form.email') }}</div>
                <div class="info-value">{{ supplier()?.email || '—' }}</div>
              </div>
              @if (supplier()?.contactPerson) {
                <div class="supplier-info-card">
                  <div class="info-label">{{ t('suppliers.form.contact_person') }}</div>
                  <div class="info-value">{{ supplier()?.contactPerson }}</div>
                </div>
              }
              <div class="supplier-info-card">
                <div class="info-label">{{ t('suppliers.detail.credit_terms') }}</div>
                <div class="info-value">
                  {{ supplier()?.paymentTerms || t('suppliers.detail.not_set') }}
                </div>
              </div>
              @if (supplier()?.taxId) {
                <div class="supplier-info-card">
                  <div class="info-label">{{ t('suppliers.form.tax_id') }}</div>
                  <div class="info-value">{{ supplier()?.taxId }}</div>
                </div>
              }
              @if (supplier()?.address) {
                <div class="supplier-info-card sm:col-span-2">
                  <div class="info-label">{{ t('suppliers.form.address') }}</div>
                  <div class="info-value">{{ supplier()?.address }}</div>
                </div>
              }
            </div>
          </section>
          <section class="pos-section">
            <div class="pos-label">{{ t('suppliers.detail.overview') }}</div>
            <div class="text-lg font-semibold text-slate-900">
              {{ t('suppliers.detail.overview_flow') }}
            </div>
            <div class="mt-4 grid gap-3">
              @for (item of overviewCards(); track item) {
                <div class="supplier-flow-card">
                  <div class="min-w-0">
                    <div class="font-semibold text-slate-900">{{ item.title }}</div>
                    <div class="text-xs text-slate-500">{{ item.meta }}</div>
                  </div>
                  <div class="text-right">
                    <div class="text-sm font-semibold text-slate-900">{{ item.amount }}</div>
                    <div class="text-xs text-slate-400">{{ item.type }}</div>
                  </div>
                </div>
              }
              @if (!overviewCards().length) {
                <div class="supplier-empty-state">{{ t('suppliers.detail.no_recent_docs') }}</div>
              }
            </div>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div class="supplier-info-card">
                <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('suppliers.detail.open_bills') }}
                </div>
                <div class="mt-1 text-xl font-semibold text-slate-900">
                  {{ openInvoices().length }}
                </div>
              </div>
              <div class="supplier-info-card">
                <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('suppliers.detail.catalog_products') }}
                </div>
                <div class="mt-1 text-xl font-semibold text-slate-900">
                  {{ catalogItems().length }}
                </div>
              </div>
              <div class="supplier-info-card">
                <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('suppliers.detail.last_purchase_date') }}
                </div>
                <div class="mt-1 text-sm font-semibold text-slate-900">
                  {{
                    supplier()?.lastPurchaseDate
                      ? (supplier()?.lastPurchaseDate | date: 'mediumDate')
                      : t('suppliers.detail.no_purchase_yet')
                  }}
                </div>
              </div>
              <div class="supplier-info-card">
                <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {{ t('suppliers.detail.latest_activity') }}
                </div>
                <div class="mt-1 text-sm font-semibold text-slate-900">
                  {{ latestActivityLabel() }}
                </div>
                <div class="text-xs text-slate-500">
                  {{ latestActivityDate() || t('suppliers.detail.no_activity') }}
                </div>
              </div>
            </div>
            <div class="supplier-rule-note mt-4">
              <div>
                <strong>{{ t('suppliers.detail.notes_preview') }}:</strong>
                {{ supplier()?.notes || t('suppliers.detail.no_internal_notes') }}
              </div>
            </div>
            @if (accessWarnings().length) {
              <div class="supplier-access-note mt-4">
                <div class="font-semibold">{{ t('suppliers.detail.limited_access') }}</div>
                <div class="mt-1">{{ accessWarnings().join(' • ') }}</div>
              </div>
            }
          </section>
        </div>
      }

      @if (activeTab() === 'PO') {
        <section class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('suppliers.detail.po_label') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('suppliers.detail.confirmed_procurement') }}
              </div>
              <div class="text-sm text-slate-500">
                {{ recentOrdersFull().length }} {{ t('suppliers.detail.po_label') }}
              </div>
            </div>
            <a class="pos-secondary-button" [routerLink]="['/purchases/orders']">{{
              t('suppliers.detail.open_purchases')
            }}</a>
          </div>
          <div class="mt-4 supplier-table-shell">
            <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.po') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.status') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.store') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.date') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.total') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (order of recentOrdersFull(); track order) {
                  <tr>
                    <td class="px-4 py-3 font-semibold text-slate-900">
                      <a
                        class="supplier-row-link"
                        [routerLink]="['/purchases/orders', order.id, 'edit']"
                        >{{ t('suppliers.detail.po_number') }}{{ order.id }}</a
                      >
                    </td>
                    <td class="px-4 py-3">
                      <span class="pos-pill pos-pill-muted">{{ order.status || 'DRAFT' }}</span>
                    </td>
                    <td class="px-4 py-3 text-slate-600">{{ order.storeName || '—' }}</td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ order.orderedAt | date: 'mediumDate' }}
                    </td>
                    <td class="px-4 py-3 text-right font-semibold text-slate-900">
                      {{ currencySymbol() }} {{ toNumber(order.totalAmount) | number: '1.2-2' }}
                    </td>
                  </tr>
                }
                @if (!recentOrdersFull().length) {
                  <tr>
                    <td colspan="5" class="px-4 py-8">
                      <div class="supplier-empty-state">{{ t('suppliers.detail.no_po') }}</div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      @if (activeTab() === 'BILLS') {
        <section class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('suppliers.detail.bills') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('suppliers.detail.bills_subtitle') }}
              </div>
              <div class="text-sm text-slate-500">
                {{ recentInvoicesFull().length }} {{ t('suppliers.detail.bills_count') }}
                {{ openInvoices().length }} {{ t('suppliers.detail.bills_still_open') }}
              </div>
            </div>
            <a
              class="pos-secondary-button"
              [routerLink]="['/purchases/bills']"
              [queryParams]="{ supplierId: supplierId }"
              >{{ t('suppliers.detail.open_bills') }}</a
            >
          </div>
          <div class="mt-4 supplier-table-shell">
            <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.invoice') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.status') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.date') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.total') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.outstanding') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (invoice of recentInvoicesFull(); track invoice) {
                  <tr>
                    <td class="px-4 py-3 font-semibold text-slate-900">
                      <a
                        class="supplier-row-link"
                        [routerLink]="['/purchases/bills', invoice.id, 'edit']"
                        >{{ invoice.invoiceNumber }}</a
                      >
                    </td>
                    <td class="px-4 py-3">
                      <span class="pos-pill" [ngClass]="invoiceStatusClass(invoice.status)">{{
                        invoice.status || 'OPEN'
                      }}</span>
                    </td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ invoice.invoiceDate | date: 'mediumDate' }}
                    </td>
                    <td class="px-4 py-3 text-right font-semibold text-slate-900">
                      {{ currencySymbol() }} {{ toNumber(invoice.totalAmount) | number: '1.2-2' }}
                    </td>
                    <td class="px-4 py-3 text-right font-semibold text-amber-700">
                      {{ currencySymbol() }}
                      {{ toNumber(invoice.outstandingAmount) | number: '1.2-2' }}
                    </td>
                  </tr>
                }
                @if (!recentInvoicesFull().length) {
                  <tr>
                    <td colspan="5" class="px-4 py-8">
                      <div class="supplier-empty-state">{{ t('suppliers.detail.no_bills') }}</div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      @if (activeTab() === 'PAYMENTS') {
        <section class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('suppliers.detail.payments') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('suppliers.detail.payments_subtitle') }}
              </div>
              <div class="text-sm text-slate-500">
                {{ currencySymbol() }} {{ totalPayments() | number: '1.2-2' }}
                {{ t('suppliers.detail.payments_paid_across') }} {{ recentPaymentsFull().length }}
                {{ t('suppliers.detail.payments') }}
              </div>
            </div>
            <a
              class="pos-secondary-button"
              [routerLink]="['/purchases/payments']"
              [queryParams]="{ supplierId: supplierId }"
              >{{ t('suppliers.detail.open_payments') }}</a
            >
          </div>
          <div class="mt-4 supplier-table-shell">
            <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.reference') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.invoice') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.paid') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.amount') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (payment of recentPaymentsFull(); track payment) {
                  <tr>
                    <td class="px-4 py-3 font-semibold text-slate-900">
                      <a
                        class="supplier-row-link"
                        [routerLink]="['/purchases/payments', payment.id, 'edit']"
                        >{{
                          payment.reference || t('suppliers.detail.table.payment_no') + payment.id
                        }}</a
                      >
                    </td>
                    <td class="px-4 py-3 text-slate-600">
                      <a
                        class="supplier-sub-link"
                        [routerLink]="
                          payment.supplierInvoiceId
                            ? ['/purchases/bills', payment.supplierInvoiceId, 'edit']
                            : ['/purchases/bills']
                        "
                        >{{
                          payment.invoiceNumber ||
                            t('suppliers.detail.table.invoice_no') + payment.supplierInvoiceId
                        }}</a
                      >
                    </td>
                    <td class="px-4 py-3 text-slate-500">
                      {{ payment.paidAt | date: 'mediumDate' }}
                    </td>
                    <td class="px-4 py-3 text-right font-semibold text-emerald-700">
                      {{ currencySymbol() }} {{ toNumber(payment.amount) | number: '1.2-2' }}
                    </td>
                  </tr>
                }
                @if (!recentPaymentsFull().length) {
                  <tr>
                    <td colspan="4" class="px-4 py-8">
                      <div class="supplier-empty-state">
                        {{ t('suppliers.detail.no_payments') }}
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      @if (activeTab() === 'PRODUCTS') {
        <section class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('suppliers.detail.products') }}</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ t('suppliers.detail.products_catalog_subtitle') }}
              </div>
              <div class="text-sm text-slate-500">
                {{ recentCatalogItemsFull().length }} {{ t('suppliers.detail.products_count_sub') }}
              </div>
            </div>
            <a class="pos-secondary-button" routerLink="/suppliers">{{
              t('suppliers.detail.manage_suppliers')
            }}</a>
          </div>
          <div class="mt-4 supplier-table-shell">
            <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.product') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.sku') }}
                  </th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.unit') }}
                  </th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">
                    {{ t('suppliers.detail.table.last_cost') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (item of recentCatalogItemsFull(); track item) {
                  <tr>
                    <td class="px-4 py-3 font-semibold text-slate-900">
                      {{
                        item.productNameEn ||
                          t('suppliers.detail.table.product') + ' #' + item.productId
                      }}
                    </td>
                    <td class="px-4 py-3 text-slate-600">{{ item.supplierSku || '—' }}</td>
                    <td class="px-4 py-3 text-slate-600">
                      <span class="supplier-unit-pill">{{
                        item.purchaseUnitCode || t('suppliers.detail.unit_each')
                      }}</span>
                    </td>
                    <td class="px-4 py-3 text-right font-semibold text-slate-900">
                      {{ currencySymbol() }} {{ toNumber(item.lastCost) | number: '1.2-2' }}
                    </td>
                  </tr>
                }
                @if (!recentCatalogItemsFull().length) {
                  <tr>
                    <td colspan="4" class="px-4 py-8">
                      <div class="supplier-empty-state">
                        {{ t('suppliers.detail.no_products') }}
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      @if (activeTab() === 'NOTES') {
        <section class="pos-section">
          <div class="pos-label">{{ t('suppliers.detail.notes') }}</div>
          <div class="text-lg font-semibold text-slate-900">
            {{ t('suppliers.detail.notes_subtitle') }}
          </div>
          <div
            class="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-700 shadow-sm"
          >
            {{ supplier()?.notes || t('suppliers.detail.no_notes') }}
          </div>
        </section>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .supplier-detail-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0.9rem;
      }

      .supplier-detail-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        background: #fff;
        box-shadow: none;
      }

      .supplier-detail-header {
        padding: 1.05rem 1.25rem;
      }

      .supplier-avatar {
        border: 1px solid #cbd5e1;
        border-radius: 0.4rem;
        background: #ecfdf5;
        color: #176b0b;
        box-shadow: none;
      }

      .supplier-header-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 0.5rem;
      }

      .supplier-summary-strip {
        overflow: hidden;
        border: 1px solid #d9e2ea;
        border-radius: 0.45rem;
        background: #fff;
      }

      .supplier-summary-panel {
        min-height: 8.25rem;
        border-right: 1px solid #e2e8f0;
        background: #fff;
        padding: 1rem 1.15rem;
      }

      .supplier-summary-panel:nth-child(1) {
        box-shadow: inset 0 -0.38rem 0 #fb923c;
      }
      .supplier-summary-panel:nth-child(2) {
        box-shadow: inset 0 -0.38rem 0 #60a5fa;
      }
      .supplier-summary-panel:nth-child(3) {
        box-shadow: inset 0 -0.38rem 0 #2ca01c;
      }
      .supplier-summary-panel:nth-child(4) {
        box-shadow: inset 0 -0.38rem 0 #cbd5e1;
      }

      .supplier-summary-panel:hover {
        background: #f8fbf9;
      }

      .supplier-summary-panel:last-child {
        border-right: 0;
      }

      .supplier-tabs-section {
        padding: 0;
        border: 0 !important;
        background: transparent !important;
      }

      .supplier-tab-shell {
        display: flex;
        flex-wrap: wrap;
        gap: 0;
        border-bottom: 1px solid #d9e2ea;
        background: #fff;
      }

      .supplier-tab-button {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 2.9rem;
        padding: 0.65rem 1.05rem;
        border: 0;
        border-bottom: 3px solid transparent;
        border-radius: 0;
        background: transparent;
        color: #475569;
        font-size: 0.88rem;
        font-weight: 700;
        transition:
          background 140ms,
          color 140ms,
          border-color 140ms;
      }

      .supplier-tab-button:hover {
        background: #f8fafc;
        color: #0f172a;
      }

      .supplier-tab-button-active {
        background: #fff;
        border-bottom-color: #2ca01c;
        color: #1f7a1f;
        box-shadow: none;
      }

      .supplier-tab-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 1.5rem;
        padding: 0.1rem 0.4rem;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.08);
        color: inherit;
        font-size: 0.72rem;
        font-weight: 800;
        line-height: 1.2;
      }

      .supplier-tab-button-active .supplier-tab-count {
        background: #e8f5e6;
      }

      .supplier-info-card,
      .supplier-flow-card {
        border: 1px solid #e2e8f0;
        border-radius: 0.35rem;
        background: #fff;
        padding: 0.85rem 1rem;
        box-shadow: none;
      }

      .info-label {
        color: #64748b;
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }

      .info-value {
        margin-top: 0.2rem;
        color: #1e293b;
        font-size: 0.9rem;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      .supplier-flow-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }

      .supplier-table-shell {
        overflow-x: auto;
        border: 0;
        border-radius: 0;
        background: #fff;
        box-shadow: none;
      }

      .supplier-table thead th {
        border-top: 1px solid #d8dee3;
        border-bottom: 1px solid #c7d0d8;
        background: #fff;
        color: #333;
        font-size: 0.76rem;
        font-weight: 800;
        letter-spacing: 0.02em;
        white-space: nowrap;
      }

      .supplier-table tbody td {
        border-bottom: 1px solid #d8dee3;
        color: #333;
      }

      .supplier-table tbody tr:hover {
        background: #f5f8f6;
      }

      .supplier-row-link,
      .supplier-sub-link {
        color: #0f172a;
        text-decoration: none;
        transition: color 160ms ease;
      }

      .supplier-row-link {
        font-weight: 700;
      }

      .supplier-sub-link {
        color: #334155;
      }

      .supplier-row-link:hover,
      .supplier-sub-link:hover {
        color: #0f766e;
      }

      .supplier-empty-state {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 5.5rem;
        border: 1px dashed #cbd5e1;
        border-radius: 0.35rem;
        background: #f8fafc;
        color: #64748b;
        font-size: 0.9rem;
        font-weight: 600;
      }

      .supplier-unit-pill {
        display: inline-flex;
        align-items: center;
        min-height: 1.8rem;
        padding: 0.15rem 0.55rem;
        border-radius: 0.2rem;
        background: #ecfdf5;
        color: #047857;
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.02em;
      }

      .supplier-rule-note,
      .supplier-access-note {
        border: 1px solid #d8e4df;
        border-radius: 0.35rem;
        background: #f7faf8;
        color: #40554d;
        padding: 0.7rem 0.85rem;
        font-size: 0.82rem;
        line-height: 1.45;
      }

      .supplier-rule-note strong {
        color: #1f3d35;
        font-weight: 800;
      }

      .supplier-access-note {
        border-color: #f6d287;
        background: #fffbeb;
        color: #92400e;
      }

      .supplier-detail-page section.pos-section > div:first-child .pos-tag {
        border-radius: 0.25rem;
        font-weight: 800;
        box-shadow: none;
      }

      .supplier-overview-grid .pos-section {
        min-height: 100%;
      }

      @media (max-width: 640px) {
        .supplier-detail-page {
          width: 100%;
        }

        .supplier-header-actions {
          justify-content: flex-start;
        }

        .supplier-header-actions .pos-secondary-button,
        .supplier-header-actions .pos-button {
          flex: 1 1 calc(50% - 0.5rem);
          justify-content: center;
          min-width: 0;
        }

        .supplier-summary-panel {
          border-right: 0;
          border-bottom: 1px solid #e2e8f0;
        }

        .supplier-summary-panel:last-child {
          border-bottom: 0;
        }

        .supplier-tab-shell {
          gap: 0.4rem;
        }

        .supplier-tab-button {
          flex: 1 1 calc(50% - 0.4rem);
          justify-content: center;
        }
      }
    `,
  ],
})
export class SupplierDetailPageComponent {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private currency = inject(CurrencyService);
  t = (key: string) => this.i18n.t(key);
  readonly currencySymbol = this.currency.symbol;
  readonly supplierId = Number(this.route.snapshot.paramMap.get('id')) || null;

  activeTab = signal<SupplierDetailTab>('OVERVIEW');
  supplier = signal<any | null>(null);
  catalogItems = signal<any[]>([]);
  rfqs = signal<any[]>([]);
  purchaseOrders = signal<any[]>([]);
  goodsReceipts = signal<any[]>([]);
  invoices = signal<any[]>([]);
  payments = signal<any[]>([]);
  returns = signal<any[]>([]);
  accessWarnings = signal<string[]>([]);

  supplierInvoiceIds = computed(() => new Set(this.invoices().map(invoice => invoice.id)));
  supplierPayments = computed(() =>
    this.payments().filter(payment => this.supplierInvoiceIds().has(payment.supplierInvoiceId))
  );
  openInvoices = computed(() =>
    this.invoices().filter(invoice => this.toNumber(invoice.outstandingAmount) > 0)
  );
  outstandingAmount = computed(() =>
    this.openInvoices().reduce((sum, invoice) => sum + this.toNumber(invoice.outstandingAmount), 0)
  );
  totalPayments = computed(() =>
    this.supplierPayments().reduce((sum, payment) => sum + this.toNumber(payment.amount), 0)
  );
  totalPurchases = computed(() =>
    this.invoices().reduce((sum, invoice) => sum + this.toNumber(invoice.totalAmount), 0)
  );
  averageInvoiceAmount = computed(() =>
    this.invoices().length ? this.totalPurchases() / this.invoices().length : 0
  );
  averagePaymentAmount = computed(() =>
    this.supplierPayments().length ? this.totalPayments() / this.supplierPayments().length : 0
  );

  recentCatalogItemsFull = computed(() => [...this.catalogItems()].slice(0, 20));
  recentOrdersFull = computed(() =>
    [...this.purchaseOrders()]
      .sort((a, b) => this.timeValue(b.orderedAt) - this.timeValue(a.orderedAt))
      .slice(0, 20)
  );
  recentInvoicesFull = computed(() =>
    [...this.invoices()]
      .sort((a, b) => this.timeValue(b.invoiceDate) - this.timeValue(a.invoiceDate))
      .slice(0, 20)
  );
  recentPaymentsFull = computed(() =>
    [...this.supplierPayments()]
      .sort((a, b) => this.timeValue(b.paidAt) - this.timeValue(a.paidAt))
      .slice(0, 20)
  );

  overviewCards = computed(() => {
    const sym = this.currencySymbol();
    const cards = [
      ...this.recentOrdersFull()
        .slice(0, 2)
        .map(row => ({
          title: `${this.t('suppliers.detail.po_number')}${row.id}`,
          meta: `${row.storeName || '—'} • ${row.orderedAt ? new Date(row.orderedAt).toLocaleDateString() : '—'}`,
          amount: `${sym} ${this.toNumber(row.totalAmount).toFixed(2)}`,
          type: this.t('suppliers.detail.po_label'),
        })),
      ...this.recentInvoicesFull()
        .slice(0, 2)
        .map(row => ({
          title: row.invoiceNumber || `${this.t('suppliers.detail.table.invoice_no')}${row.id}`,
          meta: `${row.invoiceDate ? new Date(row.invoiceDate).toLocaleDateString() : '—'} • ${row.status || 'OPEN'}`,
          amount: `${sym} ${this.toNumber(row.outstandingAmount).toFixed(2)}`,
          type: this.t('suppliers.detail.bills'),
        })),
      ...this.recentPaymentsFull()
        .slice(0, 2)
        .map(row => ({
          title: row.reference || `${this.t('suppliers.detail.table.payment_no')}${row.id}`,
          meta: row.paidAt ? new Date(row.paidAt).toLocaleDateString() : '—',
          amount: `${sym} ${this.toNumber(row.amount).toFixed(2)}`,
          type: this.t('suppliers.detail.payments'),
        })),
    ];
    return cards.slice(0, 6);
  });

  latestActivityLabel = computed(() => {
    const events = this.latestEvents();
    return events.length ? events[0].label : this.t('suppliers.detail.no_activity');
  });

  latestActivityDate = computed(() => {
    const events = this.latestEvents();
    return events.length ? new Date(events[0].value).toLocaleString() : '';
  });

  lastReturnDate = computed(() => {
    const sortedReturns = [...this.returns()].sort(
      (a, b) => this.timeValue(b.returnDate) - this.timeValue(a.returnDate)
    );
    return sortedReturns.length && sortedReturns[0].returnDate
      ? new Date(sortedReturns[0].returnDate).toLocaleDateString()
      : '';
  });

  supplierInitials() {
    const name = String(this.supplier()?.name || this.t('suppliers.detail.label') || '').trim();
    const parts = name.split(/\s+/).filter(Boolean);
    return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
  }

  constructor() {
    this.currency.load();
    this.reload();
  }

  reload() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.toast.error(this.t('suppliers.detail.supplier_not_found'));
      return;
    }
    this.accessWarnings.set([]);
    this.loadSupplier(id);
    this.loadRelated(
      `/api/supplier-catalog?supplierId=${id}`,
      this.catalogItems,
      'Catalog access is limited.'
    );
    this.loadRelated('/api/purchase-rfqs', this.rfqs, 'RFQ access is limited.', rows =>
      rows.filter((row: any) => row.supplierId === id)
    );
    this.loadRelated(
      '/api/purchase-orders',
      this.purchaseOrders,
      'Purchase order access is limited.',
      rows => rows.filter((row: any) => row.supplierId === id)
    );
    this.loadRelated(
      '/api/goods-receipts',
      this.goodsReceipts,
      'Goods receipt access is limited.',
      rows => rows.filter((row: any) => row.supplierId === id)
    );
    this.loadRelated('/api/supplier-invoices', this.invoices, 'Invoice access is limited.', rows =>
      rows.filter((row: any) => row.supplierId === id)
    );
    this.loadRelated('/api/supplier-payments', this.payments, 'Payment access is limited.');
    this.loadRelated('/api/purchase-returns', this.returns, 'Return access is limited.', rows =>
      rows.filter((row: any) => row.supplierId === id)
    );
  }

  private loadSupplier(id: number) {
    this.api.get(`/api/suppliers/${id}`).subscribe({
      next: res => this.supplier.set(res),
      error: err => this.toast.error(err.error?.message || this.t('suppliers.detail.error_load')),
    });
  }

  private loadRelated(
    url: string,
    sink: { set: (value: any[]) => void },
    warning: string,
    filter?: (rows: any[]) => any[]
  ) {
    this.api.get<any[]>(url).subscribe({
      next: rows => sink.set(filter ? filter(rows || []) : rows || []),
      error: () => {
        sink.set([]);
        this.pushWarning(warning);
      },
    });
  }

  private pushWarning(message: string) {
    this.accessWarnings.update(warnings =>
      warnings.includes(message) ? warnings : [...warnings, message]
    );
  }

  private latestEvents() {
    const events = [
      ...this.purchaseOrders().map(row => ({ label: `PO #${row.id}`, value: row.orderedAt })),
      ...this.goodsReceipts().map(row => ({ label: `GRN #${row.id}`, value: row.receivedAt })),
      ...this.invoices().map(row => ({
        label: row.invoiceNumber || `Invoice #${row.id}`,
        value: row.invoiceDate,
      })),
      ...this.supplierPayments().map(row => ({
        label: row.reference || `Payment #${row.id}`,
        value: row.paidAt,
      })),
      ...this.returns().map(row => ({ label: `Return #${row.id}`, value: row.returnDate })),
    ].filter(row => !!row.value);
    return events.sort((a, b) => this.timeValue(b.value) - this.timeValue(a.value));
  }

  invoiceStatusClass(status?: string) {
    switch ((status || '').toUpperCase()) {
      case 'PAID':
        return 'pos-pill-success';
      case 'PARTIAL':
        return 'pos-pill-warning';
      case 'VOID':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  toNumber(value: unknown) {
    return Number(value || 0);
  }

  private timeValue(value: unknown) {
    return value ? new Date(value as string).getTime() : 0;
  }
}
