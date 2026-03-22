import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import {
  CompanyProfileSettings,
  CurrencySetting,
  GeneralSettings,
  MasterListQuery,
  OpenTicketSettings,
  PagedResult,
  PaymentMethodSetting,
  PosCategoryPresentation,
  PosLayoutPresetId,
  PosMenuSection,
  PosQuickAction,
  PrinterSettings,
  TaxSettings,
  TerminalMenuProfile,
  UnitSetting
} from './settings.models';

@Injectable({ providedIn: 'root' })
export class SettingsDataService {
  private api = inject(ApiService);
  private posLayoutStorageKey = 'kaknnea.pos-layout';
  private openTicketStorageKey = 'kaknnea.open-ticket-settings';

  getGeneral(): Observable<GeneralSettings> {
    return this.api.get<GeneralSettings>('/api/settings/general');
  }

  saveGeneral(payload: GeneralSettings): Observable<GeneralSettings> {
    return this.api.put<GeneralSettings>('/api/settings/general', payload);
  }

  getCompanyProfile(): Observable<CompanyProfileSettings> {
    return this.api.get<CompanyProfileSettings>('/api/settings/company-profile');
  }

  saveCompanyProfile(payload: CompanyProfileSettings): Observable<CompanyProfileSettings> {
    return this.api.put<CompanyProfileSettings>('/api/settings/company-profile', payload);
  }

  getTax(): Observable<TaxSettings> {
    return this.api.get<TaxSettings>('/api/settings/tax');
  }

  saveTax(payload: TaxSettings): Observable<TaxSettings> {
    return this.api.put<TaxSettings>('/api/settings/tax', payload);
  }

  getPrinters(): Observable<PrinterSettings> {
    return this.api.get<PrinterSettings>('/api/settings/printers');
  }

  savePrinters(payload: PrinterSettings): Observable<PrinterSettings> {
    return this.api.put<PrinterSettings>('/api/settings/printers', payload);
  }

  listPaymentMethods(query: MasterListQuery = {}): Observable<PagedResult<PaymentMethodSetting>> {
    return this.api.get<PagedResult<PaymentMethodSetting>>(`/api/settings/payment-methods${this.queryString(query)}`);
  }

  getPaymentMethod(id: number): Observable<PaymentMethodSetting> {
    return this.api.get<PaymentMethodSetting>(`/api/settings/payment-methods/${id}`);
  }

  createPaymentMethod(payload: PaymentMethodSetting): Observable<PaymentMethodSetting> {
    return this.api.post<PaymentMethodSetting>('/api/settings/payment-methods', payload);
  }

  updatePaymentMethod(id: number, payload: PaymentMethodSetting): Observable<PaymentMethodSetting> {
    return this.api.put<PaymentMethodSetting>(`/api/settings/payment-methods/${id}`, payload);
  }

  updatePaymentMethodStatus(id: number, active: boolean): Observable<PaymentMethodSetting> {
    return this.api.patch<PaymentMethodSetting>(`/api/settings/payment-methods/${id}/status`, { active });
  }

  listCurrencies(query: MasterListQuery = {}): Observable<PagedResult<CurrencySetting>> {
    return this.api.get<PagedResult<CurrencySetting>>(`/api/settings/currencies${this.queryString(query)}`);
  }

  getCurrency(id: number): Observable<CurrencySetting> {
    return this.api.get<CurrencySetting>(`/api/settings/currencies/${id}`);
  }

  createCurrency(payload: CurrencySetting): Observable<CurrencySetting> {
    return this.api.post<CurrencySetting>('/api/settings/currencies', payload);
  }

  updateCurrency(id: number, payload: CurrencySetting): Observable<CurrencySetting> {
    return this.api.put<CurrencySetting>(`/api/settings/currencies/${id}`, payload);
  }

  updateCurrencyStatus(id: number, active: boolean): Observable<CurrencySetting> {
    return this.api.patch<CurrencySetting>(`/api/settings/currencies/${id}/status`, { active });
  }

  listUnits(query: MasterListQuery = {}): Observable<PagedResult<UnitSetting>> {
    return this.api.get<PagedResult<UnitSetting>>(`/api/units${this.queryString(query)}`);
  }

  getUnit(id: number): Observable<UnitSetting> {
    return this.api.get<UnitSetting>(`/api/units/${id}`);
  }

  createUnit(payload: UnitSetting): Observable<UnitSetting> {
    return this.api.post<UnitSetting>('/api/units', payload);
  }

  updateUnit(id: number, payload: UnitSetting): Observable<UnitSetting> {
    return this.api.put<UnitSetting>(`/api/units/${id}`, payload);
  }

  updateUnitStatus(id: number, active: boolean): Observable<UnitSetting> {
    return this.api.patch<UnitSetting>(`/api/units/${id}/status`, { active });
  }

  getPosLayout(): Observable<TerminalMenuProfile> {
    return this.api.get<Partial<TerminalMenuProfile>>('/api/settings/pos-layout').pipe(
      map((res) => this.normalizePosLayout(res)),
      tap((layout) => this.writeStorage(this.posLayoutStorageKey, layout)),
      catchError(() => of(this.readStorage(this.posLayoutStorageKey, this.defaultPosLayout())))
    );
  }

  savePosLayout(payload: TerminalMenuProfile): Observable<TerminalMenuProfile> {
    const normalized = this.normalizePosLayout(payload);
    this.writeStorage(this.posLayoutStorageKey, normalized);
    return this.api.put<Partial<TerminalMenuProfile>>('/api/settings/pos-layout', normalized).pipe(
      map((res) => this.normalizePosLayout(res || normalized)),
      tap((layout) => this.writeStorage(this.posLayoutStorageKey, layout)),
      catchError(() => of(normalized))
    );
  }

