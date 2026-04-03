import { Injectable, computed, effect, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';
import { CartItem, ModifierSelection } from '../models/cart-item.model';
import { Product } from '../models/product.model';
import { HeldOrder, PaymentLine } from '../models/order.model';
import { NetworkService } from './network.service';
import { firstValueFrom } from 'rxjs';

type OfflineQueueType = 'create' | 'pay' | 'create+pay';
type OfflineQueueStatus = 'queued' | 'syncing' | 'failed';

interface OfflineQueueItem {
  id: string;
  createdAt: string;
  type: OfflineQueueType;
  status: OfflineQueueStatus;
  attempts: number;
  lastError?: string;
  nextRetryAt?: string;
  payload: any;
}

export interface OtherCharge {
  id: string;
  label: string;
  amount: number;
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly openTicketsApi = '/api/pos/open-tickets';

  cartItems = signal<CartItem[]>(this.loadCart());
  invoiceDiscount = signal<number>(0);
  taxRate = signal<number>(0);
  lastAddedId = signal<string | null>(null);
  heldOrders = signal<HeldOrder[]>([]);
  otherCharges = signal<OtherCharge[]>([]);

  offlineQueue = signal<OfflineQueueItem[]>(this.loadQueue());
  lastSyncAt = signal<string | null>(null);
  lastSyncSuccessCount = signal<number>(0);

  subtotal = computed(() => this.cartItems().reduce((sum, item) => {
    const unitPrice = item.unitPrice ?? item.product.price;
    return sum + (unitPrice * item.qty) - (item.discount ?? 0);
  }, 0));
  taxAmount = computed(() => Number(((this.subtotal() - this.invoiceDiscount()) * this.taxRate()).toFixed(2)));
  otherChargesTotal = computed(() => this.otherCharges().reduce((s, c) => s + c.amount, 0));
  total = computed(() => this.subtotal() - this.invoiceDiscount() + this.taxAmount() + this.otherChargesTotal());

  private syncInProgress = false;

  constructor(private api: ApiService, private network: NetworkService) {
    // Auto-save cart to localStorage on changes
    this.setupAutoSave();
    this.setupQueueSync();
  }

  private setupAutoSave() {
    // Subscribe to cart changes and persist to localStorage
    setInterval(() => {
      this.saveCart();
    }, 1000);
  }

  private saveCart() {
    const cartData = {
      items: this.cartItems(),
      discount: this.invoiceDiscount(),
      taxRate: this.taxRate(),
      timestamp: Date.now()
    };
    localStorage.setItem('kaknnea_cart', JSON.stringify(cartData));
  }

  private loadCart(): CartItem[] {
    try {
      const raw = localStorage.getItem('kaknnea_cart');
      if (!raw) return [];
      const data = JSON.parse(raw);
      // Only load if less than 24 hours old
      if (data.timestamp && Date.now() - data.timestamp < 24 * 60 * 60 * 1000) {
        return this.normalizeCartItems(data.items || []);
      }
      return [];
    } catch {
      return [];
    }
  }

  private normalizeCartItems(rawItems: any[]): CartItem[] {
    return (rawItems || [])
      .filter(Boolean)
      .map((item) => {
        const product: Product = item.product
          ? item.product
          : {
              id: Number(item.productId ?? item.id ?? 0),
              sku: item.productSku ?? '',
              barcode: item.productBarcode ?? '',
              nameEn: item.productNameEn ?? item.nameEn ?? '',
              nameKm: item.productNameKm ?? item.nameKm ?? '',
              price: Number(item.unitPrice ?? item.price ?? 0),
              imageUrl: item.imageUrl ?? null
            };

        return {
          id: String(item.id ?? `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
          product,
          qty: Number(item.qty ?? item.quantity ?? 1),
          discount: Number(item.discount ?? item.discountAmount ?? 0),
          unitPrice: Number(item.unitPrice ?? item.unit_price ?? item.product?.price ?? product.price ?? 0),
          note: item.note,
          modifiers: item.modifiers,
          addedAt: Number(item.addedAt ?? Date.now())
        } as CartItem;
      });
  }

  addItem(product: Product, modifiers?: ModifierSelection) {
    const existing = this.cartItems().find(i => i.product.id === product.id && JSON.stringify(i.modifiers) === JSON.stringify(modifiers));
    if (existing) {
      existing.qty += 1;
      this.cartItems.set([...this.cartItems()]);
      this.lastAddedId.set(existing.id);
      this.clearLastAdded();
      return;
    }
    const modifierDelta = modifiers?.totalDelta ?? 0;
    const unitPrice = Number(product.price) + Number(modifierDelta);
    const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.cartItems.set([
      ...this.cartItems(),
      {
        id,
        product,
        qty: 1,
        discount: 0,
        unitPrice,
        modifiers,
        addedAt: Date.now()
      }
    ]);
    this.lastAddedId.set(id);
    this.clearLastAdded();
  }

  updateQty(itemId: string, qty: number) {
    const safeQty = Math.max(0.001, Math.round(qty * 1000) / 1000);
    this.cartItems.set(this.cartItems().map(i => i.id === itemId ? { ...i, qty: safeQty } : i));
  }

  updateUnitPrice(itemId: string, price: number) {
    const safePrice = Math.max(0, price);
    this.cartItems.set(this.cartItems().map(i => i.id === itemId ? { ...i, unitPrice: safePrice } : i));
  }

  removeItem(itemId: string) {
    this.cartItems.set(this.cartItems().filter(i => i.id !== itemId));
  }

  setNote(itemId: string, note: string) {
    this.cartItems.set(this.cartItems().map(i => i.id === itemId ? { ...i, note } : i));
  }

  clearCart() {
    this.cartItems.set([]);
    this.invoiceDiscount.set(0);
    this.taxRate.set(0);
    this.otherCharges.set([]);
    localStorage.removeItem('kaknnea_cart');
  }

  addOtherCharge(label: string, amount: number) {
    const id = `chg_${Date.now()}`;
    this.otherCharges.update(list => [...list, { id, label, amount }]);
  }

  removeOtherCharge(id: string) {
    this.otherCharges.update(list => list.filter(c => c.id !== id));
  }

  updateOtherCharge(id: string, label: string, amount: number) {
    this.otherCharges.update(list => list.map(c => c.id === id ? { ...c, label, amount } : c));
  }

  enqueueOffline(payload: any, type: OfflineQueueType = 'create') {
    const entry = {
      id: `q_${Date.now()}`,
      createdAt: new Date().toISOString(),
      type,
      status: 'queued' as OfflineQueueStatus,
      attempts: 0,
      payload
    };
    const queue = [...this.offlineQueue(), entry];
    this.persistQueue(queue);
  }

  dequeueOffline(id: string) {
    const queue = this.offlineQueue().filter(i => i.id !== id);
    this.persistQueue(queue);
  }

  loadHeldOrders() {
    this.api.get<any[]>(this.openTicketsApi).subscribe(res => {
      const list = (res || []).map((ticket: any) => ({
        id: Number(ticket.id),
        code: ticket.code || `#${ticket.id}`,
        status: (ticket.status || 'HOLD') as HeldOrder['status'],
        total: Number(ticket.total ?? ticket.grandTotal ?? 0),
        createdAt: ticket.createdAt || new Date().toISOString(),
        customerId: ticket.customerId ?? null,
        comment: ticket.comment ?? null,
        displayName: ticket.displayName ?? null,
        items: (ticket.items || ticket.cart || []).map((line: any, index: number) => {
          const unitPrice = Number(line.unitPrice ?? line.product?.price ?? 0);
          return {
            id: String(line.id ?? `ticket_${ticket.id}_line_${index}`),
            product: {
              id: Number(line.product?.id ?? 0),
              sku: line.product?.sku ?? '',
              barcode: line.product?.barcode ?? '',
              nameEn: line.product?.nameEn ?? '',
              nameKm: line.product?.nameKm ?? '',
              price: unitPrice,
              imageUrl: null
            },
            qty: Number(line.qty ?? 1),
            discount: Number(line.discount ?? 0),
            unitPrice,
            note: line.note,
            addedAt: Number(line.addedAt ?? Date.now())
          } as CartItem;
        }),
        tableName: ticket.tableName
      }));
      this.heldOrders.set(list);
    });
  }

  createOrUpdateOpenTicket(
    customerId?: number | null,
    comment?: string | null,
    tableName?: string | null,
    ticketId?: number | null
  ) {
    const payload = {
      customerId: customerId ?? null,
      comment: comment || null,
      tableName: tableName || null,
      status: 'HOLD',
      items: this.cartItems().map(i => ({
        qty: i.qty,
        unitPrice: i.unitPrice ?? i.product.price,
        discount: i.discount,
        note: i.note,
        product: {
          id: i.product.id,
          sku: i.product.sku,
          barcode: i.product.barcode,
          nameEn: i.product.nameEn,
          nameKm: i.product.nameKm,
          price: i.unitPrice ?? i.product.price
        }
      }))
    };
    if (ticketId) {
      return this.api.patch<any>(`${this.openTicketsApi}/${ticketId}`, payload);
    }
    return this.api.post<any>(this.openTicketsApi, payload);
  }

  getOpenTicket(ticketId: number) {
    return this.api.get<any>(`${this.openTicketsApi}/${ticketId}`);
  }

  getSaleById(saleId: number) {
    return this.api.get<any>(`/api/pos/sales/${saleId}`);
  }

  deleteOpenTicket(ticketId: number) {
    return this.api.delete<void>(`${this.openTicketsApi}/${ticketId}`);
  }

  createSaleDraft(customerId?: number | null, note?: string) {
    const payload = {
      customerId: customerId || null,
      note: note || null,
      invoiceDiscount: this.invoiceDiscount(),
      taxRate: this.taxRate(),
      clientRef: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      lines: this.cartItems().map(i => ({
        productId: i.product.id,
        quantity: i.qty,
        unitPrice: i.unitPrice ?? i.product.price,
        lineDiscount: i.discount,
        note: i.note,
        modifierSummary: i.modifiers?.summary || null,
        modifierData: i.modifiers ? JSON.stringify(i.modifiers) : null
      }))
    };
    return this.api.post<any>('/api/pos/sales', payload);
  }

  holdSale(saleId: number) {
    return this.api.put<any>(`/api/pos/sales/${saleId}/hold`, {});
  }

  resumeSale(saleId: number) {
    return this.api.put<any>(`/api/pos/sales/${saleId}/resume`, {});
  }

  setCartFromSale(sale: any) {
    const items: CartItem[] = (sale?.lines || []).map((line: any, index: number) => {
      let modifiers: ModifierSelection | undefined;
      if (line?.modifierData) {
        try {
          modifiers = JSON.parse(line.modifierData);
        } catch {
          modifiers = undefined;
        }
      } else if (line?.modifierSummary) {
        modifiers = { selections: [], totalDelta: 0, summary: String(line.modifierSummary) };
      }
      const product: Product = {
        id: Number(line.productId ?? 0),
        sku: '',
        barcode: '',
        nameEn: line.productNameEn ?? '',
        nameKm: line.productNameKm ?? '',
        price: Number(line.unitPrice ?? 0),
        imageUrl: null
      };
      return {
        id: `sale_${sale?.id ?? 'unknown'}_line_${line.id ?? index}`,
        product,
        qty: Number(line.quantity ?? 1),
        discount: Number(line.lineDiscount ?? 0),
        unitPrice: Number(line.unitPrice ?? 0),
        note: line.note,
        modifiers,
        addedAt: Date.now()
      } as CartItem;
    });
    this.cartItems.set(items);
    this.invoiceDiscount.set(Number(sale?.discountAmount ?? 0));
    this.taxRate.set(Number(sale?.taxRate ?? 0));
    this.saveCart();
  }

  setCartFromHeldOrder(ticket: HeldOrder) {
    this.cartItems.set(this.normalizeCartItems(ticket.items as any[]));
    this.invoiceDiscount.set(0);
    this.taxRate.set(0);
    this.saveCart();
  }

  voidSale(saleId: number, reason?: string) {
    return this.api.put<any>(`/api/pos/sales/${saleId}/void`, { reason });
  }

  paySale(saleId: number, payments: PaymentLine[]) {
    return this.api.post<any>(`/api/pos/sales/${saleId}/pay`, { payments });
  }

  creditSale(saleId: number) {
    return this.api.post<any>(`/api/pos/sales/${saleId}/credit`, {});
  }

  retryQueued(item: OfflineQueueItem) {
    this.syncQueue([this.resetQueueItem(item)]);
  }

  private setupQueueSync() {
    effect(() => {
      const online = this.network.online();
      const size = this.offlineQueue().length;
      if (online && size) {
        this.syncQueue();
      }
    }, { allowSignalWrites: true });
  }

  private async syncQueue(items: OfflineQueueItem[] = this.offlineQueue()) {
    if (!this.network.online() || this.syncInProgress || items.length === 0) return;
    this.syncInProgress = true;
    let successCount = 0;
    for (const item of items) {
      if (!this.shouldRetry(item)) {
        continue;
      }
      this.updateQueueItem(item.id, { status: 'syncing', lastError: undefined });
      const success = await this.processQueueItem(item);
      if (success) {
        this.dequeueOffline(item.id);
        successCount += 1;
      } else {
        const attempts = (item.attempts ?? 0) + 1;
        const nextRetryAt = this.computeNextRetryAt(attempts);
        this.updateQueueItem(item.id, {
          status: 'failed',
          attempts,
          lastError: 'Sync failed. Will retry automatically.',
          nextRetryAt
        });
        break;
      }
    }
    if (successCount > 0) {
      this.lastSyncAt.set(new Date().toISOString());
      this.lastSyncSuccessCount.set(successCount);
    }
    this.syncInProgress = false;
  }

  private async processQueueItem(item: OfflineQueueItem): Promise<boolean> {
    const payload = item.payload || {};
    const type = item.type || (payload.saleId && payload.payments ? 'pay' : 'create');
    try {
      if (type === 'pay') {
        await firstValueFrom(this.paySale(payload.saleId, payload.payments));
        return true;
      }
      if (type === 'create+pay') {
        const salePayload = payload.salePayload ?? payload;
        const payments = payload.payments;
        const sale = await firstValueFrom(this.api.post<any>('/api/pos/sales', salePayload));
        if (payments?.length) {
          try {
            await firstValueFrom(this.paySale(sale.id, payments));
          } catch {
            this.enqueueOffline({ saleId: sale.id, payments }, 'pay');
          }
        }
        return true;
      }
      await firstValueFrom(this.api.post<any>('/api/pos/sales', payload));
      return true;
    } catch {
      return false;
    }
  }

  private loadQueue(): OfflineQueueItem[] {
    try {
      const raw = localStorage.getItem('kaknnea_offline_queue');
      const list = raw ? JSON.parse(raw) : [];
      return (list || []).filter(Boolean).map((item: any, index: number) => {
        const payload = item.payload ?? item;
        const type: OfflineQueueType = item.type
          ?? (payload?.saleId && payload?.payments ? 'pay' : 'create');
        return {
          id: item.id ?? `q_restore_${index}`,
          createdAt: item.createdAt ?? new Date().toISOString(),
          type,
          status: item.status ?? 'queued',
          attempts: Number(item.attempts ?? 0),
          lastError: item.lastError ?? undefined,
          nextRetryAt: item.nextRetryAt ?? undefined,
          payload
        } as OfflineQueueItem;
      });
    } catch {
      return [];
    }
  }

  private persistQueue(queue: OfflineQueueItem[]) {
    this.offlineQueue.set(queue);
    localStorage.setItem('kaknnea_offline_queue', JSON.stringify(queue));
  }

  private updateQueueItem(id: string, patch: Partial<OfflineQueueItem>) {
    const queue = this.offlineQueue().map(item =>
      item.id === id ? { ...item, ...patch } : item
    );
    this.persistQueue(queue);
  }

  private shouldRetry(item: OfflineQueueItem): boolean {
    if (!item.nextRetryAt) return true;
    const next = new Date(item.nextRetryAt).getTime();
    return Date.now() >= next;
  }

  private computeNextRetryAt(attempts: number): string {
    const backoffMs = Math.min(5 * 60 * 1000, Math.pow(2, attempts) * 1000);
    return new Date(Date.now() + backoffMs).toISOString();
  }

  private resetQueueItem(item: OfflineQueueItem): OfflineQueueItem {
    return {
      ...item,
      status: 'queued',
      attempts: Math.max(0, item.attempts ?? 0),
      lastError: undefined,
      nextRetryAt: undefined
    };
  }

  resetSyncSuccess() {
    this.lastSyncSuccessCount.set(0);
  }

  private clearLastAdded() {
    setTimeout(() => this.lastAddedId.set(null), 2000);
  }
}
