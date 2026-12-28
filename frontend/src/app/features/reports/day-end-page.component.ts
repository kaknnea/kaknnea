import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-day-end-page',
  imports: [FormsModule, NgClass],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section bg-gradient-to-br from-emerald-50/60 to-white/60">
        <div>
          <div class="pos-label">🧾 Owner Review</div>
          <div class="pos-heading">End-of-Day Closeout</div>
          <div class="pos-subtitle">
            Verify totals, payment mix, and shift variance before closing.
          </div>
        </div>
        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">Report Date</label>
            <input class="pos-input" type="date" [(ngModel)]="date" (change)="load()" />
          </div>
          <button class="pos-button min-h-[48px]" (click)="load()">🔄 Refresh</button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportZReport()">
            📄 Z-Report
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportDailyCsv()">
            ⬇️ Daily CSV
          </button>
        </div>
      </div>

      @if (report()) {
        <div class="grid gap-4 lg:grid-cols-3">
          <div class="pos-section lg:col-span-2">
            <div class="pos-label">📈 Sales Summary</div>
            <div class="grid gap-3 md:grid-cols-3">
              <div
                class="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4"
              >
                <div class="text-xs font-semibold text-emerald-600 uppercase tracking-wider">
                  Gross Sales
                </div>
                <div class="mt-2 text-3xl font-bold text-emerald-700">
                  {{ formatMoney(report()?.summary?.grossSales) }}
                </div>
              </div>
              <div
                class="rounded-2xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4"
              >
                <div class="text-xs font-semibold text-sky-600 uppercase tracking-wider">
                  Net Sales
                </div>
                <div class="mt-2 text-3xl font-bold text-sky-700">
                  {{ formatMoney(report()?.summary?.netSales) }}
                </div>
              </div>
              <div
                class="rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4"
              >
                <div class="text-xs font-semibold text-amber-600 uppercase tracking-wider">
                  Transactions
                </div>
                <div class="mt-2 text-3xl font-bold text-amber-700">
                  {{ report()?.summary?.salesCount || 0 }}
                </div>
              </div>
            </div>
          </div>
          <div class="pos-section">
            <div class="pos-label">💳 Payment Mix</div>
            @if (report()?.payments?.length) {
              <div class="space-y-2">
                @for (p of report()?.payments; track p) {
                  <div class="pos-list-item">
                    <div class="flex items-center gap-2">
                      <span class="text-lg">
                        {{
                          p.method === 'CASH'
                            ? '💵'
                            : p.method === 'CARD'
                              ? '💳'
                              : p.method === 'KHQR'
                                ? '📱'
                                : '🏦'
                        }}
                      </span>
                      <span class="font-semibold text-slate-900">{{ p.method }}</span>
                    </div>
                    <div class="text-right">
                      <div class="text-base font-bold text-emerald-700">
                        {{ formatMoney(p.total) }}
                      </div>
                      <div class="text-xs text-slate-500">{{ p.count }} tx</div>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="text-sm text-slate-500">No payments recorded for this date.</div>
            }
          </div>
        </div>
      }

      @if (report()?.shifts?.length) {
        <div class="pos-section">
          <div class="pos-label">🕒 Shift Cash Review</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">
            Opening vs Expected vs Closing
          </div>
          <div class="space-y-2">
            @for (s of report()?.shifts; track s) {
              <div class="pos-list-item" [ngClass]="varianceClass(s)">
                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-slate-900">
                    Shift #{{ s.shiftId }} • {{ s.openedBy || 'Unknown' }}
                  </div>
                  <div class="text-xs text-slate-500">
                    Status: {{ s.status || 'N/A' }} • Sales: {{ s.salesCount || 0 }}
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-xs text-slate-500">Opening / Expected / Closing</div>
                  <div class="text-sm font-semibold text-slate-900">
                    {{ formatMoney(s.openingCash) }} / {{ formatMoney(s.expectedCash) }} /
                    {{ formatMoney(s.closingCash) }}
                  </div>
                  <div class="text-xs">
                    Variance: <span class="font-semibold">{{ formatMoney(s.variance) }}</span>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      @if (report()?.topProducts?.length) {
        <div class="pos-section">
          <div class="pos-label">🏆 Top Products</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">Best Sellers Today</div>
          <div class="space-y-2 max-h-72 overflow-y-auto">
            @for (p of report()?.topProducts; track p) {
              <div class="pos-list-item">
                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-slate-900 line-clamp-1">
                    {{ p.nameEn }} / {{ p.nameKm }}
                  </div>
                  <div class="text-xs text-slate-500">Qty: {{ p.quantity }}</div>
                </div>
                <div class="text-right whitespace-nowrap">
                  <div class="text-lg font-bold text-amber-600">{{ formatMoney(p.total) }}</div>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DayEndPageComponent {
  private api = inject(ApiService);
  date = new Date().toISOString().substring(0, 10);
  report = signal<any>(null);
  businessSettings = signal<any>({ currency: 'KHR' });

  constructor() {
    this.load();
    this.loadBusinessSettings();
  }

  load() {
    this.api
      .get<any>(`/api/reports/daily?date=${this.date}`)
      .subscribe(res => this.report.set(res));
  }

  exportZReport() {
    this.downloadBlob(
      `/api/reports/daily-z-report.pdf?date=${this.date}`,
      `z-report-${this.date}.pdf`
    );
  }

  exportDailyCsv() {
    this.downloadBlob(`/api/reports/daily.csv?date=${this.date}`, `daily-report-${this.date}.csv`);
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

  varianceClass(shift: any) {
    const variance = Number(shift?.variance || 0);
    if (variance === 0) return '';
    return variance > 0 ? 'border-emerald-300 bg-emerald-50/40' : 'border-rose-300 bg-rose-50/40';
  }

  private downloadBlob(url: string, filename: string) {
    this.api.getBlob(url).subscribe({
      next: blob => {
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        a.click();
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      },
    });
  }
}
