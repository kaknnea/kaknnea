export type SalesOrderListStatusFilter = 'ALL' | 'DRAFT' | 'HOLD' | 'VOID';

export interface SalesOrderLineForm {
  clientId?: string;
  productId: number | null;
  note: string;
  quantity: number;
  unitId: number | null;
  unitPrice: number;
}

export interface SalesOrderForm {
  id: number | null;
  customerId: number | null;
  displayName: string;
  orderDate: string;
  deliveryDate: string;
  paymentTerms: string;
  deliveryCharge: number;
  otherCharge: number;
  depositAmount: number;
  depositMethod: string;
  note: string;
  invoiceDiscount: number;
  taxRate: number;
  estimateExpiryDate: string;
  // Delivery contact
  deliveryRecipientName: string;
  deliveryPhone: string;
  deliveryAddress: string;
  lines: SalesOrderLineForm[];
}

export interface SalesOrderPayloadLine {
  productId: number;
  quantity: number;
  unitPrice: number;
  lineDiscount: number;
  note: string | null;
}

export interface SalesOrderPayload {
  customerId: number | null;
  displayName: string | null;
  orderDate: string | null;
  deliveryDate: string | null;
  paymentTerms: string | null;
  deliveryCharge: number;
  otherCharge: number;
  depositAmount: number;
  note: string | null;
  invoiceDiscount: number;
  taxRate: number;
  estimateExpiryDate?: string;
  clientRef?: string;
  deliveryRecipientName: string | null;
  deliveryPhone: string | null;
  deliveryAddress: string | null;
  lines: SalesOrderPayloadLine[];
}

export function emptySalesOrderForm(): SalesOrderForm {
  const today = new Date().toISOString().slice(0, 10);
  const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return {
    id: null,
    customerId: null,
    displayName: '',
    orderDate: today,
    deliveryDate: today,
    paymentTerms: 'CASH',
    deliveryCharge: 0,
    otherCharge: 0,
    depositAmount: 0,
    depositMethod: 'CASH',
    note: '',
    invoiceDiscount: 0,
    taxRate: 0,
    estimateExpiryDate: future,
    deliveryRecipientName: '',
    deliveryPhone: '',
    deliveryAddress: '',
    lines: [newSalesOrderLine()]
  };
}

export function newSalesOrderLine(overrides: Partial<SalesOrderLineForm> = {}): SalesOrderLineForm {
  return {
    clientId: `line_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    productId: null,
    note: '',
    quantity: 1,
    unitId: null,
    unitPrice: 0,
    ...overrides
  };
}

export function toSalesOrderForm(order: any): SalesOrderForm {
  const fallback = emptySalesOrderForm();
  return {
    id: Number(order.id),
    customerId: order.customerId ? Number(order.customerId) : null,
    displayName: order.displayName || '',
    orderDate: order.orderDate || fallback.orderDate,
    deliveryDate: order.deliveryDate || fallback.deliveryDate,
    paymentTerms: order.paymentTerms || 'CASH',
    deliveryCharge: Number(order.deliveryCharge || 0),
    otherCharge: Number(order.otherCharge || 0),
    depositAmount: Number(order.depositAmount ?? order.paidAmount ?? 0),
    depositMethod: order.depositMethod || 'CASH',
    note: order.note || '',
    invoiceDiscount: Number(order.discountAmount || 0),
    taxRate: Number(order.taxRate || 0),
    estimateExpiryDate: order.estimateExpiryDate || fallback.estimateExpiryDate,
    deliveryRecipientName: order.deliveryRecipientName || '',
    deliveryPhone: order.deliveryPhone || '',
    deliveryAddress: order.deliveryAddress || '',
    lines: (order.lines || []).map((line: any) => newSalesOrderLine({
      productId: Number(line.productId),
      note: line.note || '',
      quantity: Number(line.quantity || 1),
      unitId: Number(line.unitId || line.saleUnitId || 0) || null,
      unitPrice: Number(line.unitPrice || 0)
    }))
  };
}

export function lineAmount(line: SalesOrderLineForm) {
  return Number(line.quantity || 0) * Number(line.unitPrice || 0);
}

export function buildSalesOrderPayload(
  form: SalesOrderForm,
  reportError: (message: string) => void
): SalesOrderPayload | null {
  if (!form.lines.length) {
    reportError('sales_orders.error_add_line');
    return null;
  }
  const validLines = form.lines.filter(
    (line) => Number(line.productId || 0) > 0 && Number(line.quantity || 0) > 0
  );
  if (!validLines.length) {
    reportError('sales_orders.error_select_valid_line');
    return null;
  }
  return {
    customerId: form.customerId,
    displayName: form.displayName || null,
    orderDate: form.orderDate || null,
    deliveryDate: form.deliveryDate || null,
    paymentTerms: form.paymentTerms || null,
    deliveryCharge: Number(form.deliveryCharge || 0),
    otherCharge: Number(form.otherCharge || 0),
    depositAmount: Number(form.depositAmount || 0),
    note: form.note || null,
    invoiceDiscount: Number(form.invoiceDiscount || 0),
    taxRate: Number(form.taxRate || 0),
    clientRef: form.id ? undefined : `sales_order_${Date.now()}`,
    estimateExpiryDate: form.estimateExpiryDate || undefined,
    deliveryRecipientName: form.deliveryRecipientName || null,
    deliveryPhone: form.deliveryPhone || null,
    deliveryAddress: form.deliveryAddress || null,
    lines: validLines.map((line) => ({
      productId: Number(line.productId),
      quantity: Number(line.quantity),
      unitPrice: Number(line.unitPrice),
      lineDiscount: 0,
      note: line.note || null
    }))
  };
}

export function statusLabelKey(status: string) {
  switch (status) {
    case 'HOLD':
      return 'sales_orders.status_confirmed_order';
    case 'VOID':
      return 'sales_orders.status_void_order';
    default:
      return 'sales_orders.status_draft_order';
  }
}

export function statusPillClass(status: string) {
  switch (status) {
    case 'HOLD':
      return 'pos-pill-warning';
    case 'VOID':
      return 'pos-pill-danger';
    default:
      return 'pos-pill-muted';
  }
}

export function isSalesOrderFinalized(status: string) {
  return ['PAID', 'VOID', 'REFUNDED', 'CREDIT', 'PARTIALLY_REFUNDED'].includes(status);
}
