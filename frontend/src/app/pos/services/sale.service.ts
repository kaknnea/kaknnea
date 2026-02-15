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
  }}