import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Employee, EmployeeAdvance, today } from './employee-management.models';

@Component({
  selector: 'app-employee-advances-page',
  imports: [CommonModule, FormsModule, RouterLink, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page employee-advances-page animate-slideUp">
      <section class="pos-section advances-header">
        <div>
          <div class="pos-label">
            <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
            {{ t('employee_advances.module') }}
          </div>
          <h1 class="pos-heading">{{ t('employee_advances.title') }}</h1>
          <p class="pos-subtitle">{{ t('employee_advances.subtitle') }}</p>
        </div>
        <div class="advances-actions">
          <a class="pos-secondary-button" routerLink="/employees"
            ><app-icon name="badge" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employees.title') }}</a
          >
          <button
            class="pos-secondary-button"
            type="button"
            (click)="load()"
            [disabled]="loading()"
            data-testid="advances-refresh"
          >
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
          </button>
          <a
            class="pos-button advances-primary"
            routerLink="/employee-advances/new"
            data-testid="advance-new"
            ><app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employee_advances.new') }}</a
          >
        </div>
      </section>

      <div class="advances-summary grid gap-0 sm:grid-cols-3">
        <section>
          <div class="pos-label">{{ t('employee_advances.open_count') }}</div>
          <strong>{{ openAdvances().length }}</strong
          ><span>{{ t('employee_advances.open_count_sub') }}</span>
        </section>
        <section>
          <div class="pos-label">{{ t('employee_advances.remaining') }}</div>
          <strong>{{ currencySymbol() }} {{ openBalance() | number: '1.2-2' }}</strong
          ><span>{{ t('employee_advances.remaining_sub') }}</span>
        </section>
        <section>
          <div class="pos-label">{{ t('employee_advances.total_issued') }}</div>
          <strong>{{ currencySymbol() }} {{ totalIssued() | number: '1.2-2' }}</strong
          ><span>{{ t('employee_advances.total_issued_sub') }}</span>
        </section>
      </div>

      <section class="pos-section advances-list-section">
        <div class="advances-filter-row">
          <label>
            <span>{{ t('employees.table.employee') }}</span>
            <select class="pos-input" [(ngModel)]="employeeId" (ngModelChange)="load()">
              <option value="">{{ t('employee_advances.all_employees') }}</option>
              @for (employee of employees(); track trackEmployee($index, employee)) {
                <option [value]="employee.id">{{ employee.fullName }}</option>
              }
            </select>
          </label>
          <label>
            <span>{{ t('employees.table.status') }}</span>
            <select class="pos-input" [(ngModel)]="status" (ngModelChange)="load()">
              <option value="">{{ t('employee_advances.all_status') }}</option>
              <option value="OPEN">OPEN</option>
              <option value="PAID">PAID</option>
            </select>
          </label>
        </div>

        @if (loading()) {
          <div class="advances-state advances-state-inline">{{ t('common.loading') }}</div>
        }
        @if (errorMessage()) {
          <div class="advances-state advances-error">{{ errorMessage() }}</div>
        }

        <div class="advances-table-shell">
          <div class="advances-table-head">
            <div>{{ t('employees.table.employee') }}</div>
            <div>{{ t('common.date') }}</div>
            <div>{{ t('employees.advance_type') }}</div>
            <div class="text-right">{{ t('common.amount') }}</div>
            <div class="text-right">{{ t('employee_advances.remaining') }}</div>
            <div>{{ t('employees.repayment_method') }}</div>
            <div class="text-right">{{ t('employee_advances.per_payroll') }}</div>
            <div>{{ t('employees.table.status') }}</div>
            <div class="text-right">{{ t('employees.table.actions') }}</div>
          </div>

          @for (advance of advances(); track trackAdvance($index, advance)) {
            <div class="advances-row" data-testid="advance-row">
              <div>
                <strong>{{ advance.employeeName }}</strong
                ><span>{{ advance.note || '-' }}</span>
              </div>
              <div>{{ advance.advanceDate }}</div>
              <div>{{ advance.type }}</div>
              <div class="text-right">
                {{ currencySymbol() }} {{ advance.amount | number: '1.2-2' }}
              </div>
              <div class="text-right">
                <strong
                  >{{ currencySymbol() }} {{ advance.remainingBalance | number: '1.2-2' }}</strong
                >
              </div>
              <div>{{ advance.repaymentMethod }}</div>
              <div class="text-right">
                @if (advance.repaymentMethod === 'PAYROLL_DEDUCTION') {
                  {{ currencySymbol() }} {{ advance.installmentAmount || 0 | number: '1.2-2' }}
                } @else {
                  -
                }
              </div>
              <div>
                <span class="advance-status" [class.status-paid]="advance.status === 'PAID'">{{
                  advance.status
                }}</span>
              </div>
              <div class="advance-row-actions">
                <a [routerLink]="['/employee-advances', advance.id, 'edit']">{{
                  t('common.edit')
                }}</a>
                @if (advance.status === 'OPEN') {
                  <button type="button" (click)="openRepayment(advance)">
                    {{ t('employees.repay') }}
                  </button>
                }
                @if (advance.status === 'OPEN' && advance.remainingBalance === advance.amount) {
                  <button type="button" (click)="cancelAdvance(advance)">
                    {{ t('common.cancel') }}
                  </button>
                }
              </div>
            </div>
          }

          @if (!loading() && !advances().length) {
            <div class="advances-empty">
              <app-icon name="payments" size="2rem" ariaHidden="true"></app-icon>
              <strong>{{ t('employee_advances.empty') }}</strong>
              <a class="pos-button advances-primary" routerLink="/employee-advances/new">{{
                t('employee_advances.new')
              }}</a>
            </div>
          }
        </div>
      </section>
    </div>

    @if (repaymentOpen()) {
      <div class="pos-modal" (click)="closeRepayment()">
        <div class="pos-modal-card compact-modal" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h2>{{ t('employee_advances.record_repayment') }}</h2>
            <button class="pos-secondary-button" type="button" (click)="closeRepayment()">x</button>
          </div>
          <label
            ><span>{{ t('common.date') }}</span
            ><input
              class="pos-input"
              type="date"
              [(ngModel)]="repaymentForm.paymentDate"
              data-testid="advance-payment-date"
          /></label>
          <label
            ><span>{{ t('common.amount') }}</span
            ><input
              class="pos-input"
              type="number"
              min="0"
              [(ngModel)]="repaymentForm.amount"
              data-testid="advance-payment-amount"
          /></label>
          <label
            ><span>{{ t('common.reference') }}</span
            ><input class="pos-input" [(ngModel)]="repaymentForm.reference"
          /></label>
          <div class="modal-actions">
            <button class="pos-secondary-button" type="button" (click)="closeRepayment()">
              {{ t('common.cancel') }}
            </button>
            <button
              class="pos-button advances-primary"
              type="button"
              (click)="saveRepayment()"
              [disabled]="saving()"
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
      .employee-advances-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .employee-advances-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .advances-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        padding: 1.05rem 1.25rem;
      }
      .advances-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .advances-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .advances-summary {
        overflow: hidden;
        border: 1px solid #d9e2ea;
        border-radius: 0.45rem;
        background: #fff;
      }
      .advances-summary section {
        min-height: 7.4rem;
        padding: 1rem 1.15rem;
        border-right: 1px solid #e2e8f0;
        background: #fff;
      }
      .advances-summary section:nth-child(1) {
        box-shadow: inset 0 -0.35rem 0 #60a5fa;
      }
      .advances-summary section:nth-child(2) {
        box-shadow: inset 0 -0.35rem 0 #fb923c;
      }
      .advances-summary section:nth-child(3) {
        box-shadow: inset 0 -0.35rem 0 #2ca01c;
      }
      .advances-summary strong {
        display: block;
        margin-top: 0.25rem;
        color: #1e293b;
        font-size: 1.8rem;
      }
      .advances-summary span {
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 650;
      }
      .advances-filter-row {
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
      .advances-table-shell {
        overflow-x: auto;
        border-top: 1px solid #d8dee3;
      }
      .advances-table-head,
      .advances-row {
        display: grid;
        grid-template-columns: minmax(
            13rem,
            1.3fr
          ) 0.7fr 0.6fr 0.75fr 0.85fr 0.9fr 0.75fr 0.55fr 1fr;
        gap: 0.75rem;
        min-width: 1260px;
        align-items: center;
        padding: 0.75rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
      }
      .advances-table-head {
        color: #475569;
        font-size: 0.76rem;
        font-weight: 850;
        text-transform: uppercase;
      }
      .advances-row {
        background: #fff;
      }
      .advances-row:hover {
        background: #f5f8f6;
      }
      .advances-row strong {
        color: #0f172a;
      }
      .advances-row span {
        display: block;
        margin-top: 0.15rem;
        color: #64748b;
        font-size: 0.8rem;
      }
      .advance-status {
        display: inline-block !important;
        margin: 0;
        border-radius: 999px;
        padding: 0.22rem 0.55rem;
        font-size: 0.72rem !important;
        font-weight: 850;
        color: #8a4b00 !important;
        background: #fff7ed;
      }
      .advance-status.status-paid {
        color: #176b0b !important;
        background: #ecfdf5;
      }
      .advance-row-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .advance-row-actions a,
      .advance-row-actions button {
        border: 0;
        background: transparent;
        color: #0f766e;
        font-weight: 850;
        text-decoration: none;
      }
      .advances-empty {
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
      .advances-state {
        border-radius: 0.35rem;
        padding: 0.65rem 0.75rem;
        margin-bottom: 0.55rem;
        font-weight: 750;
      }
      .advances-state-inline {
        color: #475569;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .advances-error {
        color: #991b1b;
        background: #fef2f2;
        border: 1px solid #fecaca;
      }
      .compact-modal {
        max-width: 440px;
        display: grid;
        gap: 0.75rem;
      }
      .modal-head,
      .modal-actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
      }
      @media (max-width: 700px) {
        .advances-header,
        .advances-filter-row {
          display: grid;
          grid-template-columns: 1fr;
        }
        .advances-actions .pos-secondary-button,
        .advances-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
        .advances-summary section {
          border-right: 0;
          border-bottom: 1px solid #e2e8f0;
        }
      }
    `,
  ],
})
export class EmployeeAdvancesPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  employees = signal<Employee[]>([]);
  advances = signal<EmployeeAdvance[]>([]);
  loading = signal(false);
  saving = signal(false);
  errorMessage = signal('');
  employeeId = '';
  status = '';
  repaymentOpen = signal(false);
  selectedAdvanceId = signal<number | null>(null);
  repaymentForm = { paymentDate: today(), amount: 0, reference: '' };
  openAdvances = computed(() => this.advances().filter(advance => advance.status === 'OPEN'));
  openBalance = computed(() =>
    this.openAdvances().reduce((sum, advance) => sum + Number(advance.remainingBalance || 0), 0)
  );
  totalIssued = computed(() =>
    this.advances().reduce((sum, advance) => sum + Number(advance.amount || 0), 0)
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
    this.api.get<EmployeeAdvance[]>(`/api/employee-advances${query}`).subscribe({
      next: rows => {
        this.advances.set(rows || []);
        this.loading.set(false);
      },
      error: err => {
        const message = err?.error?.message || this.t('employee_advances.error_load');
        this.errorMessage.set(message);
        this.loading.set(false);
        this.toast.error(message);
      },
    });
  }

  openRepayment(advance: EmployeeAdvance) {
    this.selectedAdvanceId.set(advance.id);
    this.repaymentForm = { paymentDate: today(), amount: advance.remainingBalance, reference: '' };
    this.repaymentOpen.set(true);
  }

  closeRepayment() {
    this.repaymentOpen.set(false);
    this.selectedAdvanceId.set(null);
  }

  saveRepayment() {
    const id = this.selectedAdvanceId();
    if (!id) return;
    this.saving.set(true);
    this.api
      .post<EmployeeAdvance>(`/api/employee-advances/${id}/payment`, {
        ...this.repaymentForm,
        amount: Number(this.repaymentForm.amount || 0),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.closeRepayment();
          this.load();
        },
        error: err => {
          this.saving.set(false);
          this.toast.error(err?.error?.message || this.t('employees.error_save'));
        },
      });
  }

  cancelAdvance(advance: EmployeeAdvance) {
    this.api.post<EmployeeAdvance>(`/api/employee-advances/${advance.id}/cancel`, {}).subscribe({
      next: () => this.load(),
      error: err => this.toast.error(err?.error?.message || this.t('employees.error_save')),
    });
  }

  trackEmployee(_: number, employee: Employee) {
    return employee.id;
  }

  trackAdvance(_: number, advance: EmployeeAdvance) {
    return advance.id;
  }
}
