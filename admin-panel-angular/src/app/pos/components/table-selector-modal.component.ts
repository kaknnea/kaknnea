import { Component, inject, signal, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableService, Table } from '../../core/services/table.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-table-selector-modal',
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div
        class="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden"
      >
        <!-- Header -->
        <div
          class="flex items-center justify-between px-4 py-3 sm:p-6 border-b border-slate-200 flex-shrink-0"
        >
          <div>
            <h2 class="text-lg sm:text-2xl font-bold text-slate-900">
              <app-icon name="event_seat" size="1.5rem" ariaHidden="true"></app-icon> Select Table
            </h2>
            <p class="text-slate-600 mt-0.5 text-xs sm:text-sm hidden sm:block">
              Choose a table for dine-in service
            </p>
          </div>
          <div class="flex items-center gap-3">
            <button class="pos-secondary-button" (click)="closeModal()">
              <app-icon name="close" size="1.25rem" ariaHidden="true"></app-icon>
              <span class="ml-2 hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        <!-- Filters and Actions -->
        <div
          class="flex flex-wrap items-center gap-2 px-4 py-2 sm:px-6 sm:py-3 bg-slate-50 border-b border-slate-200 flex-shrink-0 overflow-x-auto"
        >
          <!-- Status Filters -->
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <button
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap"
              [ngClass]="
                statusFilter() === 'ALL'
                  ? 'bg-blue-500 text-white'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
              "
              (click)="statusFilter.set('ALL')"
            >
              All
            </button>
            <button
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap"
              [ngClass]="
                statusFilter() === 'AVAILABLE'
                  ? 'bg-green-500 text-white'
                  : 'bg-white text-green-700 border border-green-300 hover:bg-green-50'
              "
              (click)="statusFilter.set('AVAILABLE')"
            >
              🟢 Free
            </button>
            <button
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1"
              [ngClass]="
                statusFilter() === 'OCCUPIED'
                  ? 'bg-red-500 text-white'
                  : 'bg-white text-red-700 border border-red-300 hover:bg-red-50'
              "
              (click)="statusFilter.set('OCCUPIED')"
            >
              <app-icon name="circle" size="0.65rem" color="red" ariaHidden="true"></app-icon> Busy
            </button>
            <button
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1"
              [ngClass]="
                statusFilter() === 'RESERVED'
                  ? 'bg-yellow-500 text-white'
                  : 'bg-white text-yellow-700 border border-yellow-300 hover:bg-yellow-50'
              "
              (click)="statusFilter.set('RESERVED')"
            >
              <app-icon name="circle" size="0.65rem" color="yellow" ariaHidden="true"></app-icon>
              Reserved
            </button>
          </div>

          <!-- Section Filter -->
          <select
            class="pos-input text-xs py-1 flex-shrink-0 min-w-[100px]"
            [(ngModel)]="sectionFilter"
            (change)="applyFilters()"
          >
            <option value="">All Sections</option>
            <option value="INDOOR">Indoor</option>
            <option value="OUTDOOR">Outdoor</option>
            <option value="VIP">VIP</option>
            <option value="BAR">Bar</option>
          </select>

          <!-- Table Management Actions -->
          <div class="flex items-center gap-2 ml-auto flex-shrink-0">
            <button
              class="pos-secondary-button text-sm"
              (click)="showTableManagement.set(!showTableManagement())"
            >
              <span>⚙️</span>
              <span class="ml-2">Table Management</span>
            </button>
          </div>
        </div>

        <!-- Management Status Bar -->
        @if (managementMode()) {
          <div class="p-4 bg-blue-50 border-b border-blue-200">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-4">
                <div class="text-sm font-semibold text-blue-800">
                  @if (managementMode() === 'change') {
                    <span
                      ><app-icon name="swap_horiz" size="1rem" ariaHidden="true"></app-icon> Change
                      Table:</span
                    >
                  }
                  @if (managementMode() === 'merge') {
                    <span
                      ><app-icon name="merge_type" size="1rem" ariaHidden="true"></app-icon> Merge
                      Tables:</span
                    >
                  }
                  @if (managementMode() === 'split') {
                    <span
                      ><app-icon name="content_cut" size="1rem" ariaHidden="true"></app-icon> Split
                      Table:</span
                    >
                  }
                  Select {{ getManagementSelectionText() }}
                </div>
                <div class="text-sm text-blue-700">
                  Selected: {{ selectedTablesForManagement().length }} table{{
                    selectedTablesForManagement().length !== 1 ? 's' : ''
                  }}
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button
                  class="px-3 py-1.5 bg-blue-100 text-blue-800 rounded-lg text-sm font-medium hover:bg-blue-200 transition-all"
                  (click)="executeTableManagement()"
                  [disabled]="!canExecuteManagement()"
                >
                  Execute
                </button>
                <button
                  class="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all"
                  (click)="resetManagementMode()"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Tables Grid -->
        <div class="flex-1 overflow-y-auto p-3 sm:p-6">
          <div
            class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4"
          >
            @for (table of filteredTables(); track trackByTable($index, table)) {
              <div class="relative group">
                <!-- Table Card -->
                <button
                  class="w-full aspect-square rounded-xl border-2 transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  [ngClass]="getTableCardClasses(table)"
                  (click)="selectTable(table)"
                >
                  <!-- Status Indicator -->
                  <div
                    class="absolute top-2 right-2 w-3 h-3 rounded-full"
                    [ngClass]="getStatusIndicatorClass(table.status)"
                  ></div>
                  <!-- Table Icon and Number -->
                  <div class="flex flex-col items-center justify-center h-full">
                    <div class="text-3xl mb-2">
                      <app-icon name="event_seat" size="2rem" ariaHidden="true"></app-icon>
                    </div>
                    <div class="text-lg font-bold text-center">
                      {{ table.tableNumber }}
                    </div>
                    @if (table.displayName) {
                      <div class="text-xs text-center mt-1 opacity-75">
                        {{ table.displayName }}
                      </div>
                    }
                    <div class="text-xs text-center mt-1 opacity-60">
                      {{ table.capacity }} seats
                    </div>
                    @if (table.section) {
                      <div
                        class="text-xs text-center mt-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600"
                      >
                        {{ table.section }}
                      </div>
                    }
                  </div>
                  <!-- Management Selection Indicator -->
                  @if (isTableSelectedForManagement(table)) {
                    <div
                      class="absolute inset-0 rounded-xl bg-purple-500 bg-opacity-20 border-2 border-purple-500 flex items-center justify-center"
                    >
                      <div
                        class="bg-purple-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-lg font-bold"
                      >
                        {{ getManagementSelectionIndex(table) }}
                      </div>
                    </div>
                  }
                </button>
                <!-- Table Actions (on hover) -->
                <div
                  class="absolute bottom-2 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  <div class="flex gap-1">
                    <button
                      class="bg-white border border-slate-300 rounded-full w-8 h-8 flex items-center justify-center text-sm hover:bg-slate-50 shadow-sm"
                      (click)="quickStatusChange(table, 'AVAILABLE')"
                      title="Mark Available"
                    >
                      <app-icon
                        name="circle"
                        size="0.75rem"
                        color="green"
                        ariaHidden="true"
                      ></app-icon>
                    </button>
                    <button
                      class="bg-white border border-slate-300 rounded-full w-8 h-8 flex items-center justify-center text-sm hover:bg-slate-50 shadow-sm"
                      (click)="quickStatusChange(table, 'OCCUPIED')"
                      title="Mark Occupied"
                    >
                      <app-icon
                        name="circle"
                        size="0.75rem"
                        color="red"
                        ariaHidden="true"
                      ></app-icon>
                    </button>
                    <button
                      class="bg-white border border-slate-300 rounded-full w-8 h-8 flex items-center justify-center text-sm hover:bg-slate-50 shadow-sm"
                      (click)="quickStatusChange(table, 'RESERVED')"
                      title="Mark Reserved"
                    >
                      <app-icon
                        name="circle"
                        size="0.75rem"
                        color="yellow"
                        ariaHidden="true"
                      ></app-icon>
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Empty State -->
          @if (filteredTables().length === 0) {
            <div class="flex flex-col items-center justify-center py-16">
              <div class="text-6xl opacity-30 mb-4">
                <app-icon name="event_seat" size="4rem" ariaHidden="true"></app-icon>
              </div>
              <div class="text-xl font-semibold text-slate-600 mb-2">No tables found</div>
              <div class="text-slate-500 text-center">
                @if (statusFilter() !== 'ALL') {
                  <div>No tables match the selected filter.</div>
                }
                @if (statusFilter() === 'ALL') {
                  <div>No active tables available.</div>
                }
              </div>
              <button
                class="mt-4 pos-secondary-button"
                (click)="statusFilter.set('ALL'); sectionFilter = ''"
              >
                Show All Tables
              </button>
            </div>
          }
        </div>

        <!-- Footer -->
        <div class="border-t border-slate-200 p-6 bg-slate-50">
          <div class="flex items-center justify-between">
            <div class="text-sm text-slate-600">
              @if (selectedTable) {
                <span>Selected: Table {{ selectedTable.tableNumber }}</span>
              }
              @if (!selectedTable) {
                <span>No table selected</span>
              }
            </div>
            <div class="flex items-center gap-3">
              <button class="pos-secondary-button" (click)="clearSelection()">
                Clear Selection
              </button>
              <button class="pos-button" [disabled]="!selectedTable" (click)="confirmSelection()">
                <app-icon
                  name="check_circle"
                  size="1.25rem"
                  color="green"
                  ariaHidden="true"
                ></app-icon>
                <span class="ml-2">Confirm Table</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .pos-input {
        @apply px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
      }

      .pos-button {
        @apply px-4 py-2 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed;
      }

      .pos-secondary-button {
        @apply px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-lg font-medium hover:bg-slate-50 transition-colors;
      }
    `,
  ],
})
export class TableSelectorModalComponent implements OnInit {
  private tableService = inject(TableService);

  @Input() selectedTable: Table | null = null;
  @Output() tableSelected = new EventEmitter<Table>();
  @Output() close = new EventEmitter<void>();

  // UI State
  statusFilter = signal<'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'RESERVED'>('ALL');
  sectionFilter = '';
  showTableManagement = signal(false);

  // Table Management State
  selectedTablesForManagement = signal<Table[]>([]);
  managementMode = signal<'change' | 'merge' | 'split' | null>(null);

  // Data
  allTables = this.tableService.activeTables;
  filteredTables = signal<Table[]>([]);

  ngOnInit() {
    this.applyFilters();
  }

  applyFilters() {
    let tables = this.allTables();

    // Status filter
    if (this.statusFilter() !== 'ALL') {
      tables = tables.filter((table: Table) => table.status === this.statusFilter());
    }

    // Section filter
    if (this.sectionFilter) {
      tables = tables.filter((table: Table) => table.section === this.sectionFilter);
    }

    this.filteredTables.set(tables);
  }

  selectTable(table: Table) {
    if (this.managementMode()) {
      this.handleManagementSelection(table);
    } else {
      this.selectedTable = table;
    }
  }

  handleManagementSelection(table: Table) {
    const selected = this.selectedTablesForManagement();
    const isSelected = selected.some(t => t.id === table.id);

    if (this.managementMode() === 'merge') {
      if (isSelected) {
        this.selectedTablesForManagement.set(selected.filter(t => t.id !== table.id));
      } else if (selected.length < 3) {
        // Allow up to 3 tables for merge
        this.selectedTablesForManagement.set([...selected, table]);
      }
    } else if (this.managementMode() === 'split') {
      if (selected.length === 0) {
        this.selectedTablesForManagement.set([table]);
      }
    } else if (this.managementMode() === 'change') {
      // For change, just select one table
      this.selectedTablesForManagement.set([table]);
    }
  }

  confirmSelection() {
    if (this.selectedTable) {
      this.tableSelected.emit(this.selectedTable);
      this.closeModal();
    }
  }

  clearSelection() {
    this.selectedTable = null;
  }

  closeModal() {
    this.close.emit();
  }

  quickStatusChange(table: Table, status: string) {
    // Update table status via service
    const validStatus = status as 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'OUT_OF_ORDER';
    this.tableService.updateTable(table.id, { status: validStatus }).subscribe({
      next: updatedTable => {
        // Update local table data
        const tables = this.allTables();
        const index = tables.findIndex(t => t.id === table.id);
        if (index !== -1) {
          tables[index] = updatedTable;
          this.tableService.activeTables.set([...tables]);
          this.applyFilters();
        }
      },
      error: error => {
        console.error('Failed to update table status:', error);
      },
    });
  }

  changeTable() {
    this.managementMode.set('change');
    this.selectedTablesForManagement.set([]);
    // Show instructions for changing table
    alert('Select a new table to move the current order to.');
  }

  mergeTables() {
    this.managementMode.set('merge');
    this.selectedTablesForManagement.set([]);
    alert('Select 2-3 tables to merge into one combined table.');
  }

  splitTable() {
    this.managementMode.set('split');
    this.selectedTablesForManagement.set([]);
    alert('Select a table to split into multiple smaller tables.');
  }

  executeTableManagement() {
    const mode = this.managementMode();
    const selectedTables = this.selectedTablesForManagement();

    if (mode === 'change' && selectedTables.length === 1) {
      // Implement table change logic
      console.log('Changing to table:', selectedTables[0]);
      this.selectedTable = selectedTables[0];
      this.resetManagementMode();
    } else if (mode === 'merge' && selectedTables.length >= 2) {
      // Implement table merge logic
      console.log('Merging tables:', selectedTables);
      // For now, just select the first table as the merged result
      this.selectedTable = selectedTables[0];
      this.resetManagementMode();
    } else if (mode === 'split' && selectedTables.length === 1) {
      // Implement table split logic
      console.log('Splitting table:', selectedTables[0]);
      // For now, just keep the same table
      this.selectedTable = selectedTables[0];
      this.resetManagementMode();
    }
  }

  resetManagementMode() {
    this.managementMode.set(null);
    this.selectedTablesForManagement.set([]);
  }

  getTableCardClasses(table: Table): string {
    const isSelected = this.selectedTable?.id === table.id;

    switch (table.status) {
      case 'AVAILABLE':
        return isSelected
          ? 'border-green-500 bg-green-50 shadow-lg'
          : 'border-green-200 bg-green-50 hover:border-green-300';
      case 'OCCUPIED':
        return isSelected
          ? 'border-red-500 bg-red-50 shadow-lg'
          : 'border-red-200 bg-red-50 hover:border-red-300';
      case 'RESERVED':
        return isSelected
          ? 'border-yellow-500 bg-yellow-50 shadow-lg'
          : 'border-yellow-200 bg-yellow-50 hover:border-yellow-300';
      case 'OUT_OF_ORDER':
        return isSelected
          ? 'border-gray-500 bg-gray-50 shadow-lg'
          : 'border-gray-200 bg-gray-50 hover:border-gray-300';
      default:
        return isSelected
          ? 'border-blue-500 bg-blue-50 shadow-lg'
          : 'border-slate-200 bg-white hover:border-slate-300';
    }
  }

  getStatusIndicatorClass(status: string): string {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-green-500';
      case 'OCCUPIED':
        return 'bg-red-500';
      case 'RESERVED':
        return 'bg-yellow-500';
      case 'OUT_OF_ORDER':
        return 'bg-gray-500';
      default:
        return 'bg-slate-500';
    }
  }

  getTableIcon(status: string): string {
    switch (status) {
      case 'AVAILABLE':
        return 'text-green-600';
      case 'OCCUPIED':
        return 'text-red-600';
      case 'RESERVED':
        return 'text-yellow-600';
      case 'OUT_OF_ORDER':
        return 'text-gray-600';
      default:
        return 'text-slate-600';
    }
  }

  isTableSelectedForManagement(table: Table): boolean {
    return this.selectedTablesForManagement().some(t => t.id === table.id);
  }

  getManagementSelectionIndex(table: Table): number {
    const index = this.selectedTablesForManagement().findIndex(t => t.id === table.id);
    return index + 1;
  }

  getManagementSelectionText(): string {
    switch (this.managementMode()) {
      case 'change':
        return 'a new table';
      case 'merge':
        return '2-3 tables to merge';
      case 'split':
        return 'a table to split';
      default:
        return 'tables';
    }
  }

  canExecuteManagement(): boolean {
    const selectedCount = this.selectedTablesForManagement().length;
    switch (this.managementMode()) {
      case 'change':
        return selectedCount === 1;
      case 'merge':
        return selectedCount >= 2 && selectedCount <= 3;
      case 'split':
        return selectedCount === 1;
      default:
        return false;
    }
  }

  trackByTable(index: number, table: Table): number {
    return table.id;
  }
}
