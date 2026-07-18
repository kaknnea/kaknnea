import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = ((window as any).__env?.apiUrl || 'http://localhost:8081').replace(/\/+$/, '');

  private buildUrl(url: string): string {
    const normalizedUrl = url.startsWith('/') ? url : `/${url}`;
    if (this.base.endsWith('/api') && normalizedUrl.startsWith('/api/')) {
      return `${this.base}${normalizedUrl.substring(4)}`;
    }
    return `${this.base}${normalizedUrl}`;
  }

  get<T>(url: string): Observable<T> {
    return this.http.get<T>(this.buildUrl(url));
  }

  post<T>(url: string, body: any): Observable<T> {
    return this.http.post<T>(this.buildUrl(url), body);
  }

  postFormData<T>(url: string, body: FormData): Observable<T> {
    return this.http.post<T>(this.buildUrl(url), body);
  }

  put<T>(url: string, body: any): Observable<T> {
    return this.http.put<T>(this.buildUrl(url), body);
  }

  patch<T>(url: string, body: any): Observable<T> {
    return this.http.patch<T>(this.buildUrl(url), body);
  }

  delete<T>(url: string): Observable<T> {
    return this.http.delete<T>(this.buildUrl(url));
  }

  getBlob(url: string): Observable<Blob> {
    return this.http.get(this.buildUrl(url), { responseType: 'blob' });
  }
}
