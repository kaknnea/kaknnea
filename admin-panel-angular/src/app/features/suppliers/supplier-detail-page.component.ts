import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type SupplierDetailTab = 'OVERVIEW' | 'PO' | 'BILLS' | 'PAYMENTS' | 'PRODUCTS' | 'NOTES';

@Component({
  selector: 'app-supplier-detail-page',
  standalone: true,
  imports: [NgIf, NgFor, NgClass, RouterLink, DatePipe, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="storefront" size="1.2rem" ariaHidden="true"></app-icon> {{ t('suppliers.detail.label') }}</div>
            <div class="pos-heading">{{ supplier()?.name || t('suppliers.detail.heading') }}</div>
            <div class="pos-subtitle">{{ t('suppliers.detail.phone_prefix') }} {{ supplier()?.phone || '—' }}<span *ngIf="supplier()?.email"> • {{ supplier()?.email }}</span><span *ngIf="supplier()?.address"> • {{ supplier()?.address }}</span></div>
          </div>
          <div class="flex flex-wrap gap-2">
            <a class="pos-secondary-button" routerLink="/suppliers"><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon> {{ t('suppliers.detail.back') }}</a>
            <a class="pos-secondary-button" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PO' }">{{ t('suppliers.detail.purchase_orders_link') }}</a>
            <a class="pos-secondary-button" [routerLink]="['/finance']" [queryParams]="{ tab: 'AP' }">{{ t('suppliers.detail.ap_center') }}</a>
            <button class="pos-secondary-button" (click)="reload()"><app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> {{ t('suppliers.detail.refresh') }}</button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <section class="pos-section supplier-hero-card">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('suppliers.detail.contact_label') }}</div>
              <div class="text-lg font-semibold text-slate-900">{{ supplier()?.contactPerson || supplier()?.name || t('suppliers.detail.label') }}</div>
            </div>
            <span class="pos-tag" [ngClass]="supplier()?.active ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'">
              {{ supplier()?.active ? t('suppliers.detail.status.active') : t('suppliers.detail.status.inactive') }}
            </span>
          </div>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.form.phone') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ supplier()?.phone || t('suppliers.detail.not_set') }}</div>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.form.email') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ supplier()?.email || t('suppliers.detail.not_set') }}</div>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.form.address') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ supplier()?.address || t('suppliers.detail.not_set') }}</div>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.credit_terms') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ supplier()?.paymentTerms || t('suppliers.detail.not_set') }}</div>
            </div>
          </div>
        </section>

        <section class="pos-section supplier-hero-card supplier-finance-card">
          <div>
            <div class="pos-label">{{ t('suppliers.detail.financial_summary') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.purchasing_rollup') }}</div>
          </div>
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div class="supplier-metric-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.total_purchases') }}</div>
              <div class="mt-1 text-2xl font-semibold text-slate-900">{{ currencySymbol() }} {{ totalPurchases() | number:'1.2-2' }}</div>
            </div>
            <div class="supplier-metric-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.outstanding_payable') }}</div>
              <div class="mt-1 text-2xl font-semibold text-amber-700">{{ currencySymbol() }} {{ outstandingAmount() | number:'1.2-2' }}</div>
            </div>
            <div class="supplier-metric-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.total_paid') }}</div>
              <div class="mt-1 text-2xl font-semibold text-emerald-700">{{ currencySymbol() }} {{ totalPayments() | number:'1.2-2' }}</div>
            </div>
            <div class="supplier-metric-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.credit_terms') }}</div>
              <div class="mt-1 text-lg font-semibold text-slate-900">{{ supplier()?.paymentTerms || t('suppliers.detail.not_set') }}</div>
            </div>
          </div>
        </section>
      </div>

      <div class="pos-section">
        <div class="supplier-tab-shell">
          <button class="supplier-tab-button" [class.supplier-tab-button-active]="activeTab() === 'OVERVIEW'" (click)="activeTab.set('OVERVIEW')">
            <span>{{ t('suppliers.detail.tab.overview') }}</span>
          </button>
          <button class="supplier-tab-button" [class.supplier-tab-button-active]="activeTab() === 'PO'" (click)="activeTab.set('PO')">
            <span>{{ t('suppliers.detail.tab.po') }}</span>
            <span class="supplier-tab-count">{{ recentOrdersFull().length }}</span>
          </button>
          <button class="supplier-tab-button" [class.supplier-tab-button-active]="activeTab() === 'BILLS'" (click)="activeTab.set('BILLS')">
            <span>{{ t('suppliers.detail.tab.bills') }}</span>
            <span class="supplier-tab-count">{{ recentInvoicesFull().length }}</span>
          </button>
          <button class="supplier-tab-button" [class.supplier-tab-button-active]="activeTab() === 'PAYMENTS'" (click)="activeTab.set('PAYMENTS')">
            <span>{{ t('suppliers.detail.tab.payments') }}</span>
            <span class="supplier-tab-count">{{ recentPaymentsFull().length }}</span>
          </button>
          <button class="supplier-tab-button" [class.supplier-tab-button-active]="activeTab() === 'PRODUCTS'" (click)="activeTab.set('PRODUCTS')">
            <span>{{ t('suppliers.detail.tab.products') }}</span>
            <span class="supplier-tab-count">{{ recentCatalogItemsFull().length }}</span>
          </button>
          <button class="supplier-tab-button" [class.supplier-tab-button-active]="activeTab() === 'NOTES'" (click)="activeTab.set('NOTES')">
            <span>{{ t('suppliers.detail.tab.notes') }}</span>
          </button>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]" *ngIf="activeTab() === 'OVERVIEW'">
        <section class="pos-section">
          <div class="pos-label">{{ t('suppliers.detail.overview') }}</div>
          <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.overview_flow') }}</div>
          <div class="mt-4 grid gap-3">
            <div *ngFor="let item of overviewCards()" class="supplier-flow-card">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="font-semibold text-slate-900">{{ item.title }}</div>
                  <div class="text-xs text-slate-500">{{ item.meta }}</div>
                </div>
                <div class="text-right">
                  <div class="text-sm font-semibold text-slate-900">{{ item.amount }}</div>
                  <div class="text-xs text-slate-400">{{ item.type }}</div>
                </div>
              </div>
            </div>
            <div *ngIf="!overviewCards().length" class="text-sm text-slate-500">{{ t('suppliers.detail.no_recent_docs') }}</div>
          </div>
        </section>

        <section class="pos-section">
          <div class="pos-label">{{ t('suppliers.detail.current_snapshot') }}</div>
          <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.operational_context') }}</div>
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div class="supplier-snapshot-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.open_bills') }}</div>
              <div class="mt-1 text-xl font-semibold text-slate-900">{{ openInvoices().length }}</div>
            </div>
            <div class="supplier-snapshot-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.catalog_products') }}</div>
              <div class="mt-1 text-xl font-semibold text-slate-900">{{ catalogItems().length }}</div>
            </div>
            <div class="supplier-snapshot-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.last_purchase_date') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ supplier()?.lastPurchaseDate ? (supplier()?.lastPurchaseDate | date:'mediumDate') : t('suppliers.detail.no_purchase_yet') }}</div>
            </div>
            <div class="supplier-snapshot-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.latest_activity') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ latestActivityLabel() }}</div>
              <div class="text-xs text-slate-500">{{ latestActivityDate() || t('suppliers.detail.no_activity') }}</div>
            </div>
          </div>
          <div class="supplier-insight-strip mt-4">
            <div class="supplier-insight-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.average_bill') }}</div>
              <div class="mt-1 text-lg font-semibold text-slate-900">{{ currencySymbol() }} {{ averageInvoiceAmount() | number:'1.2-2' }}</div>
              <div class="text-xs text-slate-500">{{ recentInvoicesFull().length }} {{ t('suppliers.detail.recorded_bills') }}</div>
            </div>
            <div class="supplier-insight-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.average_payment') }}</div>
              <div class="mt-1 text-lg font-semibold text-slate-900">{{ currencySymbol() }} {{ averagePaymentAmount() | number:'1.2-2' }}</div>
              <div class="text-xs text-slate-500">{{ recentPaymentsFull().length }} {{ t('suppliers.detail.settlement_records') }}</div>
            </div>
            <div class="supplier-insight-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.lead_time') }}</div>
              <div class="mt-1 text-lg font-semibold text-slate-900">{{ supplier()?.leadTimeDays || 0 }} {{ t('suppliers.detail.days') }}</div>
              <div class="text-xs text-slate-500">{{ supplier()?.paymentTerms || t('suppliers.detail.no_payment_terms') }}</div>
            </div>
            <div class="supplier-insight-card">
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.returns_logged') }}</div>
              <div class="mt-1 text-lg font-semibold text-slate-900">{{ returns().length }}</div>
              <div class="text-xs text-slate-500">{{ lastReturnDate() || t('suppliers.detail.no_return_activity') }}</div>
            </div>
          </div>
          <div class="supplier-note-panel mt-4">
            <div>
              <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('suppliers.detail.notes_preview') }}</div>
              <div class="mt-1 text-sm font-semibold text-slate-900">{{ t('suppliers.detail.notes_remarks') }}</div>
            </div>
            <div class="text-sm text-slate-600">{{ supplier()?.notes || t('suppliers.detail.no_internal_notes') }}</div>
          </div>
          <div *ngIf="accessWarnings().length" class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <div class="font-semibold">{{ t('suppliers.detail.limited_access') }}</div>
            <div class="mt-1">{{ accessWarnings().join(' • ') }}</div>
          </div>
        </section>
      </div>

      <section class="pos-section" *ngIf="activeTab() === 'PO'">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="pos-label">{{ t('suppliers.detail.po_label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.confirmed_procurement') }}</div>
            <div class="text-sm text-slate-500">{{ recentOrdersFull().length }} {{ t('suppliers.detail.po_label') }}</div>
          </div>
          <a class="pos-secondary-button" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PO' }">{{ t('suppliers.detail.open_purchases') }}</a>
        </div>
        <div class="mt-4 supplier-table-shell">
          <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.po') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.status') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.store') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.date') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('suppliers.detail.table.total') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let order of recentOrdersFull()">
                <td class="px-4 py-3 font-semibold text-slate-900">
                  <a class="supplier-row-link" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PO' }">{{ t('suppliers.detail.po_number') }}{{ order.id }}</a>
                </td>
                <td class="px-4 py-3"><span class="pos-pill pos-pill-muted">{{ order.status || 'DRAFT' }}</span></td>
                <td class="px-4 py-3 text-slate-600">{{ order.storeName || '—' }}</td>
                <td class="px-4 py-3 text-slate-500">{{ order.orderedAt | date:'mediumDate' }}</td>
                <td class="px-4 py-3 text-right font-semibold text-slate-900">{{ currencySymbol() }} {{ toNumber(order.totalAmount) | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="!recentOrdersFull().length">
                <td colspan="5" class="px-4 py-8">
                  <div class="supplier-empty-state">{{ t('suppliers.detail.no_po') }}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="pos-section" *ngIf="activeTab() === 'BILLS'">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="pos-label">{{ t('suppliers.detail.bills') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.bills_subtitle') }}</div>
            <div class="text-sm text-slate-500">{{ recentInvoicesFull().length }} {{ t('suppliers.detail.bills_count') }} {{ openInvoices().length }} {{ t('suppliers.detail.bills_still_open') }}</div>
          </div>
          <a class="pos-secondary-button" [routerLink]="['/purchases']" [queryParams]="{ tab: 'INVOICE' }">{{ t('suppliers.detail.open_bills') }}</a>
        </div>
        <div class="mt-4 supplier-table-shell">
          <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.invoice') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.status') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.date') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('suppliers.detail.table.total') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('suppliers.detail.table.outstanding') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let invoice of recentInvoicesFull()">
                <td class="px-4 py-3 font-semibold text-slate-900">
                  <a class="supplier-row-link" [routerLink]="['/purchases']" [queryParams]="{ tab: 'INVOICE' }">{{ invoice.invoiceNumber }}</a>
                </td>
                <td class="px-4 py-3"><span class="pos-pill" [ngClass]="invoiceStatusClass(invoice.status)">{{ invoice.status || 'OPEN' }}</span></td>
                <td class="px-4 py-3 text-slate-500">{{ invoice.invoiceDate | date:'mediumDate' }}</td>
                <td class="px-4 py-3 text-right font-semibold text-slate-900">{{ currencySymbol() }} {{ toNumber(invoice.totalAmount) | number:'1.2-2' }}</td>
                <td class="px-4 py-3 text-right font-semibold text-amber-700">{{ currencySymbol() }} {{ toNumber(invoice.outstandingAmount) | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="!recentInvoicesFull().length">
                <td colspan="5" class="px-4 py-8">
                  <div class="supplier-empty-state">{{ t('suppliers.detail.no_bills') }}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="pos-section" *ngIf="activeTab() === 'PAYMENTS'">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="pos-label">{{ t('suppliers.detail.payments') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.payments_subtitle') }}</div>
            <div class="text-sm text-slate-500">{{ currencySymbol() }} {{ totalPayments() | number:'1.2-2' }} {{ t('suppliers.detail.payments_paid_across') }} {{ recentPaymentsFull().length }} {{ t('suppliers.detail.payments') }}</div>
          </div>
          <a class="pos-secondary-button" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PAYMENT' }">{{ t('suppliers.detail.open_payments') }}</a>
        </div>
        <div class="mt-4 supplier-table-shell">
          <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.reference') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.invoice') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.paid') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('suppliers.detail.table.amount') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let payment of recentPaymentsFull()">
                <td class="px-4 py-3 font-semibold text-slate-900">
                  <a class="supplier-row-link" [routerLink]="['/purchases']" [queryParams]="{ tab: 'PAYMENT' }">{{ payment.reference || (t('suppliers.detail.table.payment_no') + payment.id) }}</a>
                </td>
                <td class="px-4 py-3 text-slate-600">
                  <a class="supplier-sub-link" [routerLink]="['/finance']" [queryParams]="{ tab: 'AP' }">{{ payment.invoiceNumber || (t('suppliers.detail.table.invoice_no') + payment.supplierInvoiceId) }}</a>
                </td>
                <td class="px-4 py-3 text-slate-500">{{ payment.paidAt | date:'mediumDate' }}</td>
                <td class="px-4 py-3 text-right font-semibold text-emerald-700">{{ currencySymbol() }} {{ toNumber(payment.amount) | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="!recentPaymentsFull().length">
                <td colspan="4" class="px-4 py-8">
                  <div class="supplier-empty-state">{{ t('suppliers.detail.no_payments') }}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="pos-section" *ngIf="activeTab() === 'PRODUCTS'">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="pos-label">{{ t('suppliers.detail.products') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.products_catalog_subtitle') }}</div>
            <div class="text-sm text-slate-500">{{ recentCatalogItemsFull().length }} {{ t('suppliers.detail.products_count_sub') }}</div>
          </div>
          <a class="pos-secondary-button" routerLink="/suppliers">{{ t('suppliers.detail.manage_suppliers') }}</a>
        </div>
        <div class="mt-4 supplier-table-shell">
          <table class="supplier-table min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.product') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.sku') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('suppliers.detail.table.unit') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('suppliers.detail.table.last_cost') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr *ngFor="let item of recentCatalogItemsFull()">
                <td class="px-4 py-3 font-semibold text-slate-900">{{ item.productNameEn || (t('suppliers.detail.table.product') + ' #' + item.productId) }}</td>
                <td class="px-4 py-3 text-slate-600">{{ item.supplierSku || '—' }}</td>
                <td class="px-4 py-3 text-slate-600"><span class="supplier-unit-pill">{{ item.purchaseUnitCode || t('suppliers.detail.unit_each') }}</span></td>
                <td class="px-4 py-3 text-right font-semibold text-slate-900">{{ currencySymbol() }} {{ toNumber(item.lastCost) | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="!recentCatalogItemsFull().length">
                <td colspan="4" class="px-4 py-8">
                  <div class="supplier-empty-state">{{ t('suppliers.detail.no_products') }}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="pos-section" *ngIf="activeTab() === 'NOTES'">
        <div class="pos-label">{{ t('suppliers.detail.notes') }}</div>
        <div class="text-lg font-semibold text-slate-900">{{ t('suppliers.detail.notes_subtitle') }}</div>
        <div class="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-700 shadow-sm">
          {{ supplier()?.notes || t('suppliers.detail.no_notes') }}
        </div>
      </section>
    </div>
  `,
  styles: [`
    .supplier-hero-card {
      position: relative;
      overflow: hidden;
    }

    .supplier-finance-card {
      background:
        radial-gradient(circle at top right, rgba(16, 185, 129, 0.12), transparent 34%),
        linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(248, 250, 252, 0.96));
    }

    .supplier-metric-card,
    .supplier-snapshot-card,
    .supplier-flow-card {
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      background: #fff;
      padding: 0.9rem 1rem;
      box-shadow: 0 10px 26px rgba(15, 23, 42, 0.04);
    }

    .supplier-snapshot-card {
      background: linear-gradient(180deg, #f8fafc, #f1f5f9);
    }

    .supplier-flow-card {
      transition: transform 160ms ease, box-shadow 160ms ease;
    }

    .supplier-flow-card:hover {
      transform: translateY(-1px);
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.08);
    }

    .supplier-tab-shell {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding: 0.35rem;
      border: 1px solid #dbe4dc;
      border-radius: 1.25rem;
      background: linear-gradient(180deg, #f8fbf9, #eef4f0);
    }

    .supplier-tab-button {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      min-height: 2.75rem;
      padding: 0.72rem 1rem;
      border: 0;
      border-radius: 1rem;
      background: transparent;
      color: #475569;
      font-size: 0.92rem;
      font-weight: 700;
      transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
    }

    .supplier-tab-button:hover {
      background: rgba(255, 255, 255, 0.85);
      color: #0f172a;
      transform: translateY(-1px);
    }

    .supplier-tab-button-active {
      background: linear-gradient(135deg, #0f766e, #14532d);
      color: #fff;
      box-shadow: 0 14px 30px rgba(15, 118, 110, 0.24);
    }

    .supplier-tab-count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 1.65rem;
      padding: 0.12rem 0.48rem;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.08);
      color: inherit;
      font-size: 0.75rem;
      font-weight: 800;
      line-height: 1.2;
    }

    .supplier-tab-button-active .supplier-tab-count {
      background: rgba(255, 255, 255, 0.18);
      color: #fff;
    }

    .supplier-table-shell {
      overflow-x: auto;
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      background: linear-gradient(180deg, #ffffff, #f8fafc);
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.05);
    }

    .supplier-table thead th {
      white-space: nowrap;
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
      border-radius: 1rem;
      background: linear-gradient(180deg, #f8fafc, #f1f5f9);
      color: #64748b;
      font-size: 0.9rem;
      font-weight: 600;
    }

    .supplier-unit-pill {
      display: inline-flex;
      align-items: center;
      min-height: 1.8rem;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      background: #ecfdf5;
      color: #047857;
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.02em;
    }

    .supplier-insight-strip {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    }

    .supplier-insight-card,
    .supplier-note-panel {
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      background: linear-gradient(180deg, #ffffff, #f8fafc);
      padding: 0.95rem 1rem;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
    }

    .supplier-note-panel {
      display: grid;
      gap: 0.6rem;
    }

    @media (max-width: 640px) {
      .supplier-tab-shell {
        gap: 0.5rem;
      }

      .supplier-tab-button {
        flex: 1 1 calc(50% - 0.5rem);
        justify-content: center;
      }
    }
  `]
})
export class SupplierDetailPageComponent {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private currency = inject(CurrencyService);
  t = (key: string) => this.i18n.t(key);
  readonly currencySymbol = this.currency.symbol;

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

  supplierInvoiceIds = computed(() => new Set(this.invoices().map((invoice) => invoice.id)));
  supplierPayments = computed(() => this.payments().filter((payment) => this.supplierInvoiceIds().has(payment.supplierInvoiceId)));
  openInvoices = computed(() => this.invoices().filter((invoice) => this.toNumber(invoice.outstandingAmount) > 0));
  outstandingAmount = computed(() => this.openInvoices().reduce((sum, invoice) => sum + this.toNumber(invoice.outstandingAmount), 0));
  totalPayments = computed(() => this.supplierPayments().reduce((sum, payment) => sum + this.toNumber(payment.amount), 0));
  totalPurchases = computed(() => this.invoices().reduce((sum, invoice) => sum + this.toNumber(invoice.totalAmount), 0));
  averageInvoiceAmount = computed(() => this.invoices().length ? this.totalPurchases() / this.invoices().length : 0);
  averagePaymentAmount = computed(() => this.supplierPayments().length ? this.totalPayments() / this.supplierPayments().length : 0);

  recentCatalogItemsFull = computed(() => [...this.catalogItems()].slice(0, 20));
  recentOrdersFull = computed(() => [...this.purchaseOrders()].sort((a, b) => this.timeValue(b.orderedAt) - this.timeValue(a.orderedAt)).slice(0, 20));
  recentInvoicesFull = computed(() => [...this.invoices()].sort((a, b) => this.timeValue(b.invoiceDate) - this.timeValue(a.invoiceDate)).slice(0, 20));
  recentPaymentsFull = computed(() => [...this.supplierPayments()].sort((a, b) => this.timeValue(b.paidAt) - this.timeValue(a.paidAt)).slice(0, 20));

  overviewCards = computed(() => {
    const sym = this.currencySymbol();
    const cards = [
      ...this.recentOrdersFull().slice(0, 2).map((row) => ({
        title: `${this.t('suppliers.detail.po_number')}${row.id}`,
        meta: `${row.storeName || '—'} • ${row.orderedAt ? new Date(row.orderedAt).toLocaleDateString() : '—'}`,
        amount: `${sym} ${this.toNumber(row.totalAmount).toFixed(2)}`,
        type: this.t('suppliers.detail.po_label')
      })),
      ...this.recentInvoicesFull().slice(0, 2).map((row) => ({
        title: row.invoiceNumber || `${this.t('suppliers.detail.table.invoice_no')}${row.id}`,
        meta: `${row.invoiceDate ? new Date(row.invoiceDate).toLocaleDateString() : '—'} • ${row.status || 'OPEN'}`,
        amount: `${sym} ${this.toNumber(row.outstandingAmount).toFixed(2)}`,
        type: this.t('suppliers.detail.bills')
      })),
      ...this.recentPaymentsFull().slice(0, 2).map((row) => ({
        title: row.reference || `${this.t('suppliers.detail.table.payment_no')}${row.id}`,
        meta: row.paidAt ? new Date(row.paidAt).toLocaleDateString() : '—',
        amount: `${sym} ${this.toNumber(row.amount).toFixed(2)}`,
        type: this.t('suppliers.detail.payments')
      }))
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
    const sortedReturns = [...this.returns()].sort((a, b) => this.timeValue(b.returnDate) - this.timeValue(a.returnDate));
    return sortedReturns.length && sortedReturns[0].returnDate ? new Date(sortedReturns[0].returnDate).toLocaleDateString() : '';
  });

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
    this.loadRelated(`/api/supplier-catalog?supplierId=${id}`, this.catalogItems, 'Catalog access is limited.');
    this.loadRelated('/api/purchase-rfqs', this.rfqs, 'RFQ access is limited.', (rows) => rows.filter((row: any) => row.supplierId === id));
    this.loadRelated('/api/purchase-orders', this.purchaseOrders, 'Purchase order access is limited.', (rows) => rows.filter((row: any) => row.supplierId === id));
    this.loadRelated('/api/goods-receipts', this.goodsReceipts, 'Goods receipt access is limited.', (rows) => rows.filter((row: any) => row.supplierId === id));
    this.loadRelated('/api/supplier-invoices', this.invoices, 'Invoice access is limited.', (rows) => rows.filter((row: any) => row.supplierId === id));
    this.loadRelated('/api/supplier-payments', this.payments, 'Payment access is limited.');
    this.loadRelated('/api/purchase-returns', this.returns, 'Return access is limited.', (rows) => rows.filter((row: any) => row.supplierId === id));
  }

  private loadSupplier(id: number) {
    this.api.get(`/api/suppliers/${id}`).subscribe({
      next: (res) => this.supplier.set(res),
      error: (err) => this.toast.error(err.error?.message || this.t('suppliers.detail.error_load'))
    });
  }

  private loadRelated(url: string, sink: { set: (value: any[]) => void }, warning: string, filter?: (rows: any[]) => any[]) {
    this.api.get<any[]>(url).subscribe({
      next: (rows) => sink.set(filter ? filter(rows || []) : (rows || [])),
      error: () => {
        sink.set([]);
        this.pushWarning(warning);
      }
    });
  }

  private pushWarning(message: string) {
    this.accessWarnings.update((warnings) => warnings.includes(message) ? warnings : [...warnings, message]);
  }

  private latestEvents() {
    const events = [
      ...this.purchaseOrders().map((row) => ({ label: `PO #${row.id}`, value: row.orderedAt })),
      ...this.goodsReceipts().map((row) => ({ label: `GRN #${row.id}`, value: row.receivedAt })),
      ...this.invoices().map((row) => ({ label: row.invoiceNumber || `Invoice #${row.id}`, value: row.invoiceDate })),
      ...this.supplierPayments().map((row) => ({ label: row.reference || `Payment #${row.id}`, value: row.paidAt })),
      ...this.returns().map((row) => ({ label: `Return #${row.id}`, value: row.returnDate }))
    ].filter((row) => !!row.value);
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
