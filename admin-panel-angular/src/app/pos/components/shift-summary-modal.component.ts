import { Component, EventEmitter, Input, Output } from '@angular/core';

import { FormsModule } from '@angular/forms';

@Component({
  selector: 'pos-shift-summary-modal',
  imports: [FormsModule],
  template: `
    @if (open) {
      <div class="pos-modal">
        <div class="pos-modal-card max-w-xl">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">Shift Summary</div>
              <div class="text-lg font-semibold text-slate-900">Close Shift #{{ shift?.id }}</div>
            </div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="cancel.emit()">
              Close
            </button>
          </div>
          <div class="mt-4 space-y-4">
            <div class="pos-section">
              <div class="text-sm text-slate-600">Opening Cash</div>
              <div class="text-2xl font-bold text-slate-900">
                ៛{{ (shift?.openingCash || 0).toLocaleString() }}
              </div>
            </div>
            <div class="pos-section">
              <div class="text-sm text-slate-600">Cash Sales</div>
              <div class="text-2xl font-bold text-slate-900">
                ៛{{ (shift?.cashSales || 0).toLocaleString() }}
              </div>
            </div>
            <div class="pos-section">
              <div class="text-sm text-slate-600">Cash Refunds</div>
              <div class="text-2xl font-bold text-slate-900">
                ៛{{ (shift?.cashRefunds || 0).toLocaleString() }}
              </div>
            </div>
            <div class="pos-section">
              <div class="text-sm text-slate-600">Manual Cash Events</div>
              <div class="text-2xl font-bold text-slate-900">
                ៛{{ (shift?.manualCashEvents || 0).toLocaleString() }}
              </div>
            </div>
            <div class="pos-section bg-blue-50/50">
              <div class="text-sm text-slate-600">Expected Cash</div>
              <div class="text-2xl font-bold text-blue-700">
                ៛{{ (expectedCash || 0).toLocaleString() }}
              </div>
            </div>
            @if (heldTickets > 0 || outstandingCredit > 0) {
              <div class="pos-section border-amber-200 bg-amber-50/60">
                <div class="text-sm font-semibold text-amber-900">Close warnings</div>
                <div class="mt-2 space-y-1 text-xs text-amber-800">
                  @if (heldTickets > 0) {
                    <div>{{ heldTickets }} held tickets remain open.</div>
                  }
                  @if (outstandingCredit > 0) {
                    <div>Outstanding credit: ៛{{ outstandingCredit.toLocaleString() }}</div>
                  }
                </div>
              </div>
            }
            @if (shift?.storeName) {
              <div class="pos-section">
                <div class="text-sm text-slate-600">Store</div>
                <div class="text-lg font-semibold text-slate-900">{{ shift?.storeName }}</div>
              </div>
            }
            <div class="pos-section">
              <div class="pos-label">Counted Cash</div>
              <input type="number" class="pos-input mt-2" [(ngModel)]="closingCash" />
              <div class="mt-2 text-xs text-slate-500">Enter actual cash counted in drawer.</div>
            </div>
            @if (closingCash !== null) {
              <div class="pos-section">
                <div class="text-sm text-slate-600">Variance</div>
                <div
                  class="text-2xl font-bold"
                  [class.text-emerald-600]="variance >= 0"
                  [class.text-rose-600]="variance < 0"
                >
                  {{ variance >= 0 ? '+' : '' }}៛{{ Math.abs(variance || 0).toLocaleString() }}
                </div>
              </div>
            }
          </div>
          <div class="mt-6 grid gap-2">
            <button class="pos-button w-full" (click)="confirm.emit(closingCash)">
              Confirm Close
            </button>
            <button class="pos-secondary-button w-full" (click)="cancel.emit()">Cancel</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ShiftSummaryModalComponent {
  @Input() open = false;
  @Input() shift: any;
  @Input() expectedCash = 0;
  @Input() variance = 0;
  @Input() closingCash: number | null = null;
  @Input() heldTickets = 0;
  @Input() outstandingCredit = 0;

  @Output() confirm = new EventEmitter<number>();
  @Output() cancel = new EventEmitter<void>();

  Math = Math;
}
