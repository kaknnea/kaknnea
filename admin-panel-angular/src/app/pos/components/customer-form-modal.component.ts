import { Component, OnInit, inject, signal } from '@angular/core';

import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

interface CustomerForm {
  code?: string;
  displayName?: string;
  nameEn: string;
  nameKm: string;
  type: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  status?: string;
  contactPerson?: string;
  paymentTerms?: string;
  taxNumber?: string;
  creditLimit: number;
}

@Component({
  selector: 'app-customer-form-modal',
  imports: [FormsModule, ReactiveFormsModule, LoadingSpinnerComponent],
  template: `
    @if (isOpen()) {
      <div
        class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        (click)="onBackdropClick()"
      >
        <div
          class="bg-white rounded-lg shadow-2xl w-full max-w-2xl flex flex-col"
          style="max-height:min(92dvh,780px)"
        >
          <!-- Header (sticky) -->
          <div
            class="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-4 flex items-center justify-between flex-shrink-0 rounded-t-lg"
          >
            <h2 class="text-xl font-bold">
              {{ editingCustomerId ? 'Edit Customer' : 'Create New Customer' }}
            </h2>
            <button (click)="close()" class="text-white hover:bg-white/20 rounded p-1">✕</button>
          </div>
          <!-- Form (scrollable body) -->
          <form
            [formGroup]="form"
            (ngSubmit)="submit()"
            class="flex-1 overflow-y-auto overscroll-contain p-6 space-y-4"
          >
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Customer Code
                </label>
                <input
                  type="text"
                  formControlName="code"
                  placeholder="Auto-generated"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Display Name </label>
                <input
                  type="text"
                  formControlName="displayName"
                  placeholder="Preferred customer name"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <!-- English Name -->
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Customer Name (English)
                </label>
                <input
                  type="text"
                  formControlName="nameEn"
                  placeholder="e.g., John Smith"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  [class.border-red-500]="isFieldInvalid('nameEn')"
                />
                @if (isFieldInvalid('nameEn')) {
                  <p class="text-red-500 text-xs mt-1">
                    {{ getFieldError('nameEn') }}
                  </p>
                }
              </div>
              <!-- Khmer Name -->
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Customer Name (Khmer)
                </label>
                <input
                  type="text"
                  formControlName="nameKm"
                  placeholder="ឈ្មោះអតិថិជន"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  [class.border-red-500]="isFieldInvalid('nameKm')"
                />
                @if (isFieldInvalid('nameKm')) {
                  <p class="text-red-500 text-xs mt-1">
                    {{ getFieldError('nameKm') }}
                  </p>
                }
              </div>
              <!-- Customer Type -->
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Customer Type
                  <span class="text-red-500">*</span>
                </label>
                <select
                  formControlName="type"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select type...</option>
                  <option value="RETAIL">Retail (Walk-in)</option>
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="BUSINESS">Business</option>
                  <option value="WHOLESALE">Wholesale</option>
                </select>
                @if (isFieldInvalid('type')) {
                  <p class="text-red-500 text-xs mt-1">Customer type is required</p>
                }
              </div>
              <!-- Phone -->
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Phone Number </label>
                <input
                  type="tel"
                  formControlName="phone"
                  placeholder="+855 (optional)"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  [class.border-orange-400]="form.get('phone')?.value && isFieldInvalid('phone')"
                />
                @if (isFieldInvalid('phone')) {
                  <p class="text-orange-500 text-xs mt-1">
                    {{ getFieldError('phone') }}
                  </p>
                }
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Email </label>
                <input
                  type="email"
                  formControlName="email"
                  placeholder="customer@email.com"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Status </label>
                <select
                  formControlName="status"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  formControlName="contactPerson"
                  placeholder="Business contact"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Payment Terms
                </label>
                <input
                  type="text"
                  formControlName="paymentTerms"
                  placeholder="Net 30"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Tax Number </label>
                <input
                  type="text"
                  formControlName="taxNumber"
                  placeholder="Optional tax number"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <!-- Credit Limit -->
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1">
                  Credit Limit ({{ currencySymbol() }})
                </label>
                <input
                  type="number"
                  formControlName="creditLimit"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  [class.border-red-500]="isFieldInvalid('creditLimit')"
                />
                @if (isFieldInvalid('creditLimit')) {
                  <p class="text-red-500 text-xs mt-1">
                    {{ getFieldError('creditLimit') }}
                  </p>
                }
              </div>
              <div class="md:col-span-2">
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Address </label>
                <textarea
                  formControlName="address"
                  rows="2"
                  placeholder="Customer address"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
              </div>
              <div class="md:col-span-2">
                <label class="block text-sm font-semibold text-gray-700 mb-1"> Notes </label>
                <textarea
                  formControlName="notes"
                  rows="3"
                  placeholder="Internal customer notes"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
              </div>
            </div>
            <!-- Validation Summary -->
            @if (validationError) {
              <div class="bg-red-50 border border-red-200 rounded p-3">
                <p class="text-red-700 text-sm">{{ validationError }}</p>
              </div>
            }
            <!-- Actions -->
            <div class="flex gap-3 pt-4">
              <button
                type="button"
                (click)="close()"
                class="flex-1 px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                [disabled]="!form.valid || isSubmitting()"
                class="flex-1 px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                @if (!isSubmitting()) {
                  <span>Save Customer</span>
                }
                @if (isSubmitting()) {
                  <span class="flex items-center gap-2">
                    <span
                      class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                    ></span>
                    Saving...
                  </span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      --tw-ring-color: #4f46e5;
    }
  `,
})
export class CustomerFormModalComponent implements OnInit {
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;

