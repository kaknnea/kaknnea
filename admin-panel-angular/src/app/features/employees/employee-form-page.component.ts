import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';
import { Employee, today } from './employee-management.models';

interface EmployeeMasterDataOption {
  value: string;
  label: string;
  source?: string;
}

@Component({
  selector: 'app-employee-form-page',
  imports: [FormsModule, RouterLink, IconComponent, SearchSelectComponent],
  template: `
    <div class="pos-page employee-form-page animate-slideUp">
      <section class="pos-section employee-form-header">
        <div>
          <a class="employee-back-link" routerLink="/employees"
            ><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employees.back_to_list') }}</a
          >
          <div class="pos-label">
            <app-icon name="badge" size="1.1rem" ariaHidden="true"></app-icon>
            {{ t('employees.module') }}
          </div>
          <h1 class="pos-heading">{{ isEdit() ? t('employees.edit') : t('employees.add') }}</h1>
          <p class="pos-subtitle">{{ t('employees.form_subtitle') }}</p>
        </div>
      </section>

      <section class="pos-section employee-form-card">
        <div class="employee-form-grid">
          <label
            ><span>{{ t('employees.form.full_name') }}</span
            ><input class="pos-input" [(ngModel)]="form.fullName" data-testid="employee-full-name"
          /></label>
          <label
            ><span>{{ t('employees.form.code') }}</span
            ><input class="pos-input" [(ngModel)]="form.employeeCode"
          /></label>
          <label
            ><span>{{ t('employees.form.phone') }}</span
            ><input class="pos-input" [(ngModel)]="form.phone"
          /></label>
          <label
            ><span>{{ t('employees.form.email') }}</span
            ><input class="pos-input" [(ngModel)]="form.email"
          /></label>
          <label>
            <span>{{ t('employees.form.position') }}</span>
            <app-search-select
              class="employee-master-select"
              [(ngModel)]="form.position"
              [options]="positionOptions()"
              [placeholder]="t('employees.master.position_placeholder')"
              [searchPlaceholder]="t('employees.master.position_search')"
              [emptyMessage]="t('employees.master.position_empty')"
              [addNewLabel]="t('employees.master.add_position')"
              (addNew)="openMasterDataDrawer('position', $event)"
            >
            </app-search-select>
          </label>
          <label>
            <span>{{ t('employees.form.department') }}</span>
            <app-search-select
              class="employee-master-select"
              [(ngModel)]="form.department"
              [options]="departmentOptions()"
              [placeholder]="t('employees.master.department_placeholder')"
              [searchPlaceholder]="t('employees.master.department_search')"
              [emptyMessage]="t('employees.master.department_empty')"
              [addNewLabel]="t('employees.master.add_department')"
              (addNew)="openMasterDataDrawer('department', $event)"
            >
            </app-search-select>
          </label>
          <label
            ><span>{{ t('employees.form.hire_date') }}</span
            ><input class="pos-input" type="date" [(ngModel)]="form.hireDate"
          /></label>
          <label
            ><span>{{ t('employees.form.salary') }}</span
            ><input class="pos-input" type="number" min="0" [(ngModel)]="form.baseSalary"
          /></label>
          <label
            ><span>{{ t('employees.form.pay_type') }}</span
            ><select class="pos-input" [(ngModel)]="form.payType">
              <option>MONTHLY</option>
              <option>DAILY</option>
              <option>HOURLY</option>
            </select></label
          >
          <label
            ><span>{{ t('employees.form.status') }}</span
            ><select class="pos-input" [(ngModel)]="form.status">
              <option>ACTIVE</option>
              <option>INACTIVE</option>
            </select></label
          >
          <label class="employee-form-notes"
            ><span>{{ t('employees.form.notes') }}</span
            ><textarea class="pos-input" [(ngModel)]="form.notes"></textarea>
          </label>
        </div>
        @if (errorMessage()) {
          <div class="employee-form-error">{{ errorMessage() }}</div>
        }
        <div class="employee-form-actions">
          <a class="pos-secondary-button" routerLink="/employees">{{ t('common.cancel') }}</a>
          <button
            class="pos-button employee-primary"
            type="button"
            [disabled]="saving() || !form.fullName"
            (click)="save()"
            data-testid="employee-save"
          >
            {{ saving() ? t('common.saving') : t('common.save') }}
          </button>
        </div>
      </section>

      @if (masterDrawerOpen()) {
        <div class="employee-drawer-overlay" (click)="closeMasterDataDrawer()">
          <aside class="employee-drawer" (click)="$event.stopPropagation()">
            <div class="employee-drawer-head">
              <div>
                <div class="pos-label">{{ t('employees.master.master_data') }}</div>
                <h2>{{ masterDrawerTitle() }}</h2>
                <p>{{ masterDrawerHelp() }}</p>
              </div>
              <button
                type="button"
                class="employee-drawer-close"
                (click)="closeMasterDataDrawer()"
                [attr.aria-label]="t('common.cancel')"
              >
                ×
              </button>
            </div>
            <label class="employee-drawer-field">
              <span>{{ masterDrawerFieldLabel() }}</span>
              <input
                class="pos-input"
                [(ngModel)]="masterDrawerValue"
                [placeholder]="masterDrawerPlaceholder()"
                autocomplete="off"
                (keydown.enter)="submitMasterData()"
              />
            </label>
            @if (masterDrawerError()) {
              <div class="employee-form-error">{{ masterDrawerError() }}</div>
            }
            <div class="employee-drawer-actions">
              <button type="button" class="pos-secondary-button" (click)="closeMasterDataDrawer()">
                {{ t('common.cancel') }}
              </button>
              <button
                type="button"
                class="pos-button employee-primary"
                [disabled]="savingMasterData()"
                (click)="submitMasterData()"
              >
                {{ savingMasterData() ? t('common.saving') : t('employees.master.save') }}
              </button>
            </div>
          </aside>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .employee-form-page {
        width: min(100%, 1040px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .employee-form-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .employee-form-header {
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
      .employee-form-card {
        padding: 1.25rem;
      }
      .employee-form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
      }
      .employee-form-notes {
        grid-column: 1 / -1;
      }
      label span {
        display: block;
        margin-bottom: 0.25rem;
        color: #64748b;
        font-size: 0.78rem;
        font-weight: 750;
      }
      textarea.pos-input {
        min-height: 7rem;
      }
      .employee-master-select {
        display: block;
      }
      :host ::ng-deep .employee-master-select .search-select-trigger {
        min-height: 3rem;
        border-radius: 0.75rem;
        padding: 0.62rem 0.85rem !important;
      }
      :host ::ng-deep .employee-master-select .search-select-trigger-label {
        font-size: 0.95rem;
      }
      .employee-form-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-top: 1rem;
      }
      .employee-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .employee-form-error {
        margin-top: 0.8rem;
        border: 1px solid #fecaca;
        border-radius: 0.35rem;
        background: #fef2f2;
        color: #991b1b;
        padding: 0.65rem 0.75rem;
        font-weight: 750;
      }
      .employee-drawer-overlay {
        position: fixed;
        inset: var(--qb-topbar-height, 56px) 0 0 0;
        z-index: 1200;
        display: flex;
        justify-content: flex-end;
        background: rgba(15, 23, 42, 0.34);
      }
      .employee-drawer {
        width: min(28rem, 100%);
        height: 100%;
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding: 1.15rem;
        background: #ffffff;
        box-shadow: -18px 0 40px rgba(15, 23, 42, 0.22);
        animation: employeeDrawerIn 160ms ease-out;
      }
      .employee-drawer-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        border-bottom: 1px solid #d9e2ea;
        padding-bottom: 0.95rem;
      }
      .employee-drawer-head h2 {
        margin: 0.25rem 0 0;
        color: #111827;
        font-size: 1.45rem;
        font-weight: 900;
        line-height: 1.2;
      }
      .employee-drawer-head p {
        margin: 0.35rem 0 0;
        color: #64748b;
        font-size: 0.9rem;
        font-weight: 650;
        line-height: 1.45;
      }
      .employee-drawer-close {
        width: 2.35rem;
        height: 2.35rem;
        border: 1px solid #d9e2ea;
        border-radius: 999px;
        background: #fff;
        color: #334155;
        font-size: 1.4rem;
        line-height: 1;
        cursor: pointer;
      }
      .employee-drawer-field {
        display: block;
      }
      .employee-drawer-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
        margin-top: auto;
        border-top: 1px solid #d9e2ea;
        padding-top: 1rem;
      }
      @keyframes employeeDrawerIn {
        from {
          transform: translateX(1.5rem);
          opacity: 0.7;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
      @media (max-width: 680px) {
        .employee-form-grid {
          grid-template-columns: 1fr;
        }
        .employee-form-actions .pos-secondary-button,
        .employee-form-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
        .employee-drawer-overlay {
          inset: 0;
        }
        .employee-drawer-actions {
          flex-direction: column-reverse;
        }
      }
    `,
  ],
})
export class EmployeeFormPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  t = (key: string) => this.i18n.t(key);

  saving = signal(false);
  savingMasterData = signal(false);
  errorMessage = signal('');
  masterDrawerOpen = signal(false);
  masterDrawerType = signal<'position' | 'department'>('position');
  masterDrawerError = signal('');
  masterDrawerValue = '';
  positions = signal<EmployeeMasterDataOption[]>([]);
  departments = signal<EmployeeMasterDataOption[]>([]);
  positionOptions = computed<SearchSelectOption[]>(() =>
    this.toSelectOptions(this.positions(), this.form.position)
  );
  departmentOptions = computed<SearchSelectOption[]>(() =>
    this.toSelectOptions(this.departments(), this.form.department)
  );
  employeeId = this.route.snapshot.paramMap.get('id');
  isEdit = signal(!!this.employeeId);
  form: any = {
    fullName: '',
    employeeCode: '',
    phone: '',
    email: '',
    position: '',
    department: '',
    hireDate: today(),
    baseSalary: 0,
    payType: 'MONTHLY',
    status: 'ACTIVE',
    notes: '',
  };

  constructor() {
    this.loadMasterData();
    if (this.employeeId) {
      this.api.get<Employee>(`/api/employees/${this.employeeId}`).subscribe({
        next: employee => {
          this.form = { ...employee };
          this.ensureCurrentMasterOptions();
        },
        error: err => this.toast.error(err?.error?.message || this.t('employees.error_load')),
      });
    }
  }

  loadMasterData() {
    this.api.get<EmployeeMasterDataOption[]>('/api/employees/master-data/position').subscribe({
      next: rows => {
        this.positions.set(rows || []);
        this.ensureCurrentMasterOptions();
      },
      error: () => this.positions.set([]),
    });
    this.api.get<EmployeeMasterDataOption[]>('/api/employees/master-data/department').subscribe({
      next: rows => {
        this.departments.set(rows || []);
        this.ensureCurrentMasterOptions();
      },
      error: () => this.departments.set([]),
    });
  }

  openMasterDataDrawer(type: 'position' | 'department', rawValue = '') {
    this.masterDrawerType.set(type);
    this.masterDrawerValue = (rawValue || '').trim().replace(/\s+/g, ' ');
    this.masterDrawerError.set('');
    this.masterDrawerOpen.set(true);
  }

  closeMasterDataDrawer() {
    if (this.savingMasterData()) return;
    this.masterDrawerOpen.set(false);
    this.masterDrawerValue = '';
    this.masterDrawerError.set('');
  }

  submitMasterData() {
    const type = this.masterDrawerType();
    const entered = (this.masterDrawerValue || '').trim().replace(/\s+/g, ' ');
    this.masterDrawerValue = entered;
    this.masterDrawerError.set('');
    if (!entered) {
      this.masterDrawerError.set(this.t('employees.master.value_required'));
      return;
    }
    this.savingMasterData.set(true);
    this.api
      .post<EmployeeMasterDataOption>(`/api/employees/master-data/${type}`, { value: entered })
      .subscribe({
        next: option => {
          if (type === 'position') {
            this.positions.set(this.mergeMasterOption(this.positions(), option));
            this.form.position = option.value;
          } else {
            this.departments.set(this.mergeMasterOption(this.departments(), option));
            this.form.department = option.value;
          }
          this.savingMasterData.set(false);
          this.closeMasterDataDrawer();
          this.toast.success(
            type === 'position'
              ? this.t('employees.master.position_added')
              : this.t('employees.master.department_added')
          );
        },
        error: err => {
          const message = err?.error?.message || this.t('employees.master.error_save');
          this.savingMasterData.set(false);
          this.masterDrawerError.set(message);
          this.toast.error(message);
        },
      });
  }

  masterDrawerTitle() {
    return this.masterDrawerType() === 'position'
      ? this.t('employees.master.add_position')
      : this.t('employees.master.add_department');
  }

  masterDrawerHelp() {
    return this.masterDrawerType() === 'position'
      ? this.t('employees.master.position_help')
      : this.t('employees.master.department_help');
  }

  masterDrawerFieldLabel() {
    return this.masterDrawerType() === 'position'
      ? this.t('employees.form.position')
      : this.t('employees.form.department');
  }

  masterDrawerPlaceholder() {
    return this.masterDrawerType() === 'position'
      ? this.t('employees.master.position_placeholder')
      : this.t('employees.master.department_placeholder');
  }

  private toSelectOptions(
    options: EmployeeMasterDataOption[],
    currentValue: string
  ): SearchSelectOption[] {
    const byValue = new Map<string, SearchSelectOption>();
    for (const option of options) {
      const value = (option.value || option.label || '').trim();
      if (!value) continue;
      byValue.set(value.toLowerCase(), {
        value,
        label: option.label || value,
        meta: option.source === 'MASTER' ? this.t('employees.master.source_master') : null,
        searchText: value,
      });
    }
    const current = (currentValue || '').trim();
    if (current && !byValue.has(current.toLowerCase())) {
      byValue.set(current.toLowerCase(), {
        value: current,
        label: current,
        meta: this.t('employees.master.source_current'),
        searchText: current,
      });
    }
    return [...byValue.values()].sort((a, b) => String(a.label).localeCompare(String(b.label)));
  }

  private mergeMasterOption(
    options: EmployeeMasterDataOption[],
    option: EmployeeMasterDataOption
  ): EmployeeMasterDataOption[] {
    const next = options.filter(
      item => (item.value || '').toLowerCase() !== (option.value || '').toLowerCase()
    );
    next.push(option);
    return next.sort((a, b) => (a.label || a.value).localeCompare(b.label || b.value));
  }

  private ensureCurrentMasterOptions() {
    const position = (this.form.position || '').trim();
    if (
      position &&
      !this.positions().some(item => (item.value || '').toLowerCase() === position.toLowerCase())
    ) {
      this.positions.set(
        this.mergeMasterOption(this.positions(), {
          value: position,
          label: position,
          source: 'CURRENT',
        })
      );
    }
    const department = (this.form.department || '').trim();
    if (
      department &&
      !this.departments().some(
        item => (item.value || '').toLowerCase() === department.toLowerCase()
      )
    ) {
      this.departments.set(
        this.mergeMasterOption(this.departments(), {
          value: department,
          label: department,
          source: 'CURRENT',
        })
      );
    }
  }

  save() {
    this.errorMessage.set('');
    if (!this.form.fullName?.trim()) {
      this.errorMessage.set(this.t('employees.name_required'));
      return;
    }
    this.saving.set(true);
    const request = { ...this.form, baseSalary: Number(this.form.baseSalary || 0) };
    const op = this.employeeId
      ? this.api.put<Employee>(`/api/employees/${this.employeeId}`, request)
      : this.api.post<Employee>('/api/employees', request);
    op.subscribe({
      next: employee => {
        this.saving.set(false);
        this.router.navigate(['/employees', employee.id]);
      },
      error: err => {
        const message = err?.error?.message || this.t('employees.error_save');
        this.saving.set(false);
        this.errorMessage.set(message);
        this.toast.error(message);
      },
    });
  }
}
