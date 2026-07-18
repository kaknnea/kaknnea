export interface RecurringLineItem {
  productId: number | null;
  quantity: number;
  unitPrice: number;
  lineDiscount: number;
  note: string;
}

export interface RecurringTemplate {
  id: number;
  name: string;
  description?: string;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  intervalCount: number;
  dayOfWeek?: number;
  dayOfMonth?: number;
  monthOfYear?: number;
  nextRunDate: string;
  endDate?: string;
  maxOccurrences?: number;
  occurrencesCount: number;
  customerId?: number;
  customerName?: string;
  displayName?: string;
  paymentTerms: string;
  deliveryCharge: number;
  otherCharge: number;
  depositAmount: number;
  note?: string;
  invoiceDiscount: number;
  taxRate: number;
  deliveryRecipientName?: string;
  deliveryPhone?: string;
  deliveryAddress?: string;
  lines: RecurringLineItem[];
  active: boolean;
  lastGeneratedAt?: string;
  lastInvoiceId?: number;
  lastInvoiceNumber?: string;
  createdAt: string;
}

export interface RecurringTemplateCreate {
  name: string;
  description?: string;
  frequency: string;
  intervalCount: number;
  dayOfWeek?: number;
  dayOfMonth?: number;
  monthOfYear?: number;
  nextRunDate: string;
  endDate?: string;
  maxOccurrences?: number;
  customerId?: number;
  displayName?: string;
  paymentTerms?: string;
  deliveryCharge?: number;
  otherCharge?: number;
  depositAmount?: number;
  note?: string;
  invoiceDiscount?: number;
  taxRate?: number;
  deliveryRecipientName?: string;
  deliveryPhone?: string;
  deliveryAddress?: string;
  lines: RecurringLineItem[];
}
