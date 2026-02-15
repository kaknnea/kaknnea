import { Injectable, signal } from '@angular/core';
import { ApiService } from './api.service';

export interface Table {
  id: number;
  tableNumber: string;
  displayName?: string;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'OUT_OF_ORDER';
  capacity: number;
  section?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TableSearchRequest {
  search?: string;
  status?: string;
  section?: string;
  isActive?: boolean;
  minCapacity?: number;
  maxCapacity?: number;
  page?: number;
  size?: number;
}

export interface TablePageResponse {
  content: Table[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class TableService {
  tables = signal<Table[]>([]);
  activeTables = signal<Table[]>([]);
  loading = signal<boolean>(false);
  error = signal<string | null>(null);

  // Pagination
  totalPages = signal(0);
  totalElements = signal(0);
  currentPage = signal(0);
  pageSize = signal(20);

  constructor(private api: ApiService) {}

  loadActiveTables() {
    this.api.get<Table[]>('/api/tables/active').subscribe({
      next: res => {
        this.activeTables.set(res || []);
      },
      error: err => {
        console.error('Failed to load active tables:', err);
        this.activeTables.set([]);
      }
    });
  }

  searchTables(request: TableSearchRequest = {}) {
    this.loading.set(true);
    this.error.set(null);

    const params = new URLSearchParams();
    if (request.search) params.set('search', request.search);
    if (request.status) params.set('status', request.status);
    if (request.section) params.set('section', request.section);
    if (request.isActive !== undefined && request.isActive !== null) params.set('isActive', request.isActive.toString());
    if (request.minCapacity !== undefined && request.minCapacity !== null && !isNaN(request.minCapacity)) params.set('minCapacity', request.minCapacity.toString());
    if (request.maxCapacity !== undefined && request.maxCapacity !== null && !isNaN(request.maxCapacity)) params.set('maxCapacity', request.maxCapacity.toString());
    params.set('page', (request.page || 0).toString());
    params.set('size', (request.size || 20).toString());

    this.api.get<TablePageResponse>(`/api/tables?${params}`).subscribe({
      next: res => {
        this.tables.set(res?.content || []);
        this.totalPages.set(res?.totalPages || 0);
        this.totalElements.set(res?.totalElements || 0);
        this.currentPage.set(res?.page || 0);
        this.loading.set(false);
      },
      error: err => {
        this.error.set(err.message || 'Failed to load tables');
        this.loading.set(false);
      }
    });
  }

  getTableById(id: number) {
    return this.api.get<Table>(`/api/tables/${id}`);
  }

  createTable(table: Partial<Table>) {
    return this.api.post<Table>('/api/tables', table);
  }

  updateTable(id: number, table: Partial<Table>) {
    return this.api.put<Table>(`/api/tables/${id}`, table);
  }

  deleteTable(id: number) {
    return this.api.delete(`/api/tables/${id}`);
  }

  updateTableStatus(id: number, status: string) {
    return this.updateTable(id, { status } as any);
  }

  bulkUpdateStatus(tableIds: number[], status: string) {
    return this.api.put('/api/tables/bulk/status', { tableIds, status });
  }

  bulkDelete(tableIds: number[]) {
    return this.api.post('/api/tables/bulk/delete', { tableIds });
  }

  getTableStats() {
    return this.api.get('/api/tables/stats');
  }

  exportTables() {
    return this.api.getBlob('/api/tables/export');
  }

  importTables(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.api.post('/api/tables/import', formData);
  }
}