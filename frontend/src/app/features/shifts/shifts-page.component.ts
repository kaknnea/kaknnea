import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-shifts-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Open Shift Section -->
      <div class="pos-section bg-gradient-to-br from-emerald-50/50 to-white/50">
        <div>
          <div class="pos-label">⏰ Operations</div>
          <div class="pos-heading">Shifts</div>
          <div class="pos-subtitle">Open and close shifts with cash tracking.</div>
        </div>

        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">Opening Cash ($)</label>
            <input class="pos-input" placeholder="0.00" type="number" [(ngModel)]="openCash" />
          </div>
          <button class="pos-button min-h-[48px]" (click)="openShift()">🟢 Open Shift</button>
        </div>
      </div>

      <!-- Shift History Section -->
      <div class="pos-section">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">📋 Shift History</div>
            <div class="text-lg font-semibold text-slate-900">Recent shifts</div>
          </div>
          <div class="pos-tag bg-green-100 text-green-700 border-green-200">
            {{ shifts().length }} records
          </div>
        </div>

        @if (shifts().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">⏰</div>
            <div class="mt-3 text-sm font-semibold text-slate-600">No shifts yet</div>
            <div class="text-xs text-slate-400">Open a shift to get started</div>
          </div>
        }

        <div class="mt-4 space-y-2 max-h-96 overflow-y-auto">
          @for (s of shifts(); track s) {
            <div
              class="animate-scaleIn pos-list-item group hover:bg-green-50/50 hover:border-green-300"
            >
              <div class="flex-1">
                <div class="font-semibold text-slate-900">Shift #{{ s.id }}</div>
                <div class="text-xs text-slate-500">Opened: {{ s.openedAt | date: 'short' }}</div>
                @if (s.closedAt) {
                  <div class="text-xs text-slate-400">Closed: {{ s.closedAt | date: 'short' }}</div>
                }
              </div>
              <div class="flex items-center gap-2">
                <div class="text-right">
                  <div class="text-xs text-slate-500">Status</div>
                  <div
                    [ngClass]="{
                      'font-bold text-emerald-600': s.status === 'OPEN',
                      'font-bold text-slate-600': s.status === 'CLOSED',
                    }"
                    class="uppercase text-sm"
                  >
                    {{ s.status === 'OPEN' ? '🟢' : '🔴' }} {{ s.status }}
                  </div>
                </div>
                @if (s.status === 'OPEN') {
                  <button
                    class="pos-secondary-button min-h-[40px] px-3 hover:bg-red-50"
                    (click)="closeShift(s.id)"
                  >
                    🔴 Close
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class ShiftsPageComponent {
  private api = inject(ApiService);
  shifts = signal<any[]>([]);
  openCash = 50;

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any>('/api/shifts').subscribe(res => this.shifts.set(res || []));
  }

  openShift() {
    if (this.openCash < 0) return;
    this.api.post('/api/shifts/open', { openingCash: this.openCash }).subscribe(() => {
      this.openCash = 50;
      this.load();
    });
  }

  closeShift(id: number) {
    const closingCash = prompt('Closing cash amount') || '0';
    if (isNaN(Number(closingCash))) return;
    this.api
      .post(`/api/shifts/${id}/close`, { closingCash: Number(closingCash) })
      .subscribe(() => this.load());
  }
}
