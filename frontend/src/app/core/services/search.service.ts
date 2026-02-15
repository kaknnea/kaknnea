import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

export interface SearchResult<T> {
  data: T[];
  total: number;
  hasMore: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class SearchService {
  private customerSearch$ = new Subject<string>();
  private productSearch$ = new Subject<string>();
  private invoiceSearch$ = new Subject<string>();

  // Debounce delays (milliseconds)
  private readonly CUSTOMER_DEBOUNCE = 300;
  private readonly PRODUCT_DEBOUNCE = 200;
  private readonly INVOICE_DEBOUNCE = 400;

  customerResults$ = this.customerSearch$.pipe(
    debounceTime(this.CUSTOMER_DEBOUNCE),
    distinctUntilChanged(),
    switchMap((query) => this.performCustomerSearch(query)),
    catchError((err) => {
      console.error('Customer search error:', err);
      return of({ data: [], total: 0, hasMore: false });
    })
  );

  productResults$ = this.productSearch$.pipe(
    debounceTime(this.PRODUCT_DEBOUNCE),
    distinctUntilChanged(),
    switchMap((query) => this.performProductSearch(query)),
    catchError((err) => {
      console.error('Product search error:', err);
      return of({ data: [], total: 0, hasMore: false });
    })
  );

  invoiceResults$ = this.invoiceSearch$.pipe(
    debounceTime(this.INVOICE_DEBOUNCE),
    distinctUntilChanged(),
    switchMap((query) => this.performInvoiceSearch(query)),
    catchError((err) => {
      console.error('Invoice search error:', err);
      return of({ data: [], total: 0, hasMore: false });
    })
  );

  constructor(private http: HttpClient) {}

  /**
   * Search for customers with debounce
   * @param query Search term (name, phone, etc.)
   */
  searchCustomers(query: string) {
    // Trim and validate input
    const cleanQuery = (query || '').trim();
    
    if (cleanQuery.length > 100) {
      console.warn('Search query too long, truncating');
    }
    
    this.customerSearch$.next(cleanQuery);
  }

  /**
   * Search for products with debounce
   * @param query Search term (name, SKU, etc.)
   */
  searchProducts(query: string) {
    const cleanQuery = (query || '').trim();
    this.productSearch$.next(cleanQuery);
  }

  /**
   * Search for invoices with debounce
   * @param query Search term (invoice number, date, etc.)
   */
  searchInvoices(query: string) {
    const cleanQuery = (query || '').trim();
    this.invoiceSearch$.next(cleanQuery);
  }

  /**
   * Direct API call for customer search (non-debounced)
   */
  directCustomerSearch(query: string): Observable<any[]> {
    if (!query?.trim()) {
      return of([]);
    }
    return this.http.get<any[]>(`/api/customers/search?q=${encodeURIComponent(query)}`);
  }

  /**
   * Direct API call for product search (non-debounced)
   */
  directProductSearch(query: string, categoryId?: number): Observable<any[]> {
    if (!query?.trim()) {
      return of([]);
    }
    let url = `/api/products/search?q=${encodeURIComponent(query)}`;
    if (categoryId) {
      url += `&categoryId=${categoryId}`;
    }
    return this.http.get<any[]>(url);
  }

  private performCustomerSearch(query: string): Observable<SearchResult<any>> {
    if (!query) {
      return of({ data: [], total: 0, hasMore: false });
    }

    return this.http.get<SearchResult<any>>(`/api/customers/search`, {
      params: {
        q: query,
        size: '10',
      },
    });
  }

  private performProductSearch(query: string): Observable<SearchResult<any>> {
    if (!query) {
      return of({ data: [], total: 0, hasMore: false });
    }

    return this.http.get<SearchResult<any>>(`/api/products/search`, {
      params: {
        q: query,
        size: '15',
      },
    });
  }

  private performInvoiceSearch(query: string): Observable<SearchResult<any>> {
    if (!query) {
      return of({ data: [], total: 0, hasMore: false });
    }

    return this.http.get<SearchResult<any>>(`/api/sales/search`, {
      params: {
        q: query,
        size: '10',
      },
    });
  }
}
