import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PayrollRun, today } from './payroll-management.models';

@Component({
  selector: 'app-payroll-form-page',
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page payroll-form-page animate-slideUp">
      <section class="pos-section payroll-form-header">
        <a class="payroll-back-link" routerLink="/payroll"
          ><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
          {{ t('payroll.back_to_list') }}</a
        >
        <div class="pos-label">
          <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
          {{ t('payroll.module') }}
        </div>
        <h1 class="pos-heading">{{ t('payroll.new_run') }}</h1>
        <p class="pos-subtitle">{{ t('payroll.form_subtitle') }}</p>
      </section>

      <section class="pos-section payroll-form-card">
        <div class="payroll-form-grid">
          <label
            ><span>{{ t('payroll.period_start') }}</span
            ><input
              class="pos-input"
              type="date"
              [(ngModel)]="form.periodStart"
              data-testid="payroll-period-start"
          /></label>
          <label
            ><span>{{ t('payroll.period_end') }}</span
            ><input
              class="pos-input"
              type="date"
              [(ngModel)]="form.periodEnd"
              data-testid="payroll-period-end"
          /></label>
          <label
            ><span>{{ t('payroll.pay_date') }}</span
            ><input
              class="pos-input"
              type="date"
              [(ngModel)]="form.payDate"
              data-testid="payroll-pay-date"
          /></label>
          <label class="payroll-form-note"
            ><span>{{ t('common.note') }}</span
            ><textarea class="pos-input" [(ngModel)]="form.note"></textarea>
          </label>
        </div>
        @if (formError()) {
          <div class="payroll-error">{{ formError() }}</div>
        }
        <div class="payroll-form-actions">
          <a class="pos-secondary-button" routerLink="/payroll">{{ t('common.cancel') }}</a>
          <button
            class="pos-button payroll-primary"
            type="button"
            (click)="saveRun()"
            [disabled]="saving() || !form.periodStart || !form.periodEnd || !form.payDate"
            data-testid="payroll-save-run"
          >
            {{ saving() ? t('common.saving') : t('common.save') }}
          </button>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .payroll-form-page {
        width: min(100%, 900px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .payroll-form-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .payroll-form-header,
      .payroll-form-card {
        padding: 1.25rem;
      }
      .payroll-back-link {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        margin-bottom: 0.65rem;
        color: #0f766e;
        font-weight: 850;
        text-decoration: none;
      }
      .payroll-form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
      }
      .payroll-form-note {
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
      .payroll-form-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-top: 1rem;
      }
      .payroll-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .payroll-error {
        margin-top: 0.8rem;
        border: 1px solid #fecaca;
        border-radius: 0.35rem;
        background: #fef2f2;
        color: #991b1b;
        padding: 0.65rem 0.75rem;
        font-weight: 750;
      }
      @media (max-width: 680px) {
        .payroll-form-grid {
          grid-template-columns: 1fr;
        }
        .payroll-form-actions .pos-secondary-button,
        .payroll-form-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
      }
    `,
  ],
})
export class PayrollFormPageComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  t = (key: string) => this.i18n.t(key);

  saving = signal(false);
  formError = signal('');
  form = {
    periodStart: today().slice(0, 8) + '01',
    periodEnd: today(),
    payDate: today(),
    note: '',
  };

  saveRun() {
    this.formError.set('');
    if (this.form.periodEnd < this.form.periodStart) {
      this.formError.set(this.t('payroll.invalid_period'));
      return;
    }
    this.saving.set(true);
    this.api.post<PayrollRun>('/api/payroll-runs', this.form).subscribe({
      next: run => {
        this.saving.set(false);
        this.router.navigate(['/payroll', run.id]);
      },
      error: err => {
        const message = err?.error?.message || this.t('payroll.error_save');
        this.saving.set(false);
        this.formError.set(message);
        this.toast.error(message);
      },
    });
  }
}
