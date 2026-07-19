/**
 * Cart Models
 * Data structures for shopping cart state management
 */

export interface CartItem {
  id?: number;
  productId: number;
  productNameEn: string;
  productNameKm: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  totalPrice: number;
  subtotal: number;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Cart {
  id?: number;
  customerId: number;
  customerNameEn: string;
  customerNameKm: string;
  storeId?: number;
  storeName?: string;
  status: CartStatus;
  totalAmount: number;
  itemCount: number;
  items: CartItem[];
  createdAt?: string;
  updatedAt?: string;
}

export enum CartStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  ABANDONED = 'ABANDONED'
}

export interface CartCheckoutResponse {
  cartId: number;
  status: CartStatus;
  totalAmount: number;
  itemCount: number;
  completedAt: string;
  message: string;
}

export interface CreateCartRequest {
  customerId: number;
  storeId?: number;
}

export interface AddItemRequest {
  productId: number;
  quantity: number;
}

export interface UpdateItemRequest {
  quantity: number;
}

export interface CartState {
  activeCart: Cart | null;
  carts: Cart[];
  cartItems: CartItem[];
  selectedCart: Cart | null;
  loading: boolean;
  error: string | null;
}
