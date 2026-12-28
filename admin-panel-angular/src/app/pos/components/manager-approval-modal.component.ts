import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'pos-manager-approval-modal',
  imports: [FormsModule],
  template: `
    @if (open) {
      <div class="pos-modal">
        <div class="pos-modal-card max-w-md">
          <div class="flex items-center justify-between mb-4">
            <div>
              <div class="text-lg font-bold text-red-600">{{ title }}</div>
              <div class="text-sm text-slate-600">{{ subtitle }}</div>
            </div>
          </div>
          @if (showVarianceSummary) {
            <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <div class="text-sm text-slate-700">
                <div class="flex justify-between">
                  <span>Expected Cash:</span>
                  <span class="font-bold"
                    >៛{{
                      expectedCash.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    }}</span
                  >
                </div>
                <div class="flex justify-between">
                  <span>Counted Cash:</span>
                  <span class="font-bold"
                    >៛{{
                      countedCash.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    }}</span
                  >
                </div>
                <div class="flex justify-between mt-2 pt-2 border-t border-yellow-300">
                  <span>Variance:</span>
                  <span
                    class="font-bold"
                    [class.text-red-600]="variance < 0"
                    [class.text-green-600]="variance > 0"
                  >
                    {{ variance >= 0 ? '+' : '' }}៛{{
                      Math.abs(variance).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    }}
                  </span>
                </div>
              </div>
            </div>
          }
          <div class="space-y-3">
            <div>
              <label class="pos-label">Manager Email</label>
              <input
                type="email"
                class="pos-input"
                [(ngModel)]="managerEmail"
                placeholder="manager@kaknnea.local"
                autocomplete="username"
              />
            </div>
            <div>
              <label class="pos-label">Password</label>
              <input
                type="password"
                class="pos-input"
                [(ngModel)]="password"
                placeholder="Enter manager password"
                autocomplete="current-password"
              />
            </div>
            <div>
              <label class="pos-label">{{ noteLabel }}</label>
              <textarea
                class="pos-input"
                rows="2"
                [(ngModel)]="note"
                [placeholder]="notePlaceholder"
              ></textarea>
            </div>
          </div>
          <div class="flex gap-2 mt-4">
            <button class="pos-secondary-button flex-1" (click)="cancel.emit()">Cancel</button>
            <button
              class="pos-button flex-1"
              (click)="approve()"
              [disabled]="!managerEmail || !password"
            >
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: contents;
      }
    `,
  ],
})
export class ManagerApprovalModalComponent {
  @Input() open = false;
  @Input() title = 'Manager Approval Required';
  @Input() subtitle = 'An exception requires manager approval before continuing.';
  @Input() confirmLabel = 'Approve';
  @Input() noteLabel = 'Approval Note (Optional)';
  @Input() notePlaceholder = 'Reason for approval...';
  @Input() showVarianceSummary = true;
  @Input() expectedCash = 0;
  @Input() countedCash = 0;
  @Input() variance = 0;
  @Output() cancel = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<{ email: string; password: string; note: string }>();

  managerEmail = '';
  password = '';
  note = '';
  Math = Math;

  approve() {
    if (!this.managerEmail || !this.password) {
      return;
    }
    this.confirm.emit({
      email: this.managerEmail,
      password: this.password,
      note: this.note,
    });
  }
}
