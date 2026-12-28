import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { exportStyledExcel } from '../../shared/utils/excel-export';

@Component({
  selector: 'app-day-end-page',
  imports: [FormsModule, NgClass, IconComponent],
  template: `
    <div class="pos-page report-wide-page animate-slideUp">
      <div class="pos-section bg-gradient-to-br from-emerald-50/60 to-white/60">
        <div>
          <div class="pos-label">
            <app-icon name="document_scanner" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('reports.day_end.owner_review') }}
          </div>
          <div class="pos-heading">{{ t('reports.day_end.title') }}</div>
          <div class="pos-subtitle">{{ t('reports.day_end.subtitle') }}</div>
        </div>
        <div class="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex-1">
            <label class="pos-label">{{ t('reports.day_end.report_date') }}</label>
            <input class="pos-input" type="date" [(ngModel)]="date" (change)="load()" />
          </div>
          <button class="pos-button min-h-[48px]" (click)="load()">
            <app-icon name="refresh" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('common.refresh') }}
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportZReport()">
            <app-icon name="description" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('reports.day_end.z_report') }}
          </button>
          <button class="pos-secondary-button min-h-[48px]" (click)="exportDailyCsv()">
            <app-icon name="download" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('reports.day_end.daily_csv') }}
          </button>
        </div>
      </div>

      @if (report()) {
        <div class="grid gap-4 lg:grid-cols-3">
          <div class="pos-section lg:col-span-2">
            <div class="pos-label">
              <app-icon name="insights" size="1.25rem" ariaHidden="true"></app-icon>
              {{ t('reports.day_end.sales_summary') }}
            </div>
            <div class="grid gap-3 md:grid-cols-3">
              <div
                class="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4"
              >
                <div class="text-xs font-semibold text-emerald-600 uppercase tracking-wider">
                  {{ t('reports.day_end.gross_sales') }}
                </div>
                <div class="mt-2 text-3xl font-bold text-emerald-700">
                  {{ formatMoney(report()?.summary?.grossSales) }}
                </div>
              </div>
              <div
                class="rounded-2xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4"
              >
                <div class="text-xs font-semibold text-sky-600 uppercase tracking-wider">
                  {{ t('reports.day_end.net_sales') }}
                </div>
                <div class="mt-2 text-3xl font-bold text-sky-700">
                  {{ formatMoney(report()?.summary?.netSales) }}
                </div>
              </div>
              <div
                class="rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4"
              >
                <div class="text-xs font-semibold text-amber-600 uppercase tracking-wider">
                  {{ t('reports.day_end.transactions') }}
                </div>
                <div class="mt-2 text-3xl font-bold text-amber-700">
                  {{ report()?.summary?.salesCount || 0 }}
                </div>
              </div>
            </div>
          </div>
          <div class="pos-section">
            <div class="pos-label">
              <app-icon name="payment" size="1.25rem" ariaHidden="true"></app-icon>
              {{ t('reports.day_end.payment_mix') }}
            </div>
            @if (report()?.payments?.length) {
              <div class="space-y-2">
                @for (p of report()?.payments; track p) {
                  <div class="pos-list-item">
                    <div class="flex items-center gap-2">
                      <span class="text-lg">
                        <app-icon
                          [name]="getPaymentIcon(p.method)"
                          size="1.5rem"
                          ariaHidden="true"
                        ></app-icon>
                      </span>
                      <span class="font-semibold text-slate-900">{{ p.method }}</span>
                    </div>
                    <div class="text-right">
                      <div class="text-base font-bold text-emerald-700">
                        {{ formatMoney(p.total) }}
                      </div>
                      <div class="text-xs text-slate-500">
                        {{ p.count }} {{ t('reports.day_end.tx') }}
                      </div>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="text-sm text-slate-500">{{ t('reports.day_end.no_payments') }}</div>
            }
          </div>
        </div>
      }

      @if (report()?.shifts?.length) {
        <div class="pos-section">
          <div class="pos-label">
            <app-icon name="schedule" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('reports.day_end.shift_cash_review') }}
          </div>
          <div class="text-lg font-semibold text-slate-900 mb-4">
            {{ t('reports.day_end.opening_expected_closing') }}
          </div>
          <div class="space-y-2">
            @for (s of report()?.shifts; track s) {
              <div class="pos-list-item" [ngClass]="varianceClass(s)">
                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-slate-900">
                    {{ t('reports.day_end.shift') }} #{{ s.shiftId }} •
                    {{ s.openedBy || t('reports.business.status.unknown') }}
                  </div>
                  <div class="text-xs text-slate-500">
                    {{ t('reports.business.column.status') }}: {{ s.status || 'N/A' }} •
                    {{ t('reports.day_end.sales') }}: {{ s.salesCount || 0 }}
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-xs text-slate-500">
                    {{ t('reports.day_end.opening_expected_closing') }}
                  </div>
                  <div class="text-sm font-semibold text-slate-900">
                    {{ formatMoney(s.openingCash) }} / {{ formatMoney(s.expectedCash) }} /
                    {{ formatMoney(s.closingCash) }}
                  </div>
                  <div class="text-xs">
                    {{ t('reports.day_end.variance') }}:
                    <span class="font-semibold">{{ formatMoney(s.variance) }}</span>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      @if (report()?.topProducts?.length) {
        <div class="pos-section">
          <div class="pos-label">
            <app-icon name="emoji_events" size="1.25rem" ariaHidden="true"></app-icon>
            {{ t('reports.day_end.top_products') }}
          </div>
          <div class="text-lg font-semibold text-slate-900 mb-4">
            {{ t('reports.day_end.best_sellers_today') }}
          </div>
          <div class="space-y-2 max-h-72 overflow-y-auto">
            @for (p of report()?.topProducts; track p) {
              <div class="pos-list-item">
                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-slate-900 line-clamp-1">
                    {{ p.nameEn }} / {{ p.nameKm }}
                  </div>
                  <div class="text-xs text-slate-500">
                    {{ t('reports.inventory.qty') }}: {{ p.quantity }}
                  </div>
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
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  readonly currencySymbol = this.currency.symbol;
  date = new Date().toISOString().substring(0, 10);
  report = signal<any>(null);
  businessSettings = signal<any>({ currency: 'KHR' });

  constructor() {
    this.currency.load();
    this.load();
    this.loadBusinessSettings();
  }

  load() {
    this.api
      .get<any>(`/api/reports/daily?date=${this.date}`)
      .subscribe(res => this.report.set(res));
  }

  getPaymentIcon(method: string): string {
    switch (method) {
      case 'CASH':
        return 'attach_money';
      case 'CARD':
        return 'credit_card';
      case 'KHQR':
        return 'smartphone';
      default:
        return 'account_balance';
    }
  }

  exportZReport() {
    this.downloadBlob(
      `/api/reports/daily-z-report.pdf?date=${this.date}`,
      `z-report-${this.date}.pdf`
    );
  }

  exportDailyCsv() {
    const report = this.report();
    if (!report) return;
    exportStyledExcel({
      fileName: `daily-report-${this.date}.xls`,
      title: this.t('reports.day_end.title'),
      subtitle: this.date,
      sections: [
        {
          title: this.t('reports.day_end.sales_summary'),
          headers: [
            this.t('reports.day_end.gross_sales'),
            this.t('reports.day_end.net_sales'),
            this.t('reports.day_end.transactions'),
          ],
          rows: [
            [
              report.summary?.grossSales || 0,
              report.summary?.netSales || 0,
              report.summary?.salesCount || 0,
            ],
          ],
        },
        {
          title: this.t('reports.day_end.payment_mix'),
          headers: [
            this.t('common.payment_method'),
            this.t('common.amount'),
            this.t('reports.day_end.tx'),
          ],
          rows: (report.payments || []).map((row: any) => [row.method, row.total, row.count]),
        },
        {
          title: this.t('reports.day_end.shift_cash_review'),
          headers: [
            this.t('reports.day_end.shift'),
            this.t('reports.business.column.status'),
            this.t('reports.day_end.sales'),
            'Opening Cash',
            'Expected Cash',
            'Closing Cash',
            this.t('reports.day_end.variance'),
          ],
          rows: (report.shifts || []).map((row: any) => [
            row.shiftId,
            row.status,
            row.salesCount,
            row.openingCash,
            row.expectedCash,
            row.closingCash,
            row.variance,
          ]),
        },
        {
          title: this.t('reports.day_end.top_products'),
          headers: [
            this.t('reports.business.column.product'),
            this.t('reports.inventory.qty'),
            this.t('common.amount'),
          ],
          rows: (report.topProducts || []).map((row: any) => [
            `${row.nameEn || ''} ${row.nameKm || ''}`.trim(),
            row.quantity,
            row.total,
          ]),
        },
      ],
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
    const sym = this.currencySymbol();
    if ((this.businessSettings()?.currency || 'KHR') === 'KHR') {
      return `${sym} ${Math.round(numeric).toLocaleString('en-US')}`;
    }
    return `${sym} ${numeric.toFixed(2)}`;
  }

  varianceClass(shift: any) {
    const variance = Number(shift?.variance || 0);
    if (variance === 0) return '';
    return variance > 0 ? 'border-emerald-300 bg-emerald-50/40' : 'border-rose-300 bg-rose-50/40';
  }

  t(key: string) {
    return this.i18n.t(key);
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
