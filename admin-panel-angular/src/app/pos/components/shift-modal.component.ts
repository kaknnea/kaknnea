import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface ShiftOpenPayload {
  openingCash: number;
  storeId: number | null;
}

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
            <label class="pos-label">Store</label>
            <select class="pos-input" [(ngModel)]="storeId">
              <option [ngValue]="null">Select store</option>
              @for (store of stores; track store) {
                <option [ngValue]="store.id">{{ store.name }}</option>
              }
            </select>
          </div>
          <div class="mt-4">
            <label class="pos-label">Starting Cash</label>
            <input type="number" class="pos-input" [(ngModel)]="openingCash" />
          </div>
          <div class="mt-4">
            <button class="pos-button w-full" (click)="submit()">Open Shift</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ShiftModalComponent implements OnChanges {
  @Input() open = false;
  @Input() stores: Array<{ id: number; name: string }> = [];
  @Input() selectedStoreId: number | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<ShiftOpenPayload>();
  openingCash = 0;
  storeId: number | null = null;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['selectedStoreId']) {
      this.storeId = this.selectedStoreId;
    }
  }

  submit() {
    this.confirm.emit({
      openingCash: this.openingCash,
      storeId: this.storeId ?? this.selectedStoreId,
    });
  }
}
