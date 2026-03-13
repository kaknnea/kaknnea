import { signal, computed } from '@angular/core';

export interface CartItem {
  productId: number;
  nameEn: string;
  nameKm: string;
  price: number;
  qty: number;
  discount: number;
}

export interface OfflineSale {
  createdAt: string;
  payload: any;
}

const cartItems = signal<CartItem[]>([]);
const offlineQueue = signal<OfflineSale[]>(loadQueue());

function loadQueue(): OfflineSale[] {
  const raw = localStorage.getItem('kaknnea_offline_queue');
  return raw ? JSON.parse(raw) : [];
}

function persistQueue(items: OfflineSale[]) {
  localStorage.setItem('kaknnea_offline_queue', JSON.stringify(items));
}

export const cartTotal = computed(() =>
  cartItems().reduce((sum, item) => sum + item.price * item.qty - item.discount, 0)
);

export function addToCart(item: CartItem) {
  const existing = cartItems().find(i => i.productId === item.productId);
  if (existing) {
    existing.qty += 1;
    cartItems.set([...cartItems()]);
    return;
  }
  cartItems.set([...cartItems(), item]);
}

export function updateQty(productId: number, qty: number) {
  cartItems.set(cartItems().map(i => i.productId === productId ? { ...i, qty } : i));
}

export function clearCart() {
  cartItems.set([]);
}

export function enqueueOffline(payload: any) {
  const queue = [...offlineQueue(), { createdAt: new Date().toISOString(), payload }];
  offlineQueue.set(queue);
  persistQueue(queue);
}

export function dequeueOffline(index: number) {
  const queue = [...offlineQueue()];
  queue.splice(index, 1);
  offlineQueue.set(queue);
  persistQueue(queue);
}

export { cartItems, offlineQueue };