  getOpenTicketSettings(): Observable<OpenTicketSettings> {
    return this.api.get<OpenTicketSettings>('/api/settings/open-tickets').pipe(
      tap((settings) => this.writeStorage(this.openTicketStorageKey, settings)),
      catchError(() => of(this.readStorage(this.openTicketStorageKey, this.defaultOpenTicketSettings())))
    );
  }

  saveOpenTicketSettings(payload: OpenTicketSettings): Observable<OpenTicketSettings> {
    this.writeStorage(this.openTicketStorageKey, payload);
    return this.api.put<OpenTicketSettings>('/api/settings/open-tickets', payload).pipe(
      tap((settings) => this.writeStorage(this.openTicketStorageKey, settings)),
      catchError(() => of(payload))
    );
  }

  private defaultPosLayout(): TerminalMenuProfile {
    return {
      preset: 'LOYVERSE_RESTAURANT',
      defaultMode: 'DINE_IN',
      defaultCashierSection: 'sale',
      enabledCashierSections: ['sale', 'orders', 'customers', 'payment', 'tables', 'more'],
      showBarcode: true,
      showCustomerPanel: true,
      showHeldSales: true,
      showTables: true,
      showDeliveryOrders: true,
      showReceivables: true,
      showProductionInAdmin: true,
      menuSections: [
        { id: 'sale', label: 'Sale', icon: 'point_of_sale', enabled: true, order: 10, groupKey: 'cashier' },
        { id: 'orders', label: 'Orders', icon: 'receipt_long', enabled: true, order: 20, groupKey: 'cashier' },
        { id: 'customers', label: 'Customers', icon: 'people', enabled: true, order: 30, groupKey: 'cashier' },
        { id: 'payment', label: 'Payment', icon: 'payments', enabled: true, order: 40, groupKey: 'cashier' },
        { id: 'tables', label: 'Tables', icon: 'event_seat', enabled: true, order: 50, groupKey: 'cashier' },
        { id: 'more', label: 'More', icon: 'more_horiz', enabled: true, order: 60, groupKey: 'cashier' }
      ],
      quickActions: [
        { id: 'hold', label: 'Save', icon: 'schedule', enabled: true, order: 10, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'orders', label: 'Orders', icon: 'receipt_long', enabled: true, order: 20, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'discount', label: 'Discount', icon: 'sell', enabled: true, order: 30, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'customer', label: 'Customer', icon: 'person', enabled: true, order: 40, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'note', label: 'Note', icon: 'sticky_note_2', enabled: true, order: 50, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'clear', label: 'Clear', icon: 'delete_sweep', enabled: true, order: 60, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'charge', label: 'Charge', icon: 'payments', enabled: true, order: 70, visibleInRestaurant: true, visibleInRetail: true }
      ],
      categoryPresentation: []
    };
  }

  private defaultOpenTicketSettings(): OpenTicketSettings {
    return {
      enableOpenTickets: true,
      enableTables: true,
      enableSplitMerge: true,
      enableTransfer: true,
      predefinedTicketPrefix: 'T'
    };
  }

  private normalizePosLayout(layout?: Partial<TerminalMenuProfile> | null): TerminalMenuProfile {
    const fallback = this.readStorage(this.posLayoutStorageKey, this.defaultPosLayout());
    const defaults = this.defaultPosLayout();
    return {
      ...fallback,
      ...(layout || {}),
      preset: (layout?.preset || fallback.preset || 'LOYVERSE_RESTAURANT') as PosLayoutPresetId,
      defaultCashierSection: (layout?.defaultCashierSection || fallback.defaultCashierSection || 'sale') as TerminalMenuProfile['defaultCashierSection'],
      enabledCashierSections: layout?.enabledCashierSections || fallback.enabledCashierSections,
      showDeliveryOrders: layout?.showDeliveryOrders ?? fallback.showDeliveryOrders ?? true,
      showReceivables: layout?.showReceivables ?? fallback.showReceivables ?? true,
      quickActions: this.sortByOrder(this.mergeById(layout?.quickActions ?? fallback.quickActions, defaults.quickActions)),
      menuSections: this.sortByOrder(this.mergeById(layout?.menuSections ?? fallback.menuSections, defaults.menuSections)),
      categoryPresentation: this.sortCategoryPresentation(layout?.categoryPresentation || fallback.categoryPresentation)
    };
  }

  /** Keep saved items; append any default items whose id is not already present. */
  private mergeById<T extends { id: string }>(saved: T[], defaults: T[]): T[] {
    const savedIds = new Set(saved.map(s => s.id));
    return [...saved, ...defaults.filter(d => !savedIds.has(d.id))];
  }

  private sortByOrder<T extends PosQuickAction | PosMenuSection>(items: T[]): T[] {
    return [...items].sort((a, b) => a.order - b.order);
  }

  private sortCategoryPresentation(items: PosCategoryPresentation[]): PosCategoryPresentation[] {
    return [...items].sort((a, b) => a.displayOrder - b.displayOrder);
  }

  private readStorage<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  private writeStorage<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage errors and continue with in-memory values.
    }
  }

  private queryString(query: MasterListQuery): string {
    const params = new URLSearchParams();
    if (query.q?.trim()) params.set('q', query.q.trim());
    if (query.active !== undefined && query.active !== null) params.set('active', String(query.active));
    params.set('page', String(query.page ?? 0));
    params.set('size', String(query.size ?? 20));
    const encoded = params.toString();
    return encoded ? `?${encoded}` : '';
  }
}
