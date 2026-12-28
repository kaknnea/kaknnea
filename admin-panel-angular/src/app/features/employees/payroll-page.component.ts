import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PayrollRun } from './payroll-management.models';

@Component({
  selector: 'app-payroll-page',
  imports: [CommonModule, RouterLink, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page payroll-page animate-slideUp">
      <section class="pos-section payroll-header">
        <div>
          <div class="pos-label">
            <app-icon name="payments" size="1.1rem" ariaHidden="true"></app-icon>
            {{ t('payroll.module') }}
          </div>
          <h1 class="pos-heading">{{ t('payroll.title') }}</h1>
          <p class="pos-subtitle">{{ t('payroll.subtitle') }}</p>
        </div>
        <div class="payroll-actions">
          <a class="pos-secondary-button" routerLink="/employees"
            ><app-icon name="badge" size="1rem" ariaHidden="true"></app-icon>
            {{ t('employees.title') }}</a
          >
          <button
            class="pos-secondary-button"
            type="button"
            (click)="load()"
            [disabled]="loading()"
            data-testid="payroll-refresh"
          >
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
          </button>
          <a
            class="pos-button payroll-primary"
            routerLink="/payroll/new"
            data-testid="payroll-new-run"
            ><app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
            {{ t('payroll.new_run') }}</a
          >
        </div>
      </section>

      <div class="payroll-summary grid gap-0 sm:grid-cols-3">
        <section>
          <div class="pos-label">{{ t('payroll.runs') }}</div>
          <strong>{{ runs().length }}</strong
          ><span>{{ t('payroll.runs_sub') }}</span>
        </section>
        <section>
          <div class="pos-label">{{ t('payroll.total_net') }}</div>
          <strong>{{ currencySymbol() }} {{ totalNet() | number: '1.2-2' }}</strong
          ><span>{{ t('payroll.total_net_sub') }}</span>
        </section>
        <section>
          <div class="pos-label">{{ t('payroll.draft') }}</div>
          <strong>{{ draftCount() }}</strong
          ><span>{{ t('payroll.draft_sub') }}</span>
        </section>
      </div>

      <section class="pos-section payroll-list-section">
        @if (loading()) {
          <div class="payroll-state payroll-state-inline">{{ t('common.loading') }}</div>
        }
        @if (errorMessage()) {
          <div class="payroll-state payroll-error">{{ errorMessage() }}</div>
        }
        <div class="payroll-table-shell">
          <div class="payroll-table-head">
            <div>{{ t('payroll.run') }}</div>
            <div>{{ t('payroll.pay_date') }}</div>
            <div>{{ t('employees.table.status') }}</div>
            <div class="text-right">{{ t('payroll.total_gross') }}</div>
            <div class="text-right">{{ t('payroll.total_deductions') }}</div>
            <div class="text-right">{{ t('payroll.total_net') }}</div>
            <div class="text-right">{{ t('employees.table.actions') }}</div>
          </div>
          @for (run of runs(); track trackRun($index, run)) {
            <a
              class="payroll-row"
              [routerLink]="['/payroll', run.id]"
              data-testid="payroll-run-row"
            >
              <div>
                <strong>#{{ run.id }} {{ run.periodStart }} - {{ run.periodEnd }}</strong
                ><span>{{ run.lines?.length || 0 }} {{ t('payroll.lines') }}</span>
              </div>
              <div>{{ run.payDate }}</div>
              <div>
                <span class="payroll-status" [ngClass]="statusClass(run.status)">{{
                  run.status
                }}</span>
              </div>
              <div class="text-right">
                {{ currencySymbol() }} {{ run.totalGross | number: '1.2-2' }}
              </div>
              <div class="text-right">
                {{ currencySymbol() }} {{ run.totalDeductions | number: '1.2-2' }}
              </div>
              <div class="text-right">
                <strong>{{ currencySymbol() }} {{ run.totalNet | number: '1.2-2' }}</strong>
              </div>
              <div class="payroll-row-actions">
                <span>{{ t('common.view') }}</span>
              </div>
            </a>
          }
          @if (!loading() && !runs().length) {
            <div class="payroll-empty payroll-empty-card">
              <app-icon name="payments" size="2rem" ariaHidden="true"></app-icon>
              <strong>{{ t('payroll.empty') }}</strong>
              <a class="pos-button payroll-primary" routerLink="/payroll/new">{{
                t('payroll.new_run')
              }}</a>
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .payroll-page {
        width: min(100%, 1720px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .payroll-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .payroll-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        padding: 1.05rem 1.25rem;
      }
      .payroll-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .payroll-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .payroll-summary {
        overflow: hidden;
        border: 1px solid #d9e2ea;
        border-radius: 0.45rem;
        background: #fff;
      }
      .payroll-summary section {
        min-height: 7.6rem;
        padding: 1rem 1.15rem;
        border-right: 1px solid #e2e8f0;
        background: #fff;
      }
      .payroll-summary section:nth-child(1) {
        box-shadow: inset 0 -0.35rem 0 #60a5fa;
      }
      .payroll-summary section:nth-child(2) {
        box-shadow: inset 0 -0.35rem 0 #2ca01c;
      }
      .payroll-summary section:nth-child(3) {
        box-shadow: inset 0 -0.35rem 0 #fb923c;
      }
      .payroll-summary strong {
        display: block;
        margin-top: 0.25rem;
        color: #1e293b;
        font-size: 1.85rem;
      }
      .payroll-summary span {
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 650;
      }
      .payroll-table-shell {
        overflow-x: auto;
        border-top: 1px solid #d8dee3;
      }
      .payroll-table-head,
      .payroll-row {
        display: grid;
        grid-template-columns: 1.55fr 0.75fr 0.65fr 0.85fr 0.95fr 0.85fr 0.5fr;
        gap: 0.75rem;
        min-width: 1040px;
        align-items: center;
        padding: 0.78rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
      }
      .payroll-table-head {
        color: #475569;
        font-size: 0.76rem;
        font-weight: 850;
        text-transform: uppercase;
      }
      .payroll-row {
        color: inherit;
        text-decoration: none;
        background: #fff;
      }
      .payroll-row:hover {
        background: #f5f8f6;
      }
      .payroll-row strong {
        color: #0f172a;
      }
      .payroll-row span {
        display: block;
        margin-top: 0.15rem;
        color: #64748b;
        font-size: 0.8rem;
      }
      .payroll-status {
        display: inline-block !important;
        margin: 0;
        border-radius: 999px;
        padding: 0.22rem 0.55rem;
        font-size: 0.72rem !important;
        font-weight: 850;
        color: #475569 !important;
        background: #f1f5f9;
      }
      .payroll-status.status-approved {
        color: #8a4b00 !important;
        background: #fff7ed;
      }
      .payroll-status.status-paid {
        color: #176b0b !important;
        background: #ecfdf5;
      }
      .payroll-row-actions {
        text-align: right;
      }
      .payroll-row-actions span {
        color: #0f766e !important;
        font-weight: 850;
      }
      .payroll-empty {
        display: grid;
        place-items: center;
        min-height: 10rem;
        color: #64748b;
        font-weight: 700;
      }
      .payroll-empty-card {
        align-content: center;
        gap: 0.65rem;
        border: 1px dashed #cbd5e1;
        border-radius: 0.45rem;
        background: #f8fafc;
        padding: 1rem;
        text-align: center;
      }
      .payroll-state {
        border-radius: 0.35rem;
        padding: 0.65rem 0.75rem;
        margin-bottom: 0.55rem;
        font-weight: 750;
      }
      .payroll-state-inline {
        color: #475569;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .payroll-error {
        color: #991b1b;
        background: #fef2f2;
        border: 1px solid #fecaca;
      }
      @media (max-width: 640px) {
        .payroll-header {
          display: grid;
        }
        .payroll-actions .pos-secondary-button,
        .payroll-actions .pos-button {
          flex: 1 1 calc(50% - 0.5rem);
          justify-content: center;
        }
        .payroll-summary section {
          border-right: 0;
          border-bottom: 1px solid #e2e8f0;
        }
      }
    `,
  ],
})
export class PayrollPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  runs = signal<PayrollRun[]>([]);
  loading = signal(false);
  errorMessage = signal('');
  totalNet = computed(() => this.runs().reduce((sum, run) => sum + Number(run.totalNet || 0), 0));
  draftCount = computed(() => this.runs().filter(run => run.status === 'DRAFT').length);

  constructor() {
    this.currency.load();
    this.load();
  }

  load() {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api.get<PayrollRun[]>('/api/payroll-runs').subscribe({
      next: rows => {
        this.runs.set(rows || []);
        this.loading.set(false);
      },
      error: err => {
        const message = err?.error?.message || this.t('payroll.error_load');
        this.errorMessage.set(message);
        this.loading.set(false);
        this.toast.error(message);
      },
    });
  }

  statusClass(status: string) {
    return { 'status-approved': status === 'APPROVED', 'status-paid': status === 'PAID' };
  }

  trackRun(_: number, run: PayrollRun) {
    return run.id;
  }
}
