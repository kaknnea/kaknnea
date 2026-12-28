import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  Employee,
  EmployeeAdvance,
  EmployeeExpense,
  EmployeeProfile,
  today,
} from './employee-management.models';

@Component({
  selector: 'app-employee-detail-page',
  imports: [CommonModule, FormsModule, RouterLink, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page employee-detail-page animate-slideUp">
      @if (profile(); as data) {
        <section class="pos-section employee-detail-header">
          <div class="employee-title-block">
            <a class="employee-back-link" routerLink="/employees"
              ><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
              {{ t('employees.back_to_list') }}</a
            >
            <div class="employee-heading-row">
              <div class="employee-avatar">{{ initials(data.employee.fullName) }}</div>
              <div>
                <div class="pos-label">{{ t('employees.profile') }}</div>
                <h1 class="pos-heading">{{ data.employee.fullName }}</h1>
                <p class="pos-subtitle">
                  {{ data.employee.position || '-' }} · {{ data.employee.department || '-' }} ·
                  {{ data.employee.employeeCode || 'EMP-' + data.employee.id }}
                </p>
              </div>
            </div>
          </div>
          <div class="employee-actions">
            <a class="pos-secondary-button" [routerLink]="['/employees', data.employee.id, 'edit']"
              ><app-icon name="edit" size="1rem" ariaHidden="true"></app-icon>
              {{ t('common.edit') }}</a
            >
            <button
              class="pos-secondary-button"
              type="button"
              (click)="openExpenseForm(data.employee)"
            >
              {{ t('employees.add_expense') }}
            </button>
            <a
              class="pos-button employee-primary"
              routerLink="/employee-advances/new"
              [queryParams]="{ employeeId: data.employee.id }"
              >{{ t('employees.add_advance') }}</a
            >
          </div>
        </section>
      }

      @if (loading()) {
        <div class="employee-loading pos-section">{{ t('common.loading') }}</div>
      }

      @if (profile(); as data) {
        <div class="employee-profile-metrics">
          <section>
            <span>{{ t('employees.current_payroll') }}</span
            ><strong
              >{{ currencySymbol() }} {{ data.currentMonthPayroll || 0 | number: '1.2-2' }}</strong
            >
          </section>
          <section>
            <span>{{ t('employees.open_advances') }}</span
            ><strong
              >{{ currencySymbol() }} {{ data.openAdvanceBalance || 0 | number: '1.2-2' }}</strong
            >
          </section>
          <section>
            <span>{{ t('employees.unpaid_expenses') }}</span
            ><strong
              >{{ currencySymbol() }} {{ data.unpaidExpenseTotal || 0 | number: '1.2-2' }}</strong
            >
          </section>
          <section>
            <span>{{ t('employees.table.status') }}</span
            ><strong>{{ data.employee.status }}</strong>
          </section>
        </div>
        <section class="pos-section employee-detail-workspace">
          <div class="employee-tabs">
            <button
              [class.active]="profileTab() === 'overview'"
              (click)="profileTab.set('overview')"
            >
              {{ t('employees.overview') }}
            </button>
            <button
              [class.active]="profileTab() === 'expenses'"
              (click)="profileTab.set('expenses')"
            >
              {{ t('employees.expenses') }}
            </button>
            <button
              [class.active]="profileTab() === 'advances'"
              (click)="profileTab.set('advances')"
            >
              {{ t('employees.advances') }}
            </button>
            <button [class.active]="profileTab() === 'payroll'" (click)="profileTab.set('payroll')">
              {{ t('employees.payroll') }}
            </button>
          </div>
          @if (profileTab() === 'overview') {
            <div class="employee-profile-body">
              <div class="employee-info-card">
                <span>{{ t('employees.form.phone') }}</span
                ><strong>{{ data.employee.phone || '-' }}</strong>
              </div>
              <div class="employee-info-card">
                <span>{{ t('employees.form.email') }}</span
                ><strong>{{ data.employee.email || '-' }}</strong>
              </div>
              <div class="employee-info-card">
                <span>{{ t('employees.form.hire_date') }}</span
                ><strong>{{ data.employee.hireDate || '-' }}</strong>
              </div>
              <div class="employee-info-card">
                <span>{{ t('employees.form.pay_type') }}</span
                ><strong>{{ data.employee.payType }}</strong>
              </div>
              <div class="employee-info-card">
                <span>{{ t('employees.form.salary') }}</span
                ><strong
                  >{{ currencySymbol() }} {{ data.employee.baseSalary | number: '1.2-2' }}</strong
                >
              </div>
              <div class="employee-note">{{ data.employee.notes || t('employees.no_notes') }}</div>
            </div>
          }
          @if (profileTab() === 'expenses') {
            <div class="employee-mini-list">
              @for (row of data.expenses; track row) {
                <div>
                  <strong>{{ row.description }}</strong
                  ><span>{{ row.expenseDate }} · {{ row.status }}</span
                  ><b>{{ currencySymbol() }} {{ row.amount | number: '1.2-2' }}</b>
                </div>
              }
              @if (!data.expenses.length) {
                <p>{{ t('employees.no_expenses') }}</p>
              }
            </div>
          }
          @if (profileTab() === 'advances') {
            <div class="employee-mini-list">
              @for (row of data.advances; track row) {
                <div>
                  <strong>{{ row.type }}</strong
                  ><span>{{ row.advanceDate }} · {{ row.status }}</span
                  ><b>{{ currencySymbol() }} {{ row.remainingBalance | number: '1.2-2' }}</b>
                  @if (row.status === 'OPEN') {
                    <button class="mini-link" type="button" (click)="openAdvancePayment(row)">
                      {{ t('employees.repay') }}
                    </button>
                  }
                </div>
              }
              @if (!data.advances.length) {
                <p>{{ t('employees.no_advances') }}</p>
              }
            </div>
          }
          @if (profileTab() === 'payroll') {
            <div class="employee-mini-list">
              @for (row of data.payrollLines; track row) {
                <div>
                  <strong>{{ t('employees.payroll') }} #{{ row.payrollRunId }}</strong
                  ><span>{{ t('employees.net_pay') }}</span
                  ><b>{{ currencySymbol() }} {{ row.netPay | number: '1.2-2' }}</b>
                </div>
              }
              @if (!data.payrollLines.length) {
                <p>{{ t('employees.no_payroll') }}</p>
              }
            </div>
          }
        </section>
      }

      @if (expenseFormOpen()) {
        <div class="pos-modal" (click)="closeForms()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="modal-head">
              <h2>{{ t('employees.add_expense') }}</h2>
              <button class="pos-secondary-button" (click)="closeForms()">x</button>
            </div>
            <label
              ><span>{{ t('common.date') }}</span
              ><input class="pos-input" type="date" [(ngModel)]="expenseForm.expenseDate"
            /></label>
            <label
              ><span>{{ t('common.description') }}</span
              ><input class="pos-input" [(ngModel)]="expenseForm.description"
            /></label>
            <label
              ><span>{{ t('common.amount') }}</span
              ><input class="pos-input" type="number" [(ngModel)]="expenseForm.amount"
            /></label>
            <label
              ><span>{{ t('common.payment_method') }}</span
              ><input class="pos-input" [(ngModel)]="expenseForm.paymentMethod"
            /></label>
            <div class="modal-actions">
              <button class="pos-secondary-button" (click)="closeForms()">
                {{ t('common.cancel') }}</button
              ><button class="pos-button" (click)="saveExpense()">{{ t('common.save') }}</button>
            </div>
          </div>
        </div>
      }

      @if (advanceFormOpen()) {
        <div class="pos-modal" (click)="closeForms()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="modal-head">
              <h2>{{ t('employees.add_advance') }}</h2>
              <button class="pos-secondary-button" (click)="closeForms()">x</button>
            </div>
            <label
              ><span>{{ t('common.date') }}</span
              ><input class="pos-input" type="date" [(ngModel)]="advanceForm.advanceDate"
            /></label>
            <label
              ><span>{{ t('employees.advance_type') }}</span
              ><select class="pos-input" [(ngModel)]="advanceForm.type">
                <option>ADVANCE</option>
                <option>LOAN</option>
              </select></label
            >
            <label
              ><span>{{ t('common.amount') }}</span
              ><input class="pos-input" type="number" [(ngModel)]="advanceForm.amount"
            /></label>
            <label
              ><span>{{ t('employees.repayment_method') }}</span
              ><select class="pos-input" [(ngModel)]="advanceForm.repaymentMethod">
                <option>PAYROLL_DEDUCTION</option>
                <option>MANUAL</option>
              </select></label
            >
            <div class="modal-actions">
              <button class="pos-secondary-button" (click)="closeForms()">
                {{ t('common.cancel') }}</button
              ><button class="pos-button" (click)="saveAdvance()">{{ t('common.save') }}</button>
            </div>
          </div>
        </div>
      }

      @if (advancePaymentOpen()) {
        <div class="pos-modal" (click)="closeForms()">
          <div class="pos-modal-card max-w-md" (click)="$event.stopPropagation()">
            <div class="modal-head">
              <h2>{{ t('employees.repay') }}</h2>
              <button class="pos-secondary-button" (click)="closeForms()">x</button>
            </div>
            <label
              ><span>{{ t('common.date') }}</span
              ><input class="pos-input" type="date" [(ngModel)]="advancePaymentForm.paymentDate"
            /></label>
            <label
              ><span>{{ t('common.amount') }}</span
              ><input class="pos-input" type="number" [(ngModel)]="advancePaymentForm.amount"
            /></label>
            <label
              ><span>{{ t('common.reference') }}</span
              ><input class="pos-input" [(ngModel)]="advancePaymentForm.reference"
            /></label>
            <div class="modal-actions">
              <button class="pos-secondary-button" (click)="closeForms()">
                {{ t('common.cancel') }}</button
              ><button class="pos-button" (click)="saveAdvancePayment()">
                {{ t('common.save') }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .employee-detail-page {
        width: min(100%, 1360px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .employee-detail-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .employee-detail-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.05rem 1.25rem;
      }
      .employee-back-link {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        margin-bottom: 0.65rem;
        color: #0f766e;
        font-weight: 850;
        text-decoration: none;
      }
      .employee-heading-row {
        display: flex;
        align-items: center;
        gap: 0.9rem;
      }
      .employee-avatar {
        display: grid;
        place-items: center;
        width: 3.5rem;
        height: 3.5rem;
        border-radius: 0.35rem;
        border: 1px solid #b7d7bf;
        background: #ecfdf5;
        color: #176b0b;
        font-weight: 900;
      }
      .employee-actions,
      .modal-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .employee-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .employee-profile-metrics {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 0.75rem;
      }
      .employee-profile-metrics section,
      .employee-info-card {
        border: 1px solid #e2e8f0;
        border-radius: 0.35rem;
        padding: 0.85rem;
        background: #fff;
      }
      .employee-profile-metrics span,
      .employee-info-card span {
        display: block;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 800;
        text-transform: uppercase;
      }
      .employee-profile-metrics strong,
      .employee-info-card strong {
        display: block;
        margin-top: 0.2rem;
        color: #1e293b;
        font-size: 1rem;
      }
      .employee-tabs {
        display: flex;
        flex-wrap: wrap;
        border-bottom: 1px solid #d9e2ea;
        margin: -0.4rem -1rem 0;
        padding: 0 1rem;
      }
      .employee-tabs button {
        border: 0;
        border-bottom: 3px solid transparent;
        background: transparent;
        padding: 0.85rem 1rem;
        font-weight: 850;
        color: #475569;
      }
      .employee-tabs button.active {
        color: #1f7a1f;
        border-bottom-color: #2ca01c;
      }
      .employee-profile-body {
        display: grid;
        gap: 0.65rem;
        grid-template-columns: repeat(2, 1fr);
        margin-top: 1rem;
      }
      .employee-note {
        grid-column: 1 / -1;
        border: 1px solid #d8e4df;
        border-radius: 0.35rem;
        background: #f7faf8;
        padding: 0.8rem;
        color: #40554d;
      }
      .employee-mini-list {
        margin-top: 1rem;
        display: grid;
        gap: 0.55rem;
      }
      .employee-mini-list > div {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 0.25rem 0.75rem;
        border: 1px solid #e2e8f0;
        border-radius: 0.35rem;
        padding: 0.75rem;
      }
      .employee-mini-list span {
        color: #64748b;
        font-size: 0.8rem;
      }
      .employee-mini-list b {
        grid-row: 1 / span 2;
        grid-column: 2;
        align-self: center;
        color: #0f172a;
      }
      .mini-link {
        grid-column: 1 / -1;
        justify-self: start;
        border: 0;
        background: transparent;
        color: #0f766e;
        font-weight: 850;
      }
      .employee-loading {
        display: grid;
        place-items: center;
        min-height: 10rem;
        color: #64748b;
        font-weight: 800;
      }
      .modal-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
      }
      label span {
        display: block;
        margin-bottom: 0.25rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 750;
      }
      @media (max-width: 760px) {
        .employee-detail-header {
          display: grid;
        }
        .employee-actions .pos-secondary-button,
        .employee-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
        .employee-profile-metrics,
        .employee-profile-body {
          grid-template-columns: 1fr;
        }
        .employee-heading-row {
          align-items: flex-start;
        }
      }
    `,
  ],
})
export class EmployeeDetailPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  profile = signal<EmployeeProfile | null>(null);
  loading = signal(true);
  profileTab = signal<'overview' | 'expenses' | 'advances' | 'payroll'>('overview');
  expenseFormOpen = signal(false);
  advanceFormOpen = signal(false);
  advancePaymentOpen = signal(false);
  selectedAdvanceId = signal<number | null>(null);
  expenseForm: any = {};
  advanceForm: any = {};
  advancePaymentForm: any = {};

  constructor() {
    this.currency.load();
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'overview' || tab === 'expenses' || tab === 'advances' || tab === 'payroll') {
      this.profileTab.set(tab);
    }
    this.load();
  }

  load() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.loading.set(true);
    this.api.get<EmployeeProfile>(`/api/employees/${id}/profile`).subscribe({
      next: res => {
        this.profile.set(res);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(err?.error?.message || this.t('employees.error_load'));
      },
    });
  }

  openExpenseForm(employee: Employee) {
    this.expenseForm = {
      employeeId: employee.id,
      expenseDate: today(),
      description: '',
      amount: 0,
      paymentMethod: 'CASH',
    };
    this.expenseFormOpen.set(true);
  }

  saveExpense() {
    this.api
      .post<EmployeeExpense>('/api/employee-expenses', {
        ...this.expenseForm,
        amount: Number(this.expenseForm.amount || 0),
      })
      .subscribe({
        next: () => this.afterProfileMutation(),
        error: err => this.toast.error(err?.error?.message || this.t('employees.error_save')),
      });
  }

  openAdvanceForm(employee: Employee) {
    this.advanceForm = {
      employeeId: employee.id,
      advanceDate: today(),
      type: 'ADVANCE',
      amount: 0,
      repaymentMethod: 'PAYROLL_DEDUCTION',
    };
    this.advanceFormOpen.set(true);
  }

  saveAdvance() {
    this.api
      .post<EmployeeAdvance>('/api/employee-advances', {
        ...this.advanceForm,
        amount: Number(this.advanceForm.amount || 0),
      })
      .subscribe({
        next: () => this.afterProfileMutation(),
        error: err => this.toast.error(err?.error?.message || this.t('employees.error_save')),
      });
  }

  openAdvancePayment(advance: EmployeeAdvance) {
    this.selectedAdvanceId.set(advance.id);
    this.advancePaymentForm = {
      paymentDate: today(),
      amount: advance.remainingBalance,
      reference: '',
    };
    this.advancePaymentOpen.set(true);
  }

  saveAdvancePayment() {
    this.api
      .post<EmployeeAdvance>(`/api/employee-advances/${this.selectedAdvanceId()}/payment`, {
        ...this.advancePaymentForm,
        amount: Number(this.advancePaymentForm.amount || 0),
      })
      .subscribe({
        next: () => this.afterProfileMutation(),
        error: err => this.toast.error(err?.error?.message || this.t('employees.error_save')),
      });
  }

  afterProfileMutation() {
    this.closeForms();
    this.load();
  }

  closeForms() {
    this.expenseFormOpen.set(false);
    this.advanceFormOpen.set(false);
    this.advancePaymentOpen.set(false);
    this.selectedAdvanceId.set(null);
  }

  initials(name?: string) {
    const value = String(name || '').trim();
    const parts = value.split(/\s+/).filter(Boolean);
    return (
      (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : value.slice(0, 2)).toUpperCase() || 'E'
    );
  }
}
