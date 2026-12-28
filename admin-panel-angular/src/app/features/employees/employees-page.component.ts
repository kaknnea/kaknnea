import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Employee } from './employee-management.models';

@Component({
  selector: 'app-employees-page',
  imports: [CommonModule, FormsModule, RouterLink, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page employee-page animate-slideUp">
      <section class="pos-section employee-header">
        <div>
          <div class="pos-label">
            <app-icon name="badge" size="1.1rem" ariaHidden="true"></app-icon>
            {{ t('employees.module') }}
          </div>
          <h1 class="pos-heading">{{ t('employees.title') }}</h1>
          <p class="pos-subtitle">{{ t('employees.subtitle') }}</p>
        </div>
        <div class="employee-actions">
          <a class="pos-secondary-button" routerLink="/payroll"
            ><app-icon name="payments" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employees.payroll') }}</a
          >
          <button class="pos-secondary-button" type="button" (click)="load()">
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
          </button>
          <a class="pos-button employee-primary" routerLink="/employees/new"
            ><app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employees.add') }}</a
          >
        </div>
      </section>

      <div class="employee-summary grid gap-0 sm:grid-cols-2 xl:grid-cols-4">
        <section class="employee-summary-card">
          <div class="pos-label">{{ t('employees.active') }}</div>
          <strong>{{ activeEmployees().length }}</strong>
          <span>{{ t('employees.active_sub') }}</span>
        </section>
        <section class="employee-summary-card">
          <div class="pos-label">{{ t('employees.monthly_payroll') }}</div>
          <strong>{{ currencySymbol() }} {{ monthlyPayrollEstimate() | number: '1.2-2' }}</strong>
          <span>{{ t('employees.monthly_payroll_sub') }}</span>
        </section>
        <section class="employee-summary-card">
          <div class="pos-label">{{ t('employees.open_advances') }}</div>
          <strong>{{ currencySymbol() }} {{ openAdvanceTotal() | number: '1.2-2' }}</strong>
          <span>{{ t('employees.open_advances_sub') }}</span>
        </section>
        <section class="employee-summary-card">
          <div class="pos-label">{{ t('employees.unpaid_expenses') }}</div>
          <strong>{{ currencySymbol() }} {{ unpaidExpenseTotal() | number: '1.2-2' }}</strong>
          <span>{{ t('employees.unpaid_expenses_sub') }}</span>
        </section>
      </div>

      <section class="pos-section employee-list-section">
        <div class="employee-toolbar">
          <div class="employee-search">
            <app-icon name="search" size="1.15rem" ariaHidden="true"></app-icon>
            <input [placeholder]="t('employees.search')" [(ngModel)]="query" />
          </div>
          <select class="pos-input" [(ngModel)]="statusFilter">
            <option value="ALL">{{ t('common.all') }}</option>
            <option value="ACTIVE">{{ t('common.active') }}</option>
            <option value="INACTIVE">{{ t('common.inactive') }}</option>
          </select>
        </div>

        <div class="employee-table-shell">
          <div class="employee-table-head">
            <div>{{ t('employees.table.employee') }}</div>
            <div>{{ t('employees.table.position') }}</div>
            <div>{{ t('employees.table.phone') }}</div>
            <div class="text-right">{{ t('employees.table.salary') }}</div>
            <div class="text-right">{{ t('employees.table.advance') }}</div>
            <div>{{ t('employees.table.status') }}</div>
            <div class="text-right">{{ t('employees.table.actions') }}</div>
          </div>
          @for (employee of filteredEmployees(); track trackEmployee($index, employee)) {
            <a
              class="employee-row"
              [routerLink]="['/employees', employee.id]"
              data-testid="employee-row"
            >
              <div>
                <strong>{{ employee.fullName }}</strong>
                <span>{{ employee.employeeCode || 'EMP-' + employee.id }}</span>
              </div>
              <div>{{ employee.position || '-' }}</div>
              <div>{{ employee.phone || '-' }}</div>
              <div class="text-right">
                {{ currencySymbol() }} {{ employee.baseSalary | number: '1.2-2' }}
              </div>
              <div class="text-right">
                {{ currencySymbol() }} {{ employee.openAdvanceBalance || 0 | number: '1.2-2' }}
              </div>
              <div>
                <span
                  class="pos-pill"
                  [ngClass]="employee.status === 'ACTIVE' ? 'pos-pill-success' : 'pos-pill-muted'"
                  >{{ employee.status }}</span
                >
              </div>
              <div class="employee-row-actions">
                <span class="employee-link">{{ t('common.view') }}</span>
              </div>
            </a>
          }
          @if (!filteredEmployees().length) {
            <div class="employee-empty">{{ t('employees.empty') }}</div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .employee-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .employee-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .employee-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.05rem 1.25rem;
      }
      .employee-actions {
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
      .employee-summary {
        overflow: hidden;
        border: 1px solid #d9e2ea;
        border-radius: 0.45rem;
        background: #fff;
      }
      .employee-summary-card {
        min-height: 7.8rem;
        padding: 1rem 1.15rem;
        border-right: 1px solid #e2e8f0;
        background: #fff;
      }
      .employee-summary-card:nth-child(1) {
        box-shadow: inset 0 -0.35rem 0 #2ca01c;
      }
      .employee-summary-card:nth-child(2) {
        box-shadow: inset 0 -0.35rem 0 #60a5fa;
      }
      .employee-summary-card:nth-child(3) {
        box-shadow: inset 0 -0.35rem 0 #fb923c;
      }
      .employee-summary-card:nth-child(4) {
        box-shadow: inset 0 -0.35rem 0 #94a3b8;
      }
      .employee-summary-card strong {
        display: block;
        margin-top: 0.25rem;
        font-size: 1.85rem;
        color: #1e293b;
      }
      .employee-summary-card span {
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 650;
      }
      .employee-toolbar {
        display: flex;
        gap: 0.75rem;
        flex-wrap: wrap;
        margin-bottom: 1rem;
      }
      .employee-search {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex: 1;
        min-width: 16rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.35rem;
        padding: 0 0.75rem;
        background: #fff;
      }
      .employee-search input {
        width: 100%;
        border: 0;
        outline: 0;
        min-height: 2.55rem;
      }
      .employee-table-shell {
        overflow-x: auto;
        border-top: 1px solid #d8dee3;
      }
      .employee-table-head,
      .employee-row {
        display: grid;
        grid-template-columns: 1.45fr 1fr 0.9fr 0.85fr 0.85fr 0.7fr 0.55fr;
        gap: 0.75rem;
        min-width: 1040px;
        align-items: center;
        padding: 0.72rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
      }
      .employee-table-head {
        color: #475569;
        font-size: 0.76rem;
        font-weight: 800;
        text-transform: uppercase;
      }
      .employee-row {
        width: 100%;
        background: #fff;
        text-align: left;
        color: inherit;
        text-decoration: none;
      }
      .employee-row:hover {
        background: #f5f8f6;
      }
      .employee-row strong {
        display: block;
        color: #172033;
      }
      .employee-row span {
        color: #64748b;
        font-size: 0.78rem;
      }
      .employee-row-actions {
        text-align: right;
      }
      .employee-link {
        color: #0f766e !important;
        font-weight: 850;
      }
      .employee-empty {
        display: grid;
        place-items: center;
        color: #64748b;
        min-height: 12rem;
        font-weight: 700;
      }
      @media (max-width: 640px) {
        .employee-header {
          display: grid;
        }
        .employee-actions .pos-secondary-button,
        .employee-actions .pos-button {
          flex: 1 1 calc(50% - 0.5rem);
          justify-content: center;
        }
        .employee-summary-card {
          border-right: 0;
          border-bottom: 1px solid #e2e8f0;
        }
      }
    `,
  ],
})
export class EmployeesPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  employees = signal<Employee[]>([]);
  query = '';
  statusFilter = 'ALL';

  activeEmployees = computed(() => this.employees().filter(e => e.status === 'ACTIVE'));
  monthlyPayrollEstimate = computed(() =>
    this.activeEmployees().reduce((sum, e) => sum + Number(e.baseSalary || 0), 0)
  );
  openAdvanceTotal = computed(() =>
    this.employees().reduce((sum, e) => sum + Number(e.openAdvanceBalance || 0), 0)
  );
  unpaidExpenseTotal = computed(() =>
    this.employees().reduce((sum, e) => sum + Number(e.unpaidExpenseTotal || 0), 0)
  );
  filteredEmployees = computed(() => {
    const q = this.query.trim().toLowerCase();
    return this.employees().filter(e => {
      const statusOk = this.statusFilter === 'ALL' || e.status === this.statusFilter;
      const text =
        `${e.fullName} ${e.employeeCode || ''} ${e.phone || ''} ${e.position || ''}`.toLowerCase();
      return statusOk && (!q || text.includes(q));
    });
  });

  constructor() {
    this.currency.load();
    this.load();
  }

  load() {
    this.api.get<Employee[]>('/api/employees').subscribe({
      next: rows => this.employees.set(rows || []),
      error: err => this.toast.error(err?.error?.message || this.t('employees.error_load')),
    });
  }

  trackEmployee(_: number, employee: Employee) {
    return employee.id;
  }
}
