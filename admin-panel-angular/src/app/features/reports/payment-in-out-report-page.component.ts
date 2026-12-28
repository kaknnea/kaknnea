import { DatePipe, NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

type FilterOption = { value: string; label: string };
type CustomerOption = {
  id: number;
  nameEn?: string;
  nameKm?: string;
  displayName?: string;
  code?: string;
  phone?: string;
};
type SupplierOption = {
  id: number;
  name?: string;
  displayName?: string;
  companyName?: string;
  code?: string;
  vendorCode?: string;
  phone?: string;
  email?: string;
};
type PaymentRow = {
  date: string;
  direction: 'IN' | 'OUT';
  sourceType: 'SALE' | 'SUPPLIER_BILL' | string;
  saleId: number | null;
  customerId: number | null;
  supplierId: number | null;
  documentNumber: string | null;
  referenceNumber: string | null;
  counterpartyName: string | null;
  storeId: number | null;
  storeName: string | null;
  paymentMethod: string | null;
  amount: number;
};

@Component({
  selector: 'app-payment-in-out-report-page',
  imports: [FormsModule, NgClass, IconComponent, DatePipe, SearchSelectComponent],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <section class="pos-section">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
              {{ headingLabel() }}
            </div>
            <div class="pos-heading">{{ headingTitle() }}</div>
            <div class="pos-subtitle">{{ headingSubtitle() }}</div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="pos-button" (click)="loadReport()">
              <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.search') }}
            </button>
            <button class="pos-secondary-button" (click)="exportExcel()">
              <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.export_excel') }}
            </button>
            <button class="pos-secondary-button" (click)="printReport()">
              <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.print') }}
            </button>
          </div>
        </div>

        <div
          class="mt-6 grid gap-3 md:grid-cols-2"
          [ngClass]="isReceivedView() ? 'xl:grid-cols-5' : 'xl:grid-cols-6'"
        >
          <div>
            <label class="pos-label">{{ t('common.date_from') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="filters.from" />
          </div>
          <div>
            <label class="pos-label">{{ t('common.date_to') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="filters.to" />
          </div>
          <div>
            <label class="pos-label">{{ t('common.store') }}</label>
            <select class="pos-input" [(ngModel)]="filters.storeId">
              <option value="">{{ t('common.all') }}</option>
              @for (option of storeOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('common.payment_method') }}</label>
            <select class="pos-input" [(ngModel)]="filters.method">
              <option value="ALL">{{ t('common.all') }}</option>
              @for (option of methodOptions(); track option) {
                <option [value]="option.value">{{ methodLabel(option.value) }}</option>
              }
            </select>
          </div>
          @if (!isSupplierFilterVisible()) {
            <div>
              <label class="pos-label">{{ t('common.customer') }}</label>
              <app-search-select
                class="report-search-select"
                [(ngModel)]="filters.customerId"
                [options]="customerOptions()"
                [placeholder]="t('common.all')"
                [searchPlaceholder]="t('common.search')"
                density="compact"
              >
              </app-search-select>
            </div>
          }
          @if (isSupplierFilterVisible()) {
            <div>
              <label class="pos-label">{{ t('common.supplier') }}</label>
              <app-search-select
                class="report-search-select"
                [(ngModel)]="filters.supplierId"
                [options]="supplierOptions()"
                [placeholder]="t('common.all')"
                [searchPlaceholder]="t('common.search')"
                density="compact"
              >
              </app-search-select>
            </div>
          }
          @if (!isReceivedView()) {
            <div>
              <label class="pos-label">{{ t('reports.payment_in_out.direction') }}</label>
              <select class="pos-input" [(ngModel)]="filters.direction">
                <option value="ALL">{{ t('common.all') }}</option>
                <option value="IN">{{ t('reports.payment_in_out.direction_in') }}</option>
                <option value="OUT">{{ t('reports.payment_in_out.direction_out') }}</option>
              </select>
            </div>
          }
        </div>
      </section>

      <section
        class="grid gap-4"
        [ngClass]="isReceivedView() ? 'xl:grid-cols-3' : 'xl:grid-cols-4'"
      >
        @if (isReceivedView()) {
          <div
            class="rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white px-5 py-4"
          >
            <div class="pos-label">{{ t('reports.payment_in_out.total_in') }}</div>
            <div class="mt-2 text-2xl font-bold text-emerald-700">
              {{ formatMoney(totals().incomingAmount) }}
            </div>
          </div>
          <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label">{{ t('reports.payment_in_out.incoming_count') }}</div>
            <div class="mt-2 text-2xl font-bold text-slate-900">
              {{ totals().incomingCount || 0 }}
            </div>
          </div>
          <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label">{{ t('reports.received_payment.average') }}</div>
            <div class="mt-2 text-2xl font-bold text-slate-900">
              {{ formatMoney(averageIncoming()) }}
            </div>
          </div>
        } @else {
          <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label">{{ t('reports.payment_in_out.total_in') }}</div>
            <div class="mt-2 text-2xl font-bold text-emerald-700">
              {{ formatMoney(totals().incomingAmount) }}
            </div>
          </div>
          <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label">{{ t('reports.payment_in_out.total_out') }}</div>
            <div class="mt-2 text-2xl font-bold text-rose-700">
              {{ formatMoney(totals().outgoingAmount) }}
            </div>
          </div>
          <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label">{{ t('reports.payment_in_out.net_cash') }}</div>
            <div
              class="mt-2 text-2xl font-bold"
              [class.text-emerald-700]="totals().netAmount >= 0"
              [class.text-rose-700]="totals().netAmount < 0"
            >
              {{ formatMoney(totals().netAmount) }}
            </div>
          </div>
          <div class="rounded-3xl border border-slate-200 bg-white px-5 py-4">
            <div class="pos-label">{{ t('reports.payment_in_out.transactions') }}</div>
            <div class="mt-2 text-2xl font-bold text-slate-900">{{ totals().totalCount || 0 }}</div>
          </div>
        }
      </section>

      <section class="pos-section">
        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div
            class="grid gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
            [ngClass]="tableGridClass()"
          >
            <div>{{ t('common.date') }}</div>
            @if (!isReceivedView()) {
              <div>{{ t('reports.payment_in_out.direction') }}</div>
            }
            <div>{{ t('reports.payment_in_out.source') }}</div>
            <div>{{ t('common.reference') }}</div>
            <div>{{ t('common.customer') }}</div>
            <div>{{ t('common.store') }}</div>
            <div>{{ t('common.payment_method') }}</div>
            <div class="text-right">{{ t('common.amount') }}</div>
          </div>

          @for (row of rows(); track row) {
            <div
              class="grid gap-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 last:border-b-0"
              [ngClass]="tableGridClass()"
            >
              <div class="font-semibold text-slate-900">{{ row.date | date: 'dd MMM yyyy' }}</div>
              @if (!isReceivedView()) {
                <div>
                  <span
                    class="direction-badge"
                    [class.is-in]="row.direction === 'IN'"
                    [class.is-out]="row.direction === 'OUT'"
                  >
                    {{
                      row.direction === 'IN'
                        ? t('reports.payment_in_out.direction_in')
                        : t('reports.payment_in_out.direction_out')
                    }}
                  </span>
                </div>
              }
              <div>{{ sourceLabel(row.sourceType) }}</div>
              <div>
                @if (row.saleId) {
                  <button
                    type="button"
                    class="font-semibold text-slate-900 transition-colors hover:text-emerald-700 hover:underline"
                    (click)="openInvoice(row)"
                  >
                    {{ row.documentNumber || '-' }}
                  </button>
                } @else {
                  <div class="font-semibold text-slate-900">{{ row.documentNumber || '-' }}</div>
                }
                <div class="text-xs text-slate-500">{{ row.referenceNumber || '-' }}</div>
              </div>
              <div>
                @if (row.customerId) {
                  <button
                    type="button"
                    class="text-left transition-colors hover:text-emerald-700 hover:underline"
                    (click)="openCustomer(row)"
                  >
                    {{ row.counterpartyName || t('reports.sales_detail.walk_in') }}
                  </button>
                } @else {
                  {{ row.counterpartyName || t('reports.sales_detail.walk_in') }}
                }
              </div>
              <div>{{ row.storeName || '-' }}</div>
              <div>{{ methodLabel(row.paymentMethod) }}</div>
              <div
                class="text-right font-semibold"
                [class.text-emerald-700]="row.direction === 'IN'"
                [class.text-rose-700]="row.direction === 'OUT'"
              >
                {{ formatMoney(row.amount) }}
              </div>
            </div>
          }

          @if (!rows().length && !loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('reports.payment_in_out.empty') }}
            </div>
          }

          @if (loading()) {
            <div class="px-6 py-12 text-center text-sm text-slate-500">
              {{ t('common.loading') }}
            </div>
          }
        </div>
      </section>

      <section class="pos-section">
        <div
          class="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white px-5 py-5 md:flex-row md:items-center md:justify-between"
        >
          <div>
            <div class="pos-label">{{ summaryLabel() }}</div>
            <div class="text-3xl font-bold text-slate-900">{{ formatMoney(summaryAmount()) }}</div>
          </div>
          <div
            class="grid gap-3 text-sm text-slate-600"
            [ngClass]="
              isReceivedView() ? 'sm:grid-cols-3 xl:grid-cols-3' : 'sm:grid-cols-3 xl:grid-cols-5'
            "
          >
            @if (isReceivedView()) {
              <div>
                <strong>{{ t('reports.payment_in_out.total_in') }}:</strong>
                {{ formatMoney(totals().incomingAmount) }}
              </div>
              <div>
                <strong>{{ t('reports.payment_in_out.incoming_count') }}:</strong>
                {{ totals().incomingCount }}
              </div>
              <div>
                <strong>{{ t('reports.received_payment.average') }}:</strong>
                {{ formatMoney(averageIncoming()) }}
              </div>
            } @else {
              <div>
                <strong>{{ t('reports.payment_in_out.total_in') }}:</strong>
                {{ formatMoney(totals().incomingAmount) }}
              </div>
              <div>
                <strong>{{ t('reports.payment_in_out.total_out') }}:</strong>
                {{ formatMoney(totals().outgoingAmount) }}
              </div>
              <div>
                <strong>{{ t('reports.payment_in_out.incoming_count') }}:</strong>
                {{ totals().incomingCount }}
              </div>
              <div>
                <strong>{{ t('reports.payment_in_out.outgoing_count') }}:</strong>
                {{ totals().outgoingCount }}
              </div>
              <div>
                <strong>{{ t('reports.payment_in_out.transactions') }}:</strong>
                {{ totals().totalCount }}
              </div>
            }
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .direction-badge {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 0.22rem 0.55rem;
        font-size: 0.74rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        background: #e2e8f0;
        color: #475569;
      }
      .direction-badge.is-in {
        background: #dcfce7;
        color: #166534;
      }
      .direction-badge.is-out {
        background: #fee2e2;
        color: #b91c1c;
      }
      :host ::ng-deep .report-search-select .search-select-trigger {
        min-height: 42px;
        border-radius: 8px;
        border-color: #cbd5e1;
        padding: 0 0.8rem !important;
        font-weight: 800;
        background: #fff;
      }
      :host ::ng-deep .report-search-select .search-select-trigger-label {
        font-size: 0.9rem;
      }
    `,
  ],
})
export class PaymentInOutReportPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly currencySymbol = this.currency.symbol;

  loading = signal(false);
  customers = signal<CustomerOption[]>([]);
  suppliers = signal<SupplierOption[]>([]);
  report = signal<any>({
    rows: [],
    totals: {
      incomingAmount: 0,
      outgoingAmount: 0,
      netAmount: 0,
      incomingCount: 0,
      outgoingCount: 0,
      totalCount: 0,
    },
    stores: [],
    methods: [],
  });

  filters = {
    from: this.formatDateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    to: this.formatDateInput(new Date()),
    storeId: '',
    method: 'ALL',
    customerId: '',
    supplierId: '',
    direction: 'ALL',
  };

  rows = computed<PaymentRow[]>(() => this.report().rows || []);
  totals = computed(
    () =>
      this.report().totals || {
        incomingAmount: 0,
        outgoingAmount: 0,
        netAmount: 0,
        incomingCount: 0,
        outgoingCount: 0,
        totalCount: 0,
      }
  );
  storeOptions = computed<FilterOption[]>(() => this.report().stores || []);
  methodOptions = computed<FilterOption[]>(() => this.report().methods || []);
  customerOptions = computed<SearchSelectOption[]>(() => [
    { value: '', label: this.t('common.all') },
    ...this.customers().map(customer => ({
      value: String(customer.id),
      label: this.customerLabel(customer),
      meta: customer.code || customer.phone || '',
      searchText:
        `${this.customerLabel(customer)} ${customer.code || ''} ${customer.phone || ''}`.trim(),
    })),
  ]);
  supplierOptions = computed<SearchSelectOption[]>(() => [
    { value: '', label: this.t('common.all') },
    ...this.suppliers().map(supplier => ({
      value: String(supplier.id),
      label: this.supplierLabel(supplier),
      meta: supplier.code || supplier.vendorCode || supplier.phone || supplier.email || '',
      searchText:
        `${this.supplierLabel(supplier)} ${supplier.code || ''} ${supplier.vendorCode || ''} ${supplier.phone || ''} ${supplier.email || ''}`.trim(),
    })),
  ]);
  isReceivedView = computed(() => this.route.snapshot.queryParamMap.get('view') === 'received');

  constructor() {
    this.currency.load();
    this.applyRouteFilters();
    this.loadCustomers();
    this.loadSuppliers();
    this.loadReport();
  }

  loadReport() {
    this.loading.set(true);
    const params = new URLSearchParams({
      from: this.filters.from,
      to: this.filters.to,
    });
    if (this.filters.storeId) params.set('storeId', this.filters.storeId);
    if (this.filters.method && this.filters.method !== 'ALL')
      params.set('method', this.filters.method);
    if (this.filters.customerId) params.set('customerId', this.filters.customerId);
    if (this.filters.supplierId) params.set('supplierId', this.filters.supplierId);
    if (this.filters.direction && this.filters.direction !== 'ALL')
      params.set('direction', this.filters.direction);

    this.api.get<any>(`/api/reports/payment-in-out?${params.toString()}`).subscribe({
      next: res => this.report.set(res || this.report()),
      error: () => {
        this.report.set({
          rows: [],
          totals: {
            incomingAmount: 0,
            outgoingAmount: 0,
            netAmount: 0,
            incomingCount: 0,
            outgoingCount: 0,
            totalCount: 0,
          },
          stores: [],
          methods: [],
        });
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  exportExcel() {
    const header = [
      this.t('common.date'),
      this.t('reports.payment_in_out.direction'),
      this.t('reports.payment_in_out.source'),
      this.t('common.document'),
      this.t('common.reference'),
      this.t('common.customer'),
      this.t('common.store'),
      this.t('common.payment_method'),
      this.t('common.amount'),
    ];
    const lines = this.rows().map(row => [
      row.date,
      row.direction === 'IN'
        ? this.t('reports.payment_in_out.direction_in')
        : this.t('reports.payment_in_out.direction_out'),
      this.sourceLabel(row.sourceType),
      row.documentNumber || '',
      row.referenceNumber || '',
      row.counterpartyName || this.t('reports.sales_detail.walk_in'),
      row.storeName || '',
      this.methodLabel(row.paymentMethod),
      String(row.amount ?? 0),
    ]);
    lines.push([
      this.t('reports.payment_in_out.total_row'),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      String(this.totals().netAmount ?? 0),
    ]);
    exportStyledExcel({
      fileName: `payment-in-out-${this.filters.from}-to-${this.filters.to}.xls`,
      title: this.headingTitle(),
      subtitle: `${this.filters.from} - ${this.filters.to}`,
      sections: [
        { headers: header, rows: lines.slice(0, -1), footerRows: [lines[lines.length - 1]] },
      ],
    });
  }

  printReport() {
    window.print();
  }

  sourceLabel(sourceType: string | null | undefined) {
    switch ((sourceType || '').toUpperCase()) {
      case 'SALE':
        return this.t('reports.payment_in_out.source_sale');
      case 'SUPPLIER_BILL':
        return this.t('reports.payment_in_out.source_supplier_bill');
      default:
        return sourceType || '-';
    }
  }

  methodLabel(method: string | null | undefined) {
    const raw = (method || '').trim();
    if (!raw) return '-';
    const translated = this.t(`reports.sales_detail.payment.${raw.toLowerCase()}`);
    return translated === `reports.sales_detail.payment.${raw.toLowerCase()}`
      ? raw.replace(/_/g, ' ')
      : translated;
  }

  customerLabel(customer: CustomerOption) {
    return (
      customer.displayName ||
      customer.nameEn ||
      customer.nameKm ||
      customer.code ||
      `#${customer.id}`
    );
  }

  supplierLabel(supplier: SupplierOption) {
    return (
      supplier.name ||
      supplier.displayName ||
      supplier.companyName ||
      supplier.code ||
      supplier.vendorCode ||
      `#${supplier.id}`
    );
  }

  isSupplierFilterVisible() {
    return (
      !this.isReceivedView() &&
      (this.filters.direction === 'OUT' || this.filters.direction === 'ALL')
    );
  }

  formatMoney(value: number) {
    const amount = typeof value === 'number' ? value : Number(value || 0);
    return `${this.currencySymbol()} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  headingLabel() {
    return this.isReceivedView()
      ? this.t('reports.received_payment.label')
      : this.t('reports.payment_in_out.label');
  }

  headingTitle() {
    return this.isReceivedView()
      ? this.t('reports.received_payment.title')
      : this.t('reports.payment_in_out.title');
  }

  headingSubtitle() {
    return this.isReceivedView()
      ? this.t('reports.received_payment.subtitle')
      : this.t('reports.payment_in_out.subtitle');
  }

  averageIncoming() {
    const count = Number(this.totals().incomingCount || 0);
    if (count <= 0) {
      return 0;
    }
    return Number(this.totals().incomingAmount || 0) / count;
  }

  summaryLabel() {
    return this.isReceivedView()
      ? this.t('reports.received_payment.summary')
      : this.t('reports.payment_in_out.summary');
  }

  summaryAmount() {
    return this.isReceivedView()
      ? Number(this.totals().incomingAmount || 0)
      : Number(this.totals().netAmount || 0);
  }

  tableGridClass() {
    return this.isReceivedView()
      ? 'grid-cols-[0.95fr_1fr_1.1fr_1.25fr_1fr_0.9fr_0.9fr]'
      : 'grid-cols-[0.9fr_0.8fr_0.9fr_1fr_1.15fr_1fr_0.9fr_0.8fr]';
  }

  openInvoice(row: PaymentRow) {
    if (!row.saleId) {
      return;
    }
    void this.router.navigate(['/invoice', row.saleId]);
  }

  openCustomer(row: PaymentRow) {
    if (!row.customerId) {
      return;
    }
    void this.router.navigate(['/customers', row.customerId]);
  }

  private formatDateInput(value: Date) {
    return value.toISOString().slice(0, 10);
  }

  private applyRouteFilters() {
    const params = this.route.snapshot.queryParamMap;
    const direction = (params.get('direction') || '').toUpperCase();
    if (direction === 'IN' || direction === 'OUT') {
      this.filters.direction = direction as 'IN' | 'OUT';
    }
    const method = params.get('method');
    if (method) {
      this.filters.method = method;
    }
    const storeId = params.get('storeId');
    if (storeId) {
      this.filters.storeId = storeId;
    }
    const customerId = params.get('customerId');
    if (customerId) {
      this.filters.customerId = customerId;
    }
    const supplierId = params.get('supplierId');
    if (supplierId) {
      this.filters.supplierId = supplierId;
    }
    const from = params.get('from');
    if (from) {
      this.filters.from = from;
    }
    const to = params.get('to');
    if (to) {
      this.filters.to = to;
    }
  }

  private loadCustomers() {
    this.api.get<CustomerOption[]>('/api/customers').subscribe({
      next: customers => this.customers.set(customers || []),
      error: () => this.customers.set([]),
    });
  }

  private loadSuppliers() {
    this.api.get<SupplierOption[]>('/api/suppliers').subscribe({
      next: suppliers => this.suppliers.set(suppliers || []),
      error: () => this.suppliers.set([]),
    });
  }

  private downloadBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
