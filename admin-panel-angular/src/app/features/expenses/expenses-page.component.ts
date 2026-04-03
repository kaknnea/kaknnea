import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { I18nService } from '../../core/services/i18n.service';
import { CurrencyService } from '../../core/services/currency.service';
import { hasAuthPermission, hasAuthRole } from '../../core/auth/auth.store';

interface ExpenseCategory {
  id: number;
  nameEn: string;
  nameKm: string;
  color: string;
  active: boolean;
}

interface Expense {
  id: number;
  expenseNumber: string;
  expenseDate: string;
  categoryId: number;
  categoryNameEn: string;
  categoryNameKm: string;
  categoryColor: string;
  description: string;
  amount: number;
  paymentMethod: string;
  reference: string;
  note: string;
  status: string;
  createdByName: string;
  approvedByName: string;
  approvedAt: string;
  createdAt: string;
}

interface CategoryBreakdown {
  categoryId: number;
  categoryNameEn: string;
  categoryNameKm: string;
  categoryColor: string;
  total: number;
}

interface ExpenseSummary {
  totalThisMonth: number;
  totalLastMonth: number;
  countDraft: number;
  countApproved: number;
  byCategory: CategoryBreakdown[];
}

const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'KHQR', 'CARD', 'CHECK', 'OTHER'];
const COLOR_PRESETS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16', '#f97316'];

function emptyForm() {
  return {
    expenseDate: new Date().toISOString().slice(0, 10),
    categoryId: null as number | null,
    description: '',
    amount: 0,
    paymentMethod: 'CASH',
    reference: '',
    note: '',
  };
}

function emptyCatForm() {
  return { nameEn: '', nameKm: '', color: '#6366f1', active: true };
}

