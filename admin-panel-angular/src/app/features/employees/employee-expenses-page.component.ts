import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Employee, EmployeeExpense, today } from './employee-management.models';

@Component({
  selector: 'app-employee-expenses-page',
  imports: [CommonModule, FormsModule, RouterLink, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page employee-expenses-page animate-slideUp">
      <section class="pos-section expenses-header">
        <div>
          <div class="pos-label">
            <app-icon name="receipt_long" size="1.1rem" ariaHidden="true"></app-icon>
            {{ t('employee_expenses.module') }}
          </div>
          <h1 class="pos-heading">{{ t('employee_expenses.title') }}</h1>
          <p class="pos-subtitle">{{ t('employee_expenses.subtitle') }}</p>
        </div>
        <div class="expenses-actions">
          <a class="pos-secondary-button" routerLink="/employees"
            ><app-icon name="badge" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employees.title') }}</a
          >
          <button
            class="pos-secondary-button"
            type="button"
            (click)="load()"
            [disabled]="loading()"
            data-testid="employee-expenses-refresh"
          >
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
          </button>
          <button
            class="pos-button expenses-primary"
            type="button"
            (click)="openCreate()"
            data-testid="employee-expense-new"
          >
            <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employee_expenses.new') }}
          </button>
        </div>
      </section>

      <div class="expenses-summary grid gap-0 sm:grid-cols-3">
        <section>
          <div class="pos-label">{{ t('employee_expenses.draft_count') }}</div>
          <strong>{{ draftExpenses().length }}</strong
          ><span>{{ t('employee_expenses.draft_count_sub') }}</span>
        </section>
        <section>
          <div class="pos-label">{{ t('employee_expenses.unpaid_total') }}</div>
          <strong>{{ currencySymbol() }} {{ unpaidTotal() | number: '1.2-2' }}</strong
          ><span>{{ t('employee_expenses.unpaid_total_sub') }}</span>
        </section>
        <section>
          <div class="pos-label">{{ t('employee_expenses.total_recorded') }}</div>
          <strong>{{ currencySymbol() }} {{ totalRecorded() | number: '1.2-2' }}</strong
          ><span>{{ t('employee_expenses.total_recorded_sub') }}</span>
        </section>
      </div>

      <section class="pos-section expenses-list-section">
        <div class="expenses-filter-row">
          <label>
            <span>{{ t('employees.table.employee') }}</span>
            <select class="pos-input" [(ngModel)]="employeeId" (ngModelChange)="load()">
              <option value="">{{ t('employee_expenses.all_employees') }}</option>
              @for (employee of employees(); track trackEmployee($index, employee)) {
                <option [value]="employee.id">{{ employee.fullName }}</option>
              }
            </select>
          </label>
          <label>
            <span>{{ t('employees.table.status') }}</span>
            <select class="pos-input" [(ngModel)]="status" (ngModelChange)="load()">
              <option value="">{{ t('employee_expenses.all_status') }}</option>
              <option value="DRAFT">DRAFT</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PAID">PAID</option>
            </select>
          </label>
        </div>

        @if (loading()) {
          <div class="expenses-state expenses-state-inline">{{ t('common.loading') }}</div>
        }
        @if (errorMessage()) {
          <div class="expenses-state expenses-error">{{ errorMessage() }}</div>
        }

        <div class="expenses-table-shell">
          <div class="expenses-table-head">
            <div>{{ t('employees.table.employee') }}</div>
            <div>{{ t('common.date') }}</div>
            <div>{{ t('common.description') }}</div>
            <div class="text-right">{{ t('common.amount') }}</div>
            <div>{{ t('common.payment_method') }}</div>
            <div>{{ t('common.reference') }}</div>
            <div>{{ t('employees.table.status') }}</div>
            <div class="text-right">{{ t('employees.table.actions') }}</div>
          </div>

          @for (expense of expenses(); track trackExpense($index, expense)) {
            <div class="expenses-row" data-testid="employee-expense-row">
              <div>
                <strong>{{ expense.employeeName }}</strong
                ><span>{{ expense.note || '-' }}</span>
              </div>
              <div>{{ expense.expenseDate }}</div>
              <div>{{ expense.description }}</div>
              <div class="text-right">
                <strong>{{ currencySymbol() }} {{ expense.amount | number: '1.2-2' }}</strong>
              </div>
              <div>{{ expense.paymentMethod || '-' }}</div>
              <div>{{ expense.reference || '-' }}</div>
              <div>
                <span
                  class="expense-status"
                  [class.status-paid]="expense.status === 'PAID'"
                  [class.status-approved]="expense.status === 'APPROVED'"
                  >{{ expense.status }}</span
                >
              </div>
              <div class="expense-row-actions">
                @if (expense.status === 'DRAFT') {
                  <button type="button" (click)="approveExpense(expense)">
                    {{ t('employee_expenses.approve') }}
                  </button>
                }
                @if (expense.status !== 'PAID') {
                  <button type="button" (click)="markPaid(expense)">
                    {{ t('employee_expenses.mark_paid') }}
                  </button>
                }
                <a [routerLink]="['/employees', expense.employeeId]">{{ t('common.view') }}</a>
              </div>
            </div>
          }

          @if (!loading() && !expenses().length) {
            <div class="expenses-empty">
              <app-icon name="receipt_long" size="2rem" ariaHidden="true"></app-icon>
              <strong>{{ t('employee_expenses.empty') }}</strong>
              <button class="pos-button expenses-primary" type="button" (click)="openCreate()">
                {{ t('employee_expenses.new') }}
              </button>
            </div>
          }
        </div>
      </section>
    </div>

    @if (createOpen()) {
      <div class="pos-modal" (click)="closeCreate()">
        <div class="pos-modal-card compact-modal" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h2>{{ t('employee_expenses.new') }}</h2>
            <button class="pos-secondary-button" type="button" (click)="closeCreate()">x</button>
          </div>
          <label>
            <span>{{ t('employees.table.employee') }}</span>
            <select
              class="pos-input"
              [(ngModel)]="form.employeeId"
              data-testid="employee-expense-employee"
            >
              <option [ngValue]="null">{{ t('employee_expenses.select_employee') }}</option>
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
              [(ngModel)]="form.expenseDate"
              data-testid="employee-expense-date"
          /></label>
          <label
            ><span>{{ t('common.description') }}</span
            ><input
              class="pos-input"
              [(ngModel)]="form.description"
              data-testid="employee-expense-description"
          /></label>
          <label
            ><span>{{ t('common.amount') }}</span
            ><input
              class="pos-input"
              type="number"
              min="0"
              [(ngModel)]="form.amount"
              data-testid="employee-expense-amount"
          /></label>
          <label
            ><span>{{ t('common.payment_method') }}</span
            ><select class="pos-input" [(ngModel)]="form.paymentMethod">
              <option>CASH</option>
              <option>BANK</option>
              <option>WING</option>
            </select></label
          >
          <label
            ><span>{{ t('common.reference') }}</span
            ><input class="pos-input" [(ngModel)]="form.reference"
          /></label>
          <label
            ><span>{{ t('common.note') }}</span
            ><textarea class="pos-input" [(ngModel)]="form.note"></textarea>
          </label>
          @if (formError()) {
            <div class="expenses-state expenses-error">{{ formError() }}</div>
          }
          <div class="modal-actions">
            <button class="pos-secondary-button" type="button" (click)="closeCreate()">
              {{ t('common.cancel') }}
            </button>
            <button
              class="pos-button expenses-primary"
              type="button"
              (click)="saveExpense()"
              [disabled]="saving()"
              data-testid="employee-expense-save"
            >
              {{ t('common.save') }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .employee-expenses-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .employee-expenses-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .expenses-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        padding: 1.05rem 1.25rem;
      }
      .expenses-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .expenses-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .expenses-summary {
        overflow: hidden;
        border: 1px solid #d9e2ea;
        border-radius: 0.45rem;
        background: #fff;
      }
      .expenses-summary section {
        min-height: 7.4rem;
        padding: 1rem 1.15rem;
        border-right: 1px solid #e2e8f0;
        background: #fff;
      }
      .expenses-summary section:nth-child(1) {
        box-shadow: inset 0 -0.35rem 0 #60a5fa;
      }
      .expenses-summary section:nth-child(2) {
        box-shadow: inset 0 -0.35rem 0 #fb923c;
      }
      .expenses-summary section:nth-child(3) {
        box-shadow: inset 0 -0.35rem 0 #2ca01c;
      }
      .expenses-summary strong {
        display: block;
        margin-top: 0.25rem;
        color: #1e293b;
        font-size: 1.8rem;
      }
      .expenses-summary span {
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 650;
      }
      .expenses-filter-row {
        display: grid;
        grid-template-columns: minmax(12rem, 1fr) 13rem;
        gap: 0.75rem;
        margin-bottom: 0.9rem;
      }
      label span {
        display: block;
        margin-bottom: 0.25rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 750;
      }
      .expenses-table-shell {
        overflow-x: auto;
        border-top: 1px solid #d8dee3;
      }
      .expenses-table-head,
      .expenses-row {
        display: grid;
        grid-template-columns: minmax(13rem, 1.25fr) 0.72fr minmax(
            13rem,
            1.35fr
          ) 0.75fr 0.75fr 0.85fr 0.65fr 1fr;
        gap: 0.75rem;
        min-width: 1180px;
        align-items: center;
        padding: 0.75rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
      }
      .expenses-table-head {
        color: #475569;
        font-size: 0.76rem;
        font-weight: 850;
        text-transform: uppercase;
      }
      .expenses-row {
        background: #fff;
      }
      .expenses-row:hover {
        background: #f5f8f6;
      }
      .expenses-row strong {
        color: #0f172a;
      }
      .expenses-row span {
        display: block;
        margin-top: 0.15rem;
        color: #64748b;
        font-size: 0.8rem;
      }
      .expense-status {
        display: inline-block !important;
        margin: 0;
        border-radius: 999px;
        padding: 0.22rem 0.55rem;
        font-size: 0.72rem !important;
        font-weight: 850;
        color: #8a4b00 !important;
        background: #fff7ed;
      }
      .expense-status.status-approved {
        color: #075985 !important;
        background: #e0f2fe;
      }
      .expense-status.status-paid {
        color: #176b0b !important;
        background: #ecfdf5;
      }
      .expense-row-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .expense-row-actions a,
      .expense-row-actions button {
        border: 0;
        background: transparent;
        color: #0f766e;
        font-weight: 850;
        text-decoration: none;
      }
      .expenses-empty {
        display: grid;
        place-items: center;
        align-content: center;
        gap: 0.65rem;
        min-height: 10rem;
        border: 1px dashed #cbd5e1;
        border-radius: 0.45rem;
        background: #f8fafc;
        color: #64748b;
        font-weight: 700;
        text-align: center;
      }
      .expenses-state {
        border-radius: 0.35rem;
        padding: 0.65rem 0.75rem;
        margin-bottom: 0.55rem;
        font-weight: 750;
      }
      .expenses-state-inline {
        color: #475569;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .expenses-error {
        color: #991b1b;
        background: #fef2f2;
        border: 1px solid #fecaca;
      }
      .compact-modal {
        max-width: 520px;
        display: grid;
        gap: 0.75rem;
      }
      textarea.pos-input {
        min-height: 5.5rem;
      }
      .modal-head,
      .modal-actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
      }
      @media (max-width: 700px) {
        .expenses-header,
        .expenses-filter-row {
          display: grid;
          grid-template-columns: 1fr;
        }
        .expenses-actions .pos-secondary-button,
        .expenses-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
        .expenses-summary section {
          border-right: 0;
          border-bottom: 1px solid #e2e8f0;
        }
      }
    `,
  ],
})
export class EmployeeExpensesPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  employees = signal<Employee[]>([]);
  expenses = signal<EmployeeExpense[]>([]);
  loading = signal(false);
  saving = signal(false);
  errorMessage = signal('');
  formError = signal('');
  employeeId = '';
  status = '';
  createOpen = signal(false);
  form = this.emptyForm();
  draftExpenses = computed(() => this.expenses().filter(expense => expense.status === 'DRAFT'));
  unpaidTotal = computed(() =>
    this.expenses()
      .filter(expense => expense.status !== 'PAID')
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
  );
  totalRecorded = computed(() =>
    this.expenses().reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
  );

  constructor() {
    this.currency.load();
    this.loadEmployees();
    this.load();
  }

  loadEmployees() {
    this.api.get<Employee[]>('/api/employees?status=ACTIVE').subscribe({
      next: rows => this.employees.set(rows || []),
      error: err => this.toast.error(err?.error?.message || this.t('employees.error_load')),
    });
  }

  load() {
    this.loading.set(true);
    this.errorMessage.set('');
    const params: string[] = [];
    if (this.employeeId) params.push(`employeeId=${encodeURIComponent(this.employeeId)}`);
    if (this.status) params.push(`status=${encodeURIComponent(this.status)}`);
    const query = params.length ? `?${params.join('&')}` : '';
    this.api.get<EmployeeExpense[]>(`/api/employee-expenses${query}`).subscribe({
      next: rows => {
        this.expenses.set(rows || []);
        this.loading.set(false);
      },
      error: err => {
        const message = err?.error?.message || this.t('employee_expenses.error_load');
        this.errorMessage.set(message);
        this.loading.set(false);
        this.toast.error(message);
      },
    });
  }

  openCreate() {
    this.form = this.emptyForm();
    if (this.employeeId) this.form.employeeId = Number(this.employeeId);
    this.formError.set('');
    this.createOpen.set(true);
  }

  closeCreate() {
    if (this.saving()) return;
    this.createOpen.set(false);
    this.formError.set('');
  }

  saveExpense() {
    this.formError.set('');
    if (!this.form.employeeId) {
      this.formError.set(this.t('employee_expenses.employee_required'));
      return;
    }
    if (!this.form.description.trim()) {
      this.formError.set(this.t('employee_expenses.description_required'));
      return;
    }
    if (Number(this.form.amount || 0) <= 0) {
      this.formError.set(this.t('employee_expenses.amount_required'));
      return;
    }
    this.saving.set(true);
    this.api
      .post<EmployeeExpense>('/api/employee-expenses', {
        ...this.form,
        amount: Number(this.form.amount || 0),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.createOpen.set(false);
          this.load();
        },
        error: err => {
          const message = err?.error?.message || this.t('employee_expenses.error_save');
          this.formError.set(message);
          this.saving.set(false);
          this.toast.error(message);
        },
      });
  }

  approveExpense(expense: EmployeeExpense) {
    this.saving.set(true);
    this.api.post<EmployeeExpense>(`/api/employee-expenses/${expense.id}/approve`, {}).subscribe({
      next: () => {
        this.saving.set(false);
        this.load();
      },
      error: err => this.failAction(err),
    });
  }

  markPaid(expense: EmployeeExpense) {
    this.saving.set(true);
    this.api.post<EmployeeExpense>(`/api/employee-expenses/${expense.id}/mark-paid`, {}).subscribe({
      next: () => {
        this.saving.set(false);
        this.load();
      },
      error: err => this.failAction(err),
    });
  }

  private failAction(err: any) {
    this.saving.set(false);
    this.toast.error(err?.error?.message || this.t('employee_expenses.error_save'));
  }

  private emptyForm() {
    return {
      employeeId: null as number | null,
      expenseDate: today(),
      description: '',
      amount: 0,
      paymentMethod: 'CASH',
      reference: '',
      note: '',
    };
  }

  trackEmployee(_: number, employee: Employee) {
    return employee.id;
  }

  trackExpense(_: number, expense: EmployeeExpense) {
    return expense.id;
  }
}
