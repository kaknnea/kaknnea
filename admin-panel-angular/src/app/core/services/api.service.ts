import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = (window as any).__env?.apiUrl || 'http://localhost:8081';

  get<T>(url: string): Observable<T> {
    return this.http.get<T>(`${this.base}${url}`);
  }

  post<T>(url: string, body: any): Observable<T> {
    return this.http.post<T>(`${this.base}${url}`, body);
  }

  postFormData<T>(url: string, body: FormData): Observable<T> {
    return this.http.post<T>(`${this.base}${url}`, body);
  }

  put<T>(url: string, body: any): Observable<T> {
    return this.http.put<T>(`${this.base}${url}`, body);
  }

  patch<T>(url: string, body: any): Observable<T> {
    return this.http.patch<T>(`${this.base}${url}`, body);
  }

  delete<T>(url: string): Observable<T> {
    return this.http.delete<T>(`${this.base}${url}`);
  }

  getBlob(url: string): Observable<Blob> {
    return this.http.get(`${this.base}${url}`, { responseType: 'blob' });
  }
}
