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
  PublicSettings,
  TaxSettings,
  TerminalMenuProfile,
  UnitSetting
} from './settings.models';

@Injectable({ providedIn: 'root' })
export class SettingsDataService {
  private api = inject(ApiService);
  private posLayoutStorageKey = 'kaknnea.pos-layout';
  private posLayoutStorageVersionKey = 'kaknnea.pos-layout.version';
  private openTicketStorageKey = 'kaknnea.open-ticket-settings';
  private openTicketStorageVersionKey = 'kaknnea.open-ticket-settings.version';
  private readonly storageSchemaVersion = '2026-03-29-pos-layout-v3';
  private readonly retiredCashierSectionIds = new Set(['payment', 'more']);
  private readonly renamedQuickActionLabels: Record<string, string> = {
    hold: 'Save Draft',
    tickets: 'Open Draft',
    orders: 'Sales Activity'
  };

  getGeneral(): Observable<GeneralSettings> {
    return this.api.get<GeneralSettings>('/api/settings/general');
  }

  getPublicSettings(): Observable<PublicSettings> {
    return this.api.get<PublicSettings>('/api/settings/public');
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
    this.ensureStorageVersion(this.posLayoutStorageKey, this.posLayoutStorageVersionKey);
    return this.api.get<Partial<TerminalMenuProfile>>('/api/settings/pos-layout').pipe(
      map((res) => this.normalizePosLayout(res)),
      tap((layout) => this.writeStorage(this.posLayoutStorageKey, layout)),
      catchError(() => of(this.readStorage(this.posLayoutStorageKey, this.defaultPosLayout())))
    );
  }

  savePosLayout(payload: TerminalMenuProfile): Observable<TerminalMenuProfile> {
    this.ensureStorageVersion(this.posLayoutStorageKey, this.posLayoutStorageVersionKey);
    const normalized = this.normalizePosLayout(payload);
    this.writeStorage(this.posLayoutStorageKey, normalized);
    return this.api.put<Partial<TerminalMenuProfile>>('/api/settings/pos-layout', normalized).pipe(
      map((res) => this.normalizePosLayout(res || normalized)),
      tap((layout) => this.writeStorage(this.posLayoutStorageKey, layout)),
      catchError(() => of(normalized))
    );
  }

  getOpenTicketSettings(): Observable<OpenTicketSettings> {
    this.ensureStorageVersion(this.openTicketStorageKey, this.openTicketStorageVersionKey);
    return this.api.get<OpenTicketSettings>('/api/settings/open-tickets').pipe(
      tap((settings) => this.writeStorage(this.openTicketStorageKey, settings)),
      catchError(() => of(this.readStorage(this.openTicketStorageKey, this.defaultOpenTicketSettings())))
    );
  }

