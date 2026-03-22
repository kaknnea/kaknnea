import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

interface CurrencyEntry {
  id: number;
  code: string;
  symbol: string;
  defaultCurrency: boolean;
  active: boolean;
}

@Injectable({ providedIn: 'root' })
export class CurrencyService {
  private api = inject(ApiService);

  private _symbol = signal<string>('$');
  private _code = signal<string>('USD');
  private loaded = false;

  /** Reactive currency symbol (e.g. "$", "៛") */
  readonly symbol = this._symbol.asReadonly();
  /** Reactive currency code (e.g. "USD", "KHR") */
  readonly code = this._code.asReadonly();

  load() {
    if (this.loaded) return;
    this.loaded = true;
    this.api.get<{ content: CurrencyEntry[] }>('/api/settings/currencies?page=0&size=50&active=true').subscribe({
      next: (res) => {
        const def = res?.content?.find(c => c.defaultCurrency) ?? res?.content?.[0];
        if (def) {
          this._symbol.set(def.symbol || '$');
          this._code.set(def.code || 'USD');
        }
      },
      error: () => {}
    });
  }
}
