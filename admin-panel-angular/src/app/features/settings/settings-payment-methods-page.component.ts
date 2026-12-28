import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { PaymentMethodSetting } from './settings.models';

@Component({
  selector: 'app-settings-payment-methods-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="payments" size="1rem" ariaHidden="true"></app-icon>
            Tender master
          </div>
          <div class="pos-heading">Payment Methods</div>
          <div class="pos-subtitle">
            Manage payment methods used by POS tendering, receivables, and sales reporting.
          </div>
        </div>
        <button class="pos-button" routerLink="/settings/payment-methods/new">
          <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
          New payment method
        </button>
      </div>

      <div class="settings-domain-card-body">
        <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_auto]">
          <input
            class="pos-input"
            [(ngModel)]="query"
            (keyup.enter)="reload()"
            placeholder="Search code or label"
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
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Label</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Tender Type</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Display Order</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              @for (method of methods(); track method) {
                <tr class="hover:bg-slate-50">
                  <td class="px-4 py-3 font-semibold text-slate-900">{{ method.code }}</td>
                  <td class="px-4 py-3 text-slate-700">{{ method.name }}</td>
                  <td class="px-4 py-3 text-slate-500">{{ method.cash ? 'Cash' : 'Non-cash' }}</td>
                  <td class="px-4 py-3 text-right text-slate-500">{{ method.displayOrder }}</td>
                  <td class="px-4 py-3">
                    <span
                      class="pos-pill"
                      [ngClass]="method.active ? 'pos-pill-success' : 'pos-pill-muted'"
                    >
                      {{ method.active ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex justify-end gap-2">
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="edit(method)"
                      >
                        Edit
                      </button>
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="toggleStatus(method)"
                      >
                        {{ method.active ? 'Deactivate' : 'Activate' }}
                      </button>
                    </div>
                  </td>
                </tr>
              }
              @if (!methods().length) {
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-sm text-slate-400">
                    No payment methods match the current filters.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-xs text-slate-400">
            Page {{ page() + 1 }} of {{ totalPages() || 1 }} · {{ totalElements() }} payment methods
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
export class SettingsPaymentMethodsPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);
  private router = inject(Router);

  query = '';
  activeFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';
  page = signal(0);
  size = 20;
  methods = signal<PaymentMethodSetting[]>([]);
  totalPages = signal(0);
  totalElements = signal(0);

  constructor() {
    this.reload();
  }

  reload() {
    this.settings
      .listPaymentMethods({
        q: this.query,
        active: this.activeFilter === 'ALL' ? null : this.activeFilter === 'ACTIVE',
        page: this.page(),
        size: this.size,
      })
      .subscribe({
        next: res => {
          this.methods.set(res.content || []);
          this.totalPages.set(res.totalPages || 0);
          this.totalElements.set(res.totalElements || 0);
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to load payment methods'),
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

  edit(method: PaymentMethodSetting) {
    this.router.navigate(['/settings/payment-methods', method.id, 'edit']);
  }

  toggleStatus(method: PaymentMethodSetting) {
    this.settings.updatePaymentMethodStatus(method.id!, !method.active).subscribe({
      next: () => {
        this.toast.success(`Payment method ${method.active ? 'deactivated' : 'activated'}`);
        this.reload();
      },
      error: err =>
        this.toast.error(err?.error?.message || 'Failed to update payment method status'),
    });
  }
}
