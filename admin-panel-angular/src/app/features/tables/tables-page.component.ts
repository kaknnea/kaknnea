import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { TableService, Table, TableSearchRequest } from '../../core/services/table.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-tables-page',
  imports: [FormsModule, NgClass, IconComponent],
  template: `
    <div class="pos-page animate-slideUp tables-workspace">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="event_seat" size="1.25rem" ariaHidden="true"></app-icon> Tables
            </div>
            <div class="pos-heading">Table Management</div>
            <div class="pos-subtitle">
              Manage seating inventory, table status, and floor readiness from one workspace.
            </div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ totalElements() }} tables</div>
            <button class="pos-secondary-button" (click)="performSearch()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
            <button class="pos-button" (click)="openCreateDrawer()">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon> Create Table
            </button>
          </div>
        </div>
      </div>

      <div class="pos-section">
        <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div>
            <label class="pos-label">Search</label>
            <input
              class="pos-input"
              placeholder="Table number or name"
              [(ngModel)]="searchForm.search"
              (input)="search()"
            />
          </div>
          <div>
            <label class="pos-label">Status</label>
            <select class="pos-input" [(ngModel)]="searchForm.status" (change)="search()">
              <option value="">All status</option>
              <option value="AVAILABLE">Available</option>
              <option value="OCCUPIED">Occupied</option>
              <option value="RESERVED">Reserved</option>
              <option value="OUT_OF_ORDER">Out of Order</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Section</label>
            <select class="pos-input" [(ngModel)]="searchForm.section" (change)="search()">
              <option value="">All sections</option>
              <option value="INDOOR">Indoor</option>
              <option value="OUTDOOR">Outdoor</option>
              <option value="VIP">VIP</option>
              <option value="BAR">Bar</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Min Capacity</label>
            <input
              class="pos-input"
              type="number"
              [(ngModel)]="searchForm.minCapacity"
              (input)="search()"
            />
          </div>
          <div>
            <label class="pos-label">Max Capacity</label>
            <input
              class="pos-input"
              type="number"
              [(ngModel)]="searchForm.maxCapacity"
              (input)="search()"
            />
          </div>
          <div>
            <label class="pos-label">Active</label>
            <select class="pos-input" [(ngModel)]="searchForm.isActive" (change)="search()">
              <option [ngValue]="null">All</option>
              <option [ngValue]="true">Active</option>
              <option [ngValue]="false">Inactive</option>
            </select>
          </div>
        </div>
        <div class="mt-3 flex gap-2">
          <button class="pos-secondary-button" (click)="clearFilters()">Clear Filters</button>
        </div>
      </div>

      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="pos-label">Table Directory</div>
            <div class="text-lg font-semibold text-slate-900">All tables</div>
          </div>
          @if (tables().length > 0) {
            <div class="flex items-center gap-2">
              <input
                type="checkbox"
                [checked]="selectedTables().size === tables().length && tables().length > 0"
                [indeterminate]="
                  selectedTables().size > 0 && selectedTables().size < tables().length
                "
                (change)="
                  selectedTables().size === tables().length ? clearSelection() : selectAllTables()
                "
              />
              <span class="text-sm text-slate-600">Select all</span>
            </div>
          }
        </div>

        @if (selectedTables().size > 0) {
          <div class="bulk-bar">
            <div class="text-sm text-slate-700">{{ selectedTables().size }} selected</div>
            <div class="flex flex-wrap gap-2">
              <select
                class="pos-input !min-h-0 w-48 px-3 py-2"
                [disabled]="bulkActionLoading()"
                (change)="
                  bulkUpdateStatus($any($event.target).value); $any($event.target).value = ''
                "
              >
                <option value="">Change status</option>
                <option value="AVAILABLE">Set Available</option>
                <option value="OUT_OF_ORDER">Set Out of Order</option>
                <option value="RESERVED">Set Reserved</option>
              </select>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="clearSelection()">
                Clear
              </button>
              <button
                class="pos-secondary-button min-h-0 px-3 py-2"
                (click)="bulkDelete()"
                [disabled]="bulkActionLoading()"
              >
                Delete Selected
              </button>
            </div>
          </div>
        }

        @if (loading()) {
          <div class="empty-state">
            <app-icon name="autorenew" size="3rem" ariaHidden="true"></app-icon>
            <strong>Loading tables...</strong>
          </div>
        }

        @if (!loading() && error()) {
          <div class="empty-state">
            <app-icon name="warning" size="3rem" ariaHidden="true"></app-icon>
            <strong>Error loading tables</strong>
            <span>{{ error() }}</span>
          </div>
        }

        @if (!loading() && !error() && tables().length === 0) {
          <div class="empty-state">
            <app-icon name="event_seat" size="4rem" ariaHidden="true"></app-icon>
            <strong>No tables found</strong>
            <span>Create your first table from the workspace.</span>
          </div>
        }

        @if (!loading() && !error() && tables().length > 0) {
          <div class="table-grid">
            @for (table of tables(); track table) {
              <div class="table-card">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      [checked]="selectedTables().has(table.id)"
                      (change)="toggleTableSelection(table.id)"
                    />
                    <div class="min-w-0">
                      <div class="font-semibold text-slate-900">
                        {{ table.tableNumber }}
                        @if (table.displayName) {
                          <span class="text-slate-500 font-normal">• {{ table.displayName }}</span>
                        }
                      </div>
                      <div class="text-xs text-slate-500">
                        Capacity {{ table.capacity }} • {{ table.section || 'No section' }}
                      </div>
                      @if (table.notes) {
                        <div class="text-xs text-slate-400 mt-1">{{ table.notes }}</div>
                      }
                    </div>
                  </div>
                  <div class="flex flex-col items-end gap-2">
                    <span class="pos-pill" [ngClass]="getStatusClass(table.status)">{{
                      table.status
                    }}</span>
                    @if (!table.isActive) {
                      <span class="pos-pill pos-pill-danger">Inactive</span>
                    }
                  </div>
                </div>
                <div class="table-card-actions">
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    (click)="openEditDrawer(table)"
                  >
                    Edit
                  </button>
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2"
                    (click)="deleteTable(table)"
                    [disabled]="table.status === 'OCCUPIED' || deleting() === table.id"
                  >
                    {{ deleting() === table.id ? 'Deleting...' : 'Delete' }}
                  </button>
                </div>
              </div>
            }
          </div>
        }

        @if (totalPages() > 1) {
          <div class="mt-6 flex items-center justify-between">
            <div class="text-sm text-slate-600">
              Showing {{ currentPage() * pageSize() + 1 }}-{{
                Math.min((currentPage() + 1) * pageSize(), totalElements())
              }}
              of {{ totalElements() }} tables
            </div>
            <div class="flex gap-2">
              <button
                class="pos-secondary-button"
                [disabled]="currentPage() === 0"
                (click)="changePage(currentPage() - 1)"
              >
                Previous
              </button>
              <span class="px-3 py-2 text-sm text-slate-600"
                >Page {{ currentPage() + 1 }} of {{ totalPages() }}</span
              >
              <button
                class="pos-secondary-button"
                [disabled]="currentPage() >= totalPages() - 1"
                (click)="changePage(currentPage() + 1)"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Single table delete confirm -->
      @if (deleteConfirmTable()) {
        <div
          class="pos-section"
          style="background:#fff7ed;border:1px solid #fed7aa;border-radius:0.875rem;padding:1rem 1.25rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;"
        >
          <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.25rem"
            >warning</span
          >
          <p style="flex:1;font-size:0.875rem;color:#431407;margin:0;">
            Delete table <strong>{{ deleteConfirmTable()?.tableNumber }}</strong
            >? This cannot be undone.
          </p>
          <div style="display:flex;gap:0.5rem;">
            <button class="pos-secondary-button" (click)="deleteConfirmTable.set(null)">
              Cancel
            </button>
            <button
              class="pos-button"
              style="background:#dc2626;border-color:#dc2626;"
              (click)="confirmDeleteTable()"
            >
              Delete
            </button>
          </div>
        </div>
      }

      <!-- Bulk delete confirm -->
      @if (showBulkDeleteConfirm()) {
        <div
          class="pos-section"
          style="background:#fff7ed;border:1px solid #fed7aa;border-radius:0.875rem;padding:1rem 1.25rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;"
        >
          <span class="material-symbols-outlined" style="color:#ea580c;font-size:1.25rem"
            >warning</span
          >
          <p style="flex:1;font-size:0.875rem;color:#431407;margin:0;">
            Delete <strong>{{ selectedTables().size }}</strong> selected tables? This cannot be
            undone.
          </p>
          <div style="display:flex;gap:0.5rem;">
            <button class="pos-secondary-button" (click)="showBulkDeleteConfirm.set(false)">
              Cancel
            </button>
            <button
              class="pos-button"
              style="background:#dc2626;border-color:#dc2626;"
              (click)="confirmBulkDelete()"
            >
              Delete All
            </button>
          </div>
        </div>
      }

      @if (drawerOpen()) {
        <div class="drawer-overlay" (click)="closeDrawer()"></div>
      }
      @if (drawerOpen()) {
        <aside class="table-drawer">
          <div class="drawer-header">
            <div>
              <div class="pos-label">Table Workspace</div>
              <div class="text-2xl font-semibold text-slate-900">
                {{ editingTable() ? 'Edit Table' : 'Create Table' }}
              </div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">
              Close
            </button>
          </div>
          <div class="drawer-body">
            <div class="drawer-section">
              <div class="drawer-section-title">Identity</div>
              <div>
                <label class="pos-label">Table Number *</label>
                <input
                  class="pos-input"
                  [(ngModel)]="drawerForm.tableNumber"
                  [readonly]="!!editingTable()"
                />
              </div>
              <div>
                <label class="pos-label">Display Name</label>
                <input class="pos-input" [(ngModel)]="drawerForm.displayName" />
              </div>
            </div>
            <div class="drawer-section">
              <div class="drawer-section-title">Capacity & Location</div>
              <div>
                <label class="pos-label">Capacity</label>
                <input
                  class="pos-input"
                  type="number"
                  [(ngModel)]="drawerForm.capacity"
                  min="1"
                  max="50"
                />
              </div>
              <div>
                <label class="pos-label">Section</label>
                <select class="pos-input" [(ngModel)]="drawerForm.section">
                  <option value="">Select Section</option>
                  <option value="INDOOR">Indoor</option>
                  <option value="OUTDOOR">Outdoor</option>
                  <option value="VIP">VIP</option>
                  <option value="BAR">Bar</option>
                </select>
              </div>
            </div>
            @if (editingTable()) {
              <div class="drawer-section">
                <div class="drawer-section-title">Operational Status</div>
                <div>
                  <label class="pos-label">Status</label>
                  <select class="pos-input" [(ngModel)]="drawerForm.status">
                    <option value="AVAILABLE">Available</option>
                    <option value="OCCUPIED">Occupied</option>
                    <option value="RESERVED">Reserved</option>
                    <option value="OUT_OF_ORDER">Out of Order</option>
                  </select>
                </div>
                <label class="toggle-card">
                  <input type="checkbox" [(ngModel)]="drawerForm.isActive" />
                  <span>Table active</span>
                </label>
              </div>
            }
            <div class="drawer-section">
              <div class="drawer-section-title">Notes</div>
              <textarea class="pos-input min-h-[120px]" [(ngModel)]="drawerForm.notes"></textarea>
            </div>
            @if (drawerError()) {
              <div
                class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {{ drawerError() }}
              </div>
            }
          </div>
          <div class="drawer-footer">
            <button class="pos-secondary-button" (click)="closeDrawer()">Cancel</button>
            <button
              class="pos-button"
              (click)="submitDrawer()"
              [disabled]="creating() || updating()"
            >
              {{
                editingTable()
                  ? updating()
                    ? 'Saving...'
                    : 'Save'
                  : creating()
                    ? 'Creating...'
                    : 'Create Table'
              }}
            </button>
          </div>
        </aside>
      }
    </div>
  `,
  styles: [
    `
      .tables-workspace {
        gap: 1rem;
      }
      .bulk-bar {
        margin-top: 1rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.9rem 1rem;
        border-radius: 1rem;
        border: 1px solid #bfdbfe;
        background: #eff6ff;
      }
      .table-grid {
        display: grid;
        gap: 1rem;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        margin-top: 1rem;
      }
      .table-card {
        display: grid;
        gap: 1rem;
        border: 1px solid #d7e0dc;
        border-radius: 1.25rem;
        background: rgba(255, 255, 255, 0.92);
        padding: 1rem;
      }
      .table-card-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        justify-content: flex-end;
      }
      .empty-state {
        display: grid;
        place-items: center;
        gap: 0.5rem;
        padding: 2.5rem 1rem;
        color: #94a3b8;
        text-align: center;
      }
      .drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.38);
        backdrop-filter: blur(4px);
        z-index: 80;
      }
      .table-drawer {
        position: fixed;
        top: 0;
        right: 0;
        height: 100vh;
        width: min(560px, 100vw);
        background: #f8fbf9;
        border-left: 1px solid #d7e0dc;
        box-shadow: -24px 0 60px rgba(15, 23, 42, 0.18);
        z-index: 81;
        display: flex;
        flex-direction: column;
      }
      .drawer-header,
      .drawer-footer {
        padding: 1.2rem 1.3rem;
        border-bottom: 1px solid #e4ebe7;
        background: rgba(248, 251, 249, 0.96);
      }
      .drawer-body {
        flex: 1;
        overflow: auto;
        display: grid;
        gap: 1rem;
        padding: 1.25rem 1.3rem 6rem;
      }
      .drawer-footer {
        border-top: 1px solid #e4ebe7;
        border-bottom: 0;
        margin-top: auto;
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        position: sticky;
        bottom: 0;
      }
      .drawer-section {
        display: grid;
        gap: 0.85rem;
        padding: 1rem;
        border: 1px solid #d7e0dc;
        border-radius: 1.2rem;
        background: rgba(255, 255, 255, 0.88);
      }
      .drawer-section-title {
        color: #35574d;
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      .toggle-card {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.9rem 1rem;
        border: 1px solid #d7e0dc;
        border-radius: 1rem;
        background: #f8fbf9;
        color: #29483f;
        font-weight: 600;
      }
      @media (max-width: 880px) {
        .table-drawer {
          width: 100vw;
        }
        .bulk-bar {
          flex-direction: column;
          align-items: stretch;
        }
      }
    `,
  ],
})
export class TablesPageComponent {
  private tableService = inject(TableService);
  private toast = inject(ToastService);

