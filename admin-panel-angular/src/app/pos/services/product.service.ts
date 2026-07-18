import { Injectable, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';
import { Category, Product } from '../models/product.model';
import { map } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class ProductService {
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  loading = signal<boolean>(false);
  catalogRevision = signal(0);

  constructor(private api: ApiService) {}

  loadCategories() {
    this.api.get<Category[]>('/api/categories').subscribe(res => {
      this.categories.set(res || []);
    });
  }

  loadProducts(query = '', categoryId?: number | null) {
    this.loading.set(true);
    const params: string[] = ['active=true', 'sellable=true'];
    if (query) params.push(`q=${encodeURIComponent(query)}`);
    if (categoryId) params.push(`categoryId=${categoryId}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    this.api.get<any>(`/api/products${qs}`).subscribe({
      next: res => {
        const content = res?.content || res || [];
        this.products.set(content);
      },
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false)
    });
  }

  getPopularProducts(limit: number = 10) {
    return this.api.get(`/api/products?active=true&sellable=true&page=0&size=${limit}&sort=soldCount,desc`);
  }

  getLowStockItems() {
    return this.api.get('/api/products?active=true&stockTracked=true&page=0&size=100').pipe(
      map((response: any) => {
        const products = response?.content || [];
        return products.filter((product: any) => !!product.lowStock || !!product.outOfStock);
      })
    );
  }

  notifyCatalogChanged() {
    this.catalogRevision.update(value => value + 1);
  }
}
