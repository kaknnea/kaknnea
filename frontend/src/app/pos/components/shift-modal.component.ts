import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'pos-shift-modal',
  imports: [FormsModule],
  template: `
    @if (open) {
      <div class="pos-modal">
        <div class="pos-modal-card max-w-lg">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">បើកម៉ោង</div>
              <div class="text-lg font-semibold text-slate-900">Open Shift</div>
            </div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="close.emit()">
              Close
            </button>
          </div>
          <div class="mt-4">
            <label class="pos-label">Starting Cash</label>
            <input type="number" class="pos-input" [(ngModel)]="openingCash" />
          </div>
          <div class="mt-4">
            <button class="pos-button w-full" (click)="confirm.emit(openingCash)">
              Open Shift
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ShiftModalComponent {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<number>();
  openingCash = 0;
}