  saveOpenTicketSettings(payload: OpenTicketSettings): Observable<OpenTicketSettings> {
    this.ensureStorageVersion(this.openTicketStorageKey, this.openTicketStorageVersionKey);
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
      enabledCashierSections: ['sale', 'orders', 'customers', 'tables'],
      showBarcode: true,
      showCustomerPanel: true,
      showHeldSales: true,
      showTables: true,
      showDeliveryOrders: true,
      showReceivables: true,
      showProductionInAdmin: true,
      showMoreOptionsButton: true,
      moreOptionsLabel: 'More Options',
      moreOptionsIcon: 'more_vert',
      showKeyboardShortcuts: true,
      showPayButton: true,
      payButtonLabel: 'Pay Now',
      payButtonIcon: 'credit_card',
      orderModes: [
        { id: 'DINE_IN', label: 'Dining In', icon: 'restaurant', enabled: true, order: 10 },
        { id: 'TAKEAWAY', label: 'Takeaway', icon: 'shopping_bag', enabled: true, order: 20 },
        { id: 'DELIVERY', label: 'Delivery', icon: 'local_shipping', enabled: true, order: 30 }
      ],
      showOtherCharges: true,
      otherChargesTitle: 'Other Charges',
      otherChargesIcon: 'add_circle',
      allowCustomOtherCharges: true,
      otherChargePresets: [
        { id: 'packaging', label: 'Pack', chargeLabel: 'Packaging', icon: 'inventory_2', enabled: true, order: 10, amountType: 'FIXED', amount: 1000, percent: 0, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'service_10', label: 'Service 10%', chargeLabel: 'Service Charge', icon: 'room_service', enabled: true, order: 20, amountType: 'PERCENT', amount: 0, percent: 10, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'rush', label: 'Rush', chargeLabel: 'Rush Fee', icon: 'bolt', enabled: true, order: 30, amountType: 'FIXED', amount: 2000, percent: 0, visibleInRestaurant: true, visibleInRetail: true }
      ],
      menuSections: [],
      quickActions: [
        { id: 'hold', label: 'Save Draft', icon: 'schedule', enabled: true, order: 10, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'orders', label: 'Sales Activity', icon: 'receipt_long', enabled: true, order: 20, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'discount', label: 'Discount', icon: 'sell', enabled: true, order: 30, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'customer', label: 'Customer', icon: 'person', enabled: true, order: 40, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'note', label: 'Note', icon: 'sticky_note_2', enabled: true, order: 50, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'clear', label: 'Clear', icon: 'delete_sweep', enabled: true, order: 60, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'charge', label: 'Charge', icon: 'payments', enabled: true, order: 70, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'bill', label: 'Print Bill', icon: 'receipt_long', enabled: true, order: 80, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'refund', label: 'Refund Sale', icon: 'undo', enabled: true, order: 90, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'credit', label: 'Credit Sale', icon: 'credit_card', enabled: true, order: 100, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: 'keyboard', enabled: true, order: 110, visibleInRestaurant: true, visibleInRetail: true }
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
    const fallback = this.pruneLegacyPosLayout(this.readStorage(this.posLayoutStorageKey, this.defaultPosLayout()));
    const incoming = this.pruneLegacyPosLayout(layout || undefined);
    const defaults = this.defaultPosLayout();
    const normalized: TerminalMenuProfile = {
      ...defaults,
      ...fallback,
      ...incoming,
      preset: (incoming?.preset || fallback.preset || 'LOYVERSE_RESTAURANT') as PosLayoutPresetId,
      defaultMode: (incoming?.defaultMode || fallback.defaultMode || defaults.defaultMode) as TerminalMenuProfile['defaultMode'],
      defaultCashierSection: (incoming?.defaultCashierSection || fallback.defaultCashierSection || 'sale') as TerminalMenuProfile['defaultCashierSection'],
      enabledCashierSections: incoming?.enabledCashierSections || fallback.enabledCashierSections || defaults.enabledCashierSections,
      showDeliveryOrders: incoming?.showDeliveryOrders ?? fallback.showDeliveryOrders ?? true,
      showReceivables: incoming?.showReceivables ?? fallback.showReceivables ?? true,
      showMoreOptionsButton: incoming?.showMoreOptionsButton ?? fallback.showMoreOptionsButton ?? true,
      moreOptionsLabel: incoming?.moreOptionsLabel || fallback.moreOptionsLabel || defaults.moreOptionsLabel,
      moreOptionsIcon: incoming?.moreOptionsIcon || fallback.moreOptionsIcon || defaults.moreOptionsIcon,
      showKeyboardShortcuts: incoming?.showKeyboardShortcuts ?? fallback.showKeyboardShortcuts ?? true,
      showPayButton: incoming?.showPayButton ?? fallback.showPayButton ?? true,
      payButtonLabel: incoming?.payButtonLabel || fallback.payButtonLabel || defaults.payButtonLabel,
      payButtonIcon: incoming?.payButtonIcon || fallback.payButtonIcon || defaults.payButtonIcon,
      orderModes: this.sortByOrder(this.mergeById(incoming?.orderModes ?? fallback.orderModes ?? [], defaults.orderModes || [])),
      showOtherCharges: incoming?.showOtherCharges ?? fallback.showOtherCharges ?? true,
      otherChargesTitle: incoming?.otherChargesTitle || fallback.otherChargesTitle || defaults.otherChargesTitle,
      otherChargesIcon: incoming?.otherChargesIcon || fallback.otherChargesIcon || defaults.otherChargesIcon,
      allowCustomOtherCharges: incoming?.allowCustomOtherCharges ?? fallback.allowCustomOtherCharges ?? true,
      otherChargePresets: this.sortByOrder(this.mergeById(incoming?.otherChargePresets ?? fallback.otherChargePresets ?? [], defaults.otherChargePresets || [])),
      quickActions: this.sortByOrder(this.mergeById(incoming?.quickActions ?? fallback.quickActions ?? [], defaults.quickActions)),
      menuSections: this.sortByOrder(this.mergeById(incoming?.menuSections ?? fallback.menuSections ?? [], defaults.menuSections)),
      categoryPresentation: this.sortCategoryPresentation(incoming?.categoryPresentation || fallback.categoryPresentation || [])
    };
    return this.pruneLegacyPosLayout(normalized) as TerminalMenuProfile;
  }

  /** Keep saved items; append any default items whose id is not already present. */
  private mergeById<T extends { id: string }>(saved: T[], defaults: T[]): T[] {
    const savedIds = new Set(saved.map(s => s.id));
    return [...saved, ...defaults.filter(d => !savedIds.has(d.id))];
  }

  private pruneLegacyPosLayout(layout?: Partial<TerminalMenuProfile>): Partial<TerminalMenuProfile> {
    if (!layout) return {};
    return {
      ...layout,
      defaultCashierSection: this.retiredCashierSectionIds.has(layout.defaultCashierSection || '')
        ? 'sale'
        : layout.defaultCashierSection,
      enabledCashierSections: (layout.enabledCashierSections || []).filter(
        (id) => !this.retiredCashierSectionIds.has(id)
      ),
      quickActions: (layout.quickActions || []).map((action) => ({
        ...action,
        label: this.renamedQuickActionLabels[action.id] || action.label
      })),
      orderModes: (layout.orderModes || []).filter((mode) =>
        ['DINE_IN', 'TAKEAWAY', 'DELIVERY'].includes(mode.id)
      ),
      otherChargePresets: (layout.otherChargePresets || []).map((preset) => ({
        ...preset,
        amountType: preset.amountType === 'PERCENT' ? 'PERCENT' : 'FIXED',
        amount: Math.max(0, Number(preset.amount || 0)),
        percent: Math.max(0, Number(preset.percent || 0))
      })),
      menuSections: (layout.menuSections || []).filter(
        (section) => !this.retiredCashierSectionIds.has(section.id)
      ).map((section) => ({
        ...section,
        label: section.id === 'orders' ? 'Sales Activity' : section.id === 'tickets' ? 'Open Draft' : section.label
      }))
    };
  }

  private sortByOrder<T extends { order: number }>(items: T[]): T[] {
    return [...items].sort((a, b) => a.order - b.order);
  }

  private sortCategoryPresentation(items: PosCategoryPresentation[]): PosCategoryPresentation[] {
    return [...items].sort((a, b) => a.displayOrder - b.displayOrder);
  }

  private readStorage<T>(key: string, fallback: T): T {
    const versionKey = this.storageVersionKeyFor(key);
    if (versionKey) this.ensureStorageVersion(key, versionKey);
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  private writeStorage<T>(key: string, value: T): void {
    const versionKey = this.storageVersionKeyFor(key);
    if (versionKey) this.ensureStorageVersion(key, versionKey);
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage errors and continue with in-memory values.
    }
  }

  private storageVersionKeyFor(key: string): string | null {
    if (key === this.posLayoutStorageKey) return this.posLayoutStorageVersionKey;
    if (key === this.openTicketStorageKey) return this.openTicketStorageVersionKey;
    return null;
  }

  private ensureStorageVersion(storageKey: string, versionKey: string): void {
    try {
      const currentVersion = localStorage.getItem(versionKey);
      if (currentVersion === this.storageSchemaVersion) return;
      localStorage.removeItem(storageKey);
      localStorage.setItem(versionKey, this.storageSchemaVersion);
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
