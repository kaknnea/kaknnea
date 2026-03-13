import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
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
            <div class="pos-label"><app-icon name="people" size="1.25rem" ariaHidden="true"></app-icon> CRM</div>
            <div class="pos-heading">Customers</div>
            <div class="pos-subtitle">Track walk-ins and business accounts.</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200"><app-icon name="people" size="1rem" ariaHidden="true"></app-icon> {{ customers().length }} customers</div>
            <button class="pos-secondary-button" (click)="load()"><app-icon name="refresh" size="1.25rem" ariaHidden="true"></app-icon> Refresh</button>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label"><app-icon name="list" size="1.25rem" ariaHidden="true"></app-icon> Customer List</div>
            <div class="text-lg font-semibold text-slate-900">Current customers</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <a class="pos-button" routerLink="/customers/new"><app-icon name="add" size="1.1rem" ariaHidden="true"></app-icon> Add Customer</a>
            <button class="pos-secondary-button" (click)="openImportCustomers()"><app-icon name="upload" size="1.1rem" ariaHidden="true"></app-icon> Import Customers</button>
          </div>
        </div>

        <div class="mt-4 customer-toolbar">
          <div>
            <label class="pos-label">Search</label>
            <input
              class="pos-input"
              placeholder="Search by code, name, phone, or email"
              [ngModel]="query()"
              (ngModelChange)="updateQuery($event)"
            />
          </div>
          <div>
            <label class="pos-label">Type</label>
            <select class="pos-input" [ngModel]="typeFilter()" (ngModelChange)="updateTypeFilter($event)">
              <option [ngValue]="'ALL'">All</option>
              <option [ngValue]="'INDIVIDUAL'">Individual</option>
              <option [ngValue]="'BUSINESS'">Business</option>
              <option [ngValue]="'RETAIL'">Retail</option>
              <option [ngValue]="'WHOLESALE'">Wholesale</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Status</label>
            <select class="pos-input" [ngModel]="statusFilter()" (ngModelChange)="updateStatusFilter($event)">
              <option [ngValue]="'ALL'">All</option>
              <option [ngValue]="'ACTIVE'">Active</option>
              <option [ngValue]="'INACTIVE'">Inactive</option>
            </select>
          </div>
          <div class="customer-toolbar-actions">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">{{ filteredCustomers().length }} results</div>
            <button class="pos-secondary-button" (click)="clearFilters()">Clear</button>
          </div>
        </div>
        
        <div *ngIf="filteredCustomers().length === 0" class="mt-6 flex flex-col items-center justify-center py-12 text-center">
          <div class="text-5xl opacity-30"><app-icon name="people" size="5rem" ariaHidden="true"></app-icon></div>
          <div class="mt-3 text-sm font-semibold text-slate-600">No customers found</div>
          <div class="text-xs text-slate-400">Adjust the filters or add a new customer</div>
        </div>

        <div class="mt-4 customer-table-shell overflow-hidden">
          <div class="grid grid-cols-[0.7fr_1.35fr_0.8fr_1fr_0.9fr_0.8fr_0.7fr_0.7fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            <div>Code</div>
            <div>Customer Name</div>
            <div>Phone</div>
            <div>Email</div>
            <div>Total Sales</div>
            <div>Balance</div>
            <div>Status</div>
            <div class="text-right">Actions</div>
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
              <div class="text-sm font-semibold text-slate-700">$ {{ formatUsd(c.totalSales) }}</div>
              <div>
                <div class="text-sm font-semibold" [ngClass]="toNumber(c.creditBalance) > 0 ? 'text-amber-700' : 'text-emerald-700'">$ {{ formatUsd(c.creditBalance) }}</div>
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
                <span *ngIf="c.creditHold" class="pos-pill bg-rose-100 text-rose-700 border-rose-200">HOLD</span>
              </div>
              <div class="relative flex justify-end">
              <button class="pos-secondary-button min-h-0 px-3 py-2 text-xs" (click)="toggleActionMenu(c.id); $event.stopPropagation()">More</button>
                <div *ngIf="actionMenuOpen() === c.id" class="customer-action-menu" (click)="$event.stopPropagation()">
                  <a class="customer-action-item" [routerLink]="['/customers', c.id]">View</a>
                  <button class="customer-action-item" (click)="openRepaymentModal(c)">Collect Payment</button>
                  <button class="customer-action-item" (click)="viewInPos(c)">Open in POS</button>
                  <button class="customer-action-item" (click)="openEditModal(c)">Edit</button>
                  <button class="customer-action-item" (click)="toggleCustomerStatus(c)">{{ c.status === 'INACTIVE' ? 'Activate' : 'Deactivate' }}</button>
                  <button class="customer-action-item customer-action-item-danger" (click)="remove(c)">Delete</button>
                </div>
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
              <label class="pos-label">Credit Limit (KHR)</label>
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
  private toast = inject(ToastService);
  private router = inject(Router);
  customers = signal<any[]>([]);
  loading = signal(false);

  query = signal('');
  typeFilter = signal<'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'RETAIL' | 'WHOLESALE'>('ALL');
  statusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  page = signal(0);
  pageSize = 8;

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
    this.closeActionMenu();
    this.isEditing.set(false);
    this.form.set({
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
    this.showFormModal.set(true);
  }

  openEditModal(customer: any) {
    this.closeActionMenu();
    this.isEditing.set(true);
    this.form.set({
      id: customer.id,
      code: customer.code || '',
      nameEn: customer.nameEn || '',
      nameKm: customer.nameKm || '',
      displayName: customer.displayName || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      notes: customer.notes || '',
      type: customer.type || 'RETAIL',
      status: customer.status || 'ACTIVE',
      contactPerson: customer.contactPerson || '',
      paymentTerms: customer.paymentTerms || '',
      taxNumber: customer.taxNumber || '',
      creditLimit: customer.creditLimit || 0,
      creditHold: customer.creditHold || false
    });
    this.showFormModal.set(true);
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
    if (!confirm(`Delete customer ${customer.nameEn}?`)) return;
    this.api.delete(`/api/customers/${customer.id}`).subscribe({
      next: () => {
        this.toast.success('Customer deleted');
        this.load();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to delete customer')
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

  formatUsd(value: any): string {
    const num = Number(value ?? 0);
    if (!Number.isFinite(num)) return '0.00';
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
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
