import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-customer-form-page',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp customer-form-page">
      <div class="pos-section customer-form-shell">
        <div class="customer-form-header">
          <div>
            <div class="pos-label">
              <app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
              Customer form
            </div>
            <div class="pos-heading">Add Customer</div>
            <div class="pos-subtitle">Create a customer profile for retail, business, or wholesale sales.</div>
          </div>
          <div class="customer-form-actions-top">
            <a class="pos-secondary-button" routerLink="/customers">Close</a>
          </div>
        </div>

        <div class="customer-form-grid">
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
          <div class="customer-form-credit-hold">
            <input id="customer-credit-hold-page" type="checkbox" class="h-4 w-4 rounded text-rose-600"
              [ngModel]="form().creditHold" (ngModelChange)="updateField('creditHold', $event)" />
            <label for="customer-credit-hold-page">
              <span class="customer-form-credit-title">Credit Hold</span>
              <div class="customer-form-credit-copy">Block new credit sales for this customer</div>
            </label>
          </div>
          <div class="customer-form-span-2">
            <label class="pos-label">Address</label>
            <textarea class="pos-input customer-form-textarea" placeholder="Customer address" [ngModel]="form().address" (ngModelChange)="updateField('address', $event)"></textarea>
          </div>
          <div class="customer-form-span-2">
            <label class="pos-label">Notes</label>
            <textarea class="pos-input customer-form-textarea" placeholder="Internal notes" [ngModel]="form().notes" (ngModelChange)="updateField('notes', $event)"></textarea>
          </div>
        </div>

        <div class="customer-form-footer">
          <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">Reset</button>
          <button class="pos-button" (click)="save()" [disabled]="loading()">
            <app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
            Add Customer
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .customer-form-page {
      max-width: 1180px;
      margin: 0 auto;
    }

    .customer-form-shell {
      display: grid;
      gap: 1.5rem;
    }

    .customer-form-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .customer-form-actions-top {
      display: flex;
      gap: 0.75rem;
    }

    .customer-form-grid {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .customer-form-span-2 {
      grid-column: 1 / -1;
    }

    .customer-form-credit-hold {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      border: 1px solid #e2e8f0;
      border-radius: 1rem;
      padding: 1rem;
      background: #fff;
    }

    .customer-form-credit-title {
      display: block;
      font-size: 0.95rem;
      font-weight: 700;
      color: #334155;
    }

    .customer-form-credit-copy {
      font-size: 0.78rem;
      color: #94a3b8;
      margin-top: 0.15rem;
    }

    .customer-form-textarea {
      min-height: 110px;
    }

    .customer-form-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    @media (max-width: 768px) {
      .customer-form-grid {
        grid-template-columns: 1fr;
      }

      .customer-form-span-2 {
        grid-column: auto;
      }
    }
  `]
})
export class CustomerFormPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);

  loading = signal(false);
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

  resetForm() {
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

    this.api.post<any>('/api/customers', request).subscribe({
      next: (customer) => {
        this.toast.success('Customer created');
        if (customer?.id) {
          this.router.navigate(['/customers', customer.id]);
          return;
        }
        this.router.navigate(['/customers']);
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to save customer'),
      complete: () => this.loading.set(false)
    });
  }
}
