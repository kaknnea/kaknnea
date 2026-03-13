import { Injectable, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';

export interface Customer {
  id: number;
  code?: string;
  type?: string;
  status?: string;
  displayName?: string;
  nameEn?: string;
  nameKm?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  contactPerson?: string;
  paymentTerms?: string;
  taxNumber?: string;
  creditBalance?: number;
  creditLimit?: number;
  totalSales?: number;
  createdAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CustomerService {
  customers = signal<Customer[]>([]);
  loading = signal(false);

  constructor(private api: ApiService) {}

  loadCustomers() {
    this.loading.set(true);
    this.api.get<Customer[]>('/api/customers').subscribe({
      next: (customers) => this.customers.set(customers || []),
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false)
    });
  }

  searchCustomers(query: string) {
    this.loading.set(true);
    const params = query ? `?q=${encodeURIComponent(query)}` : '';
    this.api.get<Customer[]>(`/api/customers${params}`).subscribe({
      next: (customers) => this.customers.set(customers || []),
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false)
    });
  }

  getCustomerById(id: number) {
    return this.api.get<Customer>(`/api/customers/${id}`);
  }

  createCustomer(customer: Omit<Customer, 'id' | 'createdAt'>) {
    return this.api.post<Customer>('/api/customers', customer);
  }

  updateCustomer(id: number, customer: Partial<Customer>) {
    return this.api.put<Customer>(`/api/customers/${id}`, customer);
  }

  deleteCustomer(id: number) {
    return this.api.delete(`/api/customers/${id}`);
  }
}
