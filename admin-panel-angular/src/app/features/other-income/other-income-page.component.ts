import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { hasAuthPermission, hasAuthRole } from '../../core/auth/auth.store';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

interface IncomeCategory {
  id: number;
  nameEn: string;
  nameKm: string;
  color: string;
  active: boolean;
}

interface OtherIncome {
  id: number;
  incomeNumber: string;
  incomeDate: string;
  categoryId: number;
  categoryNameEn: string;
  categoryNameKm: string;
  categoryColor: string;
  payerName: string;
  description: string;
  amount: number;
  paymentMethod: string;
  reference: string;
  note: string;
  status: string;
}

interface IncomeSummary {
  totalThisMonth: number;
  totalLastMonth: number;
  countDraft: number;
  countApproved: number;
}

const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'KHQR', 'CARD', 'CHECK', 'OTHER'];
const COLOR_PRESETS = [
  '#16a34a',
  '#0ea5e9',
  '#22c55e',
  '#f59e0b',
  '#64748b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
];

function emptyForm() {
  return {
    incomeDate: new Date().toISOString().slice(0, 10),
    categoryId: null as number | null,
    payerName: '',
    description: '',
    amount: 0,
    paymentMethod: 'CASH',
    reference: '',
    note: '',
  };
}

function emptyCategoryForm() {
  return { nameEn: '', nameKm: '', color: '#16a34a', active: true };
}

