export interface MasterListQuery {
  q?: string;
  active?: boolean | null;
  page?: number;
  size?: number;
}

export interface PagedResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface GeneralSettings {
  defaultLanguage: string;
  currency: string;
  receiptFooter: string;
  defaultInvoiceFormat: string;
  defaultReceiptFormat: string;
  showKhqr: boolean;
}

export interface CompanyProfileSettings {
  id?: number;
  businessName: string;
  logoUrl: string;
  address: string;
  phone: string;
  receiptFooter: string;
  khqrImageUrl?: string;
}

export interface TaxSettings {
  taxRate: number;
  showTax: boolean;
}

export interface PrinterSettings {
  printerName: string;
  printerType: string;
  printerAddress: string;
  defaultInvoiceFormat: string;
  defaultReceiptFormat: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  invoiceFooter: string;
}

export interface PaymentMethodSetting {
  id?: number;
  code: string;
  name: string;
  displayOrder: number;
  cash: boolean;
  active: boolean;
}

export type PaymentMethodFormValue = PaymentMethodSetting;

export interface CurrencySetting {
  id?: number;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  displayOrder: number;
  defaultCurrency: boolean;
  active: boolean;
}

export type CurrencyFormValue = CurrencySetting;

export interface UnitSetting {
  id?: number;
  code: string;
  name?: string;
  nameEn: string;
  nameKm: string;
  symbol: string;
  baseUnitGroup: string;
  baseUnitId?: number | null;
  baseUnitCode?: string | null;
  baseUnitName?: string | null;
  baseUnitNameEn?: string | null;
  baseUnitNameKm?: string | null;
  baseUnit: boolean;
  conversionFactor: number;
  active: boolean;
  productUsageCount?: number;
  supplierCatalogUsageCount?: number;
  usageCount?: number;
  derivedUnitCount?: number;
}

export type UnitFormValue = UnitSetting;

export type PosLayoutPresetId =
  | 'LOYVERSE_RETAIL'
  | 'LOYVERSE_CAFE'
  | 'LOYVERSE_RESTAURANT'
  | 'HYBRID';

export interface PosQuickAction {
  id: string;
  label: string;
  icon: string;
  enabled: boolean;
  order: number;
  visibleInRestaurant: boolean;
  visibleInRetail: boolean;
}

export interface PosMenuSection {
  id: string;
  label: string;
  icon: string;
  enabled: boolean;
  order: number;
  groupKey?: string;
}

export interface PosCategoryPresentation {
  categoryId: number;
  label?: string;
  displayOrder: number;
  favorite: boolean;
  visibleInRestaurant: boolean;
  visibleInRetail: boolean;
  visibleOnQuickBar: boolean;
  predefinedTicketEligible: boolean;
  color?: string;
  image?: string;
  modifierPriority: number;
}

export interface OpenTicketSettings {
  enableOpenTickets: boolean;
  enableTables: boolean;
  enableSplitMerge: boolean;
  enableTransfer: boolean;
  predefinedTicketPrefix: string;
}

export interface TerminalMenuProfile {
  preset: PosLayoutPresetId;
  defaultMode: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  defaultCashierSection?: 'sale' | 'orders' | 'customers' | 'payment' | 'tables' | 'more';
  enabledCashierSections?: string[];
  showBarcode: boolean;
  showCustomerPanel: boolean;
  showHeldSales: boolean;
  showTables: boolean;
  showDeliveryOrders?: boolean;
  showReceivables?: boolean;
  showProductionInAdmin: boolean;
  quickActions: PosQuickAction[];
  menuSections: PosMenuSection[];
  categoryPresentation: PosCategoryPresentation[];
}
