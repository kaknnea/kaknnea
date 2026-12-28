import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { I18nService } from '../../core/services/i18n.service';
import { MoreMenuComponent } from '../../shared/components/more-menu.component';

interface CategoryRow {
  id: number;
  nameEn: string;
  nameKm: string;
  parentId: number | null;
  active: boolean;
}

type CategoryStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

@Component({
  selector: 'app-categories-page',
  imports: [NgClass, FormsModule, IconComponent, MoreMenuComponent],
  template: `
    <div class="pos-page animate-slideUp category-workspace">
      <section class="category-hero">
        <div class="category-hero-top">
          <div>
            <div class="category-eyebrow">{{ t('categories.inventory_workspace') }}</div>
            <h1>{{ t('categories.heading') }}</h1>
          </div>
          <div class="category-hero-actions">
            <button class="category-primary-btn" type="button" (click)="openNew()">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              {{ t('categories.btn_new') }}
            </button>
            <button
              class="category-icon-btn"
              type="button"
              (click)="load()"
              [title]="t('categories.btn_refresh')"
            >
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>

        <div class="category-summary">
          <div class="category-metric">
            <strong>{{ categories().length }}</strong>
            <span>{{ t('categories.stat_total') }}</span>
          </div>
          <div class="category-metric">
            <strong>{{ totalActive() }}</strong>
            <span>{{ t('categories.stat_active') }}</span>
          </div>
          <div class="category-metric">
            <strong>{{ rootCount() }}</strong>
            <span>{{ t('categories.main_categories') }}</span>
          </div>
          <div class="category-metric">
            <strong>{{ childCount() }}</strong>
            <span>{{ t('categories.subcategories') }}</span>
          </div>
        </div>
        <div class="category-bar">
          <span class="category-bar-blue"></span>
          <span class="category-bar-green"></span>
          <span class="category-bar-orange"></span>
          <span class="category-bar-gray"></span>
        </div>
      </section>

      @if (showForm()) {
        <div class="category-modal-backdrop" (click)="closeForm()">
          <section class="category-form-card category-drawer" (click)="$event.stopPropagation()">
            <div class="category-form-header">
              <div>
                <div class="category-section-label">
                  {{
                    editingId() !== null
                      ? t('categories.form_edit_label')
                      : t('categories.form_new_label')
                  }}
                </div>
                <h2>
                  {{
                    editingId() !== null ? form.nameEn || form.nameKm : t('categories.btn_create')
                  }}
                </h2>
              </div>
              <button
                class="category-icon-btn"
                type="button"
                (click)="closeForm()"
                [title]="t('common.close')"
              >
                <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="category-form-grid">
              <div>
                <label class="category-field-label"
                  >{{ t('categories.form_name_km') }} <span>*</span></label
                >
                <input class="category-input" [(ngModel)]="form.nameKm" placeholder="ឧ. ប្រហិត" />
              </div>
              <div>
                <label class="category-field-label"
                  >{{ t('categories.form_name_en') }} <span>*</span></label
                >
                <input
                  class="category-input"
                  [(ngModel)]="form.nameEn"
                  [placeholder]="t('categories.placeholder_name_en')"
                />
              </div>
              <div>
                <label class="category-field-label">{{ t('categories.form_parent') }}</label>
                <select class="category-input" [(ngModel)]="form.parentId">
                  <option [ngValue]="null">{{ t('categories.form_parent_none') }}</option>
                  @for (c of rootCategories(); track c) {
                    <option [ngValue]="c.id" [disabled]="c.id === editingId()">
                      {{ c.nameKm }} · {{ c.nameEn }}
                    </option>
                  }
                </select>
              </div>
              <div>
                <label class="category-field-label">{{ t('categories.form_status') }}</label>
                <label class="category-toggle" [class.category-toggle-checked]="form.active">
                  <input type="checkbox" [(ngModel)]="form.active" />
                  <span class="category-toggle-box">
                    <app-icon name="check" size="0.9rem" ariaHidden="true"></app-icon>
                  </span>
                  <strong>{{ t('categories.status_active') }}</strong>
                </label>
              </div>
            </div>
            <div class="category-form-actions">
              <button class="category-secondary-btn" type="button" (click)="closeForm()">
                {{ t('categories.btn_cancel') }}
              </button>
              <button
                class="category-primary-btn"
                type="button"
                (click)="save()"
                [disabled]="saving() || !form.nameEn.trim() || !form.nameKm.trim()"
              >
                <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
                {{ saving() ? t('categories.btn_saving') : t('common.save') }}
              </button>
            </div>
          </section>
        </div>
      }

      <section class="category-table-section">
        <div class="category-toolbar">
          <div class="category-search">
            <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
            <input [placeholder]="t('categories.filter_placeholder')" [(ngModel)]="filterQuery" />
          </div>
          <select class="category-filter" [(ngModel)]="statusFilter">
            <option value="ALL">{{ t('categories.all_status') }}</option>
            <option value="ACTIVE">{{ t('categories.status_active') }}</option>
            <option value="INACTIVE">{{ t('categories.status_inactive') }}</option>
          </select>
          <button
            class="category-secondary-btn"
            type="button"
            (click)="clearFilters()"
            [title]="t('categories.clear_filters')"
          >
            <app-icon name="close" size="0.9rem" ariaHidden="true"></app-icon>
            {{ t('common.clear') }}
          </button>
        </div>

        <div class="category-subtoolbar">
          <span>{{ filteredCategories().length }} {{ t('categories.list_count') }}</span>
          <span
            >{{ rootCount() }} {{ t('categories.main_short') }} · {{ childCount() }}
            {{ t('categories.sub_short') }}</span
          >
        </div>

        <div class="category-table">
          <div class="category-table-header">
            <div>{{ t('categories.heading') }}</div>
            <div>{{ t('categories.th_parent') }}</div>
            <div>{{ t('type') }}</div>
            <div>{{ t('categories.th_status') }}</div>
            <div class="category-action-col">{{ t('categories.th_actions') }}</div>
          </div>

          @for (cat of filteredCategories(); track cat) {
            <div
              class="category-row"
              [class.category-row-muted]="!cat.active"
              [class.category-row-editing]="editingId() === cat.id"
            >
              <div class="category-name-cell">
                <strong>{{ cat.nameKm || cat.nameEn }}</strong>
                <span>{{ cat.nameEn || cat.nameKm }}</span>
              </div>
              <div class="category-parent-cell">
                @if (cat.parentId) {
                  <span>
                    <app-icon name="folder" size="0.95rem" ariaHidden="true"></app-icon>
                    {{ parentName(cat.parentId) }}
                  </span>
                } @else {
                  —
                }
              </div>
              <div>
                <span class="category-type-pill" [class.category-type-pill-child]="cat.parentId">
                  {{ cat.parentId ? t('categories.sub_category') : t('categories.main_category') }}
                </span>
              </div>
              <div>
                <span
                  class="category-status-pill"
                  [ngClass]="cat.active ? 'category-status-active' : 'category-status-inactive'"
                >
                  {{ cat.active ? t('categories.status_active') : t('categories.status_inactive') }}
                </span>
              </div>
              <div class="category-action-col">
                <app-more-menu
                  [items]="[
                    { label: t('categories.btn_edit'), action: 'edit' },
                    {
                      label: cat.active
                        ? t('categories.btn_deactivate')
                        : t('categories.btn_activate'),
                      action: 'toggle',
                    },
                  ]"
                  (select)="handleCategoryAction($event, cat)"
                >
                </app-more-menu>
              </div>
            </div>
          }

          @if (filteredCategories().length === 0) {
            <div class="category-empty">
              {{
                categories().length === 0
                  ? t('categories.empty_all')
                  : t('categories.empty_filter') + ' "' + filterQuery + '".'
              }}
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .category-workspace {
        display: grid;
        gap: 1.25rem;
      }

      .category-hero {
        background: #eef5f4;
        border-bottom: 1px solid #d7e0dc;
        margin: -24px -24px 0;
        padding: 24px 24px 28px;
      }

      .category-hero-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }

      .category-eyebrow,
      .category-section-label {
        color: #3d514b;
        font-size: 0.72rem;
        font-weight: 850;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }

      .category-hero h1 {
        color: #142033;
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 850;
        letter-spacing: 0;
        line-height: 1.05;
        margin: 0.35rem 0 0;
      }

      .category-hero-actions,
      .category-form-actions,
      .category-toolbar {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
      }

      .category-primary-btn,
      .category-secondary-btn,
      .category-icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        min-height: 2.65rem;
        border-radius: 0.35rem;
        font-weight: 800;
        cursor: pointer;
        transition:
          background 120ms ease,
          border-color 120ms ease,
          color 120ms ease;
      }

      .category-primary-btn {
        border: 1px solid #1f8f19;
        background: #1f8f19;
        color: #fff;
        padding: 0 1.25rem;
      }

      .category-primary-btn:disabled {
        opacity: 0.58;
        cursor: not-allowed;
      }

      .category-secondary-btn,
      .category-icon-btn {
        border: 1px solid #c9d7df;
        background: #fff;
        color: #334155;
        padding: 0 0.95rem;
      }

      .category-icon-btn {
        width: 2.65rem;
        padding: 0;
      }

      .category-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 2rem;
        margin-top: 2rem;
      }

      .category-metric {
        display: grid;
        gap: 0.35rem;
        min-width: 0;
      }

      .category-metric strong {
        color: #142033;
        font-size: 1.65rem;
        font-weight: 850;
        line-height: 1;
      }

      .category-metric span {
        color: #475569;
        font-size: 0.9rem;
        font-weight: 700;
      }

      .category-bar {
        display: grid;
        grid-template-columns: 1.1fr 0.8fr 0.55fr 0.45fr;
        height: 1rem;
        overflow: hidden;
        border-radius: 0.2rem;
        margin-top: 1.75rem;
        background: #d6dee3;
      }

      .category-bar-blue {
        background: #5aa9e8;
      }
      .category-bar-green {
        background: #1f9d1b;
      }
      .category-bar-orange {
        background: #ff7a00;
      }
      .category-bar-gray {
        background: #b9c3ca;
      }

      .category-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 320;
        display: flex;
        justify-content: flex-end;
        background: rgba(15, 23, 42, 0.42);
        backdrop-filter: blur(2px);
      }

      .category-form-card,
      .category-table-section {
        background: #fff;
        border: 1px solid #dbe5e0;
        border-radius: 0.75rem;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        padding: 1rem;
      }

      .category-drawer {
        width: min(520px, 100vw);
        height: 100vh;
        border-top: 0;
        border-right: 0;
        border-bottom: 0;
        border-radius: 0;
        box-shadow: -18px 0 48px rgba(15, 23, 42, 0.24);
        display: flex;
        flex-direction: column;
        padding: 1.25rem;
        animation: categoryDrawerIn 140ms ease-out;
      }

      @keyframes categoryDrawerIn {
        from {
          transform: translateX(24px);
          opacity: 0.7;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      .category-form-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding-bottom: 0.9rem;
        border-bottom: 1px solid #e2e8f0;
      }

      .category-form-header h2 {
        color: #142033;
        font-size: 1.25rem;
        font-weight: 850;
        margin: 0.25rem 0 0;
      }

      .category-form-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.85rem;
        margin-top: 1rem;
      }

      .category-drawer .category-form-grid {
        grid-template-columns: 1fr;
        align-content: start;
      }

      .category-field-label {
        display: block;
        color: #475569;
        font-size: 0.78rem;
        font-weight: 800;
        margin-bottom: 0.35rem;
      }

      .category-field-label span {
        color: #e11d48;
      }

      .category-input,
      .category-search input,
      .category-filter {
        width: 100%;
        min-height: 2.8rem;
        border: 1px solid #cfdbe5;
        border-radius: 0.35rem;
        background: #fff;
        color: #142033;
        font-weight: 700;
        padding: 0 0.8rem;
        outline: none;
      }

      .category-input:focus,
      .category-search input:focus,
      .category-filter:focus {
        border-color: #1f8f19;
        box-shadow: 0 0 0 1px rgba(31, 143, 25, 0.2);
      }

      .category-toggle {
        min-height: 2.8rem;
        display: flex;
        align-items: center;
        gap: 0.65rem;
        border: 1px solid #cfdbe5;
        border-radius: 0.35rem;
        padding: 0 0.85rem;
        cursor: pointer;
        color: #334155;
      }

      .category-toggle input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
      }

      .category-toggle-box {
        width: 1.35rem;
        height: 1.35rem;
        border-radius: 0.3rem;
        border: 1.5px solid #c7d6d0;
        background: #fff;
        color: transparent;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .category-toggle-checked {
        border-color: rgba(32, 115, 92, 0.32);
        background: rgba(32, 115, 92, 0.06);
      }

      .category-toggle-checked .category-toggle-box {
        background: #20735c;
        border-color: #20735c;
        color: #fff;
      }

      .category-toggle:not(.category-toggle-checked) .category-toggle-box app-icon {
        opacity: 0;
      }

      .category-form-actions {
        justify-content: flex-end;
        margin-top: auto;
        padding-top: 0.9rem;
        border-top: 1px solid #e2e8f0;
      }

      .category-table-section {
        padding: 0.85rem;
      }

      .category-toolbar {
        justify-content: space-between;
        padding: 0.2rem 0.2rem 0.85rem;
      }

      .category-search {
        flex: 1 1 360px;
        max-width: 560px;
        display: flex;
        align-items: center;
        gap: 0.55rem;
        border: 1px solid #cfdbe5;
        border-radius: 0.35rem;
        background: #fff;
        padding: 0 0.75rem;
      }

      .category-search input {
        border: 0;
        box-shadow: none;
        padding: 0;
      }

      .category-filter {
        width: 190px;
      }

      .category-subtoolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 800;
        padding: 0.15rem 0.2rem 0.75rem;
      }

      .category-table {
        border: 1px solid #dbe5e0;
        border-radius: 0.35rem;
        overflow: hidden;
        background: #fff;
      }

      .category-table-header,
      .category-row {
        display: grid;
        grid-template-columns: minmax(260px, 1.45fr) minmax(180px, 1fr) 160px 140px 110px;
        align-items: center;
        gap: 1rem;
        min-width: 900px;
      }

      .category-table-header {
        background: #f8fafc;
        border-bottom: 1px solid #dbe5e0;
        color: #334155;
        font-size: 0.76rem;
        font-weight: 850;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        padding: 0.9rem 1rem;
      }

      .category-row {
        border-bottom: 1px solid #e2e8f0;
        padding: 0.85rem 1rem;
        color: #142033;
      }

      .category-row:last-child {
        border-bottom: 0;
      }

      .category-row:hover {
        background: #f8fbfa;
      }

      .category-row-muted {
        opacity: 0.62;
      }

      .category-row-editing {
        background: #eef8f5;
      }

      .category-name-cell {
        display: grid;
        gap: 0.2rem;
        min-width: 0;
      }

      .category-name-cell strong {
        color: #142033;
        font-weight: 850;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .category-name-cell span {
        color: #64748b;
        font-size: 0.8rem;
        font-weight: 700;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .category-parent-cell span {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        color: #475569;
        font-weight: 700;
      }

      .category-type-pill,
      .category-status-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.35rem;
        padding: 0.32rem 0.55rem;
        font-size: 0.72rem;
        font-weight: 850;
      }

      .category-type-pill {
        background: #eef6f2;
        color: #27695c;
        border: 1px solid #d2e6de;
      }

      .category-type-pill-child {
        background: #eff6ff;
        color: #1d4ed8;
        border-color: #bfdbfe;
      }

      .category-status-active {
        background: #dcfce7;
        color: #15803d;
        border: 1px solid #86efac;
      }

      .category-status-inactive {
        background: #f1f5f9;
        color: #64748b;
        border: 1px solid #cbd5e1;
      }

      .category-action-col {
        display: flex;
        justify-content: flex-end;
      }

      .category-empty {
        padding: 2.5rem 1rem;
        text-align: center;
        color: #64748b;
        font-weight: 700;
      }

      @media (max-width: 900px) {
        .category-hero {
          margin: -16px -16px 0;
          padding: 20px 16px 24px;
        }

        .category-hero-top,
        .category-subtoolbar {
          align-items: stretch;
          flex-direction: column;
        }

        .category-summary,
        .category-form-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 640px) {
        .category-summary,
        .category-form-grid {
          grid-template-columns: 1fr;
        }

        .category-filter,
        .category-search {
          width: 100%;
          max-width: none;
        }
      }
    `,
  ],
})
export class CategoriesPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);

  t = (key: string) => this.i18n.t(key);

  categories = signal<CategoryRow[]>([]);
  saving = signal(false);
  toggling = signal<number | null>(null);
  editingId = signal<number | null>(null);
  showForm = signal(false);

  filterQuery = '';
  statusFilter: CategoryStatusFilter = 'ALL';

  form: { nameEn: string; nameKm: string; parentId: number | null; active: boolean } = {
    nameEn: '',
    nameKm: '',
    parentId: null,
    active: true,
  };

  // -------------------------------------------------------------------------
  // Computed
  // -------------------------------------------------------------------------

  totalActive = computed(() => this.categories().filter(c => c.active).length);
  totalInactive = computed(() => this.categories().filter(c => !c.active).length);
  rootCount = computed(() => this.categories().filter(c => !c.parentId).length);
  childCount = computed(() => this.categories().filter(c => !!c.parentId).length);

  /** Active root categories available as parent options */
  rootCategories = computed(() => this.categories().filter(c => c.active && !c.parentId));

  /** Categories matching the filter query */
  filteredCategories = computed(() => {
    const q = this.filterQuery.toLowerCase().trim();
    return this.categories().filter(c => {
      const matchesQuery =
        !q ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameKm.toLowerCase().includes(q) ||
        this.parentName(c.parentId).toLowerCase().includes(q);
      const matchesStatus =
        this.statusFilter === 'ALL' ||
        (this.statusFilter === 'ACTIVE' && c.active) ||
        (this.statusFilter === 'INACTIVE' && !c.active);
      return matchesQuery && matchesStatus;
    });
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
    this.api
      .get<CategoryRow[]>('/api/categories')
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
  }

  startEdit(cat: CategoryRow): void {
    this.editingId.set(cat.id);
    this.form = {
      nameEn: cat.nameEn,
      nameKm: cat.nameKm,
      parentId: cat.parentId,
      active: cat.active,
    };
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.form = { nameEn: '', nameKm: '', parentId: null, active: true };
  }

  clearFilters(): void {
    this.filterQuery = '';
    this.statusFilter = 'ALL';
  }

  handleCategoryAction(action: string, cat: CategoryRow): void {
    if (action === 'edit') {
      this.startEdit(cat);
      return;
    }
    if (action === 'toggle') {
      this.toggleActive(cat);
    }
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
      active: this.form.active,
    };

    const id = this.editingId();
    const req =
      id !== null
        ? this.api.put<CategoryRow>(`/api/categories/${id}`, payload)
        : this.api.post<CategoryRow>('/api/categories', payload);

    req.subscribe({
      next: () => {
        this.toast.success(
          id !== null
            ? this.i18n.t('categories.toast_updated')
            : this.i18n.t('categories.toast_created')
        );
        this.closeForm();
        this.load();
        this.saving.set(false);
      },
      error: err => {
        this.toast.error(err.error?.message || this.i18n.t('categories.toast_save_error'));
        this.saving.set(false);
      },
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
      active: !cat.active,
    };
    this.api.put<CategoryRow>(`/api/categories/${cat.id}`, payload).subscribe({
      next: () => {
        this.toggling.set(null);
        this.load();
      },
      error: err => {
        this.toast.error(err.error?.message || this.i18n.t('categories.toast_toggle_error'));
        this.toggling.set(null);
      },
    });
  }
}