@Component({
  selector: 'app-other-income-page',
  imports: [CommonModule, FormsModule, DecimalPipe],
  template: `
    @if (accessDenied()) {
      <div class="income-denied">
        <span class="material-symbols-outlined denied-icon">lock</span>
        <h2>Access denied</h2>
        <p>You do not have permission to manage other income.</p>
      </div>
    }

    @if (!accessDenied()) {
      <div class="income-page animate-slideUp">
        <section class="income-qb-shell">
          <div class="income-qb-head">
            <div>
              <div class="eyebrow">Other</div>
              <h1>Other Income</h1>
            </div>
            <div class="hero-actions">
              <button
                class="income-qb-icon-btn"
                type="button"
                (click)="activeTab() === 'income' ? load() : loadCategories()"
                [disabled]="loading()"
                title="Refresh"
              >
                <span class="material-symbols-outlined">refresh</span>
              </button>
              @if (activeTab() === 'income') {
                <button
                  class="income-qb-primary"
                  type="button"
                  (click)="openForm(null)"
                  [disabled]="showForm()"
                >
                  <span class="material-symbols-outlined">add</span>
                  New income
                </button>
              }
              @if (activeTab() === 'categories') {
                <button
                  class="income-qb-primary"
                  type="button"
                  (click)="openCategoryForm(null)"
                  [disabled]="showCategoryForm()"
                >
                  <span class="material-symbols-outlined">add</span>
                  New category
                </button>
              }
            </div>
          </div>
          @if (summary()) {
            <div class="income-qb-summary">
              <div class="income-qb-metric">
                <strong
                  >{{ currencySymbol() }}
                  {{ summary()?.totalThisMonth || 0 | number: '1.2-2' }}</strong
                >
                <span>This month</span>
              </div>
              <div class="income-qb-metric">
                <strong
                  >{{ currencySymbol() }}
                  {{ summary()?.totalLastMonth || 0 | number: '1.2-2' }}</strong
                >
                <span>Last month</span>
              </div>
              <div class="income-qb-metric">
                <strong>{{ summary()?.countApproved || 0 }}</strong>
                <span>Approved</span>
              </div>
              <div class="income-qb-metric">
                <strong>{{ currencySymbol() }} {{ filteredTotal() | number: '1.2-2' }}</strong>
                <span>{{ filtered().length }} records</span>
              </div>
            </div>
          }
          <div class="income-qb-bar"><span></span><span></span><span></span><span></span></div>
        </section>
        <div class="income-tabs">
          <button
            class="income-tab"
            [class.active]="activeTab() === 'income'"
            type="button"
            (click)="activeTab.set('income')"
          >
            <span class="material-symbols-outlined">trending_up</span>
            Income
          </button>
          <button
            class="income-tab"
            [class.active]="activeTab() === 'categories'"
            type="button"
            (click)="activeTab.set('categories')"
          >
            <span class="material-symbols-outlined">label</span>
            Categories
          </button>
        </div>
        @if (activeTab() === 'income') {
          <section class="income-qb-table-section">
            <div class="filters">
              <input
                class="pos-input search"
                type="text"
                [ngModel]="searchQuery"
                (ngModelChange)="setSearchQuery($event)"
                placeholder="Search income, payer, reference..."
              />
              <select
                class="pos-input select"
                [(ngModel)]="filterCategoryId"
                (ngModelChange)="onServerFilterChange()"
              >
                <option [ngValue]="null">All categories</option>
                @for (category of categories(); track category) {
                  <option [ngValue]="category.id">{{ label(category) }}</option>
                }
              </select>
              <select
                class="pos-input select"
                [(ngModel)]="filterStatus"
                (ngModelChange)="onServerFilterChange()"
              >
                <option value="">All statuses</option>
                <option value="APPROVED">Approved</option>
              </select>
              <input
                class="pos-input date"
                type="date"
                [(ngModel)]="filterFrom"
                (ngModelChange)="onServerFilterChange()"
              />
              <input
                class="pos-input date"
                type="date"
                [(ngModel)]="filterTo"
                (ngModelChange)="onServerFilterChange()"
              />
              @if (hasFilters()) {
                <button class="btn-ghost" type="button" (click)="clearFilters()">Clear</button>
              }
            </div>
            <div class="income-qb-subtoolbar">{{ incomePageRangeLabel() }}</div>
            @if (deleteConfirmId()) {
              <div class="confirm-card">
                <span class="material-symbols-outlined">warning</span>
                <p>Delete this income record?</p>
                <button class="btn-ghost" type="button" (click)="deleteConfirmId.set(null)">
                  Cancel
                </button>
                <button class="btn-danger" type="button" (click)="confirmDelete()">Delete</button>
              </div>
            }
            @if (!loading()) {
              <div class="table-wrap">
                @if (filtered().length === 0) {
                  <div class="empty">
                    <span class="material-symbols-outlined">trending_up</span>
                    <p>No other income records found.</p>
                    <button class="btn-primary" type="button" (click)="openForm(null)">
                      New income
                    </button>
                  </div>
                }
                @if (filtered().length > 0) {
                  <table class="income-table">
                    <thead>
                      <tr>
                        <th>Ref</th>
                        <th>Date</th>
                        <th>Category</th>
                        <th>Payer</th>
                        <th>Description</th>
                        <th>Method</th>
                        <th class="text-right">Amount</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of pagedIncomes(); track row) {
                        <tr>
                          <td class="mono">{{ row.incomeNumber || '-' }}</td>
                          <td>{{ row.incomeDate }}</td>
                          <td>
                            <span
                              class="cat-pill"
                              [style.background]="row.categoryColor + '22'"
                              [style.color]="row.categoryColor"
                              >{{ categoryName(row) }}</span
                            >
                          </td>
                          <td>{{ row.payerName || '-' }}</td>
                          <td class="desc">{{ row.description }}</td>
                          <td>
                            <span class="method">{{ methodLabel(row.paymentMethod) }}</span>
                          </td>
                          <td class="text-right amount">
                            {{ currencySymbol() }} {{ row.amount | number: '1.2-2' }}
                          </td>
                          <td>
                            <span
                              class="status"
                              [class.approved]="row.status === 'APPROVED'"
                              [class.draft]="row.status !== 'APPROVED'"
                              >{{ row.status === 'APPROVED' ? 'Approved' : 'Draft' }}</span
                            >
                          </td>
                          <td class="actions">
                            <button
                              class="icon-btn"
                              type="button"
                              (click)="openForm(row)"
                              title="Edit"
                            >
                              <span class="material-symbols-outlined">edit</span>
                            </button>
                            @if (row.status === 'DRAFT') {
                              <button
                                class="icon-btn success"
                                type="button"
                                (click)="approve(row)"
                                title="Approve"
                              >
                                <span class="material-symbols-outlined">check_circle</span>
                              </button>
                            }
                            <button
                              class="icon-btn danger"
                              type="button"
                              (click)="requestDelete(row)"
                              title="Delete"
                            >
                              <span class="material-symbols-outlined">delete</span>
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colspan="6">Total</td>
                        <td class="text-right amount">
                          {{ currencySymbol() }} {{ filteredTotal() | number: '1.2-2' }}
                        </td>
                        <td colspan="2"></td>
                      </tr>
                    </tfoot>
                  </table>
                }
              </div>
            } @else {
              <div class="loading">Loading...</div>
            }
            @if (filtered().length > 0) {
              <div class="income-pagination">
                <div class="income-page-size">
                  <span>Rows per page</span>
                  <select [ngModel]="incomePageSize()" (ngModelChange)="setIncomePageSize($event)">
                    <option [ngValue]="10">10</option>
                    <option [ngValue]="25">25</option>
                    <option [ngValue]="50">50</option>
                    <option [ngValue]="100">100</option>
                    <option [ngValue]="200">200</option>
                    <option [ngValue]="500">500</option>
                    <option [ngValue]="0">All</option>
                  </select>
                </div>
                <div class="income-page-controls">
                  <button
                    type="button"
                    class="income-page-btn"
                    [disabled]="boundedIncomePage() <= 1"
                    (click)="goToIncomePage(1)"
                  >
                    &laquo;
                  </button>
                  <button
                    type="button"
                    class="income-page-btn"
                    [disabled]="boundedIncomePage() <= 1"
                    (click)="goToIncomePage(boundedIncomePage() - 1)"
                  >
                    &lsaquo;
                  </button>
                  <span>Page {{ boundedIncomePage() }} of {{ incomeTotalPages() }}</span>
                  <button
                    type="button"
                    class="income-page-btn"
                    [disabled]="boundedIncomePage() >= incomeTotalPages()"
                    (click)="goToIncomePage(boundedIncomePage() + 1)"
                  >
                    &rsaquo;
                  </button>
                  <button
                    type="button"
                    class="income-page-btn"
                    [disabled]="boundedIncomePage() >= incomeTotalPages()"
                    (click)="goToIncomePage(incomeTotalPages())"
                  >
                    &raquo;
                  </button>
                </div>
              </div>
            }
          </section>
        }
        @if (activeTab() === 'categories') {
          @if (deleteCategoryConfirmId()) {
            <div class="confirm-card">
              <span class="material-symbols-outlined">warning</span>
              <p>Deactivate this income category?</p>
              <button class="btn-ghost" type="button" (click)="deleteCategoryConfirmId.set(null)">
                Cancel
              </button>
              <button class="btn-danger" type="button" (click)="confirmDeleteCategory()">
                Deactivate
              </button>
            </div>
          }
          @if (!loading()) {
            <div class="table-wrap">
              @if (categories().length > 0) {
                <table class="income-table">
                  <thead>
                    <tr>
                      <th>Color</th>
                      <th>Name EN</th>
                      <th>Name KM</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (category of categories(); track category) {
                      <tr>
                        <td><span class="color-dot" [style.background]="category.color"></span></td>
                        <td>{{ category.nameEn }}</td>
                        <td>{{ category.nameKm }}</td>
                        <td>
                          <span
                            class="status"
                            [class.approved]="category.active"
                            [class.draft]="!category.active"
                            >{{ category.active ? 'Active' : 'Inactive' }}</span
                          >
                        </td>
                        <td class="actions">
                          <button
                            class="icon-btn"
                            type="button"
                            (click)="openCategoryForm(category)"
                            title="Edit"
                          >
                            <span class="material-symbols-outlined">edit</span>
                          </button>
                          <button
                            class="icon-btn danger"
                            type="button"
                            (click)="requestDeleteCategory(category)"
                            title="Deactivate"
                          >
                            <span class="material-symbols-outlined">delete</span>
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              }
              @if (categories().length === 0) {
                <div class="empty">
                  <span class="material-symbols-outlined">label</span>
                  <p>No income categories found.</p>
                  <button class="btn-primary" type="button" (click)="openCategoryForm(null)">
                    New category
                  </button>
                </div>
              }
            </div>
          } @else {
            <div class="loading">Loading...</div>
          }
        }
      </div>
    }

    @if (showForm()) {
      <div class="modal-backdrop" (click)="closeForm()">
        <div class="modal-card" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <strong>{{ editingId() ? 'Edit income' : 'New income' }}</strong>
            <button class="close-btn" type="button" (click)="closeForm()">x</button>
          </div>
          <div class="form-grid">
            <label
              >Date <input class="pos-input" type="date" [(ngModel)]="form.incomeDate"
            /></label>
            <label
              >Category
              <select class="pos-input" [(ngModel)]="form.categoryId">
                <option [ngValue]="null">Select category</option>
                @for (category of categories(); track category) {
                  <option [ngValue]="category.id">{{ label(category) }}</option>
                }
              </select>
            </label>
            <label
              >Payer
              <input
                class="pos-input"
                type="text"
                [(ngModel)]="form.payerName"
                placeholder="Who paid this income"
            /></label>
            <label class="wide"
              >Description
              <input
                class="pos-input"
                type="text"
                [(ngModel)]="form.description"
                placeholder="Example: bank interest, rent income, supplier rebate"
            /></label>
            <label
              >Amount
              <input class="pos-input" type="number" min="0" step="0.01" [(ngModel)]="form.amount"
            /></label>
            <label
              >Payment method
              <select class="pos-input" [(ngModel)]="form.paymentMethod">
                @for (method of paymentMethods; track method) {
                  <option [value]="method">{{ methodLabel(method) }}</option>
                }
              </select>
            </label>
            <label
              >Reference
              <input
                class="pos-input"
                type="text"
                [(ngModel)]="form.reference"
                placeholder="Bank ref, receipt no."
            /></label>
            <label class="wide"
              >Note
              <textarea class="pos-input textarea" rows="2" [(ngModel)]="form.note"></textarea>
            </label>
          </div>
          <div class="form-actions">
            <button class="btn-ghost" type="button" (click)="closeForm()" [disabled]="saving()">
              Cancel
            </button>
            <button
              class="btn-primary"
              type="button"
              (click)="save()"
              [disabled]="saving() || !formValid()"
            >
              {{ saving() ? 'Saving...' : 'Save' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (showCategoryForm()) {
      <div class="modal-backdrop" (click)="closeCategoryForm()">
        <div class="modal-card" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <strong>{{ editingCategoryId() ? 'Edit category' : 'New category' }}</strong>
            <button class="close-btn" type="button" (click)="closeCategoryForm()">x</button>
          </div>
          <div class="form-grid">
            <label
              >Name EN <input class="pos-input" type="text" [(ngModel)]="categoryForm.nameEn"
            /></label>
            <label
              >Name KM <input class="pos-input" type="text" [(ngModel)]="categoryForm.nameKm"
            /></label>
            <label
              >Color
              <div class="color-row">
                <input type="color" [(ngModel)]="categoryForm.color" />
                @for (color of colorPresets; track color) {
                  <button
                    class="color-choice"
                    type="button"
                    [style.background]="color"
                    [class.selected]="categoryForm.color === color"
                    (click)="categoryForm.color = color"
                  ></button>
                }
              </div>
            </label>
            <label class="toggle"
              ><input type="checkbox" [(ngModel)]="categoryForm.active" /> Active</label
            >
          </div>
          <div class="form-actions">
            <button
              class="btn-ghost"
              type="button"
              (click)="closeCategoryForm()"
              [disabled]="savingCategory()"
            >
              Cancel
            </button>
            <button
              class="btn-primary"
              type="button"
              (click)="saveCategory()"
              [disabled]="savingCategory() || !categoryFormValid()"
            >
              {{ savingCategory() ? 'Saving...' : 'Save' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .income-page {
        max-width: none;
        margin: 0;
        padding: 0 1rem 5rem;
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .income-qb-shell {
        display: grid;
        gap: 1rem;
        margin: 0 -1rem;
        padding: 1.35rem 1.5rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #eef3f4;
      }
      .income-qb-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .eyebrow {
        font-size: 0.72rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.12em;
        color: #527063;
      }
      h1 {
        margin: 0.15rem 0;
        font-size: 1.65rem;
        font-weight: 900;
        color: #111827;
      }
      p {
        margin: 0;
        color: #64748b;
        font-weight: 650;
      }
      .income-qb-summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
      }
      .income-qb-metric {
        min-width: 0;
        padding: 0.45rem 1.25rem 0.35rem 0;
      }
      .income-qb-metric strong {
        display: block;
        color: #1f2937;
        font-size: clamp(1.1rem, 1.45vw, 1.45rem);
        line-height: 1.15;
        font-weight: 800;
        overflow-wrap: anywhere;
      }
      .income-qb-metric span {
        display: block;
        margin-top: 0.25rem;
        color: #4b5563;
        font-size: 0.86rem;
        font-weight: 650;
      }
      .income-qb-bar {
        display: grid;
        grid-template-columns: 2.6fr 1.2fr 3fr 1fr;
        gap: 2px;
        height: 1.15rem;
        overflow: hidden;
        border-radius: 0.2rem;
        background: #cfd8dc;
      }
      .income-qb-bar span:nth-child(1) {
        background: #61a8e8;
      }
      .income-qb-bar span:nth-child(2) {
        background: #2ca01c;
      }
      .income-qb-bar span:nth-child(3) {
        background: #ff7a00;
      }
      .income-qb-bar span:nth-child(4) {
        background: #b9c0c4;
      }
      .income-qb-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        min-height: 2.35rem;
        padding: 0 1rem;
        border: 1px solid #108000;
        border-radius: 0.25rem;
        background: #2ca01c;
        color: #fff;
        font-size: 0.9rem;
        font-weight: 800;
        white-space: nowrap;
        cursor: pointer;
      }
      .income-qb-primary:hover:not(:disabled) {
        background: #23830f;
      }
      .income-qb-icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.35rem;
        height: 2.35rem;
        border: 1px solid #b9c4cc;
        border-radius: 0.25rem;
        background: #fff;
        color: #374151;
        cursor: pointer;
      }
      .income-qb-icon-btn:hover:not(:disabled) {
        border-color: #6b7280;
        background: #f4f6f8;
      }
      .income-qb-table-section {
        margin: 0 -1rem;
        padding: 1rem 1.5rem 1.5rem;
        background: #fff;
      }
      .income-qb-subtoolbar {
        display: flex;
        justify-content: flex-end;
        margin: 0.7rem 0;
        color: #4b5563;
        font-size: 0.82rem;
        font-weight: 700;
      }
      .hero-actions,
      .filters,
      .actions,
      .form-actions,
      .color-row {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        flex-wrap: wrap;
      }
      .income-tabs {
        display: flex;
        border-bottom: 2px solid #dbe4ee;
      }
      .income-tab {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        border: 0;
        border-bottom: 3px solid transparent;
        background: transparent;
        padding: 0.7rem 1.1rem;
        font-weight: 850;
        color: #64748b;
        cursor: pointer;
      }
      .income-tab.active {
        color: #1f9d1b;
        border-bottom-color: #1f9d1b;
      }
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 0.85rem;
      }
      .summary-card {
        background: #fff;
        border: 1px solid #d8e1ea;
        border-radius: 10px;
        padding: 1rem;
      }
      .summary-card span {
        display: block;
        margin-bottom: 0.35rem;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .summary-card strong {
        color: #111827;
        font-size: 1.35rem;
        font-weight: 900;
      }
      .summary-card .success {
        color: #047857;
      }
      .summary-card .warning {
        color: #b45309;
      }
      .summary-card .muted {
        color: #475569;
      }
      .filters {
        padding: 0;
        border: 0;
        border-radius: 0;
        background: #fff;
      }
      .search {
        flex: 1 1 260px;
      }
      .select {
        width: 170px;
      }
      .date {
        width: 150px;
      }
      .table-wrap {
        overflow-x: auto;
        border: 0;
        border-radius: 0;
        background: #fff;
      }
      .income-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.86rem;
      }
      th {
        padding: 0.7rem 0.85rem;
        text-align: left;
        background: #fff;
        border-top: 1px solid #d8dee3;
        border-bottom: 1px solid #c7d0d8;
        color: #333;
        font-size: 0.78rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.02em;
      }
      td {
        padding: 0.78rem 0.85rem;
        border-bottom: 1px solid #d8dee3;
        color: #333;
        vertical-align: middle;
      }
      tbody tr:hover td {
        background: #f8fafc;
      }
      tfoot td {
        background: #f8fafc;
        font-weight: 900;
        color: #111827;
      }
      .text-right {
        text-align: right;
      }
      .mono {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-weight: 850;
        color: #0e7490;
      }
      .amount {
        font-weight: 900;
        color: #111827;
        white-space: nowrap;
      }
      .desc {
        max-width: 240px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cat-pill,
      .method,
      .status {
        display: inline-flex;
        border-radius: 999px;
        padding: 0.18rem 0.55rem;
        font-size: 0.7rem;
        font-weight: 850;
        white-space: nowrap;
      }
      .method {
        background: #eef6f1;
        color: #527063;
      }
      .status.draft {
        background: #fef3c7;
        color: #92400e;
      }
      .status.approved {
        background: #dcfce7;
        color: #166534;
      }
      .color-dot {
        display: inline-block;
        width: 1.1rem;
        height: 1.1rem;
        border-radius: 999px;
      }
      button {
        font: inherit;
      }
      .btn-primary,
      .btn-outline,
      .btn-ghost,
      .btn-danger,
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 850;
      }
      .btn-primary {
        min-height: 42px;
        padding: 0 0.95rem;
        border: 1px solid #188915;
        background: #1f9d1b;
        color: #fff;
      }
      .btn-outline,
      .btn-ghost {
        min-height: 42px;
        padding: 0 0.9rem;
        border: 1px solid #cbd5e1;
        background: #fff;
        color: #344054;
      }
      .btn-danger {
        min-height: 42px;
        padding: 0 0.9rem;
        border: 1px solid #dc2626;
        background: #dc2626;
        color: #fff;
      }
      .icon-btn {
        width: 2rem;
        height: 2rem;
        border: 0;
        background: transparent;
        color: #64748b;
      }
      .icon-btn:hover {
        background: #f1f5f9;
      }
      .icon-btn.success {
        color: #047857;
      }
      .icon-btn.danger {
        color: #dc2626;
      }
      .material-symbols-outlined {
        font-size: 1rem;
      }
      .income-pagination {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        padding: 0.9rem 0 0;
        color: #4b5563;
        font-size: 0.82rem;
        font-weight: 700;
      }
      .income-page-size,
      .income-page-controls {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
      }
      .income-page-size select {
        min-height: 2rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        padding: 0 0.45rem;
        font-weight: 700;
      }
      .income-page-btn {
        width: 2rem;
        height: 2rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.25rem;
        background: #fff;
        color: #334155;
        font-weight: 900;
        cursor: pointer;
      }
      .income-page-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .empty,
      .loading,
      .income-denied {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.8rem;
        min-height: 220px;
        color: #64748b;
        text-align: center;
      }
      .empty .material-symbols-outlined,
      .denied-icon {
        font-size: 3rem;
        color: #94a3b8;
      }
      .confirm-card {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        padding: 0.9rem 1rem;
        border: 1px solid #fed7aa;
        border-radius: 10px;
        background: #fff7ed;
      }
      .confirm-card p {
        flex: 1;
        color: #431407;
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 70;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        background: rgba(15, 23, 42, 0.32);
        backdrop-filter: blur(5px);
      }
      .modal-card {
        width: min(1000px, calc(100vw - 2rem));
        max-height: calc(100vh - 2rem);
        overflow: auto;
        border-radius: 12px;
        border: 1px solid #d8e1ea;
        background: #fff;
        padding: 1.1rem;
        box-shadow: 0 24px 80px rgba(15, 23, 42, 0.2);
      }
      .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
      }
      .close-btn {
        border: 0;
        background: transparent;
        color: #64748b;
        cursor: pointer;
        font-weight: 900;
      }
      .form-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.85rem;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        font-size: 0.72rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
      }
      .wide {
        grid-column: span 2;
      }
      .textarea {
        min-height: 62px;
        resize: vertical;
      }
      .form-actions {
        justify-content: flex-end;
        margin-top: 1rem;
        padding-top: 1rem;
        border-top: 1px solid #edf2f7;
      }
      .color-choice {
        width: 1.35rem;
        height: 1.35rem;
        border-radius: 999px;
        border: 2px solid transparent;
      }
      .color-choice.selected {
        border-color: #111827;
      }
      .toggle {
        align-self: end;
        flex-direction: row;
        align-items: center;
        min-height: 42px;
      }
      @media (max-width: 900px) {
        .income-page {
          padding: 0 1rem 5rem;
        }
        .income-qb-head {
          flex-direction: column;
        }
        .income-qb-summary {
          grid-template-columns: 1fr 1fr;
        }
        .income-pagination {
          flex-direction: column;
          align-items: flex-start;
        }
        .summary-grid {
          grid-template-columns: 1fr 1fr;
        }
        .form-grid {
          grid-template-columns: 1fr;
        }
        .wide {
          grid-column: span 1;
        }
      }
    `,
  ],
})
export class OtherIncomePageComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private currency = inject(CurrencyService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly lang = this.i18n.lang;
  readonly currencySymbol = this.currency.symbol;
  readonly paymentMethods = PAYMENT_METHODS;
  readonly colorPresets = COLOR_PRESETS;

  accessDenied = signal(false);
  activeTab = signal<'income' | 'categories'>('income');
  incomes = signal<OtherIncome[]>([]);
  categories = signal<IncomeCategory[]>([]);
  summary = signal<IncomeSummary | null>(null);
  loading = signal(false);
  saving = signal(false);
  savingCategory = signal(false);
  showForm = signal(false);
  showCategoryForm = signal(false);
  editingId = signal<number | null>(null);
  editingCategoryId = signal<number | null>(null);
  deleteConfirmId = signal<number | null>(null);
  deleteCategoryConfirmId = signal<number | null>(null);
  incomePage = signal(1);
  incomePageSize = signal(25);
  deleteTarget: OtherIncome | null = null;

  searchQuery = '';
  filterCategoryId: number | null = null;
  filterStatus = '';
  filterFrom = '';
  filterTo = '';
  form = emptyForm();
  categoryForm = emptyCategoryForm();

  filtered = computed(() => {
    const query = this.searchQuery.trim().toLowerCase();
    return this.incomes().filter(
      row =>
        !query ||
        row.incomeNumber?.toLowerCase().includes(query) ||
        row.payerName?.toLowerCase().includes(query) ||
        row.description?.toLowerCase().includes(query) ||
        row.reference?.toLowerCase().includes(query) ||
        row.categoryNameEn?.toLowerCase().includes(query)
    );
  });

  filteredTotal = computed(() =>
    this.filtered().reduce((sum, row) => sum + Number(row.amount || 0), 0)
  );
  incomeTotalPages = computed(() => {
    const pageSize = this.incomePageSize();
    if (pageSize === 0) return 1;
    return Math.max(1, Math.ceil(this.filtered().length / pageSize));
  });
  boundedIncomePage = computed(() => Math.min(this.incomePage(), this.incomeTotalPages()));
  pagedIncomes = computed(() => {
    const rows = this.filtered();
    const pageSize = this.incomePageSize();
    if (pageSize === 0) return rows;
    const start = (this.boundedIncomePage() - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  });
  incomePageRangeLabel = computed(() => {
    const total = this.filtered().length;
    if (!total) return '0 records';
    const pageSize = this.incomePageSize();
    if (pageSize === 0) return `1-${total} of ${total}`;
    const start = (this.boundedIncomePage() - 1) * pageSize + 1;
    const end = Math.min(total, start + pageSize - 1);
    return `${start}-${end} of ${total}`;
  });
  hasFilters = computed(
    () => !!this.filterCategoryId || !!this.filterStatus || !!this.filterFrom || !!this.filterTo
  );

  ngOnInit() {
    this.currency.load();
    if (!this.hasAccess()) {
      this.accessDenied.set(true);
      return;
    }
    this.loadCategories();
    this.load();
    this.loadSummary();
    if (this.route.snapshot.queryParamMap.get('create') === '1') this.openForm(null);
  }

  load() {
    this.loading.set(true);
    let url = '/api/other-incomes?';
    if (this.filterFrom) url += `from=${this.filterFrom}&`;
    if (this.filterTo) url += `to=${this.filterTo}&`;
    if (this.filterCategoryId) url += `categoryId=${this.filterCategoryId}&`;
    if (this.filterStatus) url += `status=${this.filterStatus}&`;
    this.api.get<OtherIncome[]>(url).subscribe({
      next: rows => {
        this.incomes.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.toast.error('Could not load other income');
        this.loading.set(false);
      },
    });
  }

  setSearchQuery(value: string) {
    this.searchQuery = value;
    this.incomePage.set(1);
  }

  onServerFilterChange() {
    this.incomePage.set(1);
    this.load();
  }

  setIncomePageSize(value: number) {
    this.incomePageSize.set(Number(value));
    this.incomePage.set(1);
  }

  goToIncomePage(page: number) {
    this.incomePage.set(Math.max(1, Math.min(page, this.incomeTotalPages())));
  }

  loadCategories() {
    this.api.get<IncomeCategory[]>('/api/other-income-categories').subscribe({
      next: rows => this.categories.set(rows),
      error: () => this.toast.error('Could not load income categories'),
    });
  }

  loadSummary() {
    this.api.get<IncomeSummary>('/api/other-incomes/summary').subscribe({
      next: summary => this.summary.set(summary),
      error: () => {},
    });
  }

  openForm(row: OtherIncome | null) {
    this.editingId.set(row?.id || null);
    this.form = row
      ? {
          incomeDate: row.incomeDate,
          categoryId: row.categoryId,
          payerName: row.payerName || '',
          description: row.description || '',
          amount: row.amount || 0,
          paymentMethod: row.paymentMethod || 'CASH',
          reference: row.reference || '',
          note: row.note || '',
        }
      : emptyForm();
    this.showForm.set(true);
  }

  closeForm() {
    this.showForm.set(false);
    this.editingId.set(null);
    this.form = emptyForm();
    if (this.route.snapshot.queryParamMap.get('create') === '1') {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { create: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  save() {
    if (!this.formValid()) return;
    this.saving.set(true);
    const id = this.editingId();
    const request = id
      ? this.api.put<OtherIncome>(`/api/other-incomes/${id}`, this.form)
      : this.api.post<OtherIncome>('/api/other-incomes', this.form);
    request.subscribe({
      next: () => {
        this.toast.success(id ? 'Income updated' : 'Income created');
        this.closeForm();
        this.load();
        this.loadSummary();
        this.saving.set(false);
      },
      error: (e: any) => {
        this.toast.error(e?.error?.message || 'Could not save income');
        this.saving.set(false);
      },
    });
  }

  approve(row: OtherIncome) {
    this.api.post<OtherIncome>(`/api/other-incomes/${row.id}/approve`, {}).subscribe({
      next: () => {
        this.toast.success('Income approved');
        this.load();
        this.loadSummary();
      },
      error: (e: any) => this.toast.error(e?.error?.message || 'Could not approve income'),
    });
  }

  revert(row: OtherIncome) {
    this.api.post<OtherIncome>(`/api/other-incomes/${row.id}/revert`, {}).subscribe({
      next: () => {
        this.toast.success('Income moved back to draft');
        this.load();
        this.loadSummary();
      },
      error: (e: any) => this.toast.error(e?.error?.message || 'Could not revert income'),
    });
  }

  requestDelete(row: OtherIncome) {
    this.deleteTarget = row;
    this.deleteConfirmId.set(row.id);
  }

  confirmDelete() {
    if (!this.deleteTarget) return;
    this.api.delete<void>(`/api/other-incomes/${this.deleteTarget.id}`).subscribe({
      next: () => {
        this.toast.success('Income deleted');
        this.deleteTarget = null;
        this.deleteConfirmId.set(null);
        this.load();
        this.loadSummary();
      },
      error: (e: any) => this.toast.error(e?.error?.message || 'Could not delete income'),
    });
  }

  openCategoryForm(category: IncomeCategory | null) {
    this.editingCategoryId.set(category?.id || null);
    this.categoryForm = category
      ? {
          nameEn: category.nameEn,
          nameKm: category.nameKm,
          color: category.color,
          active: category.active,
        }
      : emptyCategoryForm();
    this.showCategoryForm.set(true);
  }

  closeCategoryForm() {
    this.showCategoryForm.set(false);
    this.editingCategoryId.set(null);
    this.categoryForm = emptyCategoryForm();
  }

  saveCategory() {
    if (!this.categoryFormValid()) return;
    this.savingCategory.set(true);
    const id = this.editingCategoryId();
    const request = id
      ? this.api.put<IncomeCategory>(`/api/other-income-categories/${id}`, this.categoryForm)
      : this.api.post<IncomeCategory>('/api/other-income-categories', this.categoryForm);
    request.subscribe({
      next: () => {
        this.toast.success(id ? 'Category updated' : 'Category created');
        this.closeCategoryForm();
        this.loadCategories();
        this.savingCategory.set(false);
      },
      error: (e: any) => {
        this.toast.error(e?.error?.message || 'Could not save category');
        this.savingCategory.set(false);
      },
    });
  }

  requestDeleteCategory(category: IncomeCategory) {
    this.deleteCategoryConfirmId.set(category.id);
  }

  confirmDeleteCategory() {
    const id = this.deleteCategoryConfirmId();
    if (!id) return;
    this.api.delete<void>(`/api/other-income-categories/${id}`).subscribe({
      next: () => {
        this.toast.success('Category deactivated');
        this.deleteCategoryConfirmId.set(null);
        this.loadCategories();
      },
      error: (e: any) => this.toast.error(e?.error?.message || 'Could not deactivate category'),
    });
  }

  clearFilters() {
    this.filterCategoryId = null;
    this.filterStatus = '';
    this.filterFrom = '';
    this.filterTo = '';
    this.incomePage.set(1);
    this.load();
  }

  formValid() {
    return !!this.form.categoryId && !!this.form.description.trim() && Number(this.form.amount) > 0;
  }

  categoryFormValid() {
    return !!this.categoryForm.nameEn.trim() && !!this.categoryForm.nameKm.trim();
  }

  label(category: IncomeCategory) {
    return this.lang() === 'km' ? category.nameKm : category.nameEn;
  }

  categoryName(row: OtherIncome) {
    return this.lang() === 'km' ? row.categoryNameKm : row.categoryNameEn;
  }

  methodLabel(method: string) {
    return String(method || 'CASH')
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, char => char.toUpperCase());
  }

  private hasAccess() {
    return (
      hasAuthRole('OWNER') ||
      hasAuthRole('ADMIN') ||
      hasAuthRole('MANAGER') ||
      hasAuthRole('ACCOUNTANT') ||
      hasAuthPermission('EXPENSE_MANAGE') ||
      hasAuthPermission('REPORTS_VIEW') ||
      hasAuthPermission('ADMIN')
    );
  }
}
