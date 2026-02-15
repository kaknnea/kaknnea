import { CartItem } from './cart-item.model';

export type OrderStatus = 'DRAFT' | 'HOLD' | 'PAID' | 'VOID' | 'REFUNDED';
export type OrderMode = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

export interface HeldOrder {
  id: number;
  code: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  items: CartItem[];
  tableName?: string;
}

export interface PaymentLine {
  method: 'CASH' | 'KHQR' | 'CARD' | 'BANK_TRANSFER';
  amount: number;
}
