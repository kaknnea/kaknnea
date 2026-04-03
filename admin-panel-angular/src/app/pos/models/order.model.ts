import { CartItem } from './cart-item.model';

export type OrderStatus =
  | 'DRAFT'
  | 'HOLD'
  | 'PAID'
  | 'VOID'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'CREDIT';
export type OrderMode = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

export interface HeldOrder {
  id: number;
  code: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  items: CartItem[];
  customerId?: number | null;
  comment?: string | null;
  displayName?: string | null;
  tableName?: string;
}

export interface PaymentLine {
  method: 'CASH' | 'KHQR' | 'ABA' | 'WING' | 'CARD' | 'BANK_TRANSFER';
  amount: number;
}
