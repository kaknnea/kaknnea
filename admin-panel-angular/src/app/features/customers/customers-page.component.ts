import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { formatCurrency } from '../../core/utils/currency.util';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, NgClass, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp" (click)="closeActionMenu()">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="people" size="1.25rem" ariaHidden="true"></app-icon> {{ t('customers.header.crm') }}</div>
            <div class="pos-heading">{{ t('customers.page.title') }}</div>
            <div class="pos-subtitle">{{ t('customers.page.subtitle') }}</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200"><app-icon name="people" size="1rem" ariaHidden="true"></app-icon> {{ customers().length }} {{ t('customers.label') }}</div>
            <button class="pos-secondary-button" (click)="load()"><app-icon name="refresh" size="1.25rem" ariaHidden="true"></app-icon> {{ t('common.refresh') }}</button>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="list" size="1.25rem" ariaHidden="true"></app-icon> {{ t('customers.list.title') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('customers.list.subtitle') }}</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <a class="pos-button" routerLink="/customers/new"><app-icon name="add" size="1.1rem" ariaHidden="true"></app-icon> {{ t('customers.new_title') }}</a>
            <button class="pos-secondary-button" (click)="openImportCustomers()"><app-icon name="upload" size="1.1rem" ariaHidden="true"></app-icon> {{ t('customers.import') }}</button>
          </div>
        </div>

        <div class="mt-4 customer-toolbar">
          <div>
            <label class="pos-label">{{ t('common.search') }}</label>
            <input
              class="pos-input"
              placeholder="{{ t('customers.search.placeholder') }}"
              [ngModel]="query()"
              (ngModelChange)="updateQuery($event)"
            />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.filters.type') }}</label>
            <select class="pos-input" [ngModel]="typeFilter()" (ngModelChange)="updateTypeFilter($event)">
              <option [ngValue]="'ALL'">{{ t('common.all') }}</option>
              <option [ngValue]="'INDIVIDUAL'">{{ t('customers.filters.type_individual') }}</option>
              <option [ngValue]="'BUSINESS'">{{ t('customers.filters.type_business') }}</option>
              <option [ngValue]="'RETAIL'">{{ t('customers.filters.type_retail') }}</option>
              <option [ngValue]="'WHOLESALE'">{{ t('customers.filters.type_wholesale') }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('customers.filters.status') }}</label>
            <select class="pos-input" [ngModel]="statusFilter()" (ngModelChange)="updateStatusFilter($event)">
              <option [ngValue]="'ALL'">{{ t('common.all') }}</option>
              <option [ngValue]="'ACTIVE'">{{ t('customers.filters.status_active') }}</option>
              <option [ngValue]="'INACTIVE'">{{ t('customers.filters.status_inactive') }}</option>
            </select>
          </div>
          <div class="customer-toolbar-actions">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">{{ filteredCustomers().length }} {{ t('customers.filters.results') }}</div>
            <button class="pos-secondary-button" (click)="clearFilters()">{{ t('common.clear') }}</button>
          </div>
        </div>
        
        <div *ngIf="filteredCustomers().length === 0" class="mt-6 flex flex-col items-center justify-center py-12 text-center">
          <div class="text-5xl opacity-30"><app-icon name="people" size="5rem" ariaHidden="true"></app-icon></div>
          <div class="mt-3 text-sm font-semibold text-slate-600">{{ t('customers.empty.title') }}</div>
          <div class="text-xs text-slate-400">{{ t('customers.empty.subtitle') }}</div>
        </div>

        <div class="mt-4 customer-table-shell w-full overflow-x-auto">
          <div class="grid grid-cols-[0.7fr_1.35fr_0.8fr_1fr_0.9fr_0.8fr_0.7fr_0.7fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
              <div>{{ t('customers.table.code') }}</div>
              <div>{{ t('customers.table.name') }}</div>
              <div>{{ t('customers.table.phone') }}</div>
              <div>{{ t('customers.table.email') }}</div>
              <div>{{ t('customers.table.total_sales') }}</div>
              <div>{{ t('customers.table.balance') }}</div>
              <div>{{ t('customers.table.status') }}</div>
              <div class="text-right">{{ t('customers.table.actions') }}</div>
          </div>

          <div class="max-h-96 divide-y divide-slate-200/70 overflow-y-auto bg-white/70">
            <div *ngFor="let c of pagedCustomers()" class="group grid grid-cols-[0.7fr_1.35fr_0.8fr_1fr_0.9fr_0.8fr_0.7fr_0.7fr] items-center gap-3 px-4 py-3 transition hover:bg-blue-50/40">
              <div class="text-sm font-semibold text-slate-700">{{ customerCode(c) }}</div>
              <div class="min-w-0">
                <a class="customer-row-link line-clamp-1" [routerLink]="['/customers', c.id]">{{ customerDisplayName(c) }}</a>
                <div class="text-xs text-slate-500 line-clamp-1">{{ c.type || 'RETAIL' }}<span *ngIf="c.contactPerson"> • {{ c.contactPerson }}</span></div>
              </div>
              <div class="text-xs text-slate-500">{{ c.phone || '—' }}</div>
              <div class="text-xs text-slate-500">{{ c.email || '—' }}</div>
              <div class="text-sm font-semibold text-slate-700">{{ formatCurrency(c.totalSales) }}</div>
              <div>
                <div class="text-sm font-semibold" [ngClass]="toNumber(c.creditBalance) > 0 ? 'text-amber-700' : 'text-emerald-700'">{{ formatCurrency(c.creditBalance) }}</div>
                <div *ngIf="toNumber(c.creditLimit) > 0" class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div class="h-full rounded-full transition-all"
                    [style.width]="creditUsedPct(c) + '%'"
                    [ngClass]="creditUsedPct(c) >= 90 ? 'bg-rose-500' : 'bg-amber-400'">
                  </div>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1">
                <span class="pos-pill" [ngClass]="customerStatusClass(c)">
                  {{ customerStatusLabel(c) }}
                </span>
                <span *ngIf="c.creditHold" class="pos-pill bg-rose-100 text-rose-700 border-rose-200">{{ t('customers.table.hold') }}</span>
              </div>
              <div class="relative flex justify-end">
              <button class="pos-secondary-button min-h-0 px-3 py-2 text-xs" (click)="toggleActionMenu(c.id); $event.stopPropagation()">{{ t('common.more_options') }}</button>
                <div *ngIf="actionMenuOpen() === c.id" class="customer-action-menu" (click)="$event.stopPropagation()">
                  <a class="customer-action-item" [routerLink]="['/customers', c.id]">{{ t('customers.actions.view') }}</a>
                  <button class="customer-action-item" (click)="openRepaymentModal(c)">{{ t('customers.actions.collect_payment') }}</button>
                  <button class="customer-action-item" (click)="viewInPos(c)">{{ t('customers.actions.open_in_pos') }}</button>
                  <button class="customer-action-item" (click)="openEditModal(c)">{{ t('common.edit') }}</button>
                  <button class="customer-action-item" (click)="toggleCustomerStatus(c)">{{ c.status === 'INACTIVE' ? t('common.activate') : t('common.deactivate') }}</button>
                  <button class="customer-action-item customer-action-item-danger" (click)="remove(c)">{{ t('common.delete') }}</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-xs text-slate-400">Page {{ page() + 1 }} of {{ totalPages() || 1 }}</div>
          <div class="flex gap-2">
            <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">{{ t('common.prev') }}</button>
            <button class="pos-secondary-button" (click)="nextPage()" [disabled]="page() + 1 >= totalPages()">{{ t('common.next') }}</button>
          </div>
        </div>
      </div>

      <!-- Delete confirmation strip -->
      <div *ngIf="deleteConfirmCustomer()" class="pos-section" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:0.875rem;padding:1rem 1.25rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
        <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.25rem">warning</span>
        <p style="flex:1;font-size:0.875rem;color:#431407;margin:0;">{{ t('customers.delete_confirm') }} <strong>{{ deleteConfirmCustomer()?.nameEn }}</strong>?</p>
        <div style="display:flex;gap:0.5rem;">
          <button class="pos-secondary-button" (click)="deleteConfirmCustomer.set(null)">{{ t('common.cancel') }}</button>
          <button class="pos-button" style="background:#dc2626;border-color:#dc2626;" (click)="confirmDeleteCustomer()">{{ t('common.delete') }}</button>
        </div>
      </div>

      <div *ngIf="showFormModal()" class="pos-modal" (click)="closeFormModal()">
        <div class="pos-modal-card max-w-2xl" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label"><app-icon name="people" size="1.25rem" ariaHidden="true"></app-icon> Customer Form</div>
              <div class="text-lg font-semibold text-slate-900">{{ isEditing() ? 'Edit Customer' : 'Add Customer' }}</div>
            </div>
            <div class="flex items-center gap-2">
              <div *ngIf="isEditing()" class="pos-tag bg-blue-100 text-blue-700 border-blue-200">Editing #{{ form().id }}</div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeFormModal()">Close</button>
            </div>
          </div>

          <div class="mt-6 grid gap-3 md:grid-cols-2">
            <div>
              <label class="pos-label">Customer Code</label>
              <input class="pos-input" placeholder="Auto-generated if blank" [ngModel]="form().code" (ngModelChange)="updateField('code', $event)" />
            </div>
            <div>
              <label class="pos-label">Name (EN)</label>
              <input class="pos-input" placeholder="Enter English name" [ngModel]="form().nameEn" (ngModelChange)="updateField('nameEn', $event)" />
            </div>
            <div>
              <label class="pos-label">Name (KM)</label>
              <input class="pos-input" placeholder="ឈ្មោះខ្មែរ" [ngModel]="form().nameKm" (ngModelChange)="updateField('nameKm', $event)" />
            </div>
            <div>
              <label class="pos-label">Display Name</label>
              <input class="pos-input" placeholder="Preferred customer name" [ngModel]="form().displayName" (ngModelChange)="updateField('displayName', $event)" />
            </div>
            <div>
              <label class="pos-label">Phone</label>
              <input class="pos-input" placeholder="+855 XX XXX XXX" [ngModel]="form().phone" (ngModelChange)="updateField('phone', $event)" />
            </div>
            <div>
              <label class="pos-label">Email</label>
              <input class="pos-input" placeholder="customer@email.com" [ngModel]="form().email" (ngModelChange)="updateField('email', $event)" />
            </div>
            <div>
              <label class="pos-label">Type</label>
              <select class="pos-input" [ngModel]="form().type" (ngModelChange)="updateField('type', $event)">
                <option [ngValue]="'INDIVIDUAL'">Individual</option>
                <option [ngValue]="'BUSINESS'">Business</option>
                <option [ngValue]="'RETAIL'">Retail</option>
                <option [ngValue]="'WHOLESALE'">Wholesale</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Status</label>
              <select class="pos-input" [ngModel]="form().status" (ngModelChange)="updateField('status', $event)">
                <option [ngValue]="'ACTIVE'">Active</option>
                <option [ngValue]="'INACTIVE'">Inactive</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Contact Person</label>
              <input class="pos-input" placeholder="Business contact" [ngModel]="form().contactPerson" (ngModelChange)="updateField('contactPerson', $event)" />
            </div>
            <div>
              <label class="pos-label">Payment Terms</label>
              <input class="pos-input" placeholder="Net 30" [ngModel]="form().paymentTerms" (ngModelChange)="updateField('paymentTerms', $event)" />
            </div>
            <div>
              <label class="pos-label">Tax Number</label>
              <input class="pos-input" placeholder="Optional tax number" [ngModel]="form().taxNumber" (ngModelChange)="updateField('taxNumber', $event)" />
            </div>
            <div>
              <label class="pos-label">Credit Limit ({{ currencySymbol() }})</label>
              <input class="pos-input" type="number" placeholder="0" [ngModel]="form().creditLimit" (ngModelChange)="updateNumber('creditLimit', $event)" />
            </div>
            <div class="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
              <input id="creditHoldCheck" type="checkbox" class="h-4 w-4 rounded text-rose-600"
                [ngModel]="form().creditHold" (ngModelChange)="updateField('creditHold', $event)" />
              <label for="creditHoldCheck" class="cursor-pointer">
                <span class="text-sm font-semibold text-slate-700">Credit Hold</span>
                <div class="text-xs text-slate-400">Block new credit sales for this customer</div>
              </label>
            </div>
            <div class="md:col-span-2">
              <label class="pos-label">Address</label>
              <textarea class="pos-input min-h-[80px]" placeholder="Customer address" [ngModel]="form().address" (ngModelChange)="updateField('address', $event)"></textarea>
            </div>
            <div class="md:col-span-2">
              <label class="pos-label">Notes</label>
              <textarea class="pos-input min-h-[100px]" placeholder="Internal notes" [ngModel]="form().notes" (ngModelChange)="updateField('notes', $event)"></textarea>
            </div>
          </div>

          <div class="mt-6 flex flex-wrap justify-end gap-2">
            <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">Reset</button>
            <button class="pos-button" (click)="save()" [disabled]="loading()">
              <app-icon [name]="isEditing() ? 'save' : 'person_add'" size="1rem" ariaHidden="true"></app-icon>
              {{ isEditing() ? 'Save Changes' : 'Add Customer' }}
            </button>
          </div>
        </div>
      </div>

      <div *ngIf="showRepaymentModal()" class="pos-modal" (click)="closeRepaymentModal()">
        <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">Collect Repayment</div>
              <div class="text-lg font-semibold text-slate-900">{{ repaymentCustomerName() }}</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeRepaymentModal()">Close</button>
          </div>

          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">Amount (KHR)</label>
              <input class="pos-input" type="number" placeholder="0" [ngModel]="repaymentForm().amount" (ngModelChange)="updateRepayment('amount', $event)" />
            </div>
            <div>
              <label class="pos-label">Payment Method</label>
              <select class="pos-input" [ngModel]="repaymentForm().paymentMethod" (ngModelChange)="updateRepayment('paymentMethod', $event)">
                <option [ngValue]="'CASH'">Cash</option>
                <option [ngValue]="'MOBILE_WALLET'">Mobile Wallet</option>
                <option [ngValue]="'BANK_TRANSFER'">Bank Transfer</option>
                <option [ngValue]="'DEBIT_CARD'">Debit Card</option>
                <option [ngValue]="'CREDIT_CARD'">Credit Card</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Notes</label>
              <textarea class="pos-input min-h-[80px]" placeholder="Optional notes" [ngModel]="repaymentForm().notes" (ngModelChange)="updateRepayment('notes', $event)"></textarea>
            </div>
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button class="pos-secondary-button" (click)="closeRepaymentModal()">Cancel</button>
            <button class="pos-button" (click)="submitRepayment()" [disabled]="loading()">Collect</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .customer-toolbar {
      display: grid;
      gap: 0.75rem;
      align-items: end;
      grid-template-columns: minmax(0, 1.2fr) minmax(11rem, 0.65fr) minmax(11rem, 0.65fr) auto;
    }

    .customer-toolbar-actions {
      display: flex;
      align-items: end;
      gap: 0.5rem;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .customer-table-shell {
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      background: linear-gradient(180deg, #ffffff, #f8fafc);
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.05);
    }

    .customer-row-link {
      color: #0f172a;
      text-decoration: none;
      font-weight: 700;
      transition: color 160ms ease;
    }

    .customer-row-link:hover {
      color: #0f766e;
    }

    .customer-action-menu {
      position: absolute;
      top: calc(100% + 0.45rem);
      right: 0;
      z-index: 20;
      min-width: 12rem;
      border: 1px solid #e2e8f0;
      border-radius: 0.95rem;
      background: #fff;
      padding: 0.45rem;
      box-shadow: 0 18px 36px rgba(15, 23, 42, 0.14);
    }

    .customer-action-item {
      display: flex;
      width: 100%;
      align-items: center;
      border: 0;
      border-radius: 0.75rem;
      background: transparent;
      padding: 0.6rem 0.75rem;
      color: #334155;
      text-align: left;
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 600;
      transition: background-color 160ms ease, color 160ms ease;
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
      .customer-toolbar {
        grid-template-columns: 1fr;
      }

      .customer-toolbar-actions {
        justify-content: flex-start;
      }
    }
  `]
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
    creditHold: false
  });

  showRepaymentModal = signal(false);
  repaymentCustomer = signal<any | null>(null);
  actionMenuOpen = signal<number | null>(null);
  deleteConfirmCustomer = signal<any | null>(null);
  repaymentForm = signal<{ amount: number; paymentMethod: string; notes: string }>({
    amount: 0,
    paymentMethod: 'CASH',
    notes: ''
  });

  repaymentCustomerName = computed(() => {
    const customer = this.repaymentCustomer();
    return customer ? `${customer.nameEn} / ${customer.nameKm}` : 'Customer';
  });

  filteredCustomers = computed(() => {
    const query = this.query().trim().toLowerCase();
    const type = this.typeFilter();
    return this.customers().filter((customer) => {
      const matchesQuery = !query
        || this.customerCode(customer).toLowerCase().includes(query)
        || customer.nameEn?.toLowerCase().includes(query)
        || customer.nameKm?.toLowerCase().includes(query)
        || customer.displayName?.toLowerCase().includes(query)
        || customer.phone?.toLowerCase().includes(query)
        || customer.email?.toLowerCase().includes(query);
      const matchesType = type === 'ALL' || (customer.type || 'RETAIL') === type;
      const matchesStatus = this.statusFilter() === 'ALL' || (customer.status || 'ACTIVE') === this.statusFilter();
      return matchesQuery && matchesType && matchesStatus;
    });
  });

  totalPages = computed(() => Math.ceil(this.filteredCustomers().length / this.pageSize));
  pagedCustomers = computed(() => {
    const start = this.page() * this.pageSize;
    return this.filteredCustomers().slice(start, start + this.pageSize);
  });

  constructor() {
    this.currency.load();
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => { if (res) this.businessSettings.set(res); }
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
      next: (res) => {
        this.customers.set(res || []);
        this.page.set(0);
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to load customers')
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
    this.repaymentCustomer.set(customer);
    this.repaymentForm.set({ amount: 0, paymentMethod: 'CASH', notes: '' });
    this.showRepaymentModal.set(true);
  }

  closeRepaymentModal() {
    this.showRepaymentModal.set(false);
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

  updateRepayment(field: 'amount' | 'paymentMethod' | 'notes', value: any) {
    this.repaymentForm.set({ ...this.repaymentForm(), [field]: value });
  }

  submitRepayment() {
    const customer = this.repaymentCustomer();
    if (!customer) return;
    const payload = this.repaymentForm();
    if (!payload.amount || Number(payload.amount) <= 0) {
      this.toast.error('Enter repayment amount');
      return;
    }
    this.loading.set(true);
    this.api.post(`/api/customers/${customer.id}/repayments`, {
      amount: Number(payload.amount),
      paymentMethod: payload.paymentMethod,
      notes: payload.notes
    }).subscribe({
      next: () => {
        this.toast.success('Repayment recorded');
        this.showRepaymentModal.set(false);
        this.load();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to record repayment'),
      complete: () => this.loading.set(false)
    });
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
      error: (err) => this.toast.error(err.error?.message || this.t('customers.error_delete'))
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
    if (!String(payload.nameEn || '').trim() && !String(payload.nameKm || '').trim() && !String(payload.displayName || '').trim()) {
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
      creditHold: payload.creditHold === true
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
      error: (err) => this.toast.error(err.error?.message || 'Failed to save customer'),
      complete: () => this.loading.set(false)
    });
  }

  customerCode(customer: any): string {
    return customer?.code || `CUST${String(customer?.id || '').padStart(3, '0')}`;
  }

  customerDisplayName(customer: any): string {
    return customer?.displayName || customer?.nameEn || customer?.nameKm || 'Customer';
  }

  customerStatusLabel(customer: any): string {
    if ((customer?.status || 'ACTIVE') === 'INACTIVE') {
      return 'Inactive';
    }
    return Number(customer?.creditBalance || 0) > 0 ? 'Balance Due' : 'Active';
  }

  customerStatusClass(customer: any): string {
    if ((customer?.status || 'ACTIVE') === 'INACTIVE') {
      return 'pos-pill-muted';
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
      creditHold: customer.creditHold || false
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

  toNumber(value: any): number {
    const num = Number(value ?? 0);
    return Number.isFinite(num) ? num : 0;
  }

  creditUsedPct(customer: any): number {
    const balance = this.toNumber(customer?.creditBalance);
    const limit = this.toNumber(customer?.creditLimit);
    if (limit <= 0) return 0;
    return Math.min(100, (balance / limit) * 100);
  }
}
