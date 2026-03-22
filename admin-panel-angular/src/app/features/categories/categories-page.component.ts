import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { I18nService } from '../../core/services/i18n.service';

interface CategoryRow {
  id: number;
  nameEn: string;
  nameKm: string;
  parentId: number | null;
  active: boolean;
}

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [NgFor, NgIf, NgClass, FormsModule, DecimalPipe, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">

      <!-- Header -->
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="category" size="1.2rem" ariaHidden="true"></app-icon>
              {{ t('categories.label') }}
            </div>
            <div class="pos-heading">{{ t('categories.heading') }}</div>
            <div class="pos-subtitle">{{ t('categories.subtitle') }}</div>
          </div>
          <div class="flex items-center gap-2">
            <button class="pos-secondary-button" (click)="load()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
              {{ t('categories.btn_refresh') }}
            </button>
            <button class="pos-button" (click)="openNew()">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              {{ t('categories.btn_new') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Stats -->
      <div class="grid gap-4 md:grid-cols-3">
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('categories.stat_total') }}</div>
          <div class="text-2xl font-semibold text-slate-900">{{ categories().length }}</div>
          <div class="text-xs text-slate-400">{{ rootCount() }} root · {{ childCount() }} {{ t('categories.stat_total_sub') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('categories.stat_active') }}</div>
          <div class="text-2xl font-semibold text-emerald-700">{{ totalActive() }}</div>
          <div class="text-xs text-slate-400">{{ t('categories.stat_active_sub') }}</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">{{ t('categories.stat_inactive') }}</div>
          <div class="text-2xl font-semibold text-slate-400">{{ totalInactive() }}</div>
          <div class="text-xs text-slate-400">{{ t('categories.stat_inactive_sub') }}</div>
        </div>
      </div>

      <!-- Create / Edit form (shown when form is open) -->
      <div class="pos-section" *ngIf="showForm()">
        <div class="flex items-center justify-between gap-4">
          <div>
            <div class="pos-label">{{ editingId() !== null ? t('categories.form_edit_label') : t('categories.form_new_label') }}</div>
            <div class="text-lg font-semibold text-slate-900">
              {{ editingId() !== null ? t('categories.form_edit_sub') : t('categories.form_new_sub') }}
            </div>
          </div>
          <button class="pos-secondary-button" (click)="closeForm()">
            <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
            {{ t('categories.btn_cancel') }}
          </button>
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label class="pos-label">{{ t('categories.form_name_km') }} <span class="text-rose-500">*</span></label>
            <input class="pos-input" [(ngModel)]="form.nameKm" placeholder="ឧ. ម្ហូបសំខាន់" />
          </div>
          <div>
            <label class="pos-label">{{ t('categories.form_name_en') }} <span class="text-rose-500">*</span></label>
            <input class="pos-input" [(ngModel)]="form.nameEn" placeholder="e.g. Main Dishes" />
          </div>
          <div>
            <label class="pos-label">{{ t('categories.form_parent') }}</label>
            <select class="pos-input" [(ngModel)]="form.parentId">
              <option [ngValue]="null">{{ t('categories.form_parent_none') }}</option>
              <option *ngFor="let c of rootCategories()"
                [ngValue]="c.id"
                [disabled]="c.id === editingId()">
                {{ c.nameKm }} · {{ c.nameEn }}
              </option>
            </select>
            <p class="mt-1 text-xs text-slate-400">{{ t('categories.form_parent_hint') }}</p>
          </div>
          <div class="flex flex-col gap-2">
            <label class="pos-label">{{ t('categories.form_status') }}</label>
            <label class="toggle-card">
              <input type="checkbox" [(ngModel)]="form.active" />
              <span>{{ t('categories.form_status_active') }}</span>
            </label>
          </div>
        </div>

        <div class="mt-4 flex items-center gap-3">
          <button class="pos-button"
            (click)="save()"
            [disabled]="saving() || !form.nameEn.trim() || !form.nameKm.trim()">
            <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
            {{ saving() ? t('categories.btn_saving') : editingId() !== null ? t('categories.btn_update') : t('categories.btn_create') }}
          </button>
          <button class="pos-secondary-button" (click)="closeForm()">{{ t('categories.btn_cancel') }}</button>
        </div>
      </div>

      <!-- Table -->
      <div class="pos-section">
        <div class="flex items-center justify-between gap-4">
          <div>
            <div class="pos-label">{{ t('categories.list_label') }}</div>
            <div class="text-lg font-semibold text-slate-900">{{ t('categories.list_subtitle') }}</div>
          </div>
          <div class="pos-tag">{{ categories().length }} {{ t('categories.list_count') }}</div>
        </div>

        <!-- Search filter -->
        <div class="mt-3">
          <input class="pos-input md:w-72" [placeholder]="t('categories.filter_placeholder')"
            [(ngModel)]="filterQuery" />
        </div>

        <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('categories.th_name_km') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('categories.th_name_en') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('categories.th_parent') }}</th>
                <th class="px-4 py-3 text-left font-semibold text-slate-600">{{ t('categories.th_status') }}</th>
                <th class="px-4 py-3 text-right font-semibold text-slate-600">{{ t('categories.th_actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <ng-container *ngFor="let cat of filteredCategories()">
                <tr class="align-middle hover:bg-slate-50 transition-colors"
                  [ngClass]="{
                    'bg-indigo-50/50': editingId() === cat.id,
                    'opacity-50': !cat.active
                  }">
                  <td class="px-4 py-3">
                    <div class="font-medium text-slate-900">{{ cat.nameKm }}</div>
                    <div class="text-xs text-slate-400" *ngIf="cat.parentId">
                      <app-icon name="subdirectory_arrow_right" size="0.85rem" ariaHidden="true"></app-icon>
                      {{ t('categories.sub_category') }}
                    </div>
                  </td>
                  <td class="px-4 py-3 text-slate-700">{{ cat.nameEn }}</td>
                  <td class="px-4 py-3 text-slate-500 text-xs">
                    <span *ngIf="cat.parentId" class="flex items-center gap-1">
                      <app-icon name="folder" size="0.85rem" ariaHidden="true"></app-icon>
                      {{ parentName(cat.parentId) }}
                    </span>
                    <span *ngIf="!cat.parentId" class="text-slate-300">—</span>
                  </td>
                  <td class="px-4 py-3">
                    <span class="pos-pill" [ngClass]="cat.active ? 'pos-pill-success' : 'pos-pill-muted'">
                      {{ cat.active ? t('categories.status_active') : t('categories.status_inactive') }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex justify-end gap-2">
                      <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="startEdit(cat)"
                        *ngIf="editingId() !== cat.id">
                        <app-icon name="edit" size="0.9rem" ariaHidden="true"></app-icon>
                        {{ t('categories.btn_edit') }}
                      </button>
                      <span class="text-xs text-indigo-600 font-medium px-2 py-1.5"
                        *ngIf="editingId() === cat.id">{{ t('categories.btn_editing') }}</span>
                      <button class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        [ngClass]="cat.active ? 'text-slate-600' : 'text-emerald-600'"
                        (click)="toggleActive(cat)"
                        [disabled]="toggling() === cat.id">
                        {{ toggling() === cat.id ? '…' : cat.active ? t('categories.btn_deactivate') : t('categories.btn_activate') }}
                      </button>
                    </div>
                  </td>
                </tr>
              </ng-container>
              <tr *ngIf="filteredCategories().length === 0 && categories().length > 0">
                <td colspan="5" class="px-4 py-6 text-center text-sm text-slate-400">
                  {{ t('categories.empty_filter') }} "{{ filterQuery }}".
                </td>
              </tr>
              <tr *ngIf="categories().length === 0">
                <td colspan="5" class="px-4 py-8 text-center text-sm text-slate-400">
                  {{ t('categories.empty_all') }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>
  `,
  styles: []
})
export class CategoriesPageComponent {
  private api   = inject(ApiService);
  private toast = inject(ToastService);
  private i18n  = inject(I18nService);

  t = (key: string) => this.i18n.t(key);

  categories = signal<CategoryRow[]>([]);
  saving     = signal(false);
  toggling   = signal<number | null>(null);
  editingId  = signal<number | null>(null);
  showForm   = signal(false);

  filterQuery = '';

  form: { nameEn: string; nameKm: string; parentId: number | null; active: boolean } = {
    nameEn: '',
    nameKm: '',
    parentId: null,
    active: true
  };

  // -------------------------------------------------------------------------
  // Computed
  // -------------------------------------------------------------------------

  totalActive   = computed(() => this.categories().filter(c => c.active).length);
  totalInactive = computed(() => this.categories().filter(c => !c.active).length);
  rootCount     = computed(() => this.categories().filter(c => !c.parentId).length);
  childCount    = computed(() => this.categories().filter(c => !!c.parentId).length);

  /** Active root categories available as parent options */
  rootCategories = computed(() =>
    this.categories().filter(c => c.active && !c.parentId)
  );

  /** Categories matching the filter query */
  filteredCategories = computed(() => {
    const q = this.filterQuery.toLowerCase().trim();
    if (!q) return this.categories();
    return this.categories().filter(c =>
      c.nameEn.toLowerCase().includes(q) ||
      c.nameKm.toLowerCase().includes(q)
    );
  });

  constructor() {
    this.load();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.showForm()) this.closeForm();
  }

  // -------------------------------------------------------------------------
  // Data
  // -------------------------------------------------------------------------

  load(): void {
    this.api.get<CategoryRow[]>('/api/categories')
      .subscribe({ next: res => this.categories.set(res || []) });
  }

  parentName(parentId: number | null): string {
    if (!parentId) return '—';
    return this.categories().find(c => c.id === parentId)?.nameEn ?? `#${parentId}`;
  }

  // -------------------------------------------------------------------------
  // Form lifecycle
  // -------------------------------------------------------------------------

  openNew(): void {
    this.editingId.set(null);
    this.form = { nameEn: '', nameKm: '', parentId: null, active: true };
    this.showForm.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  startEdit(cat: CategoryRow): void {
    this.editingId.set(cat.id);
    this.form = {
      nameEn: cat.nameEn,
      nameKm: cat.nameKm,
      parentId: cat.parentId,
      active: cat.active
    };
    this.showForm.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.form = { nameEn: '', nameKm: '', parentId: null, active: true };
  }

  // -------------------------------------------------------------------------
  // Save (create or update)
  // -------------------------------------------------------------------------

  save(): void {
    if (!this.form.nameEn.trim() || !this.form.nameKm.trim()) {
      this.toast.error(this.i18n.t('categories.toast_both_required'));
      return;
    }

    this.saving.set(true);
    const payload = {
      nameEn: this.form.nameEn.trim(),
      nameKm: this.form.nameKm.trim(),
      parentId: this.form.parentId,
      active: this.form.active
    };

    const id = this.editingId();
    const req = id !== null
      ? this.api.put<CategoryRow>(`/api/categories/${id}`, payload)
      : this.api.post<CategoryRow>('/api/categories', payload);

    req.subscribe({
      next: () => {
        this.toast.success(id !== null ? this.i18n.t('categories.toast_updated') : this.i18n.t('categories.toast_created'));
        this.closeForm();
        this.load();
        this.saving.set(false);
      },
      error: err => {
        this.toast.error(err.error?.message || this.i18n.t('categories.toast_save_error'));
        this.saving.set(false);
      }
    });
  }

  // -------------------------------------------------------------------------
  // Toggle active / inactive
  // -------------------------------------------------------------------------

  toggleActive(cat: CategoryRow): void {
    this.toggling.set(cat.id);
    const payload = {
      nameEn: cat.nameEn,
      nameKm: cat.nameKm,
      parentId: cat.parentId,
      active: !cat.active
    };
    this.api.put<CategoryRow>(`/api/categories/${cat.id}`, payload).subscribe({
      next: () => {
        this.toggling.set(null);
        this.load();
      },
      error: err => {
        this.toast.error(err.error?.message || this.i18n.t('categories.toast_toggle_error'));
        this.toggling.set(null);
      }
    });
  }
}
