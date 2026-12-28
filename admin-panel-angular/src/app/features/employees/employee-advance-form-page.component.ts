import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Employee, EmployeeAdvance, today } from './employee-management.models';

@Component({
  selector: 'app-employee-advance-form-page',
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page advance-form-page animate-slideUp">
      <section class="pos-section advance-form-header">
        <a class="advance-back-link" routerLink="/employee-advances"
          ><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
          {{ t('employee_advances.back_to_list') }}</a
        >
        <div class="pos-label">
          <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
          {{ t('employee_advances.module') }}
        </div>
        <h1 class="pos-heading">
          {{ isEdit() ? t('employee_advances.edit') : t('employee_advances.new') }}
        </h1>
        <p class="pos-subtitle">{{ t('employee_advances.form_subtitle') }}</p>
      </section>

      <section class="pos-section advance-form-card">
        <div class="advance-form-grid">
          <label>
            <span>{{ t('employees.table.employee') }}</span>
            <select class="pos-input" [(ngModel)]="form.employeeId" data-testid="advance-employee">
              <option [ngValue]="null">{{ t('employee_advances.select_employee') }}</option>
              @for (employee of employees(); track trackEmployee($index, employee)) {
                <option [ngValue]="employee.id">{{ employee.fullName }}</option>
              }
            </select>
          </label>
          <label
            ><span>{{ t('common.date') }}</span
            ><input
              class="pos-input"
              type="date"
              [(ngModel)]="form.advanceDate"
              data-testid="advance-date"
          /></label>
          <label
            ><span>{{ t('employees.advance_type') }}</span
            ><select class="pos-input" [(ngModel)]="form.type">
              <option>ADVANCE</option>
              <option>LOAN</option>
            </select></label
          >
          <label
            ><span>{{ t('common.amount') }}</span
            ><input
              class="pos-input"
              type="number"
              min="0"
              [(ngModel)]="form.amount"
              (ngModelChange)="syncInstallments('amount')"
              data-testid="advance-amount"
          /></label>
          <label
            ><span>{{ t('employees.repayment_method') }}</span
            ><select
              class="pos-input"
              [(ngModel)]="form.repaymentMethod"
              (ngModelChange)="syncInstallments('method')"
            >
              <option>PAYROLL_DEDUCTION</option>
              <option>MANUAL</option>
            </select></label
          >
          <label
            ><span>{{ t('employee_advances.installments') }}</span
            ><input
              class="pos-input"
              type="number"
              min="1"
              [(ngModel)]="form.installmentCount"
              (ngModelChange)="syncInstallments('count')"
              data-testid="advance-installments"
          /></label>
          <label
            ><span>{{ t('employee_advances.per_payroll') }}</span
            ><input
              class="pos-input"
              type="number"
              min="0"
              [(ngModel)]="form.installmentAmount"
              (ngModelChange)="syncInstallments('installment')"
              data-testid="advance-installment-amount"
          /></label>
          <label class="advance-form-note"
            ><span>{{ t('common.note') }}</span
            ><textarea class="pos-input" [(ngModel)]="form.note"></textarea>
          </label>
        </div>

        @if (formError()) {
          <div class="advance-error">{{ formError() }}</div>
        }
        <div class="advance-form-actions">
          <a class="pos-secondary-button" routerLink="/employee-advances">{{
            t('common.cancel')
          }}</a>
          <button
            class="pos-button advance-primary"
            type="button"
            (click)="save()"
            [disabled]="saving()"
            data-testid="advance-save"
          >
            {{ saving() ? t('common.saving') : t('common.save') }}
          </button>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .advance-form-page {
        width: min(100%, 900px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .advance-form-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .advance-form-header,
      .advance-form-card {
        padding: 1.25rem;
      }
      .advance-back-link {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        margin-bottom: 0.65rem;
        color: #0f766e;
        font-weight: 850;
        text-decoration: none;
      }
      .advance-form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
      }
      .advance-form-note {
        grid-column: 1 / -1;
      }
      textarea.pos-input {
        min-height: 7rem;
      }
      label span {
        display: block;
        margin-bottom: 0.25rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 750;
      }
      .advance-form-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-top: 1rem;
      }
      .advance-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .advance-error {
        margin-top: 0.8rem;
        border: 1px solid #fecaca;
        border-radius: 0.35rem;
        background: #fef2f2;
        color: #991b1b;
        padding: 0.65rem 0.75rem;
        font-weight: 750;
      }
      @media (max-width: 680px) {
        .advance-form-grid {
          grid-template-columns: 1fr;
        }
        .advance-form-actions .pos-secondary-button,
        .advance-form-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
      }
    `,
  ],
})
export class EmployeeAdvanceFormPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  employees = signal<Employee[]>([]);
  saving = signal(false);
  formError = signal('');
  advanceId = this.route.snapshot.paramMap.get('id');
  isEdit = signal(!!this.advanceId);
  form = {
    employeeId: null as number | null,
    advanceDate: today(),
    type: 'ADVANCE',
    amount: 0,
    repaymentMethod: 'PAYROLL_DEDUCTION',
    installmentCount: 1,
    installmentAmount: 0,
    note: '',
  };

  constructor() {
    this.currency.load();
    const employeeId = Number(this.route.snapshot.queryParamMap.get('employeeId') || 0);
    if (!this.advanceId && employeeId) this.form.employeeId = employeeId;
    this.loadEmployees();
    if (this.advanceId) this.loadAdvance();
  }

  loadEmployees() {
    this.api.get<Employee[]>('/api/employees?status=ACTIVE').subscribe({
      next: rows => this.employees.set(rows || []),
      error: err => this.toast.error(err?.error?.message || this.t('employees.error_load')),
    });
  }

  loadAdvance() {
    this.api.get<EmployeeAdvance>(`/api/employee-advances/${this.advanceId}`).subscribe({
      next: advance => {
        this.form = {
          employeeId: advance.employeeId,
          advanceDate: advance.advanceDate,
          type: advance.type || 'ADVANCE',
          amount: advance.amount,
          repaymentMethod: advance.repaymentMethod || 'PAYROLL_DEDUCTION',
          installmentCount: advance.installmentCount || 1,
          installmentAmount: advance.installmentAmount || 0,
          note: advance.note || '',
        };
      },
      error: err => this.toast.error(err?.error?.message || this.t('employee_advances.error_load')),
    });
  }

  save() {
    this.formError.set('');
    if (!this.form.employeeId) {
      this.formError.set(this.t('employee_advances.employee_required'));
      return;
    }
    if (!this.form.advanceDate) {
      this.formError.set(this.t('employee_advances.date_required'));
      return;
    }
    if (Number(this.form.amount || 0) <= 0) {
      this.formError.set(this.t('employee_advances.amount_required'));
      return;
    }
    this.saving.set(true);
    const request = {
      ...this.form,
      amount: Number(this.form.amount || 0),
      installmentCount: Number(this.form.installmentCount || 0) || null,
      installmentAmount: Number(this.form.installmentAmount || 0),
    };
    const save$ = this.advanceId
      ? this.api.put<EmployeeAdvance>(`/api/employee-advances/${this.advanceId}`, request)
      : this.api.post<EmployeeAdvance>('/api/employee-advances', request);
    save$.subscribe({
      next: () => {
        this.saving.set(false);
        this.router.navigate(['/employee-advances']);
      },
      error: err => {
        const message = err?.error?.message || this.t('employees.error_save');
        this.saving.set(false);
        this.formError.set(message);
        this.toast.error(message);
      },
    });
  }

  syncInstallments(source: 'amount' | 'count' | 'installment' | 'method') {
    if (this.form.repaymentMethod !== 'PAYROLL_DEDUCTION') {
      this.form.installmentCount = 0;
      this.form.installmentAmount = 0;
      return;
    }
    const amount = Number(this.form.amount || 0);
    const count = Number(this.form.installmentCount || 0);
    const installment = Number(this.form.installmentAmount || 0);
    if (amount <= 0) {
      this.form.installmentAmount = 0;
      return;
    }
    if (source === 'installment') {
      this.form.installmentCount = installment > 0 ? Math.ceil(amount / installment) : 0;
      return;
    }
    if (count > 0) {
      this.form.installmentAmount = this.roundMoney(amount / count);
    } else if (source === 'method') {
      this.form.installmentCount = 1;
      this.form.installmentAmount = this.roundMoney(amount);
    }
  }

  private roundMoney(value: number) {
    return Math.round(value * 100) / 100;
  }

  trackEmployee(_: number, employee: Employee) {
    return employee.id;
  }
}
