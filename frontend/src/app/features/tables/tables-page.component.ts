import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { TableService, Table, TableSearchRequest } from '../../core/services/table.service';

@Component({
  selector: 'app-tables-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Header Section -->
      <div class="pos-section">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">🪑 Tables</div>
            <div class="pos-heading">Table Management</div>
            <div class="pos-subtitle">Create and manage restaurant tables for seating.</div>
          </div>
          <button class="pos-button" (click)="openCreateModal()" [disabled]="creating()">
            @if (creating()) {
              <span>Creating...</span>
            }
            @if (!creating()) {
              <span>➕ Create Table</span>
            }
          </button>
        </div>
      </div>

      <!-- Search & Filter Section -->
      <div class="pos-section">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">🔍 Search & Filter</div>
            <div class="text-lg font-semibold text-slate-900">Find tables</div>
          </div>
        </div>

        <div class="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div>
            <label class="pos-label">Search</label>
            <input
              class="pos-input"
              placeholder="Table number or name..."
              [(ngModel)]="searchForm.search"
              (input)="search()"
            />
          </div>
          <div>
            <label class="pos-label">Status</label>
            <select class="pos-input" [(ngModel)]="searchForm.status" (change)="search()">
              <option value="">All Status</option>
              <option value="AVAILABLE">Available</option>
              <option value="OCCUPIED">Occupied</option>
              <option value="RESERVED">Reserved</option>
              <option value="OUT_OF_ORDER">Out of Order</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Section</label>
            <select class="pos-input" [(ngModel)]="searchForm.section" (change)="search()">
              <option value="">All Sections</option>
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
              placeholder="1"
              [(ngModel)]="searchForm.minCapacity"
              (input)="search()"
              min="1"
            />
          </div>
          <div>
            <label class="pos-label">Max Capacity</label>
            <input
              class="pos-input"
              type="number"
              placeholder="20"
              [(ngModel)]="searchForm.maxCapacity"
              (input)="search()"
              min="1"
            />
          </div>
          <div>
            <label class="pos-label">Active Only</label>
            <select class="pos-input" [(ngModel)]="searchForm.isActive" (change)="search()">
              <option [ngValue]="null">All</option>
              <option [ngValue]="true">Active</option>
              <option [ngValue]="false">Inactive</option>
            </select>
          </div>
        </div>

        <div class="mt-3 flex gap-2">
          <button class="pos-secondary-button" (click)="clearFilters()">🧹 Clear Filters</button>
        </div>
      </div>

      <!-- Table List Section -->
      <div class="pos-section">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">📋 Table List</div>
            <div class="text-lg font-semibold text-slate-900">All tables</div>
          </div>
          <div class="flex items-center gap-2">
            <button class="pos-secondary-button" (click)="search()" [disabled]="loading()">
              @if (loading()) {
                <span>⟳</span>
              }
              @if (!loading()) {
                <span>🔄</span>
              }
            </button>
            <div class="pos-tag bg-blue-100 text-blue-700 border-blue-200">
              {{ tables().length }} tables
            </div>
          </div>
        </div>

        <!-- Select All -->
        @if (!loading() && !error() && tables().length > 0) {
          <div class="mt-3 flex items-center gap-2">
            <input
              type="checkbox"
              [checked]="selectedTables().size === tables().length && tables().length > 0"
              [indeterminate]="selectedTables().size > 0 && selectedTables().size < tables().length"
              (change)="
                selectedTables().size === tables().length ? clearSelection() : selectAllTables()
              "
              class="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
            />
            <span class="text-sm text-slate-600">Select All</span>
          </div>
        }

        <!-- Bulk Actions Bar -->
        @if (selectedTables().size > 0) {
          <div class="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div class="flex items-center justify-between">
              <div class="text-sm text-blue-700">
                {{ selectedTables().size }} table{{ selectedTables().size > 1 ? 's' : '' }} selected
              </div>
              <div class="flex items-center gap-2">
                <select
                  class="pos-input text-sm"
                  [disabled]="bulkActionLoading()"
                  (change)="bulkUpdateStatus($event.target.value); $event.target.value = ''"
                >
                  <option value="">Change Status</option>
                  <option value="AVAILABLE">Set Available</option>
                  <option value="OUT_OF_ORDER">Set Out of Order</option>
                  <option value="RESERVED">Set Reserved</option>
                </select>
                <button class="pos-secondary-button text-sm" (click)="clearSelection()">
                  Clear
                </button>
                <button
                  class="pos-secondary-button text-sm hover:bg-red-50"
                  (click)="bulkDelete()"
                  [disabled]="bulkActionLoading()"
                >
                  @if (bulkActionLoading()) {
                    <span>Deleting...</span>
                  }
                  @if (!bulkActionLoading()) {
                    <span>🗑️ Delete Selected</span>
                  }
                </button>
              </div>
            </div>
          </div>
        }

        @if (loading()) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-3xl opacity-30 animate-spin">⟳</div>
            <div class="mt-3 text-sm font-semibold text-slate-600">Loading tables...</div>
          </div>
        }

        @if (!loading() && tables().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">🪑</div>
            <div class="mt-3 text-sm font-semibold text-slate-600">No tables found</div>
            <div class="text-xs text-slate-400">Create your first table using the form above</div>
          </div>
        }

        @if (!loading() && error()) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">⚠️</div>
            <div class="mt-3 text-sm font-semibold text-red-600">Error loading tables</div>
            <div class="text-xs text-slate-400">{{ error() }}</div>
            <button class="mt-2 pos-secondary-button" (click)="search()">Try Again</button>
          </div>
        }

        @if (!loading() && !error() && tables().length > 0) {
          <div class="mt-4 space-y-2 max-h-96 overflow-y-auto">
            @for (table of tables(); track table) {
              <div
                class="animate-scaleIn pos-list-item group hover:bg-blue-50/50 hover:border-blue-300"
              >
                <div class="flex items-center gap-3">
                  <input
                    type="checkbox"
                    [checked]="selectedTables().has(table.id)"
                    (change)="toggleTableSelection(table.id)"
                    class="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <div class="flex-1">
                    <div class="font-semibold text-slate-900">
                      {{ table.tableNumber }}
                      @if (table.displayName) {
                        <span class="text-sm font-normal text-slate-600"
                          >({{ table.displayName }})</span
                        >
                      }
                    </div>
                    <div class="text-xs text-slate-500">
                      Capacity: {{ table.capacity }} • Section: {{ table.section || 'N/A' }}
                    </div>
                    @if (table.notes) {
                      <div class="text-xs text-slate-400 mt-1">{{ table.notes }}</div>
                    }
                    <div class="mt-1 flex gap-1 flex-wrap">
                      <span [ngClass]="getStatusClass(table.status)" class="pos-tag text-xs"
                        >{{ getStatusIcon(table.status) }} {{ table.status }}</span
                      >
                      @if (!table.isActive) {
                        <span class="pos-tag text-xs bg-red-100 text-red-700 border-red-200"
                          >Inactive</span
                        >
                      }
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    class="pos-secondary-button min-h-[40px] px-3"
                    (click)="editTable(table)"
                    [disabled]="updating() && editingTable()?.id === table.id"
                  >
                    @if (updating() && editingTable()?.id === table.id) {
                      <span>Updating...</span>
                    }
                    @if (!(updating() && editingTable()?.id === table.id)) {
                      <span>✏️ Edit</span>
                    }
                  </button>
                  <button
                    class="pos-secondary-button min-h-[40px] px-3 hover:bg-red-50"
                    (click)="deleteTable(table)"
                    [disabled]="table.status === 'OCCUPIED' || deleting() === table.id"
                  >
                    @if (deleting() === table.id) {
                      <span>Deleting...</span>
                    }
                    @if (deleting() !== table.id) {
                      <span>🗑️ Delete</span>
                    }
                  </button>
                </div>
              </div>
            }
          </div>
        }

        <!-- Pagination -->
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

      <!-- Edit Modal -->
      @if (editingTable()) {
        <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div class="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-lg font-semibold">Edit Table</h3>
              <button class="text-slate-400 hover:text-slate-600" (click)="cancelEdit()">✕</button>
            </div>
            <div class="space-y-4">
              <div>
                <label class="pos-label">Table Number</label>
                <input class="pos-input" [(ngModel)]="editForm.tableNumber" readonly />
              </div>
              <div>
                <label class="pos-label">Display Name</label>
                <input class="pos-input" [(ngModel)]="editForm.displayName" />
              </div>
              <div>
                <label class="pos-label">Capacity</label>
                <input class="pos-input" type="number" [(ngModel)]="editForm.capacity" />
              </div>
              <div>
                <label class="pos-label">Section</label>
                <select class="pos-input" [(ngModel)]="editForm.section">
                  <option value="">Select Section</option>
                  <option value="INDOOR">Indoor</option>
                  <option value="OUTDOOR">Outdoor</option>
                  <option value="VIP">VIP</option>
                  <option value="BAR">Bar</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Status</label>
                <select class="pos-input" [(ngModel)]="editForm.status">
                  <option value="AVAILABLE">Available</option>
                  <option value="OCCUPIED">Occupied</option>
                  <option value="RESERVED">Reserved</option>
                  <option value="OUT_OF_ORDER">Out of Order</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Active</label>
                <input type="checkbox" [(ngModel)]="editForm.isActive" />
              </div>
              <div>
                <label class="pos-label">Notes</label>
                <input class="pos-input" [(ngModel)]="editForm.notes" />
              </div>
            </div>
            <div class="flex gap-2 mt-6">
              <button class="pos-button flex-1" (click)="updateTable()">💾 Save</button>
              <button class="pos-secondary-button flex-1" (click)="cancelEdit()">Cancel</button>
            </div>
          </div>
        </div>
      }

      <!-- Create Modal -->
      @if (showCreateModal()) {
        <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div class="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-lg font-semibold">Create New Table</h3>
              <button class="text-slate-400 hover:text-slate-600" (click)="closeCreateModal()">
                ✕
              </button>
            </div>
            <div class="space-y-4">
              <div>
                <label class="pos-label">Table Number *</label>
                <input
                  class="pos-input"
                  placeholder="T001"
                  [(ngModel)]="createForm.tableNumber"
                  [class.border-red-300]="
                    createForm.tableNumber && !isValidTableNumber(createForm.tableNumber)
                  "
                />
                @if (createForm.tableNumber && !isValidTableNumber(createForm.tableNumber)) {
                  <div class="text-xs text-red-600 mt-1">
                    Table number must be unique and contain only letters, numbers, and underscores
                  </div>
                }
              </div>
              <div>
                <label class="pos-label">Display Name</label>
                <input
                  class="pos-input"
                  placeholder="Table 1"
                  [(ngModel)]="createForm.displayName"
                />
              </div>
              <div>
                <label class="pos-label">Capacity</label>
                <input
                  class="pos-input"
                  type="number"
                  placeholder="4"
                  [(ngModel)]="createForm.capacity"
                  min="1"
                  max="50"
                />
              </div>
              <div>
                <label class="pos-label">Section</label>
                <select class="pos-input" [(ngModel)]="createForm.section">
                  <option value="">Select Section</option>
                  <option value="INDOOR">Indoor</option>
                  <option value="OUTDOOR">Outdoor</option>
                  <option value="VIP">VIP</option>
                  <option value="BAR">Bar</option>
                </select>
              </div>
              <div>
                <label class="pos-label">Notes</label>
                <input
                  class="pos-input"
                  placeholder="Additional notes..."
                  [(ngModel)]="createForm.notes"
                />
              </div>
            </div>
            @if (createError()) {
              <div class="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <div class="text-sm text-red-700">{{ createError() }}</div>
              </div>
            }
            <div class="flex gap-2 mt-6">
              <button
                class="pos-button flex-1"
                (click)="createTable()"
                [disabled]="!isValidCreateForm() || creating()"
              >
                @if (creating()) {
                  <span>Creating...</span>
                }
                @if (!creating()) {
                  <span>✨ Create Table</span>
                }
              </button>
              <button class="pos-secondary-button flex-1" (click)="closeCreateModal()">
                Cancel
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class TablesPageComponent implements OnInit {
  private tableService = inject(TableService);

  // Use service signals
  tables = this.tableService.tables;
  loading = this.tableService.loading;
  error = this.tableService.error;

  // Pagination from service
  totalPages = this.tableService.totalPages;
  totalElements = this.tableService.totalElements;
  currentPage = this.tableService.currentPage;
  pageSize = this.tableService.pageSize;
  creating = signal(false);
  createError = signal<string | null>(null);
  createSuccess = signal<string | null>(null);
  updating = signal(false);
  deleting = signal<number | null>(null);

  selectedTables = signal<Set<number>>(new Set());
  bulkActionLoading = signal(false);

  showCreateModal = signal(false);

  createForm: any = { tableNumber: '', displayName: '', capacity: 4, section: '', notes: '' };
  searchForm: any = {
    search: '',
    status: '',
    section: '',
    isActive: null,
    minCapacity: '',
    maxCapacity: '',
  };
  editForm: any = {};
  editingTable = signal<Table | null>(null);

  private searchTimeout: any;

  ngOnInit() {
    this.performSearch();
  }

  isValidTableNumber(tableNumber: string): boolean {
    return /^[a-zA-Z0-9_]+$/.test(tableNumber);
  }

  isValidCreateForm(): boolean {
    return this.createForm.tableNumber && this.isValidTableNumber(this.createForm.tableNumber);
  }

  search() {
    // Clear existing timeout
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }

    // Debounce search calls
    this.searchTimeout = setTimeout(() => {
      this.performSearch();
    }, 300); // 300ms debounce
  }

  private performSearch() {
    const request: TableSearchRequest = {
      search: this.searchForm.search || undefined,
      status: this.searchForm.status || undefined,
      section: this.searchForm.section || undefined,
      isActive: this.searchForm.isActive !== null ? this.searchForm.isActive : undefined,
      minCapacity: this.searchForm.minCapacity ? parseInt(this.searchForm.minCapacity) : undefined,
      maxCapacity: this.searchForm.maxCapacity ? parseInt(this.searchForm.maxCapacity) : undefined,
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
    // Clear any pending search timeout and search immediately
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }
    this.performSearch();
  }

  toggleTableSelection(tableId: number) {
    const selected = this.selectedTables();
    if (selected.has(tableId)) {
      selected.delete(tableId);
    } else {
      selected.add(tableId);
    }
    this.selectedTables.set(new Set(selected));
  }

  selectAllTables() {
    const allIds = new Set(this.tables().map(t => t.id));
    this.selectedTables.set(allIds);
  }

  clearSelection() {
    this.selectedTables.set(new Set());
  }

  openCreateModal() {
    this.showCreateModal.set(true);
    this.createForm = { tableNumber: '', displayName: '', capacity: 4, section: '', notes: '' };
    this.createError.set(null);
  }

  closeCreateModal() {
    this.showCreateModal.set(false);
    this.createForm = { tableNumber: '', displayName: '', capacity: 4, section: '', notes: '' };
    this.createError.set(null);
  }

  bulkUpdateStatus(status: string) {
    if (this.selectedTables().size === 0) return;

    this.bulkActionLoading.set(true);
    const tableIds = Array.from(this.selectedTables());
    this.tableService.bulkUpdateStatus(tableIds, status).subscribe({
      next: () => {
        this.clearSelection();
        this.bulkActionLoading.set(false);
        this.search();
      },
      error: () => {
        this.bulkActionLoading.set(false);
      },
    });
  }

  bulkDelete() {
    if (this.selectedTables().size === 0) return;

    if (confirm(`Are you sure you want to delete ${this.selectedTables().size} tables?`)) {
      this.bulkActionLoading.set(true);
      const tableIds = Array.from(this.selectedTables());
      this.tableService.bulkDelete(tableIds).subscribe({
        next: () => {
          this.clearSelection();
          this.bulkActionLoading.set(false);
          this.search();
        },
        error: () => {
          this.bulkActionLoading.set(false);
        },
      });
    }
  }

  createTable() {
    if (!this.isValidCreateForm()) return;

    this.creating.set(true);
    this.createError.set(null);
    this.createSuccess.set(null);

    this.tableService.createTable(this.createForm).subscribe({
      next: () => {
        this.closeCreateModal();
        this.createSuccess.set('Table created successfully!');
        this.creating.set(false);
        this.search();
      },
      error: err => {
        this.createError.set(err.message || 'Failed to create table');
        this.creating.set(false);
      },
    });
  }

  editTable(table: Table) {
    this.editingTable.set(table);
    this.editForm = { ...table };
  }

  cancelEdit() {
    this.editingTable.set(null);
    this.editForm = {};
  }

  updateTable() {
    const table = this.editingTable();
    if (!table) return;

    this.updating.set(true);
    this.tableService.updateTable(table.id, this.editForm).subscribe({
      next: () => {
        this.cancelEdit();
        this.updating.set(false);
        this.search();
      },
      error: () => {
        this.updating.set(false);
      },
    });
  }

  deleteTable(table: Table) {
    if (confirm(`Are you sure you want to delete table ${table.tableNumber}?`)) {
      this.deleting.set(table.id);
      this.tableService.deleteTable(table.id).subscribe({
        next: () => {
          this.deleting.set(null);
          this.search();
        },
        error: () => {
          this.deleting.set(null);
        },
      });
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'OCCUPIED':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'RESERVED':
        return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'OUT_OF_ORDER':
        return 'bg-gray-100 text-gray-700 border-gray-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'AVAILABLE':
        return '🟢';
      case 'OCCUPIED':
        return '🔴';
      case 'RESERVED':
        return '🟡';
      case 'OUT_OF_ORDER':
        return '⚫';
      default:
        return '⚪';
    }
  }
}
