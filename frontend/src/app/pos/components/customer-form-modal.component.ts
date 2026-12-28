import { Component, OnInit, signal } from '@angular/core';

import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

interface CustomerForm {
  nameEn: string;
  nameKm: string;
  type: string;
  phone: string;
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
        <div class="bg-white rounded-lg shadow-2xl w-full max-w-md">
          <!-- Header -->
          <div
            class="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-4 flex items-center justify-between"
          >
            <h2 class="text-xl font-bold">
              {{ editingCustomerId ? 'Edit Customer' : 'Create New Customer' }}
            </h2>
            <button (click)="close()" class="text-white hover:bg-white/20 rounded p-1">✕</button>
          </div>
          <!-- Form -->
          <form [formGroup]="form" (ngSubmit)="submit()" class="p-6 space-y-4">
            <!-- English Name -->
            <div>
              <label class="block text-sm font-semibold text-gray-700 mb-1">
                Customer Name (English)
                <span class="text-red-500">*</span>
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
                <span class="text-red-500">*</span>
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
                <option value="WHOLESALE">Wholesale</option>
                <option value="BUSINESS">Business</option>
                <option value="VIP">VIP</option>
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
            <!-- Credit Limit -->
            <div>
              <label class="block text-sm font-semibold text-gray-700 mb-1">
                Credit Limit ($)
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
  isOpen = signal(false);
  isSubmitting = signal(false);
  editingCustomerId: number | null = null;
  validationError: string | null = null;

  form!: FormGroup;

  constructor(
    private fb: FormBuilder,
    private api: ApiService
  ) {
    this.initForm();
  }

  ngOnInit() {
    this.initForm();
  }

  private initForm() {
    this.form = this.fb.group({
      nameEn: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
      nameKm: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
      type: ['RETAIL', Validators.required],
      phone: ['', [Validators.pattern(/^(\+\d{1,3}[- ]?)?\d{6,15}$/)]],
      creditLimit: [0, [Validators.required, Validators.min(0)]],
    });
  }

  open(customerId?: number) {
    this.editingCustomerId = customerId || null;
    this.validationError = null;
    if (!customerId) {
      this.form.reset({ type: 'RETAIL', creditLimit: 0 });
    }
    this.isOpen.set(true);
  }

  close() {
    this.isOpen.set(false);
    this.form.reset();
    this.validationError = null;
  }

  submit() {
    if (!this.form.valid) {
      this.validationError = 'Please fill all required fields correctly';
      return;
    }

    this.isSubmitting.set(true);
    const data = this.form.getRawValue();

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
      nameEn: 'English name',
      nameKm: 'Khmer name',
      type: 'Customer type',
      phone: 'Phone number',
      creditLimit: 'Credit limit',
    };
    return labels[fieldName] || fieldName;
  }

  onBackdropClick() {
    // Don't close on backdrop - require explicit cancel
  }
}
