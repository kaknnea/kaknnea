import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { authSignal } from '../../core/auth/auth.store';

@Component({
  selector: 'app-reports-page',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Date Filter -->
      <div class="pos-section bg-gradient-to-br from-blue-50/50 to-white/50">
        <div>
          <div class="pos-label">📊 Analytics</div>
          <div class="pos-heading">Reports Dashboard</div>
          <div class="pos-subtitle">Daily, weekly, and monthly performance.</div>
        </div>

        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">Report Date</label>
            <input class="pos-input" type="date" [(ngModel)]="date" (change)="load()" />
          </div>
          <button class="pos-button min-h-[48px]" (click)="load()">🔄 Load Report</button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportZReport()">
            📄 Download Z-Report
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportDailyCsv()">
            ⬇️ Daily CSV
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportTopProductsCsv()">
            ⬇️ Top Products CSV
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportCashiersCsv()">
            ⬇️ Cashiers CSV
          </button>
        </div>

        <!-- Report Navigation -->
        <div class="mt-4 flex flex-wrap gap-2">
          <a routerLink="/reports" class="pos-chip bg-blue-100 text-blue-700">📊 Daily Reports</a>
          <a routerLink="/reports/day-end" class="pos-chip bg-emerald-100 text-emerald-700"
            >🧾 Day End</a
          >
          <a routerLink="/reports/inventory" class="pos-chip bg-green-100 text-green-700"
            >📦 Inventory</a
          >
          <a routerLink="/reports/shifts" class="pos-chip bg-purple-100 text-purple-700"
            >🕒 Shifts</a
          >
          @if (isOwner()) {
            <a routerLink="/reports/owner-eod" class="pos-chip bg-red-100 text-red-700"
              >👑 Owner EOD</a
            >
          }
        </div>
      </div>

      <!-- Daily Summary Cards -->
      @if (report()) {
        <div class="pos-section">
          <div class="pos-label">📈 Today Sales</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">Daily Summary</div>
          <div class="grid gap-3 md:grid-cols-3">
            <div
              class="rounded-2xl bg-gradient-to-br from-blue-50 to-white border-2 border-blue-200 p-4 hover:shadow-lg transition-all"
            >
              <div class="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                Gross Sales
              </div>
              <div class="mt-2 text-3xl font-bold text-blue-700">
                {{ formatMoney(report()?.summary?.grossSales) }}
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-green-50 to-white border-2 border-green-200 p-4 hover:shadow-lg transition-all"
            >
              <div class="text-xs font-semibold text-green-600 uppercase tracking-wider">
                Net Sales
              </div>
              <div class="mt-2 text-3xl font-bold text-green-700">
                {{ formatMoney(report()?.summary?.netSales) }}
              </div>
            </div>
            <div
              class="rounded-2xl bg-gradient-to-br from-purple-50 to-white border-2 border-purple-200 p-4 hover:shadow-lg transition-all"
            >
              <div class="text-xs font-semibold text-purple-600 uppercase tracking-wider">
                Sales Count
              </div>
              <div class="mt-2 text-3xl font-bold text-purple-700">
                {{ report()?.summary?.salesCount || 0 }}
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Payment Breakdown -->
      @if (report()?.payments?.length) {
        <div class="pos-section">
          <div class="pos-label">💳 Payment Breakdown</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">Payment Methods</div>
          <div class="space-y-2">
            @for (p of report()?.payments; track p) {
              <div
                class="animate-scaleIn pos-list-item hover:border-amber-300 hover:bg-amber-50/50"
              >
                <div class="flex items-center gap-3 flex-1">
                  <div class="text-xl">
                    {{
                      p.method === 'CASH'
                        ? '💵'
                        : p.method === 'CARD'
                          ? '💳'
                          : p.method === 'KHQR'
                            ? '📱'
                            : '🏦'
                    }}
                  </div>
                  <div>
                    <div class="font-semibold text-slate-900">{{ p.method }}</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-lg font-bold text-amber-600">{{ formatMoney(p.total) }}</div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Top Products -->
      @if (report()?.topProducts?.length) {
        <div class="pos-section">
          <div class="pos-label">🏆 Top Products</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">Best Sellers</div>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            @for (p of report()?.topProducts; track p) {
              <div
                class="animate-scaleIn pos-list-item hover:border-amber-300 hover:bg-amber-50/50"
              >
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

      <!-- Staff Sales -->
      @if (report()?.cashiers?.length) {
        <div class="pos-section">
          <div class="pos-label">👥 Staff Sales</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">By Cashier</div>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            @for (c of report()?.cashiers; track c) {
              <div
                class="animate-scaleIn pos-list-item hover:border-purple-300 hover:bg-purple-50/50"
              >
                <div>
                  <div class="font-semibold text-slate-900">{{ c.cashierName }}</div>
                  <div class="text-xs text-slate-500">{{ c.salesCount }} sales</div>
                </div>
                <div class="text-right">
                  <div class="text-lg font-bold text-purple-600">
                    {{ formatMoney(c.salesTotal) }}
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Shift Summary -->
      @if (report()?.shifts?.length) {
        <div class="pos-section">
          <div class="pos-label">🧾 Shift Summary</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">Open/Close & Variance</div>
          <div class="space-y-2">
            @for (s of report()?.shifts; track s) {
              <div
                class="animate-scaleIn pos-list-item hover:border-emerald-300 hover:bg-emerald-50/50"
              >
                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-slate-900">
                    Shift #{{ s.shiftId }} • {{ s.openedBy || 'Unknown' }}
                  </div>
                  <div class="text-xs text-slate-500">
                    Status: {{ s.status || 'N/A' }} • Sales: {{ s.salesCount || 0 }}
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-sm text-slate-500">Total</div>
                  <div class="text-lg font-bold text-emerald-700">
                    {{ formatMoney(s.salesTotal) }}
                  </div>
                  <div class="text-xs text-slate-500">Variance: {{ formatMoney(s.variance) }}</div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Monthly Sales Chart -->
      @if (monthly().length) {
        <div class="pos-section">
          <div class="pos-label">📊 Monthly Sales</div>
          <div class="text-lg font-semibold text-slate-900 mb-4">Year Overview</div>
          <div class="space-y-3">
            @for (m of monthly(); track m) {
              <div class="flex items-center gap-3">
                <div class="w-20 text-xs font-semibold text-slate-600">{{ m.month }}</div>
                <div
                  class="h-8 flex-1 rounded-lg bg-gradient-to-r from-blue-100 to-blue-50 overflow-hidden"
                >
                  <div
                    class="h-full rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 shadow-md transition-all hover:shadow-lg"
                    [style.width.%]="barWidth(m.total)"
                  ></div>
                </div>
                <div class="text-xs font-bold text-blue-700 w-24 text-right">
                  {{ formatMoney(m.total) }}
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class ReportsPageComponent {
  private api = inject(ApiService);
  date = new Date().toISOString().substring(0, 10);
  report = signal<any>(null);
  monthly = signal<any[]>([]);
  businessSettings = signal<any>({ currency: 'KHR' });

  constructor() {
    this.load();
    this.loadBusinessSettings();
  }

  isOwner(): boolean {
    return authSignal().user?.roles?.includes('OWNER') || false;
  }

  load() {
    this.api
      .get<any>(`/api/reports/daily?date=${this.date}`)
      .subscribe(res => this.report.set(res));
    const year = new Date(this.date).getFullYear();
    this.api
      .get<any>(`/api/reports/monthly?year=${year}`)
      .subscribe(res => this.monthly.set(res || []));
  }

  exportZReport() {
    const url = `/api/reports/daily-z-report.pdf?date=${this.date}`;
    this.downloadBlob(url, `z-report-${this.date}.pdf`);
  }

  exportDailyCsv() {
    this.downloadBlob(`/api/reports/daily.csv?date=${this.date}`, `daily-report-${this.date}.csv`);
  }

  exportTopProductsCsv() {
    this.downloadBlob(
      `/api/reports/top-products.csv?date=${this.date}`,
      `top-products-${this.date}.csv`
    );
  }

  exportCashiersCsv() {
    this.downloadBlob(`/api/reports/cashiers.csv?date=${this.date}`, `cashiers-${this.date}.csv`);
  }

  loadBusinessSettings() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        if (res) this.businessSettings.set(res);
      },
      error: () => {},
    });
  }

  barWidth(total: number) {
    const max = Math.max(...this.monthly().map(m => m.total || 0), 1);
    return Math.min(100, (total / max) * 100);
  }

  formatMoney(value: number) {
    const numeric = Number(value || 0);
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `៛ ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `$ ${numeric.toFixed(2)}`;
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
