import { Injectable } from '@angular/core';
import { CartItem } from '../models/cart-item.model';

export interface CustomerDisplayPayload {
  items: Array<{
    name: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class CustomerDisplayService {
  private channel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('kaknnea-customer-display')
    : null;

  update(payload: CustomerDisplayPayload) {
    if (this.channel) {
      this.channel.postMessage(payload);
    }
    try {
      localStorage.setItem('kaknnea_customer_display', JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }

  fromCart(items: CartItem[], subtotal: number, discount: number, tax: number, total: number): CustomerDisplayPayload {
    return {
      items: items.map(item => ({
        name: item.product?.nameKm || item.product?.nameEn || 'Item',
        qty: item.qty,
        unitPrice: Number(item.unitPrice ?? item.product?.price ?? 0),
        lineTotal: (Number(item.unitPrice ?? item.product?.price ?? 0) * item.qty) - Number(item.discount ?? 0)
      })),
      subtotal,
      discount,
      tax,
      total,
      updatedAt: new Date().toISOString()
    };
  }
}
