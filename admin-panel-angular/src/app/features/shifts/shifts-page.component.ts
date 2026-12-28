import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, NgClass } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { ShiftSummaryModalComponent } from '../../pos/components/shift-summary-modal.component';
import { ManagerApprovalModalComponent } from '../../pos/components/manager-approval-modal.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ToastService } from '../../core/services/toast.service';
import { I18nService } from '../../core/services/i18n.service';

@Component({
  selector: 'app-shifts-page',
  imports: [
    FormsModule,
    DatePipe,
    NgClass,
    ShiftSummaryModalComponent,
    ManagerApprovalModalComponent,
    IconComponent,
  ],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Open Shift Section -->
      <div class="pos-section bg-gradient-to-br from-emerald-50/50 to-white/50">
        <div>
          <div class="pos-label">
            <app-icon name="schedule" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('shifts.label') }}
          </div>
          <div class="pos-heading">{{ t('shifts.heading') }}</div>
          <div class="pos-subtitle">{{ t('shifts.subtitle') }}</div>
        </div>

        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">{{ t('shifts.field_store') }}</label>
            <select class="pos-input" [(ngModel)]="selectedStoreId">
              <option [ngValue]="null">{{ t('shifts.field_store_placeholder') }}</option>
              @for (store of stores(); track store) {
                <option [ngValue]="store.id">{{ store.name }}</option>
              }
            </select>
          </div>
          <div class="flex-1">
            <label class="pos-label"
              >{{ t('shifts.field_opening_cash') }} ({{ currencySymbol() }})</label
            >
            <input class="pos-input" placeholder="0.00" type="number" [(ngModel)]="openCash" />
          </div>
          <button class="pos-button min-h-[48px]" (click)="openShift()">
            <app-icon name="play_circle" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('shifts.btn_open') }}
          </button>
        </div>
      </div>

      @if (closeBlockerPrecheck(); as blocker) {
        <div class="pos-section border-amber-200 bg-amber-50/70">
          <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div class="pos-label text-amber-700">
                <app-icon name="warning" size="1.25rem" ariaHidden="true"></app-icon>
                {{ t('shifts.close_blocked_label') }}
              </div>
              <div class="mt-1 text-2xl font-bold text-slate-950">
                {{ t('shifts.close_blocked_title') }}
                {{
                  closeBlockerShift()?.id
                    ? t('shifts.shift_id') + closeBlockerShift()?.id
                    : t('shifts.close_blocked_this_shift')
                }}
              </div>
              <p class="mt-2 max-w-4xl text-sm font-medium leading-6 text-slate-700">
                {{ t('shifts.close_blocked_help') }}
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="pos-secondary-button min-h-[42px]" (click)="openSalesActivity()">
                <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
                {{ t('shifts.close_blocked_sales_activity') }}
              </button>
              <button class="pos-secondary-button min-h-[42px]" (click)="openPosLayoutSettings()">
                <app-icon name="dashboard_customize" size="1rem" ariaHidden="true"></app-icon>
                {{ t('shifts.close_blocked_pos_layout') }}
              </button>
              <button
                class="pos-secondary-button min-h-[42px]"
                [disabled]="validatingClose()"
                (click)="refreshClosePrecheck()"
              >
                <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
                {{
                  validatingClose()
                    ? t('shifts.close_blocked_checking')
                    : t('shifts.close_blocked_recheck')
                }}
              </button>
              <button class="pos-secondary-button min-h-[42px]" (click)="clearCloseBlocker()">
                <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
                {{ t('shifts.close_blocked_dismiss') }}
              </button>
            </div>
          </div>
          <div class="mt-5 grid gap-3 md:grid-cols-3">
            <div class="rounded-lg border border-amber-200 bg-white px-4 py-3">
              <div class="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
                {{ t('shifts.close_blocked_must_resolve') }}
              </div>
              <div class="mt-1 text-2xl font-black text-slate-950">
                {{ blocker.inProgressCount || 0 }}
              </div>
            </div>
            <div class="rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div class="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                {{ t('shifts.close_blocked_held') }}
              </div>
              <div class="mt-1 text-2xl font-black text-slate-950">
                {{ blocker.openHeldCount || 0 }}
              </div>
            </div>
            <div class="rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div class="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                {{ t('shifts.close_blocked_credit') }}
              </div>
              <div class="mt-1 text-2xl font-black text-slate-950">
                {{ currencySymbol() }} {{ amount(blocker.outstandingCreditAmount) }}
              </div>
            </div>
          </div>
          <div class="mt-5 overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
            <div
              class="grid grid-cols-[1.2fr_1fr_0.8fr_0.8fr_1fr] items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-black uppercase tracking-[0.14em] text-slate-600"
            >
              <div>{{ t('shifts.close_blocked_ticket') }}</div>
              <div>{{ t('shifts.close_blocked_customer') }}</div>
              <div>{{ t('shifts.close_blocked_status') }}</div>
              <div class="text-right">{{ t('shifts.close_blocked_balance') }}</div>
              <div class="text-right">{{ t('shifts.close_blocked_action') }}</div>
            </div>
            @if (blockedTickets(blocker).length === 0) {
              <div class="px-4 py-5 text-sm font-semibold text-slate-500">
                {{ t('shifts.close_blocked_empty_details') }}
              </div>
            }
            @for (ticket of blockedTickets(blocker); track ticket) {
              <div
                class="grid grid-cols-[1.2fr_1fr_0.8fr_0.8fr_1fr] items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0"
              >
                <div>
                  <div class="font-black text-slate-950">
                    {{ ticket.saleNumber || 'Sale #' + ticket.saleId }}
                  </div>
                  <div class="text-xs font-semibold text-slate-500">
                    {{ ticket.createdAt | date: 'short' }}
                  </div>
                </div>
                <div class="truncate text-sm font-semibold text-slate-700">
                  {{ ticket.customerName || 'Walk-in' }}
                </div>
                <div>
                  <span
                    class="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-black uppercase tracking-[0.08em] text-amber-700"
                    >{{ ticket.status || 'OPEN' }}</span
                  >
                </div>
                <div class="text-right text-sm font-black text-slate-950">
                  {{ currencySymbol() }} {{ amount(ticket.balanceDue ?? ticket.total) }}
                </div>
                <div class="flex justify-end">
                  <button
                    class="pos-secondary-button min-h-[36px] px-3"
                    (click)="openTicket(ticket)"
                  >
                    <app-icon name="open_in_new" size="0.95rem" ariaHidden="true"></app-icon>
                    {{ t('shifts.close_blocked_open') }}
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Shift History Section -->
      <div class="pos-section">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">
              <app-icon name="history" size="1.25rem" ariaHidden="true"></app-icon>
              {{ t('shifts.history_label') }}
            </div>
            <div class="text-lg font-semibold text-slate-900">
              {{ t('shifts.history_subtitle') }}
            </div>
          </div>
          <div class="pos-tag bg-green-100 text-green-700 border-green-200">
            {{ shifts().length }} {{ t('shifts.records') }}
          </div>
        </div>

        @if (shifts().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">
              <app-icon name="schedule" size="5rem" ariaHidden="true"></app-icon>
            </div>
            <div class="mt-3 text-sm font-semibold text-slate-600">
              {{ t('shifts.empty_title') }}
            </div>
            <div class="text-xs text-slate-400">{{ t('shifts.empty_subtitle') }}</div>
          </div>
        }

        <div class="mt-4 space-y-2 max-h-96 overflow-y-auto">
          @for (s of shifts(); track s) {
            <div
              class="animate-scaleIn pos-list-item group hover:bg-green-50/50 hover:border-green-300"
            >
              <div class="flex-1">
                <div class="font-semibold text-slate-900">{{ t('shifts.shift_id') }}{{ s.id }}</div>
                <div class="text-xs text-slate-500">
                  {{ t('shifts.opened_at') }} {{ s.openedAt | date: 'short' }}
                </div>
                @if (s.closedAt) {
                  <div class="text-xs text-slate-400">
                    {{ t('shifts.closed_at') }} {{ s.closedAt | date: 'short' }}
                  </div>
                }
              </div>
              <div class="flex items-center gap-2">
                <div class="text-right">
                  <div class="text-xs text-slate-500">{{ t('shifts.col_status') }}</div>
                  <div
                    [ngClass]="{
                      'font-bold text-emerald-600': s.status === 'OPEN',
                      'font-bold text-slate-600': s.status === 'CLOSED',
                    }"
                    class="uppercase text-sm"
                  >
                    <app-icon
                      [name]="s.status === 'OPEN' ? 'check_circle' : 'cancel'"
                      size="1rem"
                      ariaHidden="true"
                    ></app-icon>
                    {{ s.status }}
                  </div>
                </div>
                @if (s.status === 'OPEN') {
                  <button
                    class="pos-secondary-button min-h-[40px] px-3 hover:bg-red-50"
                    (click)="startCloseShift(s)"
                  >
                    <app-icon name="stop_circle" size="1rem" ariaHidden="true"></app-icon>
                    {{ t('shifts.btn_close') }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>
    </div>
    <!-- Shift Summary Modal -->
    <pos-shift-summary-modal
      [open]="showSummaryModal"
      [shift]="selectedShift"
      [expectedCash]="expectedCash"
      [variance]="variance"
      [closingCash]="closingCash"
      [heldTickets]="closePrecheck?.openHeldCount || 0"
      [outstandingCredit]="closePrecheck?.outstandingCreditAmount || 0"
      (confirm)="handleSummaryConfirm($event)"
      (cancel)="resetModals()"
    ></pos-shift-summary-modal>

    <!-- Manager Approval Modal -->
    <pos-manager-approval-modal
      [open]="showApprovalModal"
      [title]="t('shifts.modal_manager_title')"
      [subtitle]="t('shifts.modal_manager_subtitle')"
      [confirmLabel]="t('shifts.modal_manager_confirm')"
      [noteLabel]="t('shifts.modal_manager_note_label')"
      [notePlaceholder]="t('shifts.modal_manager_note_placeholder')"
      [expectedCash]="expectedCash"
      [countedCash]="closingCash"
      [variance]="variance"
      (confirm)="handleManagerApproval($event)"
      (cancel)="resetModals()"
    ></pos-manager-approval-modal>
  `,
})
export class ShiftsPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private router = inject(Router);

  t = (key: string) => this.i18n.t(key);
  readonly currencySymbol = this.currency.symbol;
  shifts = signal<any[]>([]);
  stores = signal<any[]>([]);
  selectedStoreId: number | null = null;
  openCash = 50;

  // Modal state
  showSummaryModal = false;
  showApprovalModal = false;
  selectedShift: any = null;
  expectedCash = 0;
  closingCash: number | null = null;
  variance = 0;
  closePrecheck: any = null;
  closeBlockerShift = signal<any | null>(null);
  closeBlockerPrecheck = signal<any | null>(null);
  validatingClose = signal(false);

  constructor() {
    this.currency.load();
    this.load();
    this.loadStores();
  }

  load() {
    this.api.get<any>('/api/shifts').subscribe(res => this.shifts.set(res || []));
  }

  loadStores() {
    this.api.get<any[]>('/api/stores').subscribe({
      next: res => {
        this.stores.set(res || []);
        if (!this.selectedStoreId && (res || []).length === 1) {
          this.selectedStoreId = res![0].id;
        }
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load stores'),
    });
  }

  openShift() {
    if (this.openCash < 0) return;
    if (!this.selectedStoreId) {
      this.toast.error('Select a store before opening shift');
      return;
    }
    this.api
      .post('/api/shifts/open', { openingCash: this.openCash, storeId: this.selectedStoreId })
      .subscribe(() => {
        this.openCash = 50;
        this.load();
      });
  }

  startCloseShift(shift: any) {
    this.selectedShift = shift;
    this.expectedCash = this.computeExpectedCash(shift);
    this.closingCash = null;
    this.variance = 0;
    this.validatingClose.set(true);
    this.api.get<any>(`/api/shifts/${shift.id}/close-precheck`).subscribe({
      next: precheck => {
        this.validatingClose.set(false);
        this.closePrecheck = precheck;
        if (precheck?.inProgressCount > 0) {
          this.closeBlockerShift.set(shift);
          this.closeBlockerPrecheck.set(precheck);
          this.toast.error(
            `${precheck.inProgressCount} in-progress ticket${precheck.inProgressCount === 1 ? '' : 's'} must be completed, held, or voided before closing.`
          );
          this.showSummaryModal = false;
          this.showApprovalModal = false;
          return;
        }
        this.clearCloseBlocker();
        if (precheck?.openHeldCount > 0) {
          this.toast.warning(`${precheck.openHeldCount} held tickets remain open`);
        }
        if (Number(precheck?.outstandingCreditAmount || 0) > 0) {
          this.toast.warning('Outstanding credit exists for this shift');
        }
        this.showSummaryModal = true;
      },
      error: err => {
        this.validatingClose.set(false);
        this.toast.error(err.error?.message || 'Failed to validate shift close');
        this.resetModals();
      },
    });
  }

  handleSummaryConfirm(closingCash: number) {
    this.closingCash = closingCash;
    this.variance = (this.closingCash ?? 0) - this.expectedCash;
    // If variance exceeds threshold, require manager approval
    if (Math.abs(this.variance) > 10) {
      this.showSummaryModal = false;
      this.showApprovalModal = true;
    } else {
      this.submitCloseShift();
    }
  }

  handleManagerApproval({
    email,
    password,
    note,
  }: {
    email: string;
    password: string;
    note: string;
  }) {
    this.submitCloseShift({ email, password, note });
  }

  submitCloseShift(manager?: { email: string; password: string; note: string }) {
    const body: any = {
      closingCash: this.closingCash,
      forceClose: !!manager,
      overrideReason: manager?.note || undefined,
    };
    if (manager) {
      body.managerEmail = manager.email;
      body.managerPassword = manager.password;
    }
    this.api.post(`/api/shifts/${this.selectedShift.id}/close`, body).subscribe({
      next: () => {
        this.resetModals();
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to close shift'),
    });
  }

  resetModals() {
    this.showSummaryModal = false;
    this.showApprovalModal = false;
    this.selectedShift = null;
    this.closePrecheck = null;
    this.expectedCash = 0;
    this.closingCash = null;
    this.variance = 0;
  }

  clearCloseBlocker() {
    this.closeBlockerShift.set(null);
    this.closeBlockerPrecheck.set(null);
  }

  refreshClosePrecheck() {
    const shift = this.closeBlockerShift();
    if (!shift) return;
    this.startCloseShift(shift);
  }

  blockedTickets(precheck: any) {
    return precheck?.inProgressTickets || [];
  }

  openTicket(ticket: any) {
    const saleId = Number(ticket?.saleId || 0);
    if (!saleId) {
      this.openSalesActivity();
      return;
    }
    this.router.navigate(['/pos'], { queryParams: { saleId } });
  }

  openSalesActivity() {
    this.router.navigate(['/sales-invoices']);
  }

  openPosLayoutSettings() {
    const shiftId = this.closeBlockerShift()?.id || this.selectedShift?.id;
    this.router.navigate(['/settings/pos-layout'], {
      queryParams: shiftId ? { shiftId } : undefined,
    });
  }

  amount(value: any) {
    return Number(value || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  private computeExpectedCash(shift: any) {
    return (
      Number(shift?.openingCash || 0) +
      Number(shift?.cashSales || 0) +
      Number(shift?.cashRefunds || 0) +
      Number(shift?.manualCashEvents || 0)
    );
  }
}
