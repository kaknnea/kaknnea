import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-stores-page',
  imports: [FormsModule, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="store" size="1.2rem" ariaHidden="true"></app-icon> Locations
            </div>
            <div class="pos-heading">Stores</div>
            <div class="pos-subtitle">
              Configure transfer destinations and operational contact points.
            </div>
          </div>
          <div class="flex gap-2">
            <div class="pos-tag">{{ stores().length }} stores</div>
            <button class="pos-secondary-button" (click)="load()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-[0.9fr_1.3fr]">
        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">Store Form</div>
              <div class="text-lg font-semibold text-slate-900">
                {{ isEditing() ? 'Edit store' : 'Add store' }}
              </div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="resetForm()">
              Reset
            </button>
          </div>

          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">Name</label>
              <input class="pos-input" placeholder="Store name" [(ngModel)]="form.name" />
            </div>
            <div>
              <label class="pos-label">Phone</label>
              <input class="pos-input" placeholder="+855..." [(ngModel)]="form.phone" />
            </div>
            <div>
              <label class="pos-label">Address</label>
              <textarea
                class="pos-input min-h-[120px]"
                placeholder="Store address"
                [(ngModel)]="form.address"
              ></textarea>
            </div>
          </div>

          <div class="mt-4">
            <button class="pos-button" (click)="save()">
              <app-icon
                [name]="isEditing() ? 'save' : 'add_business'"
                size="1rem"
                ariaHidden="true"
              ></app-icon>
              {{ isEditing() ? 'Save Store' : 'Add Store' }}
            </button>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">Store List</div>
              <div class="text-lg font-semibold text-slate-900">Transfer-ready locations</div>
            </div>
            <input
              class="pos-input !min-h-0 w-64 px-3 py-2"
              placeholder="Search store"
              [(ngModel)]="query"
            />
          </div>

          <div class="mt-4 grid gap-3">
            @for (store of filteredStores(); track store) {
              <div class="rounded-2xl border border-slate-200 bg-white/80 p-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="font-semibold text-slate-900">{{ store.name }}</div>
                    <div class="mt-1 text-sm text-slate-600">{{ store.phone || 'No phone' }}</div>
                    <div class="text-xs text-slate-400">{{ store.address || 'No address' }}</div>
                  </div>
                  <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="edit(store)">
                    Edit
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class StoresPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  stores = signal<any[]>([]);
  query = '';
  form: any = this.emptyForm();
  isEditing = computed(() => !!this.form.id);
  filteredStores = computed(() => {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.stores();
    return this.stores().filter(store =>
      [store.name, store.phone, store.address].some((value: string) =>
        (value || '').toLowerCase().includes(q)
      )
    );
  });

  constructor() {
    this.load();
  }

  private emptyForm() {
    return { id: null, name: '', phone: '', address: '' };
  }

  load() {
    this.api.get<any[]>('/api/stores').subscribe({
      next: res => this.stores.set(res || []),
      error: err => this.toast.error(err.error?.message || 'Failed to load stores'),
    });
  }

  resetForm() {
    this.form = this.emptyForm();
  }

  edit(store: any) {
    this.form = { ...store };
  }

  save() {
    if (!this.form.name.trim()) {
      this.toast.error('Store name is required');
      return;
    }
    const payload = {
      name: this.form.name.trim(),
      phone: this.form.phone?.trim() || null,
      address: this.form.address?.trim() || null,
    };
    const action = this.form.id
      ? this.api.put(`/api/stores/${this.form.id}`, payload)
      : this.api.post('/api/stores', payload);
    action.subscribe({
      next: () => {
        this.toast.success(this.form.id ? 'Store updated' : 'Store created');
        this.resetForm();
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to save store'),
    });
  }
}
