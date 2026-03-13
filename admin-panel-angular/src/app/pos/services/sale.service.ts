import { Injectable, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';

export interface Sale {
  id: number;
  invoiceNumber: string;
  createdAt: string;
  endDate?: string;
  cashierName: string;
  customerName?: string;
  grandTotal: number;
  paidAmount: number;
  paymentType: string;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class SaleService {
  sales = signal<Sale[]>([]);
  loading = signal(false);

  constructor(private api: ApiService) {}

  loadByShift(shiftId: number) {
    this.loading.set(true);
    this.api.get<Sale[]>(`/api/pos/sales?shiftId=${shiftId}`).subscribe({
      next: (sales) => this.sales.set(sales || []),
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false)
    });
  }

  loadAll() {
    this.loading.set(true);
    this.api.get<Sale[]>('/api/pos/sales').subscribe({
      next: (sales) => this.sales.set(sales || []),
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false)
    });
  }

  getTodaysSales() {
    return this.api.get('/api/reports/daily?date=' + new Date().toISOString().split('T')[0]);
  }

  getRecentSales(limit: number = 10) {
    return this.api.get(`/api/pos/sales?page=0&size=${limit}&sort=createdAt,desc`);
  }

  searchSales(filters: {
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    query?: string;
    shiftId?: number;
  }) {
    const params = new URLSearchParams();
    if (filters.shiftId != null) {
      params.set('shiftId', String(filters.shiftId));
    }
    if (filters.status) {
      params.set('status', filters.status);
    }
    if (filters.dateFrom) {
      params.set('dateFrom', filters.dateFrom);
    }
    if (filters.dateTo) {
      params.set('dateTo', filters.dateTo);
    }
    if (filters.query) {
      params.set('query', filters.query);
    }
    const queryString = params.toString();
    return this.api.get(`/api/pos/sales${queryString ? `?${queryString}` : ''}`);
  }
}
