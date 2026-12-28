import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { CurrencySetting } from './settings.models';

@Component({
  selector: 'app-settings-currencies-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="attach_money" size="1rem" ariaHidden="true"></app-icon> Monetary setup
          </div>
          <div class="pos-heading">Currencies</div>
          <div class="pos-subtitle">
            Manage currency masters used by settings, suppliers, price lists, and reporting
            defaults.
          </div>
        </div>
        <button class="pos-button" routerLink="/settings/currencies/new">
          <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
          New currency
        </button>
      </div>

      <div class="settings-domain-card-body">
        <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_auto]">
          <input
            class="pos-input"
            [(ngModel)]="query"
            (keyup.enter)="reload()"
            placeholder="Search code, name, or symbol"
          />
          <select class="pos-input" [(ngModel)]="activeFilter" (change)="reload()">
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <button class="pos-secondary-button" (click)="clearFilters()">Clear</button>
        </div>

        <div class="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Code</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Name</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Symbol</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Rate</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              @for (currency of currencies(); track currency) {
                <tr class="hover:bg-slate-50">
                  <td class="px-4 py-3 font-semibold text-slate-900">{{ currency.code }}</td>
                  <td class="px-4 py-3 text-slate-700">{{ currency.name }}</td>
                  <td class="px-4 py-3 text-slate-500">{{ currency.symbol }}</td>
                  <td class="px-4 py-3 text-right text-slate-500">{{ currency.exchangeRate }}</td>
                  <td class="px-4 py-3">
                    <span
                      class="pos-pill"
                      [ngClass]="currency.active ? 'pos-pill-success' : 'pos-pill-muted'"
                    >
                      {{
                        currency.defaultCurrency
                          ? 'Default'
                          : currency.active
                            ? 'Active'
                            : 'Inactive'
                      }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex justify-end gap-2">
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="edit(currency)"
                      >
                        Edit
                      </button>
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="toggleStatus(currency)"
                      >
                        {{ currency.active ? 'Deactivate' : 'Activate' }}
                      </button>
                    </div>
                  </td>
                </tr>
              }
              @if (!currencies().length) {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-sm text-slate-400">
                    No currencies match the current filters.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-xs text-slate-400">
            Page {{ page() + 1 }} of {{ totalPages() || 1 }} · {{ totalElements() }} currencies
          </div>
          <div class="flex gap-2">
            <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">
              Prev
            </button>
            <button
              class="pos-secondary-button"
              (click)="nextPage()"
              [disabled]="page() + 1 >= totalPages()"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css'],
})
export class SettingsCurrenciesPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);
  private router = inject(Router);

  query = '';
  activeFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';
  page = signal(0);
  size = 20;
  currencies = signal<CurrencySetting[]>([]);
  totalPages = signal(0);
  totalElements = signal(0);

  constructor() {
    this.reload();
  }

  reload() {
    this.settings
      .listCurrencies({
        q: this.query,
        active: this.activeFilter === 'ALL' ? null : this.activeFilter === 'ACTIVE',
        page: this.page(),
        size: this.size,
      })
      .subscribe({
        next: res => {
          this.currencies.set(res.content || []);
          this.totalPages.set(res.totalPages || 0);
          this.totalElements.set(res.totalElements || 0);
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to load currencies'),
      });
  }

  clearFilters() {
    this.query = '';
    this.activeFilter = 'ALL';
    this.page.set(0);
    this.reload();
  }

  previousPage() {
    if (this.page() === 0) return;
    this.page.set(this.page() - 1);
    this.reload();
  }

  nextPage() {
    if (this.page() + 1 >= this.totalPages()) return;
    this.page.set(this.page() + 1);
    this.reload();
  }

  edit(currency: CurrencySetting) {
    this.router.navigate(['/settings/currencies', currency.id, 'edit']);
  }

  toggleStatus(currency: CurrencySetting) {
    this.settings.updateCurrencyStatus(currency.id!, !currency.active).subscribe({
      next: () => {
        this.toast.success(`Currency ${currency.active ? 'deactivated' : 'activated'}`);
        this.reload();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to update currency status'),
    });
  }
}
