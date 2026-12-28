import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PayrollLine, PayrollRun } from './payroll-management.models';

@Component({
  selector: 'app-payroll-detail-page',
  imports: [CommonModule, FormsModule, RouterLink, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page payroll-detail-page animate-slideUp">
      @if (run(); as selectedRun) {
        <section class="pos-section payroll-detail-header">
          <div>
            <a class="payroll-back-link" routerLink="/payroll"
              ><app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
              {{ t('payroll.back_to_list') }}</a
            >
            <div class="pos-label">{{ t('payroll.run') }} #{{ selectedRun.id }}</div>
            <h1 class="pos-heading">{{ selectedRun.periodStart }} - {{ selectedRun.periodEnd }}</h1>
            <p class="pos-subtitle">{{ t('payroll.pay_date') }} {{ selectedRun.payDate }}</p>
          </div>
          <div class="payroll-detail-actions">
            <span
              class="pos-pill"
              [ngClass]="
                selectedRun.status === 'PAID'
                  ? 'pos-pill-success'
                  : selectedRun.status === 'APPROVED'
                    ? 'pos-pill-warning'
                    : 'pos-pill-muted'
              "
              data-testid="payroll-selected-status"
              >{{ selectedRun.status }}</span
            >
            @if (selectedRun.status === 'DRAFT') {
              <button
                class="pos-secondary-button"
                type="button"
                (click)="generateLines()"
                [disabled]="saving()"
                data-testid="payroll-generate"
              >
                {{ t('payroll.generate') }}
              </button>
            }
            @if (selectedRun.status === 'DRAFT') {
              <button
                class="pos-secondary-button"
                type="button"
                (click)="confirmApprove()"
                [disabled]="saving() || !selectedRun.lines?.length"
                data-testid="payroll-approve"
              >
                {{ t('payroll.approve') }}
              </button>
            }
            @if (selectedRun.status === 'APPROVED') {
              <button
                class="pos-button payroll-primary"
                type="button"
                (click)="confirmMarkPaid()"
                [disabled]="saving() || !selectedRun.lines?.length"
                data-testid="payroll-mark-paid"
              >
                {{ t('payroll.mark_paid') }}
              </button>
            }
            @if (selectedRun.status === 'DRAFT') {
              <button
                class="pos-button pos-button-danger"
                type="button"
                (click)="confirmDelete()"
                [disabled]="saving()"
                data-testid="payroll-delete"
              >
                {{ t('common.delete') }}
              </button>
            }
          </div>
        </section>
      }

      @if (loading()) {
        <div class="payroll-loading pos-section">{{ t('common.loading') }}</div>
      }

      @if (run(); as selectedRun) {
        <div class="payroll-detail-summary">
          <section>
            <span>{{ t('payroll.total_gross') }}</span
            ><strong
              >{{ currencySymbol() }} {{ selectedRun.totalGross || 0 | number: '1.2-2' }}</strong
            >
          </section>
          <section>
            <span>{{ t('payroll.total_deductions') }}</span
            ><strong
              >{{ currencySymbol() }}
              {{ selectedRun.totalDeductions || 0 | number: '1.2-2' }}</strong
            >
          </section>
          <section>
            <span>{{ t('payroll.total_net') }}</span
            ><strong
              >{{ currencySymbol() }} {{ selectedRun.totalNet || 0 | number: '1.2-2' }}</strong
            >
          </section>
        </div>
        <section class="pos-section payroll-line-table">
          <div class="payroll-formula-note">
            <app-icon name="info" size="1rem" ariaHidden="true"></app-icon>
            <span>{{ t('payroll.formula_note') }}</span>
          </div>
          <div class="payroll-line-head">
            <div>{{ t('payroll.employee') }}</div>
            <div class="text-right">
              <span>{{ t('payroll.base') }}</span
              ><small>{{ t('payroll.base_hint') }}</small>
            </div>
            <div class="text-right">
              <span>{{ t('payroll.bonus') }}</span
              ><small>{{ t('payroll.bonus_hint') }}</small>
            </div>
            <div class="text-right">
              <span>{{ t('payroll.deductions') }}</span
              ><small>{{ t('payroll.deductions_hint') }}</small>
            </div>
            <div class="text-right">
              <span>{{ t('payroll.advance') }}</span
              ><small>{{ t('payroll.advance_hint') }}</small>
            </div>
            <div class="text-right">
              <span>{{ t('payroll.net') }}</span
              ><small>{{ t('payroll.net_hint') }}</small>
            </div>
          </div>
          @for (line of selectedRun.lines; track trackLine($index, line)) {
            <div class="payroll-line-row" data-testid="payroll-line-row">
              <div>{{ line.employeeName }}</div>
              <div>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  [disabled]="selectedRun.status !== 'DRAFT' || saving()"
                  [(ngModel)]="line.basePay"
                  data-testid="payroll-line-base"
                />
              </div>
              <div>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  [disabled]="selectedRun.status !== 'DRAFT' || saving()"
                  [(ngModel)]="line.bonus"
                  data-testid="payroll-line-bonus"
                />
              </div>
              <div>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  [disabled]="selectedRun.status !== 'DRAFT' || saving()"
                  [(ngModel)]="line.deductions"
                  data-testid="payroll-line-deductions"
                />
              </div>
              <div>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  [disabled]="selectedRun.status !== 'DRAFT' || saving()"
                  [(ngModel)]="line.advanceDeduction"
                  data-testid="payroll-line-advance"
                />
              </div>
              <div class="text-right">
                <strong>{{ currencySymbol() }} {{ lineDraftNet(line) | number: '1.2-2' }}</strong>
                @if (selectedRun.status === 'DRAFT') {
                  <button
                    class="mini-save"
                    type="button"
                    [disabled]="saving()"
                    (click)="saveLine(line)"
                    data-testid="payroll-line-save"
                  >
                    {{ t('common.save') }}
                  </button>
                }
              </div>
            </div>
          }
          @if (selectedRun.lines?.length) {
            <div class="payroll-line-footer" data-testid="payroll-line-totals">
              <div>{{ t('common.total') }}</div>
              <div class="text-right">
                {{ currencySymbol() }}
                {{ lineTotal(selectedRun.lines, 'basePay') | number: '1.2-2' }}
              </div>
              <div class="text-right">
                {{ currencySymbol() }} {{ lineTotal(selectedRun.lines, 'bonus') | number: '1.2-2' }}
              </div>
              <div class="text-right">
                {{ currencySymbol() }}
                {{ lineTotal(selectedRun.lines, 'deductions') | number: '1.2-2' }}
              </div>
              <div class="text-right">
                {{ currencySymbol() }}
                {{ lineTotal(selectedRun.lines, 'advanceDeduction') | number: '1.2-2' }}
              </div>
              <div class="text-right">
                <strong
                  >{{ currencySymbol() }}
                  {{ netTotal(selectedRun.lines) | number: '1.2-2' }}</strong
                >
              </div>
            </div>
          }
          @if (!selectedRun.lines?.length) {
            <div class="payroll-empty">{{ t('payroll.no_lines') }}</div>
          }
        </section>
      }
    </div>
  `,
  styles: [
    `
      .payroll-detail-page {
        width: min(100%, 1360px);
        margin: 0 auto;
        gap: 0.9rem;
      }
      .payroll-detail-page .pos-section {
        border-radius: 0.45rem;
        border-color: #d9e2ea;
        box-shadow: none;
      }
      .payroll-detail-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        padding: 1.05rem 1.25rem;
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
      .payroll-detail-actions {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .payroll-primary {
        background: #2ca01c;
        border-color: #2ca01c;
        box-shadow: none;
      }
      .payroll-detail-summary {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.75rem;
      }
      .payroll-detail-summary section {
        border: 1px solid #e2e8f0;
        border-radius: 0.35rem;
        padding: 0.85rem;
        background: #fff;
      }
      .payroll-detail-summary span {
        display: block;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 800;
        text-transform: uppercase;
      }
      .payroll-detail-summary strong {
        display: block;
        margin-top: 0.2rem;
        color: #1e293b;
        font-size: 1rem;
      }
      .payroll-line-table {
        overflow-x: auto;
      }
      .payroll-line-head,
      .payroll-line-row,
      .payroll-line-footer {
        display: grid;
        grid-template-columns: minmax(12rem, 1.35fr) repeat(4, minmax(6rem, 0.85fr)) minmax(
            6.5rem,
            0.9fr
          );
        gap: 0.55rem;
        align-items: center;
        min-width: 840px;
        padding: 0.65rem 0.5rem;
        border-bottom: 1px solid #d8dee3;
      }
      .payroll-formula-note {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        margin-bottom: 0.65rem;
        border: 1px solid #bfdbfe;
        border-radius: 0.35rem;
        background: #eff6ff;
        color: #1e3a8a;
        padding: 0.55rem 0.7rem;
        font-size: 0.82rem;
        font-weight: 750;
      }
      .payroll-line-head {
        color: #475569;
        font-size: 0.76rem;
        font-weight: 850;
        text-transform: uppercase;
      }
      .payroll-line-head span,
      .payroll-line-head small {
        display: block;
      }
      .payroll-line-head small {
        margin-top: 0.1rem;
        color: #64748b;
        font-size: 0.64rem;
        font-weight: 700;
        text-transform: none;
      }
      .payroll-line-row .pos-input {
        min-height: 2.1rem;
        padding: 0.25rem 0.45rem;
        text-align: right;
      }
      .payroll-line-row .pos-input:disabled {
        opacity: 1;
        color: #0f172a;
        background: #f8fafc;
      }
      .payroll-line-footer {
        position: sticky;
        bottom: 0;
        z-index: 1;
        border-top: 2px solid #cbd5e1;
        border-bottom: 0;
        background: #f8fafc;
        color: #0f172a;
        font-weight: 850;
      }
      .mini-save {
        display: block;
        margin-left: auto;
        border: 0;
        background: transparent;
        color: #0f766e;
        font-weight: 850;
      }
      .payroll-empty,
      .payroll-loading {
        display: grid;
        place-items: center;
        min-height: 10rem;
        color: #64748b;
        font-weight: 800;
      }
      @media (max-width: 760px) {
        .payroll-detail-header {
          display: grid;
        }
        .payroll-detail-actions .pos-secondary-button,
        .payroll-detail-actions .pos-button {
          flex: 1 1 100%;
          justify-content: center;
        }
        .payroll-detail-summary {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class PayrollDetailPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;
  t = (key: string) => this.i18n.t(key);

  run = signal<PayrollRun | null>(null);
  loading = signal(true);
  saving = signal(false);

  constructor() {
    this.currency.load();
    this.load();
  }

  load() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.loading.set(true);
    this.api.get<PayrollRun>(`/api/payroll-runs/${id}`).subscribe({
      next: row => {
        this.run.set(row);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(err?.error?.message || this.t('payroll.error_load'));
      },
    });
  }

  generateLines() {
    const run = this.run();
    if (!run) return;
    this.saving.set(true);
    this.api.post<PayrollRun>(`/api/payroll-runs/${run.id}/generate-lines`, {}).subscribe({
      next: updated => this.replaceRun(updated),
      error: err => this.failSave(err),
    });
  }

  saveLine(line: PayrollLine) {
    const run = this.run();
    if (!run) return;
    this.saving.set(true);
    this.api
      .put<PayrollRun>(`/api/payroll-runs/${run.id}/lines/${line.id}`, {
        basePay: Number(line.basePay || 0),
        bonus: Number(line.bonus || 0),
        deductions: Number(line.deductions || 0),
        advanceDeduction: Number(line.advanceDeduction || 0),
        note: line.note,
      })
      .subscribe({
        next: updated => this.replaceRun(updated),
        error: err => this.failSave(err),
      });
  }

  confirmApprove() {
    const run = this.run();
    if (!run) return;
    if (
      !confirm(
        `Approve payroll #${run.id} for ${this.formatMoney(run.totalNet)}? Lines can no longer be edited after approval.`
      )
    )
      return;
    this.approveRun();
  }

  confirmMarkPaid() {
    const run = this.run();
    if (!run) return;
    if (
      !confirm(
        `Mark payroll #${run.id} as PAID for ${this.formatMoney(run.totalNet)}? This action cannot be undone.`
      )
    )
      return;
    this.markPaid();
  }

  confirmDelete() {
    const run = this.run();
    if (!run) return;
    if (!confirm(`Delete draft payroll #${run.id}? This will remove all generated lines.`)) return;
    this.deleteRun();
  }

  approveRun() {
    const run = this.run();
    if (!run) return;
    this.saving.set(true);
    this.api.post<PayrollRun>(`/api/payroll-runs/${run.id}/approve`, {}).subscribe({
      next: updated => {
        this.replaceRun(updated);
        this.toast.success(`Payroll #${run.id} approved`);
      },
      error: err => this.failSave(err),
    });
  }

  markPaid() {
    const run = this.run();
    if (!run) return;
    this.saving.set(true);
    this.api.post<PayrollRun>(`/api/payroll-runs/${run.id}/mark-paid`, {}).subscribe({
      next: updated => {
        this.replaceRun(updated);
        this.toast.success(`Payroll #${run.id} marked as paid`);
      },
      error: err => this.failSave(err),
    });
  }

  deleteRun() {
    const run = this.run();
    if (!run) return;
    this.saving.set(true);
    this.api.delete(`/api/payroll-runs/${run.id}`).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(`Payroll #${run.id} deleted`);
        this.router.navigate(['/payroll']);
      },
      error: err => this.failSave(err),
    });
  }

  private replaceRun(updated: PayrollRun) {
    this.run.set(updated);
    this.saving.set(false);
  }

  private failSave(err: any) {
    this.saving.set(false);
    this.toast.error(err?.error?.message || this.t('payroll.error_save'));
  }

  formatMoney(value: number | undefined | null) {
    return (value ?? 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  lineDraftNet(line: PayrollLine) {
    return (
      Number(line.basePay || 0) +
      Number(line.bonus || 0) -
      Number(line.deductions || 0) -
      Number(line.advanceDeduction || 0)
    );
  }

  lineTotal(
    lines: PayrollLine[] = [],
    field: keyof Pick<PayrollLine, 'basePay' | 'bonus' | 'deductions' | 'advanceDeduction'>
  ) {
    return lines.reduce((sum, line) => sum + Number(line[field] || 0), 0);
  }

  netTotal(lines: PayrollLine[] = []) {
    return lines.reduce((sum, line) => sum + this.lineDraftNet(line), 0);
  }

  trackLine(_: number, line: PayrollLine) {
    return line.id;
  }
}