  isOpen = signal(false);
  isSubmitting = signal(false);
  editingCustomerId: number | null = null;
  validationError: string | null = null;

  form!: FormGroup;

  constructor(
    private fb: FormBuilder,
    private api: ApiService
  ) {
    this.currency.load();
    this.initForm();
  }

  ngOnInit() {
    this.initForm();
  }

  private initForm() {
    this.form = this.fb.group({
      code: [''],
      displayName: [''],
      nameEn: ['', [Validators.minLength(2), Validators.maxLength(150)]],
      nameKm: ['', [Validators.minLength(2), Validators.maxLength(150)]],
      type: ['RETAIL', Validators.required],
      phone: ['', [Validators.pattern(/^(\+\d{1,3}[- ]?)?\d{6,15}$/)]],
      email: ['', [Validators.email]],
      address: [''],
      notes: [''],
      status: ['ACTIVE'],
      contactPerson: [''],
      paymentTerms: [''],
      taxNumber: [''],
      creditLimit: [0, [Validators.required, Validators.min(0)]],
    });
  }

  open(customerId?: number) {
    this.editingCustomerId = customerId || null;
    this.validationError = null;
    if (!customerId) {
      this.form.reset({ type: 'RETAIL', creditLimit: 0, status: 'ACTIVE' });
    } else {
      this.api.get<any>(`/api/customers/${customerId}`).subscribe({
        next: customer => {
          this.form.patchValue({
            code: customer?.code || '',
            displayName: customer?.displayName || '',
            nameEn: customer?.nameEn || '',
            nameKm: customer?.nameKm || '',
            type: customer?.type || 'RETAIL',
            phone: customer?.phone || '',
            email: customer?.email || '',
            address: customer?.address || '',
            notes: customer?.notes || '',
            status: customer?.status || 'ACTIVE',
            contactPerson: customer?.contactPerson || '',
            paymentTerms: customer?.paymentTerms || '',
            taxNumber: customer?.taxNumber || '',
            creditLimit: customer?.creditLimit || 0,
          });
        },
        error: err => {
          this.validationError = err?.error?.message || 'Failed to load customer';
        },
      });
    }
    this.isOpen.set(true);
  }

  close() {
    this.isOpen.set(false);
    this.form.reset();
    this.validationError = null;
  }

  submit() {
    const data = this.form.getRawValue();
    if (!data.displayName?.trim() && !data.nameEn?.trim() && !data.nameKm?.trim()) {
      this.validationError = 'Please enter at least one customer name';
      return;
    }
    if (!this.form.valid) {
      this.validationError = 'Please fill all required fields correctly';
      return;
    }

    this.isSubmitting.set(true);
    (this.editingCustomerId
      ? this.api.put(`/api/customers/${this.editingCustomerId}`, data)
      : this.api.post('/api/customers', data)
    ).subscribe({
      next: () => {
        this.close();
        // Emit event or navigate
      },
      error: err => {
        this.validationError = err?.error?.message || 'Failed to save customer';
        this.isSubmitting.set(false);
      },
      complete: () => {
        this.isSubmitting.set(false);
      },
    });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.form.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  getFieldError(fieldName: string): string {
    const field = this.form.get(fieldName);
    if (!field?.errors) return '';

    if (field.errors['required']) return `${this.fieldLabel(fieldName)} is required`;
    if (field.errors['minlength']) {
      return `${this.fieldLabel(fieldName)} must be at least ${field.errors['minlength'].requiredLength} characters`;
    }
    if (field.errors['maxlength']) {
      return `${this.fieldLabel(fieldName)} cannot exceed ${field.errors['maxlength'].requiredLength} characters`;
    }
    if (field.errors['pattern']) return `${this.fieldLabel(fieldName)} format is invalid`;
    if (field.errors['min'])
      return `${this.fieldLabel(fieldName)} must be at least ${field.errors['min'].min}`;

    return 'Invalid input';
  }

  private fieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      code: 'Customer code',
      displayName: 'Display name',
      nameEn: 'English name',
      nameKm: 'Khmer name',
      type: 'Customer type',
      phone: 'Phone number',
      email: 'Email',
      creditLimit: 'Credit limit',
    };
    return labels[fieldName] || fieldName;
  }

  onBackdropClick() {
    // Don't close on backdrop - require explicit cancel
  }
}