  tables = this.tableService.tables;
  loading = this.tableService.loading;
  error = this.tableService.error;
  totalPages = this.tableService.totalPages;
  totalElements = this.tableService.totalElements;
  currentPage = this.tableService.currentPage;
  pageSize = this.tableService.pageSize;

  creating = signal(false);
  updating = signal(false);
  deleting = signal<number | null>(null);
  bulkActionLoading = signal(false);
  selectedTables = signal<Set<number>>(new Set());
  deleteConfirmTable = signal<Table | null>(null);
  showBulkDeleteConfirm = signal(false);
  drawerOpen = signal(false);
  drawerError = signal<string | null>(null);
  editingTable = signal<Table | null>(null);

  searchForm: any = {
    search: '',
    status: '',
    section: '',
    isActive: null,
    minCapacity: '',
    maxCapacity: '',
  };
  drawerForm: any = this.emptyDrawerForm();
  private searchTimeout: any;

  constructor() {
    this.performSearch();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.drawerOpen()) this.closeDrawer();
  }

  private emptyDrawerForm() {
    return {
      tableNumber: '',
      displayName: '',
      capacity: 4,
      section: '',
      status: 'AVAILABLE',
      isActive: true,
      notes: '',
    };
  }

  isValidTableNumber(tableNumber: string): boolean {
    return /^[a-zA-Z0-9_]+$/.test(tableNumber);
  }

  search() {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => this.performSearch(), 250);
  }

  performSearch() {
    const request: TableSearchRequest = {
      search: this.searchForm.search || undefined,
      status: this.searchForm.status || undefined,
      section: this.searchForm.section || undefined,
      isActive: this.searchForm.isActive !== null ? this.searchForm.isActive : undefined,
      minCapacity: this.searchForm.minCapacity
        ? parseInt(this.searchForm.minCapacity, 10)
        : undefined,
      maxCapacity: this.searchForm.maxCapacity
        ? parseInt(this.searchForm.maxCapacity, 10)
        : undefined,
      page: this.tableService.currentPage(),
      size: this.tableService.pageSize(),
    };
    this.tableService.searchTables(request);
  }

  clearFilters() {
    this.searchForm = {
      search: '',
      status: '',
      section: '',
      isActive: null,
      minCapacity: '',
      maxCapacity: '',
    };
    this.tableService.currentPage.set(0);
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    this.performSearch();
  }

  selectAllTables() {
    this.selectedTables.set(new Set(this.tables().map(table => table.id)));
  }

  clearSelection() {
    this.selectedTables.set(new Set());
  }

  toggleTableSelection(tableId: number) {
    const next = new Set(this.selectedTables());
    if (next.has(tableId)) next.delete(tableId);
    else next.add(tableId);
    this.selectedTables.set(next);
  }

  bulkUpdateStatus(status: string) {
    if (!status || this.selectedTables().size === 0) return;
    this.bulkActionLoading.set(true);
    this.tableService.bulkUpdateStatus(Array.from(this.selectedTables()), status).subscribe({
      next: () => {
        this.toast.success('Table status updated');
        this.clearSelection();
        this.performSearch();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to update table status'),
      complete: () => this.bulkActionLoading.set(false),
    });
  }

  bulkDelete() {
    if (this.selectedTables().size === 0) return;
    this.showBulkDeleteConfirm.set(true);
  }

  confirmBulkDelete() {
    this.showBulkDeleteConfirm.set(false);
    this.bulkActionLoading.set(true);
    this.tableService.bulkDelete(Array.from(this.selectedTables())).subscribe({
      next: () => {
        this.toast.success('Selected tables deleted');
        this.clearSelection();
        this.performSearch();
      },
      error: (err: any) =>
        this.toast.error(err.error?.message || 'Failed to delete selected tables'),
      complete: () => this.bulkActionLoading.set(false),
    });
  }

  openCreateDrawer() {
    this.editingTable.set(null);
    this.drawerForm = this.emptyDrawerForm();
    this.drawerError.set(null);
    this.drawerOpen.set(true);
  }

  openEditDrawer(table: Table) {
    this.editingTable.set(table);
    this.drawerForm = { ...table };
    this.drawerError.set(null);
    this.drawerOpen.set(true);
  }

  closeDrawer() {
    this.drawerOpen.set(false);
    this.drawerError.set(null);
    this.editingTable.set(null);
    this.drawerForm = this.emptyDrawerForm();
  }

  submitDrawer() {
    if (!this.drawerForm.tableNumber || !this.isValidTableNumber(this.drawerForm.tableNumber)) {
      this.drawerError.set(
        'Table number is required and may only contain letters, numbers, and underscores.'
      );
      return;
    }
    this.drawerError.set(null);
    const payload = {
      tableNumber: this.drawerForm.tableNumber,
      displayName: this.drawerForm.displayName || null,
      capacity: Number(this.drawerForm.capacity) || 1,
      section: this.drawerForm.section || null,
      status: this.drawerForm.status || 'AVAILABLE',
      isActive: this.drawerForm.isActive !== false,
      notes: this.drawerForm.notes || null,
    };
    if (this.editingTable()) {
      this.updating.set(true);
      this.tableService.updateTable(this.editingTable()!.id, payload).subscribe({
        next: () => {
          this.toast.success('Table updated');
          this.closeDrawer();
          this.performSearch();
        },
        error: (err: any) =>
          this.drawerError.set(err.error?.message || err.message || 'Failed to update table'),
        complete: () => this.updating.set(false),
      });
      return;
    }
    this.creating.set(true);
    this.tableService.createTable(payload).subscribe({
      next: () => {
        this.toast.success('Table created');
        this.closeDrawer();
        this.performSearch();
      },
      error: (err: any) =>
        this.drawerError.set(err.error?.message || err.message || 'Failed to create table'),
      complete: () => this.creating.set(false),
    });
  }

  deleteTable(table: Table) {
    this.deleteConfirmTable.set(table);
  }

  confirmDeleteTable() {
    const table = this.deleteConfirmTable();
    if (!table) return;
    this.deleteConfirmTable.set(null);
    this.deleting.set(table.id);
    this.tableService.deleteTable(table.id).subscribe({
      next: () => {
        this.toast.success('Table deleted');
        this.performSearch();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to delete table'),
      complete: () => this.deleting.set(null),
    });
  }

  changePage(page: number) {
    this.tableService.currentPage.set(page);
    this.performSearch();
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'AVAILABLE':
        return 'pos-pill-success';
      case 'OCCUPIED':
        return 'pos-pill-danger';
      case 'RESERVED':
        return 'pos-pill-warning';
      default:
        return 'pos-pill-muted';
    }
  }
}
