import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-shift-reports-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Header -->
      <div class="pos-section bg-gradient-to-br from-purple-50/50 to-white/50">
        <div>
          <div class="pos-label">🕒 Shift Analytics</div>
          <div class="pos-heading">Shift Reports</div>
          <div class="pos-subtitle">Monitor shift performance, cash handling, and variances.</div>
        </div>

        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">Shift ID</label>
            <input
              class="pos-input"
              type="number"
              [(ngModel)]="shiftId"
              placeholder="Enter shift ID"
            />
          </div>
          <button class="pos-button min-h-[48px]" (click)="loadShiftReport()" [disabled]="!shiftId">
            🔄 Load Shift Report
          </button>
        </div>
      </div>

      <!-- Shift Summary -->
      @if (shiftReport()) {
        <div class="pos-section">
          <div class="pos-label">📊 Shift Summary</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">
            Shift #{{ shiftReport()?.shiftId }}
          </div>
          <!-- Shift Details -->
          <div class="grid gap-4 md:grid-cols-2 mb-6">
            <div class="space-y-3">
              <div class="flex justify-between">
                <span class="text-slate-600">Status:</span>
                <span class="font-semibold" [ngClass]="getStatusColor(shiftReport()?.status)">
                  {{ shiftReport()?.status }}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-600">Opened By:</span>
                <span class="font-semibold">{{ shiftReport()?.openedBy || 'Unknown' }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-600">Opened At:</span>
                <span class="font-semibold">{{ formatDateTime(shiftReport()?.openedAt) }}</span>
              </div>
              @if (shiftReport()?.closedAt) {
                <div class="flex justify-between">
                  <span class="text-slate-600">Closed At:</span>
                  <span class="font-semibold">{{ formatDateTime(shiftReport()?.closedAt) }}</span>
                </div>
              }
            </div>
            <div class="space-y-3">
              <div class="flex justify-between">
                <span class="text-slate-600">Opening Cash:</span>
                <span class="font-semibold text-green-600">{{
                  formatMoney(shiftReport()?.openingCash)
                }}</span>
              </div>
              @if (shiftReport()?.closingCash) {
                <div class="flex justify-between">
                  <span class="text-slate-600">Closing Cash:</span>
                  <span class="font-semibold text-blue-600">{{
                    formatMoney(shiftReport()?.closingCash)
                  }}</span>
                </div>
              }
              <div class="flex justify-between">
                <span class="text-slate-600">Expected Cash:</span>
                <span class="font-semibold text-purple-600">{{
                  formatMoney(shiftReport()?.expectedCash)
                }}</span>
              </div>
              @if (shiftReport()?.variance !== undefined) {
                <div class="flex justify-between">
                  <span class="text-slate-600">Variance:</span>
                  <span class="font-semibold" [ngClass]="getVarianceColor(shiftReport()?.variance)">
                    {{ formatMoney(shiftReport()?.variance) }}
                  </span>
                </div>
              }
            </div>
          </div>
          <!-- Sales Summary -->
          <div class="grid gap-3 md:grid-cols-3">
            <div
              class="rounded-2xl bg-gradient-to-br from-blue-50 to-white border-2 border-blue-200 p-4"
            >
              <div class="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                Total Sales
              </div>
              <div class="mt-2 text-3xl font-bold text-blue-700">
                {{ formatMoney(shiftReport()?.totalSales) }}
              </div>
              <div class="text-xs text-slate-500 mt-1">
                {{ shiftReport()?.salesCount }} transactions
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-green-50 to-white border-2 border-green-200 p-4"
            >
              <div class="text-xs font-semibold text-green-600 uppercase tracking-wider">
                Cash Payments
              </div>
              <div class="mt-2 text-3xl font-bold text-green-700">
                {{ formatMoney(shiftReport()?.cashPayments) }}
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-amber-50 to-white border-2 border-amber-200 p-4"
            >
              <div class="text-xs font-semibold text-amber-600 uppercase tracking-wider">
                Sales Count
              </div>
              <div class="mt-2 text-3xl font-bold text-amber-700">
                {{ shiftReport()?.salesCount || 0 }}
              </div>
            </div>
          </div>
        </div>
      }

      <!-- No Data Message -->
      @if (!shiftReport() && shiftId) {
        <div class="pos-section text-center py-12">
          <div class="text-6xl mb-4">🔍</div>
          <div class="text-lg font-semibold text-slate-900 mb-2">No Shift Data Found</div>
          <div class="text-slate-600">Please check the shift ID and try again.</div>
        </div>
      }
    </div>
  `,
})
export class ShiftReportsPageComponent {
  private api = inject(ApiService);

  shiftId: number | null = null;
  shiftReport = signal<any>(null);
  businessSettings = signal<any>({ currency: 'KHR' });

  constructor() {
    this.loadBusinessSettings();
  }

  loadShiftReport() {
    if (!this.shiftId) return;

    this.api.get<any>(`/api/reports/shift-summary?shiftId=${this.shiftId}`).subscribe({
      next: res => this.shiftReport.set(res),
      error: () => {
        this.shiftReport.set(null);
        // Could add toast error here
      },
    });
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {},
    });
  }

  formatMoney(value: number) {
    const numeric = Number(value || 0);
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `៛ ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `$ ${numeric.toFixed(2)}`;
  }

  formatDateTime(dateStr: string) {
    return new Date(dateStr).toLocaleString();
  }

  getStatusColor(status: string) {
    switch (status) {
      case 'OPEN':
        return 'text-green-600';
      case 'CLOSED':
        return 'text-blue-600';
      default:
        return 'text-slate-600';
    }
  }

  getVarianceColor(variance: number) {
    if (variance === 0) return 'text-green-600';
    return variance > 0 ? 'text-blue-600' : 'text-red-600';
  }
}