@Component({
  selector: 'app-expenses-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, DecimalPipe],
  template: `
    <!-- Access Denied state -->
    <div class="exp-access-denied" *ngIf="accessDenied()">
      <span class="material-symbols-outlined exp-denied-icon">lock</span>
      <h2 class="exp-denied-title">{{ t('expenses.access_denied_title') }}</h2>
      <p class="exp-denied-msg">{{ t('expenses.access_denied_msg') }}</p>
    </div>

    <div class="exp-page animate-slideUp" *ngIf="!accessDenied()">
      <!-- Header -->
      <div class="exp-header">
        <div class="exp-header-left">
          <h1 class="exp-title">{{ t('expenses.title') }}</h1>
          <p class="exp-subtitle">{{ t('expenses.subtitle') }}</p>
        </div>
        <div class="exp-header-actions">
          <button class="exp-btn-outline" (click)="activeTab() === 'expenses' ? load() : loadCategories()" [disabled]="loading()">
            <span class="material-symbols-outlined" style="font-size:1rem">refresh</span>
            {{ t('expenses.refresh') }}
          </button>
          <button class="exp-btn-primary" *ngIf="activeTab() === 'expenses'" (click)="openForm(null)" [disabled]="showForm()">
            <span class="material-symbols-outlined" style="font-size:1rem">add</span>
            {{ t('expenses.new_expense') }}
          </button>
          <button class="exp-btn-primary" *ngIf="activeTab() === 'categories'" (click)="openCatForm(null)" [disabled]="showCatForm()">
            <span class="material-symbols-outlined" style="font-size:1rem">add</span>
            {{ t('expenses.new_category') }}
          </button>
        </div>
      </div>

      <!-- Tabs -->
      <div class="exp-tabs">
        <button class="exp-tab" [class.active]="activeTab() === 'expenses'" (click)="activeTab.set('expenses')">
          <span class="material-symbols-outlined" style="font-size:1rem">receipt_long</span>
          {{ t('expenses.tab_expenses') }}
        </button>
        <button class="exp-tab" [class.active]="activeTab() === 'categories'" (click)="activeTab.set('categories')">
          <span class="material-symbols-outlined" style="font-size:1rem">label</span>
          {{ t('expenses.tab_categories') }}
        </button>
      </div>

      <!-- ─── EXPENSES TAB ─── -->
      <ng-container *ngIf="activeTab() === 'expenses'">

        <!-- Summary cards -->
        <div class="exp-summary-grid" *ngIf="summary()">
          <div class="exp-summary-card">
            <div class="exp-summary-label">{{ t('expenses.this_month') }}</div>
            <div class="exp-summary-value">{{ currencySymbol() }} {{ (summary()?.totalThisMonth || 0) | number:'1.2-2' }}</div>
          </div>
          <div class="exp-summary-card">
            <div class="exp-summary-label">{{ t('expenses.last_month') }}</div>
            <div class="exp-summary-value muted">{{ currencySymbol() }} {{ (summary()?.totalLastMonth || 0) | number:'1.2-2' }}</div>
          </div>
          <div class="exp-summary-card">
            <div class="exp-summary-label">{{ t('expenses.pending_approval') }}</div>
            <div class="exp-summary-value warning">{{ summary()?.countDraft || 0 }}</div>
          </div>
          <div class="exp-summary-card">
            <div class="exp-summary-label">{{ t('expenses.approved') }}</div>
            <div class="exp-summary-value success">{{ summary()?.countApproved || 0 }}</div>
          </div>
        </div>

        <!-- Filters -->
        <div class="exp-filters">
          <div class="exp-filter-row">
            <input class="pos-input exp-search" type="text" [(ngModel)]="searchQuery" [placeholder]="t('expenses.search_placeholder')" />
            <select class="pos-input exp-filter-select" [(ngModel)]="filterCategoryId" (ngModelChange)="load()">
              <option [ngValue]="null">{{ t('expenses.all_categories') }}</option>
              <option *ngFor="let cat of categories()" [ngValue]="cat.id">{{ lang() === 'km' ? cat.nameKm : cat.nameEn }}</option>
            </select>
            <select class="pos-input exp-filter-select" [(ngModel)]="filterStatus" (ngModelChange)="load()">
              <option value="">{{ t('expenses.all_statuses') }}</option>
              <option value="DRAFT">{{ t('expenses.status_draft') }}</option>
              <option value="APPROVED">{{ t('expenses.status_approved') }}</option>
            </select>
            <div class="exp-date-range">
              <input class="pos-input" type="date" [(ngModel)]="filterFrom" (ngModelChange)="load()" />
              <span class="exp-date-sep">–</span>
              <input class="pos-input" type="date" [(ngModel)]="filterTo" (ngModelChange)="load()" />
            </div>
            <button class="exp-btn-ghost" (click)="clearFilters()" *ngIf="hasFilters()">
              {{ t('expenses.clear_filters') }}
            </button>
          </div>
        </div>

        <!-- Delete confirmation inline -->
        <div class="exp-confirm-card" *ngIf="deleteConfirmId()">
          <span class="material-symbols-outlined exp-confirm-icon">warning</span>
          <p class="exp-confirm-msg">{{ t('expenses.delete_confirm') }}</p>
          <div class="exp-confirm-actions">
            <button class="exp-btn-ghost" (click)="deleteConfirmId.set(null)">{{ t('expenses.cancel') }}</button>
            <button class="exp-btn-danger" (click)="confirmDelete()">{{ t('expenses.delete') }}</button>
          </div>
        </div>

        <!-- Table -->
        <div class="exp-table-wrap" *ngIf="!loading(); else loadingTpl">
          <div *ngIf="filtered().length === 0" class="exp-empty">
            <span class="material-symbols-outlined exp-empty-icon">receipt_long</span>
            <p>{{ t('expenses.empty') }}</p>
            <button class="exp-btn-primary" (click)="openForm(null)">{{ t('expenses.new_expense') }}</button>
          </div>

          <table class="exp-table" *ngIf="filtered().length > 0">
            <thead>
              <tr>
                <th>{{ t('expenses.col_number') }}</th>
                <th>{{ t('expenses.col_date') }}</th>
                <th>{{ t('expenses.col_category') }}</th>
                <th>{{ t('expenses.col_description') }}</th>
                <th>{{ t('expenses.col_method') }}</th>
                <th class="text-right">{{ t('expenses.col_amount') }}</th>
                <th>{{ t('expenses.col_status') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let exp of filtered()" [class.exp-row-editing]="editingId() === exp.id">
                <td class="exp-num">{{ exp.expenseNumber || '—' }}</td>
                <td>{{ exp.expenseDate }}</td>
                <td>
                  <span class="exp-cat-pill" [style.background]="exp.categoryColor + '22'" [style.color]="exp.categoryColor">
                    {{ lang() === 'km' ? exp.categoryNameKm : exp.categoryNameEn }}
                  </span>
                </td>
                <td class="exp-desc">{{ exp.description }}</td>
                <td>
                  <span class="exp-method-badge">{{ t('expenses.method_' + (exp.paymentMethod?.toLowerCase() || 'cash')) }}</span>
                </td>
                <td class="text-right exp-amount">{{ currencySymbol() }} {{ exp.amount | number:'1.2-2' }}</td>
                <td>
                  <span class="exp-status-pill" [class.draft]="exp.status === 'DRAFT'" [class.approved]="exp.status === 'APPROVED'">
                    {{ exp.status === 'APPROVED' ? t('expenses.status_approved') : t('expenses.status_draft') }}
                  </span>
                </td>
                <td class="exp-actions">
                  <button class="exp-action-btn" (click)="openForm(exp)" *ngIf="exp.status !== 'APPROVED'" [title]="t('expenses.edit_expense')">
                    <span class="material-symbols-outlined">edit</span>
                  </button>
                  <button class="exp-action-btn success" (click)="approve(exp)" *ngIf="exp.status === 'DRAFT'" [title]="t('expenses.approve')">
                    <span class="material-symbols-outlined">check_circle</span>
                  </button>
                  <button class="exp-action-btn muted" (click)="revert(exp)" *ngIf="exp.status === 'APPROVED'" [title]="t('expenses.revert_to_draft')">
                    <span class="material-symbols-outlined">undo</span>
                  </button>
                  <button class="exp-action-btn danger" (click)="requestDelete(exp)" *ngIf="exp.status !== 'APPROVED'" [title]="t('expenses.delete')">
                    <span class="material-symbols-outlined">delete</span>
                  </button>
                </td>
              </tr>
            </tbody>
            <tfoot *ngIf="filtered().length > 0">
              <tr>
                <td colspan="5" class="exp-total-label">{{ t('expenses.total') }}</td>
                <td class="text-right exp-total-value">{{ currencySymbol() }} {{ filteredTotal() | number:'1.2-2' }}</td>
                <td colspan="2"></td>
              </tr>
            </tfoot>
          </table>
        </div>

      </ng-container>

      <!-- ─── CATEGORIES TAB ─── -->
      <ng-container *ngIf="activeTab() === 'categories'">

        <!-- Delete confirmation -->
        <div class="exp-confirm-card" *ngIf="deleteCatConfirmId()">
          <span class="material-symbols-outlined exp-confirm-icon">warning</span>
          <p class="exp-confirm-msg">{{ t('expenses.delete_category_confirm') }}</p>
          <div class="exp-confirm-actions">
            <button class="exp-btn-ghost" (click)="deleteCatConfirmId.set(null)">{{ t('expenses.cancel') }}</button>
            <button class="exp-btn-danger" (click)="confirmDeleteCat()">{{ t('expenses.delete') }}</button>
          </div>
        </div>

        <!-- Categories table -->
        <div class="exp-table-wrap" *ngIf="!loading(); else loadingTpl">
          <div *ngIf="categories().length === 0" class="exp-empty">
            <span class="material-symbols-outlined exp-empty-icon">label</span>
            <p>{{ t('expenses.cat_empty') }}</p>
            <button class="exp-btn-primary" (click)="openCatForm(null)">{{ t('expenses.new_category') }}</button>
          </div>

          <table class="exp-table" *ngIf="categories().length > 0">
            <thead>
              <tr>
                <th>{{ t('expenses.cat_color') }}</th>
                <th>{{ t('expenses.cat_name_en') }}</th>
                <th>{{ t('expenses.cat_name_km') }}</th>
                <th>{{ t('expenses.cat_active') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let cat of categories()">
                <td>
                  <span class="exp-cat-color-chip" [style.background]="cat.color"></span>
                </td>
                <td class="exp-cat-name">{{ cat.nameEn }}</td>
                <td class="exp-cat-name">{{ cat.nameKm }}</td>
                <td>
                  <span class="exp-status-pill" [class.approved]="cat.active" [class.draft]="!cat.active">
                    {{ cat.active ? t('common.active') : t('common.inactive') }}
                  </span>
                </td>
                <td class="exp-actions">
                  <button class="exp-action-btn" (click)="openCatForm(cat)" [title]="t('expenses.edit_category')">
                    <span class="material-symbols-outlined">edit</span>
                  </button>
                  <button class="exp-action-btn danger" (click)="requestDeleteCat(cat)" [title]="t('expenses.delete')">
                    <span class="material-symbols-outlined">delete</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

      </ng-container>

      <ng-template #loadingTpl>
        <div class="exp-loading">{{ t('expenses.loading') }}</div>
      </ng-template>
    </div>

    <div class="exp-modal-backdrop" *ngIf="showForm()" (click)="closeForm()">
      <div class="exp-modal-shell" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
        <div class="exp-form-card exp-form-modal">
          <div class="exp-form-header">
            <span class="exp-form-title">{{ editingId() ? t('expenses.edit_expense') : t('expenses.new_expense') }}</span>
            <button class="exp-btn-ghost-sm" type="button" (click)="closeForm()">✕</button>
          </div>
          <div class="exp-form-grid">
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.field_date') }}</label>
              <input class="pos-input" type="date" [(ngModel)]="form.expenseDate" />
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.field_category') }}</label>
              <select class="pos-input" [(ngModel)]="form.categoryId">
                <option [ngValue]="null">{{ t('expenses.select_category') }}</option>
                <option *ngFor="let cat of categories()" [ngValue]="cat.id">
                  {{ lang() === 'km' ? cat.nameKm : cat.nameEn }}
                </option>
              </select>
            </div>
            <div class="exp-field exp-field-wide">
              <label class="exp-label">{{ t('expenses.field_description') }}</label>
              <input class="pos-input" type="text" [(ngModel)]="form.description" [placeholder]="t('expenses.description_placeholder')" />
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.field_amount') }}</label>
              <input class="pos-input" type="number" min="0" step="0.01" [(ngModel)]="form.amount" />
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.field_payment_method') }}</label>
              <select class="pos-input" [(ngModel)]="form.paymentMethod">
                <option *ngFor="let m of paymentMethods" [value]="m">{{ t('expenses.method_' + m.toLowerCase()) }}</option>
              </select>
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.field_reference') }}</label>
              <input class="pos-input" type="text" [(ngModel)]="form.reference" [placeholder]="t('expenses.reference_placeholder')" />
            </div>
            <div class="exp-field exp-field-wide">
              <label class="exp-label">{{ t('expenses.field_note') }}</label>
              <textarea class="pos-input exp-textarea" [(ngModel)]="form.note" rows="2" [placeholder]="t('expenses.note_placeholder')"></textarea>
            </div>
          </div>
          <div class="exp-form-actions">
            <button class="exp-btn-ghost" type="button" (click)="closeForm()" [disabled]="saving()">{{ t('expenses.cancel') }}</button>
            <button class="exp-btn-primary" type="button" (click)="save()" [disabled]="saving() || !formValid()">
              {{ saving() ? t('expenses.saving') : t('expenses.save') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="exp-modal-backdrop" *ngIf="showCatForm()" (click)="closeCatForm()">
      <div class="exp-modal-shell" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
        <div class="exp-form-card exp-form-modal">
          <div class="exp-form-header">
            <span class="exp-form-title">{{ editingCatId() ? t('expenses.edit_category') : t('expenses.new_category') }}</span>
            <button class="exp-btn-ghost-sm" type="button" (click)="closeCatForm()">✕</button>
          </div>
          <div class="exp-form-grid">
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.cat_name_en') }}</label>
              <input class="pos-input" type="text" [(ngModel)]="catForm.nameEn" [placeholder]="t('expenses.cat_name_en_placeholder')" />
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.cat_name_km') }}</label>
              <input class="pos-input" type="text" [(ngModel)]="catForm.nameKm" [placeholder]="t('expenses.cat_name_km_placeholder')" />
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.cat_color') }}</label>
              <div class="exp-color-row">
                <input class="exp-color-input" type="color" [(ngModel)]="catForm.color" />
                <div class="exp-color-presets">
                  <button *ngFor="let c of colorPresets" class="exp-color-chip" [style.background]="c" [class.selected]="catForm.color === c" (click)="catForm.color = c" type="button"></button>
                </div>
              </div>
            </div>
            <div class="exp-field">
              <label class="exp-label">{{ t('expenses.cat_active') }}</label>
              <label class="exp-toggle">
                <input type="checkbox" [(ngModel)]="catForm.active" />
                <span class="exp-toggle-track"></span>
                <span class="exp-toggle-label">{{ catForm.active ? t('common.active') : t('common.inactive') }}</span>
              </label>
            </div>
          </div>
          <div class="exp-form-actions">
            <button class="exp-btn-ghost" type="button" (click)="closeCatForm()" [disabled]="savingCat()">{{ t('expenses.cancel') }}</button>
            <button class="exp-btn-primary" type="button" (click)="saveCat()" [disabled]="savingCat() || !catFormValid()">
              {{ savingCat() ? t('expenses.saving') : t('expenses.save') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .exp-page { padding: 1.25rem 2rem; max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.25rem; }

    /* Header */
    .exp-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
    .exp-title { font-size: 1.4rem; font-weight: 800; color: #0f172a; margin: 0; }
    .exp-subtitle { font-size: 0.82rem; color: #64748b; margin: 0.2rem 0 0; }
    .exp-header-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }

    /* Tabs */
    .exp-tabs { display: flex; gap: 0; border-bottom: 2px solid #e2e8f0; }
    .exp-tab { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.6rem 1.1rem; background: transparent; border: none; border-bottom: 2px solid transparent; margin-bottom: -2px; font-size: 0.875rem; font-weight: 500; color: #64748b; cursor: pointer; transition: color 0.12s, border-color 0.12s; }
    .exp-tab:hover { color: #0f172a; }
    .exp-tab.active { color: #1f6a57; border-bottom-color: #1f6a57; font-weight: 600; }

    /* Summary cards */
    .exp-summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
    .exp-summary-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 0.875rem; padding: 1rem 1.25rem; }
    .exp-summary-label { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; margin-bottom: 0.4rem; }
    .exp-summary-value { font-size: 1.5rem; font-weight: 800; color: #0f172a; }
    .exp-summary-value.muted { color: #64748b; }
    .exp-summary-value.warning { color: #d97706; }
    .exp-summary-value.success { color: #059669; }

    /* Filters */
    .exp-filter-row { display: flex; gap: 0.65rem; flex-wrap: wrap; align-items: center; }
    .exp-search { min-width: 200px; flex: 1; }
    .exp-filter-select { width: 160px; }
    .exp-date-range { display: flex; align-items: center; gap: 0.35rem; }
    .exp-date-sep { color: #94a3b8; font-size: 0.85rem; }

    /* Form */
    .exp-form-card { background: #fff; border: 1px solid #c7d2fe; border-radius: 0.875rem; padding: 1.25rem; box-shadow: 0 4px 16px rgba(99,102,241,0.08); }
    .exp-form-modal { width: min(1100px, calc(100vw - 2rem)); max-height: calc(100vh - 3rem); overflow: auto; border-color: #dbeafe; box-shadow: 0 24px 80px rgba(15, 23, 42, 0.18); }
    .exp-form-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
    .exp-form-title { font-size: 0.9rem; font-weight: 700; color: #0f172a; }
    .exp-form-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.85rem; }
    .exp-field { display: flex; flex-direction: column; gap: 0.3rem; }
    .exp-field-wide { grid-column: span 2; }
    .exp-label { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .exp-textarea { resize: vertical; min-height: 60px; }
    .exp-form-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #f1f5f9; }

    /* Color picker */
    .exp-color-row { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .exp-color-input { width: 2.5rem; height: 2rem; padding: 0.1rem; border: 1px solid #e2e8f0; border-radius: 0.35rem; cursor: pointer; }
    .exp-color-presets { display: flex; gap: 0.3rem; flex-wrap: wrap; }
    .exp-color-chip { width: 1.25rem; height: 1.25rem; border-radius: 50%; border: 2px solid transparent; cursor: pointer; transition: transform 0.1s, border-color 0.1s; }
    .exp-color-chip:hover { transform: scale(1.15); }
    .exp-color-chip.selected { border-color: #0f172a; transform: scale(1.1); }

    /* Toggle */
    .exp-toggle { display: flex; align-items: center; gap: 0.5rem; cursor: pointer; margin-top: 0.35rem; }
    .exp-toggle input { display: none; }
    .exp-toggle-track { width: 2.25rem; height: 1.25rem; background: #e2e8f0; border-radius: 999px; position: relative; transition: background 0.2s; flex-shrink: 0; }
    .exp-toggle input:checked ~ .exp-toggle-track { background: #1f6a57; }
    .exp-toggle-track::after { content: ''; position: absolute; top: 0.15rem; left: 0.15rem; width: 0.95rem; height: 0.95rem; background: #fff; border-radius: 50%; transition: transform 0.2s; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
    .exp-toggle input:checked ~ .exp-toggle-track::after { transform: translateX(1rem); }
    .exp-toggle-label { font-size: 0.82rem; color: #374151; }

    /* Confirm card */
    .exp-confirm-card { display: flex; align-items: center; gap: 0.75rem; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 0.875rem; padding: 1rem 1.25rem; flex-wrap: wrap; }
    .exp-confirm-icon { font-size: 1.25rem; color: #ea580c; }
    .exp-confirm-msg { flex: 1; font-size: 0.875rem; color: #431407; margin: 0; }
    .exp-confirm-actions { display: flex; gap: 0.5rem; }

    /* Table */
    .exp-table-wrap { background: #fff; border: 1px solid #e2e8f0; border-radius: 0.875rem; overflow: hidden; }
    .exp-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    .exp-table th { padding: 0.75rem 1rem; text-align: left; font-size: 0.68rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
    .exp-table td { padding: 0.75rem 1rem; border-bottom: 1px solid #f1f5f9; color: #374151; vertical-align: middle; }
    .exp-table tr:last-child td { border-bottom: none; }
    .exp-table tr:hover td { background: #f8fafc; }
    .exp-row-editing td { background: #f0f9ff !important; }
    .exp-table tfoot td { font-weight: 700; color: #0f172a; background: #f8fafc; border-top: 2px solid #e2e8f0; }

    .text-right { text-align: right; }
    .exp-num { font-size: 0.75rem; color: #94a3b8; font-family: monospace; }
    .exp-desc { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .exp-amount { font-weight: 700; color: #0f172a; white-space: nowrap; }
    .exp-total-label { font-size: 0.82rem; color: #64748b; padding: 0.75rem 1rem; }
    .exp-total-value { font-size: 1rem; font-weight: 800; color: #0f172a; padding: 0.75rem 1rem; white-space: nowrap; }

    /* Category table */
    .exp-cat-color-chip { display: inline-block; width: 1.25rem; height: 1.25rem; border-radius: 50%; vertical-align: middle; }
    .exp-cat-name { font-weight: 500; }

    /* Badges */
    .exp-cat-pill { display: inline-block; padding: 0.2rem 0.6rem; border-radius: 999px; font-size: 0.72rem; font-weight: 600; white-space: nowrap; }
    .exp-method-badge { font-size: 0.72rem; color: #64748b; background: #f1f5f9; border-radius: 0.35rem; padding: 0.15rem 0.45rem; font-weight: 600; }
    .exp-status-pill { display: inline-flex; padding: 0.2rem 0.6rem; border-radius: 999px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
    .exp-status-pill.draft { background: #fef3c7; color: #92400e; }
    .exp-status-pill.approved { background: #d1fae5; color: #065f46; }

    /* Action buttons */
    .exp-actions { display: flex; gap: 0.25rem; justify-content: flex-end; }
    .exp-action-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border: none; border-radius: 0.5rem; background: transparent; cursor: pointer; color: #64748b; transition: background 0.12s, color 0.12s; }
    .exp-action-btn:hover { background: #f1f5f9; color: #0f172a; }
    .exp-action-btn.success { color: #059669; }
    .exp-action-btn.success:hover { background: #d1fae5; }
    .exp-action-btn.muted:hover { background: #f1f5f9; }
    .exp-action-btn.danger { color: #dc2626; }
    .exp-action-btn.danger:hover { background: #fee2e2; }
    .exp-action-btn .material-symbols-outlined { font-size: 1rem; }

    /* Buttons */
    .exp-btn-primary { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.55rem 1.1rem; background: #1f6a57; color: #fff; border: none; border-radius: 0.6rem; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background 0.12s; white-space: nowrap; }
    .exp-btn-primary:hover:not(:disabled) { background: #155e4a; }
    .exp-btn-primary:disabled { opacity: 0.5; cursor: default; }
    .exp-btn-outline { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.55rem 1rem; background: #fff; color: #374151; border: 1px solid #e2e8f0; border-radius: 0.6rem; font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: background 0.12s; }
    .exp-btn-outline:hover:not(:disabled) { background: #f8fafc; }
    .exp-btn-ghost { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.5rem 0.9rem; background: transparent; color: #475569; border: 1px solid #e2e8f0; border-radius: 0.55rem; font-size: 0.85rem; font-weight: 500; cursor: pointer; transition: background 0.12s; }
    .exp-btn-ghost:hover:not(:disabled) { background: #f1f5f9; }
    .exp-btn-ghost:disabled { opacity: 0.5; cursor: default; }
    .exp-btn-ghost-sm { display: inline-flex; align-items: center; padding: 0.25rem 0.5rem; background: transparent; border: none; color: #94a3b8; font-size: 1rem; cursor: pointer; border-radius: 0.4rem; }
    .exp-btn-ghost-sm:hover { background: #f1f5f9; color: #374151; }
    .exp-btn-danger { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.5rem 0.9rem; background: #dc2626; color: #fff; border: none; border-radius: 0.55rem; font-size: 0.85rem; font-weight: 600; cursor: pointer; }
    .exp-btn-danger:hover { background: #b91c1c; }

    /* Access denied */
    .exp-access-denied { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem; min-height: 60vh; padding: 2rem; text-align: center; }
    .exp-denied-icon { font-size: 3.5rem; color: #94a3b8; }
    .exp-denied-title { font-size: 1.25rem; font-weight: 700; color: #0f172a; margin: 0; }
    .exp-denied-msg { font-size: 0.875rem; color: #64748b; margin: 0; max-width: 380px; }

    /* Empty / loading */
    .exp-empty { display: flex; flex-direction: column; align-items: center; gap: 1rem; padding: 3rem 1rem; color: #94a3b8; text-align: center; }
    .exp-empty-icon { font-size: 3rem; }
    .exp-loading { padding: 2rem; text-align: center; color: #94a3b8; font-size: 0.875rem; }
    .exp-modal-backdrop { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 1.5rem 1rem; background: rgba(15, 23, 42, 0.28); backdrop-filter: blur(6px); }
    .exp-modal-shell { width: 100%; display: flex; align-items: center; justify-content: center; }

    /* Responsive */
    @media (max-width: 1024px) {
      .exp-page { padding: 1rem 1.25rem 5rem; }
      .exp-summary-grid { grid-template-columns: 1fr 1fr; }
      .exp-form-grid { grid-template-columns: 1fr 1fr; }
      .exp-field-wide { grid-column: span 2; }
    }
    @media (max-width: 768px) {
      .exp-page { padding: 0.75rem 1rem 5rem; }
      .exp-summary-grid { grid-template-columns: 1fr 1fr; }
      .exp-form-grid { grid-template-columns: 1fr; }
      .exp-field-wide { grid-column: span 1; }
      .exp-form-modal { width: min(100vw - 1rem, 100%); max-height: calc(100vh - 1rem); padding: 1rem; }
      .exp-filter-row { flex-direction: column; align-items: stretch; }
      .exp-filter-select { width: 100%; }
      .exp-date-range { width: 100%; }
    }
  `]
})
export class ExpensesPageComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  t = (key: string) => this.i18n.t(key);
  readonly lang = this.i18n.lang;
  readonly currencySymbol = this.currency.symbol;

  accessDenied = signal(false);
  activeTab = signal<'expenses' | 'categories'>('expenses');

  // Expenses state
  expenses = signal<Expense[]>([]);
  categories = signal<ExpenseCategory[]>([]);
  summary = signal<ExpenseSummary | null>(null);
  loading = signal(false);
  saving = signal(false);
  showForm = signal(false);
  editingId = signal<number | null>(null);
  deleteConfirmId = signal<number | null>(null);
  deleteConfirmExpense: Expense | null = null;

  searchQuery = '';
  filterCategoryId: number | null = null;
  filterStatus = '';
  filterFrom = '';
  filterTo = '';

  paymentMethods = PAYMENT_METHODS;
  colorPresets = COLOR_PRESETS;
  form = emptyForm();

  // Categories state
  savingCat = signal(false);
  showCatForm = signal(false);
  editingCatId = signal<number | null>(null);
  deleteCatConfirmId = signal<number | null>(null);
  catForm = emptyCatForm();

  filtered = computed(() => {
    const q = this.searchQuery.trim().toLowerCase();
    return this.expenses().filter(e => {
      if (!q) return true;
      return (
        e.description?.toLowerCase().includes(q) ||
        e.expenseNumber?.toLowerCase().includes(q) ||
        e.categoryNameEn?.toLowerCase().includes(q) ||
        e.reference?.toLowerCase().includes(q)
      );
    });
  });

  filteredTotal = computed(() =>
    this.filtered().reduce((sum, e) => sum + Number(e.amount || 0), 0)
  );

  hasFilters = computed(() =>
    !!this.filterCategoryId || !!this.filterStatus || !!this.filterFrom || !!this.filterTo
  );

  formValid() {
    return !!this.form.categoryId && !!this.form.description.trim() && Number(this.form.amount) > 0;
  }

  catFormValid() {
    return !!this.catForm.nameEn.trim() && !!this.catForm.nameKm.trim();
  }

  private hasAccess(): boolean {
    return hasAuthRole('OWNER') || hasAuthRole('ADMIN') || hasAuthRole('MANAGER') ||
           hasAuthRole('ACCOUNTANT') || hasAuthPermission('EXPENSE_MANAGE') ||
           hasAuthPermission('ADMIN');
  }

  ngOnInit() {
    this.currency.load();
    if (!this.hasAccess()) {
      this.accessDenied.set(true);
      return;
    }
    this.loadCategories();
    this.load();
    this.loadSummary();
    if (this.route.snapshot.queryParamMap.get('create') === '1') {
      this.openForm(null);
    }
  }

  load() {
    this.loading.set(true);
    let url = '/api/expenses?';
    if (this.filterFrom) url += `from=${this.filterFrom}&`;
    if (this.filterTo) url += `to=${this.filterTo}&`;
    if (this.filterCategoryId) url += `categoryId=${this.filterCategoryId}&`;
    if (this.filterStatus) url += `status=${this.filterStatus}&`;

    this.api.get<Expense[]>(url).subscribe({
      next: (data) => { this.expenses.set(data); this.loading.set(false); },
      error: () => { this.toast.error(this.t('expenses.error_load')); this.loading.set(false); }
    });
  }

  loadCategories() {
    this.api.get<ExpenseCategory[]>('/api/expense-categories').subscribe({
      next: (data) => this.categories.set(data),
      error: () => {}
    });
  }

  loadSummary() {
    this.api.get<ExpenseSummary>('/api/expenses/summary').subscribe({
      next: (data) => this.summary.set(data),
      error: () => {}
    });
  }

  openForm(expense: Expense | null) {
    if (expense) {
      this.editingId.set(expense.id);
      this.form = {
        expenseDate: expense.expenseDate,
        categoryId: expense.categoryId,
        description: expense.description,
        amount: expense.amount,
        paymentMethod: expense.paymentMethod,
        reference: expense.reference || '',
        note: expense.note || '',
      };
    } else {
      this.editingId.set(null);
      this.form = emptyForm();
    }
    this.showForm.set(true);
  }

  closeForm() {
    this.showForm.set(false);
    this.editingId.set(null);
    this.form = emptyForm();
    this.clearCreateQueryParam();
  }

  save() {
    if (!this.formValid()) return;
    this.saving.set(true);
    const id = this.editingId();
    const payload = { ...this.form };
    const req = id
      ? this.api.put<Expense>(`/api/expenses/${id}`, payload)
      : this.api.post<Expense>('/api/expenses', payload);

    req.subscribe({
      next: () => {
        this.toast.success(id ? this.t('expenses.updated_msg') : this.t('expenses.created_msg'));
        this.closeForm();
        this.load();
        this.loadSummary();
        this.saving.set(false);
      },
      error: () => { this.toast.error(this.t('expenses.error_save')); this.saving.set(false); }
    });
  }

  approve(expense: Expense) {
    this.api.post<Expense>(`/api/expenses/${expense.id}/approve`, {}).subscribe({
      next: () => { this.toast.success(this.t('expenses.approved_msg')); this.load(); this.loadSummary(); },
      error: (e: any) => this.toast.error(e?.error?.message || this.t('expenses.error_approve'))
    });
  }

  revert(expense: Expense) {
    this.api.post<Expense>(`/api/expenses/${expense.id}/revert`, {}).subscribe({
      next: () => { this.toast.success(this.t('expenses.reverted_msg')); this.load(); this.loadSummary(); },
      error: (e: any) => this.toast.error(e?.error?.message || this.t('expenses.error_revert'))
    });
  }

  requestDelete(expense: Expense) {
    this.deleteConfirmExpense = expense;
    this.deleteConfirmId.set(expense.id);
  }

  confirmDelete() {
    const expense = this.deleteConfirmExpense;
    if (!expense) return;
    this.deleteConfirmId.set(null);
    this.api.delete<void>(`/api/expenses/${expense.id}`).subscribe({
      next: () => {
        this.deleteConfirmExpense = null;
        this.toast.success(this.t('expenses.deleted_msg'));
        this.load();
        this.loadSummary();
      },
      error: (e: any) => this.toast.error(e?.error?.message || this.t('expenses.error_delete'))
    });
  }

  clearFilters() {
    this.filterCategoryId = null;
    this.filterStatus = '';
    this.filterFrom = '';
    this.filterTo = '';
    this.load();
  }

  private clearCreateQueryParam() {
    if (this.route.snapshot.queryParamMap.get('create') !== '1') return;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { create: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  // ── Category management ──────────────────────────────────────────────────

  openCatForm(cat: ExpenseCategory | null) {
    if (cat) {
      this.editingCatId.set(cat.id);
      this.catForm = { nameEn: cat.nameEn, nameKm: cat.nameKm, color: cat.color, active: cat.active };
    } else {
      this.editingCatId.set(null);
      this.catForm = emptyCatForm();
    }
    this.showCatForm.set(true);
  }

  closeCatForm() {
    this.showCatForm.set(false);
    this.editingCatId.set(null);
    this.catForm = emptyCatForm();
  }

  saveCat() {
    if (!this.catFormValid()) return;
    this.savingCat.set(true);
    const id = this.editingCatId();
    const req = id
      ? this.api.put<ExpenseCategory>(`/api/expense-categories/${id}`, this.catForm)
      : this.api.post<ExpenseCategory>('/api/expense-categories', this.catForm);

    req.subscribe({
      next: () => {
        this.toast.success(id ? this.t('expenses.cat_updated_msg') : this.t('expenses.cat_created_msg'));
        this.closeCatForm();
        this.loadCategories();
        this.savingCat.set(false);
      },
      error: () => { this.toast.error(this.t('expenses.error_save_cat')); this.savingCat.set(false); }
    });
  }

  requestDeleteCat(cat: ExpenseCategory) {
    this.deleteCatConfirmId.set(cat.id);
  }

  confirmDeleteCat() {
    const id = this.deleteCatConfirmId();
    if (!id) return;
    this.deleteCatConfirmId.set(null);
    this.api.delete<void>(`/api/expense-categories/${id}`).subscribe({
      next: () => { this.toast.success(this.t('expenses.cat_deleted_msg')); this.loadCategories(); },
      error: (e: any) => this.toast.error(e?.error?.message || this.t('expenses.error_delete_cat'))
    });
  }
}
