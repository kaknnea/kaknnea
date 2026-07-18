import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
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
              {{ t('customers.form.label') }}
            </div>
            <div class="pos-heading">{{ isEditing() ? t('customers.edit_title') : t('customers.new_title') }}</div>
            <div class="pos-subtitle">{{ isEditing() ? t('customers.edit_subtitle') : t('customers.new_subtitle') }}</div>
          </div>
          <div class="customer-form-actions-top">
            <a class="pos-secondary-button" routerLink="/customers">{{ t('common.close') }}</a>
          </div>
        </div>

        <div class="customer-form-grid">
          <div>
            <label class="pos-label">{{ t('customers.form.customer_code') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.customer_code') }}" [ngModel]="form().code" (ngModelChange)="updateField('code', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.name_en') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.name_en') }}" [ngModel]="form().nameEn" (ngModelChange)="updateField('nameEn', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.name_km') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.name_km') }}" [ngModel]="form().nameKm" (ngModelChange)="updateField('nameKm', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.display_name') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.display_name') }}" [ngModel]="form().displayName" (ngModelChange)="updateField('displayName', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.phone') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.phone') }}" [ngModel]="form().phone" (ngModelChange)="updateField('phone', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.email') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.email') }}" [ngModel]="form().email" (ngModelChange)="updateField('email', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.type') }}</label>
            <select class="pos-input" [ngModel]="form().type" (ngModelChange)="updateField('type', $event)">
              <option [ngValue]="'INDIVIDUAL'">{{ t('customers.form.type_individual') }}</option>
              <option [ngValue]="'BUSINESS'">{{ t('customers.form.type_business') }}</option>
              <option [ngValue]="'RETAIL'">{{ t('customers.form.type_retail') }}</option>
              <option [ngValue]="'WHOLESALE'">{{ t('customers.form.type_wholesale') }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.status') }}</label>
            <select class="pos-input" [ngModel]="form().status" (ngModelChange)="updateField('status', $event)">
              <option [ngValue]="'ACTIVE'">{{ t('customers.form.status_active') }}</option>
              <option [ngValue]="'INACTIVE'">{{ t('customers.form.status_inactive') }}</option>
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.contact_person') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.contact_person') }}" [ngModel]="form().contactPerson" (ngModelChange)="updateField('contactPerson', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.payment_terms') }}</label>
            <input class="pos-input" placeholder="{{ t('customers.form.placeholder.payment_terms') }}" [ngModel]="form().paymentTerms" (ngModelChange)="updateField('paymentTerms', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.tax_number') }}</label>
            <input class="pos-input" [placeholder]="t('customers.form.placeholder.tax_number')" [ngModel]="form().taxNumber" (ngModelChange)="updateField('taxNumber', $event)" />
          </div>
          <div>
            <label class="pos-label">{{ t('customers.form.credit_limit') }}</label>
            <input class="pos-input" type="number" [placeholder]="t('customers.form.placeholder.credit_limit')" [ngModel]="form().creditLimit" (ngModelChange)="updateNumber('creditLimit', $event)" />
          </div>
          <div class="customer-form-credit-hold">
            <input id="customer-credit-hold-page" type="checkbox" class="h-4 w-4 rounded text-rose-600"
              [ngModel]="form().creditHold" (ngModelChange)="updateField('creditHold', $event)" />
            <label for="customer-credit-hold-page">
              <span class="customer-form-credit-title">{{ t('customers.form.credit_hold_title') }}</span>
              <div class="customer-form-credit-copy">{{ t('customers.form.credit_hold_copy') }}</div>
            </label>
          </div>
          <div class="customer-form-span-2">
            <label class="pos-label">{{ t('customers.form.address') }}</label>
            <textarea class="pos-input customer-form-textarea" [placeholder]="t('customers.form.placeholder.address')" [ngModel]="form().address" (ngModelChange)="updateField('address', $event)"></textarea>
          </div>
          <div class="customer-form-span-2">
            <label class="pos-label">{{ t('customers.form.notes') }}</label>
            <textarea class="pos-input customer-form-textarea" [placeholder]="t('customers.form.placeholder.notes')" [ngModel]="form().notes" (ngModelChange)="updateField('notes', $event)"></textarea>
          </div>
        </div>

        <div class="customer-form-footer">
          <button class="pos-secondary-button" (click)="resetForm()" [disabled]="loading()">{{ t('common.reset') }}</button>
          <button class="pos-button" (click)="save()" [disabled]="loading()">
            <app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
            {{ isEditing() ? t('common.save') : t('customers.new_title') }}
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
  private i18n = inject(I18nService);

  t = (key: string) => this.i18n.t(key);

  private route = inject(ActivatedRoute);

  loading = signal(false);
  customerId = signal<number | null>(null);
  isEditing = computed(() => this.customerId() !== null);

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

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id')); 
      if (Number.isFinite(id) && id > 0) {
        this.customerId.set(id);
        this.loadCustomer(id);
      } else {
        this.customerId.set(null);
        this.resetForm();
      }
    });
  }

  private loadCustomer(id: number) {
    this.loading.set(true);
    this.api.get<any>(`/api/customers/${id}`).subscribe({
      next: (customer) => {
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
          type: customer.type || 'INDIVIDUAL',
          status: customer.status || 'ACTIVE',
          contactPerson: customer.contactPerson || '',
          paymentTerms: customer.paymentTerms || '',
          taxNumber: customer.taxNumber || '',
          creditLimit: Number(customer.creditLimit || 0),
          creditHold: customer.creditHold === true
        });
      },
      error: () => this.toast.error(this.t('customers.toast.error_load')),
      complete: () => this.loading.set(false)
    });
  }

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
      this.toast.error(this.t('customers.toast.name_required'));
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

    const id = this.customerId();
    if (id) {
      this.api.put<any>(`/api/customers/${id}`, request).subscribe({
        next: (customer) => {
          this.toast.success(this.t('customers.toast.updated'));
          this.router.navigate(['/customers', id]);
        },
        error: (err) => this.toast.error(err.error?.message || this.t('customers.toast.error_update')),
        complete: () => this.loading.set(false)
      });
    } else {
      this.api.post<any>('/api/customers', request).subscribe({
        next: (customer) => {
          this.toast.success(this.t('customers.toast.created'));
          if (customer?.id) {
            this.router.navigate(['/customers', customer.id]);
            return;
          }
          this.router.navigate(['/customers']);
        },
        error: (err) => this.toast.error(err.error?.message || this.t('customers.toast.error_save')),
        complete: () => this.loading.set(false)
      });
    }
  }
}
