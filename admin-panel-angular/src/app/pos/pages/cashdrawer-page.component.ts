import { Component, inject, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ManagerApprovalModalComponent } from '../components/manager-approval-modal.component';
import { ShiftSummaryModalComponent } from '../components/shift-summary-modal.component';
import { ShiftService } from '../services/shift.service';

@Component({
  selector: 'app-cashdrawer-page',
  imports: [FormsModule, ManagerApprovalModalComponent, ShiftSummaryModalComponent],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-heading">Cashdrawer</div>
        <div class="pos-subtitle">Shift cash summary</div>
      </div>

      @if (shiftService.currentShift(); as shift) {
        <div class="pos-panel">
          <div class="flex items-center justify-between mb-3">
            <div class="font-bold text-lg">Current Shift #{{ shift.id }}</div>
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700">
              {{ shift.status }}
            </span>
          </div>
          <div class="space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="text-slate-600">Opening Cash:</span>
              <span class="font-bold">៛{{ shift.openingCash?.toLocaleString() || 0 }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-600">Sales Total:</span>
              <span class="font-bold">៛{{ shift.salesTotal?.toLocaleString() || 0 }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-600">Transactions:</span>
              <span class="font-bold">{{ shift.salesCount || 0 }}</span>
            </div>
          </div>
          @if (shift.status === 'OPEN') {
            <button class="pos-button w-full mt-4" (click)="openCloseModal(shift)">
              Close Shift
            </button>
          }
        </div>
      }

      <div class="pos-panel">
        <div class="pos-label mb-3">Shift History</div>
        @if (shifts().length) {
          <div class="space-y-3">
            @for (s of shifts(); track s) {
              <div class="pos-list-item">
                <div class="flex-1">
                  <div class="flex items-center gap-2">
                    <div class="font-semibold text-slate-900">Shift #{{ s.id }}</div>
                    <span
                      class="px-2 py-0.5 rounded text-xs font-bold"
                      [class.bg-green-100]="s.status === 'CLOSED'"
                      [class.text-green-700]="s.status === 'CLOSED'"
                      [class.bg-yellow-100]="s.status === 'PENDING_APPROVAL'"
                      [class.text-yellow-700]="s.status === 'PENDING_APPROVAL'"
                      [class.bg-blue-100]="s.status === 'OPEN'"
                      [class.text-blue-700]="s.status === 'OPEN'"
                    >
                      {{ s.status }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-500 mt-1">
                    Opened: {{ formatDate(s.openedAt) }}
                    @if (s.closedAt) {
                      <span> | Closed: {{ formatDate(s.closedAt) }}</span>
                    }
                  </div>
                  <div class="text-sm mt-1">
                    Opening: ៛{{ s.openingCash?.toLocaleString() || 0 }}
                    @if (s.closingCash) {
                      <span> | Closing: ៛{{ s.closingCash?.toLocaleString() || 0 }}</span>
                    }
                    @if (s.variance !== null && s.variance !== undefined) {
                      <span
                        [class.text-red-600]="s.variance < 0"
                        [class.text-green-600]="s.variance > 0"
                      >
                        | Variance: {{ s.variance >= 0 ? '+' : '' }}៛{{
                          Math.abs(s.variance)?.toLocaleString() || 0
                        }}
                      </span>
                    }
                  </div>
                </div>
                @if (s.status === 'PENDING_APPROVAL') {
                  <button class="pos-button text-sm px-3 py-1.5" (click)="requestApproval(s)">
                    Approve
                  </button>
                }
              </div>
            }
          </div>
        }
        @if (!shifts().length) {
          <div class="text-sm text-slate-500">No shifts found.</div>
        }
      </div>
    </div>

    <pos-manager-approval-modal
      [open]="showApprovalModal()"
      title="Manager Approval Required"
      subtitle="Cash drawer variance requires manager approval before completing this close."
      confirmLabel="Approve Variance"
      noteLabel="Variance Note (Optional)"
      notePlaceholder="Reason for variance approval..."
      [expectedCash]="expectedCash()"
      [countedCash]="countedCash()"
      [variance]="variance()"
      (cancel)="showApprovalModal.set(false)"
      (confirm)="approveVariance($event)"
    ></pos-manager-approval-modal>

    <pos-shift-summary-modal
      [open]="showSummaryModal()"
      [shift]="summaryShift()"
      [expectedCash]="expectedCash()"
      [variance]="variance()"
      [closingCash]="countedCash()"
      (confirm)="confirmClose($event)"
      (cancel)="showSummaryModal.set(false)"
    ></pos-shift-summary-modal>
  `,
})
export class CashdrawerPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  shiftService = inject(ShiftService);

  shifts = signal<any[]>([]);
  showApprovalModal = signal(false);
  showSummaryModal = signal(false);
  pendingShift = signal<any>(null);
  summaryShift = signal<any>(null);
  expectedCash = signal(0);
  countedCash = signal(0);
  variance = signal(0);
  Math = Math;

  constructor() {
    this.loadShifts();
    this.shiftService.loadCurrent();
  }

  loadShifts() {
    this.api.get<any[]>('/api/shifts').subscribe(res => this.shifts.set(res || []));
  }

  openCloseModal(shift: any) {
    this.summaryShift.set(shift);
    const expected = (shift.openingCash || 0) + (shift.salesTotal || 0);
    this.expectedCash.set(expected);
    this.countedCash.set(expected);
    this.variance.set(0);
    this.showSummaryModal.set(true);
  }

  confirmClose(closingCash: number) {
    const shift = this.summaryShift();
    if (!shift) return;
    if (closingCash === null || closingCash === undefined || Number.isNaN(closingCash)) {
      this.toast.error('Invalid amount');
      return;
    }
    const expected = this.expectedCash();
    this.countedCash.set(closingCash);
    this.variance.set(closingCash - expected);

    this.api.post<any>(`/api/shifts/${shift.id}/close`, { closingCash }).subscribe({
      next: res => {
        if (res.status === 'PENDING_APPROVAL') {
          this.pendingShift.set(res);
          this.expectedCash.set(res.expectedCash || 0);
          this.countedCash.set(res.closingCash || 0);
          this.variance.set(res.variance || 0);
          this.showApprovalModal.set(true);
        } else {
          this.toast.success('Shift closed successfully');
          this.shiftService.loadCurrent();
          this.loadShifts();
        }
        this.showSummaryModal.set(false);
      },
      error: err => {
        this.toast.error(err.error?.message || 'Failed to close shift');
      },
    });
  }

  requestApproval(shift: any) {
    this.pendingShift.set(shift);
    this.expectedCash.set(shift.expectedCash || 0);
    this.countedCash.set(shift.closingCash || 0);
    this.variance.set(shift.variance || 0);
    this.showApprovalModal.set(true);
  }

  approveVariance(data: { email: string; password: string; note: string }) {
    const shift = this.pendingShift();
    if (!shift) return;

    this.api
      .post(`/api/shifts/${shift.id}/approve-variance`, {
        managerEmail: data.email,
        password: data.password,
        note: data.note,
      })
      .subscribe({
        next: () => {
          this.toast.success('Shift approved and closed');
          this.showApprovalModal.set(false);
          this.pendingShift.set(null);
          this.shiftService.loadCurrent();
          this.loadShifts();
        },
        error: err => {
          this.toast.error(err.error?.message || 'Approval failed');
        },
      });
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
