import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-customers-page',
  imports: [FormsModule, NgClass, RouterLink],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">💳 CRM</div>
            <div class="pos-heading">Customers</div>
            <div class="pos-subtitle">Track walk-ins and business accounts.</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">
              👥 {{ customers().length }} customers
            </div>
            <button class="pos-secondary-button" (click)="openCreateModal()">
              ➕ Add Customer
            </button>
            <button class="pos-secondary-button" (click)="load()">🔄 Refresh</button>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">📋 Customer List</div>
            <div class="text-lg font-semibold text-slate-900">Current customers</div>
          </div>
          <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">
            {{ filteredCustomers().length }} results
          </div>
        </div>

        <div class="mt-4 grid gap-3 lg:grid-cols-[1.2fr_0.7fr_auto]">
          <div>
            <label class="pos-label">Search</label>
            <input
              class="pos-input"
              placeholder="Search by name or phone"
              [ngModel]="query()"
              (ngModelChange)="updateQuery($event)"
            />
          </div>
          <div>
            <label class="pos-label">Type</label>
            <select
              class="pos-input"
              [ngModel]="typeFilter()"
              (ngModelChange)="updateTypeFilter($event)"
            >
              <option [ngValue]="'ALL'">All</option>
              <option [ngValue]="'INDIVIDUAL'">👤 Individual</option>
              <option [ngValue]="'BUSINESS'">🏢 Business</option>
              <option [ngValue]="'RETAIL'">🧾 Retail</option>
            </select>
          </div>
          <div class="flex items-end gap-2">
            <button class="pos-button" (click)="applyFilters()">Search</button>
            <button class="pos-secondary-button" (click)="clearFilters()">Clear</button>
          </div>
        </div>

        @if (filteredCustomers().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">👥</div>
            <div class="mt-3 text-sm font-semibold text-slate-600">No customers yet</div>
            <div class="text-xs text-slate-400">Add your first customer using the form above</div>
          </div>
        }

        <div class="mt-4 overflow-hidden rounded-2xl border border-slate-200/70">
          <div
            class="grid grid-cols-[1.4fr_0.7fr_0.8fr_0.6fr_0.6fr] gap-3 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500"
          >
            <div>Customer</div>
            <div>Phone</div>
            <div>Credit</div>
            <div>Type</div>
            <div class="text-right">Actions</div>
          </div>

          <div class="max-h-96 divide-y divide-slate-200/70 overflow-y-auto bg-white/70">
            @for (c of pagedCustomers(); track c) {
              <div
                class="group grid grid-cols-[1.4fr_0.7fr_0.8fr_0.6fr_0.6fr] items-center gap-3 px-4 py-3 transition hover:bg-blue-50/40"
              >
                <div class="min-w-0">
                  <div class="font-semibold text-slate-900 line-clamp-1">
                    {{ c.nameEn }} / {{ c.nameKm }}
                  </div>
                  <div class="text-xs text-slate-500 line-clamp-1">ID #{{ c.id }}</div>
                </div>
                <div class="text-xs text-slate-500">{{ c.phone || '—' }}</div>
                <div>
                  <div class="text-xs text-slate-500">Balance (KHR)</div>
                  <div class="font-semibold text-slate-700">៛ {{ c.creditBalance || 0 }}</div>
                  <div class="mt-1 text-xs text-slate-500">Limit (KHR)</div>
                  <div class="text-sm font-semibold text-blue-600">៛ {{ c.creditLimit || 0 }}</div>
                </div>
                <div>
                  <span
                    class="pos-pill"
                    [ngClass]="c.type === 'BUSINESS' ? 'pos-pill-success' : 'pos-pill-success'"
                  >
                    {{ c.type || 'RETAIL' }}
                  </span>
                </div>
                <div class="flex justify-end gap-2">
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    (click)="openRepaymentModal(c)"
                  >
                    Pay
                  </button>
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="viewInPos(c)">
                    POS
                  </button>
                  <a
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    [routerLink]="['/customers', c.id]"
                    >View</a
                  >
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="openEditModal(c)">
                    Edit
                  </button>
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="remove(c)">
                    Delete
                  </button>
                </div>
              </div>
            }
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-xs text-slate-400">Page {{ page() + 1 }} of {{ totalPages() || 1 }}</div>
          <div class="flex gap-2">
            <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">
              Prev
            </button>
            <button
              class="pos-secondary-button"
              (click)="nextPage()"
              [disabled]="page() + 1 >= totalPages()"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      @if (showFormModal()) {
        <div class="pos-modal" (click)="closeFormModal()">
          <div class="pos-modal-card max-w-2xl" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">👥 Customer Form</div>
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
                <label class="pos-label">Phone</label>
                <input
                  class="pos-input"
                  placeholder="+855 XX XXX XXX"
                  [ngModel]="form().phone"
                  (ngModelChange)="updateField('phone', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Type</label>
                <select
                  class="pos-input"
                  [ngModel]="form().type"
                  (ngModelChange)="updateField('type', $event)"
                >
                  <option [ngValue]="'INDIVIDUAL'">👤 Individual</option>
                  <option [ngValue]="'BUSINESS'">🏢 Business</option>
                  <option [ngValue]="'RETAIL'">🧾 Retail</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Credit Limit (KHR)</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="0"
                  [ngModel]="form().creditLimit"
                  (ngModelChange)="updateNumber('creditLimit', $event)"
                />
              </div>
            </div>
            <div class="mt-6 flex flex-wrap justify-end gap-2">
              <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">
                Reset
              </button>
              <button class="pos-button" (click)="save()" [disabled]="loading()">
                {{ isEditing() ? '💾 Save Changes' : '✨ Add Customer' }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (showRepaymentModal()) {
        <div class="pos-modal" (click)="closeRepaymentModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Collect Repayment</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ repaymentCustomerName() }}
                </div>
              </div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="closeRepaymentModal()"
              >
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              <div>
                <label class="pos-label">Amount (KHR)</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="0"
                  [ngModel]="repaymentForm().amount"
                  (ngModelChange)="updateRepayment('amount', $event)"
                />
              </div>
              <div>
                <label class="pos-label">Payment Method</label>
                <select
                  class="pos-input"
                  [ngModel]="repaymentForm().paymentMethod"
                  (ngModelChange)="updateRepayment('paymentMethod', $event)"
                >
                  <option [ngValue]="'CASH'">Cash</option>
                  <option [ngValue]="'MOBILE_WALLET'">Mobile Wallet</option>
                  <option [ngValue]="'BANK_TRANSFER'">Bank Transfer</option>
                  <option [ngValue]="'DEBIT_CARD'">Debit Card</option>
                  <option [ngValue]="'CREDIT_CARD'">Credit Card</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Notes</label>
                <textarea
                  class="pos-input min-h-[80px]"
                  placeholder="Optional notes"
                  [ngModel]="repaymentForm().notes"
                  (ngModelChange)="updateRepayment('notes', $event)"
                ></textarea>
              </div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeRepaymentModal()">Cancel</button>
              <button class="pos-button" (click)="submitRepayment()" [disabled]="loading()">
                Collect
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class CustomersPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  customers = signal<any[]>([]);
  loading = signal(false);

  query = signal('');
  typeFilter = signal<'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'RETAIL'>('ALL');
  page = signal(0);
  pageSize = 8;

  showFormModal = signal(false);
  isEditing = signal(false);
  form = signal<any>({
    id: null,
    nameEn: '',
    nameKm: '',
    phone: '',
    type: 'INDIVIDUAL',
    creditLimit: 0,
  });

  showRepaymentModal = signal(false);
  repaymentCustomer = signal<any | null>(null);
  repaymentForm = signal<{ amount: number; paymentMethod: string; notes: string }>({
    amount: 0,
    paymentMethod: 'CASH',
    notes: '',
  });

  repaymentCustomerName = computed(() => {
    const customer = this.repaymentCustomer();
    return customer ? `${customer.nameEn} / ${customer.nameKm}` : 'Customer';
  });

  filteredCustomers = computed(() => {
    const query = this.query().trim().toLowerCase();
    const type = this.typeFilter();
    return this.customers().filter(customer => {
      const matchesQuery =
        !query ||
        customer.nameEn?.toLowerCase().includes(query) ||
        customer.nameKm?.toLowerCase().includes(query) ||
        customer.phone?.toLowerCase().includes(query);
      const matchesType = type === 'ALL' || (customer.type || 'RETAIL') === type;
      return matchesQuery && matchesType;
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
    this.api.get<any>('/api/customers').subscribe({
      next: res => {
        this.customers.set(res || []);
        this.page.set(0);
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load customers'),
    });
  }

  applyFilters() {
    this.page.set(0);
  }

  clearFilters() {
    this.query.set('');
    this.typeFilter.set('ALL');
    this.page.set(0);
  }

  updateQuery(value: string) {
    this.query.set(value);
  }

  updateTypeFilter(value: 'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'RETAIL') {
    this.typeFilter.set(value);
  }

  nextPage() {
    if (this.page() + 1 < this.totalPages()) this.page.set(this.page() + 1);
  }

  previousPage() {
    if (this.page() > 0) this.page.set(this.page() - 1);
  }

  openCreateModal() {
    this.isEditing.set(false);
    this.form.set({
      id: null,
      nameEn: '',
      nameKm: '',
      phone: '',
      type: 'INDIVIDUAL',
      creditLimit: 0,
    });
    this.showFormModal.set(true);
  }

  openEditModal(customer: any) {
    this.isEditing.set(true);
    this.form.set({
      id: customer.id,
      nameEn: customer.nameEn || '',
      nameKm: customer.nameKm || '',
      phone: customer.phone || '',
      type: customer.type || 'RETAIL',
      creditLimit: customer.creditLimit || 0,
    });
    this.showFormModal.set(true);
  }

  closeFormModal() {
    this.showFormModal.set(false);
  }

  openRepaymentModal(customer: any) {
    this.repaymentCustomer.set(customer);
    this.repaymentForm.set({ amount: 0, paymentMethod: 'CASH', notes: '' });
    this.showRepaymentModal.set(true);
  }

  closeRepaymentModal() {
    this.showRepaymentModal.set(false);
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
    this.api
      .post(`/api/customers/${customer.id}/repayments`, {
        amount: Number(payload.amount),
        paymentMethod: payload.paymentMethod,
        notes: payload.notes,
      })
      .subscribe({
        next: () => {
          this.toast.success('Repayment recorded');
          this.showRepaymentModal.set(false);
          this.load();
        },
        error: err => this.toast.error(err.error?.message || 'Failed to record repayment'),
        complete: () => this.loading.set(false),
      });
  }

  viewInPos(customer: any) {
    this.router.navigate(['/pos'], { queryParams: { customerId: customer.id } });
  }

  remove(customer: any) {
    if (!confirm(`Delete customer ${customer.nameEn}?`)) return;
    this.api.delete(`/api/customers/${customer.id}`).subscribe({
      next: () => {
        this.toast.success('Customer deleted');
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to delete customer'),
    });
  }

  resetForm() {
    if (this.isEditing()) {
      return;
    }
    this.form.set({
      id: null,
      nameEn: '',
      nameKm: '',
      phone: '',
      type: 'INDIVIDUAL',
      creditLimit: 0,
    });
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
    if (!payload.nameEn.trim() || !payload.nameKm.trim()) {
      this.toast.error('Please enter customer names');
      return;
    }
    this.loading.set(true);
    const request = {
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      phone: payload.phone?.trim() || null,
      type: payload.type || 'RETAIL',
      creditLimit: Number(payload.creditLimit) || 0,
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
}
