import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { PosPageComponent } from './pos-page.component';
import { ProductService } from '../../pos/services/product.service';
import { OrderService } from '../../pos/services/order.service';
import { SaleService } from '../../pos/services/sale.service';
import { ShiftService } from '../../pos/services/shift.service';
import { NetworkService } from '../../pos/services/network.service';
import { ToastService } from '../../core/services/toast.service';
import { SearchService } from '../../core/services/search.service';
import { ApiService } from '../../core/services/api.service';
import { LayoutService } from '../../core/layout/layout.service';
import { KeyboardShortcutService } from '../../core/services/keyboard-shortcut.service';
import { CustomerDisplayService } from '../../pos/services/customer-display.service';
import { TableService } from '../../core/services/table.service';
import { SidebarStateService } from '../../core/layout/sidebar-state.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

class MockProductService {
  products = signal([{ id: 1, nameEn: 'Test Product', nameKm: 'Test Product KM', price: 10, imageUrl: 'test.jpg' }]);
  categories = signal([{ id: 1, nameEn: 'Category', nameKm: 'Category' }]);
  loading = signal(false);
  catalogRevision = signal(0);
  loadCategories() {}
  loadProducts() {}
}

class MockOrderService {
  cartItems = signal<any[]>([
    { id: 1, product: { id: 1, nameEn: 'Test Product', nameKm: 'Test Product KM', price: 10, imageUrl: 'test.jpg' }, qty: 1, unitPrice: 10, discount: 0 }
  ]);
  subtotal = computed(() => this.cartItems().reduce((sum, item) => sum + ((item.unitPrice ?? item.product.price) * item.qty) - (item.discount ?? 0), 0));
  invoiceDiscount = signal(0);
  taxRate = signal(0);
  taxAmount = computed(() => 0);
  total = computed(() => this.subtotal() + this.otherCharges().reduce((sum, charge) => sum + charge.amount, 0));
  lastAddedId = signal<string | null>(null);
  offlineQueue = signal([]);
  lastSyncSuccessCount = signal(0);
  otherCharges = signal<any[]>([]);
  createSaleDraft = jasmine.createSpy('createSaleDraft').and.returnValue(of({ id: 99 }));
  updateSaleDraft = jasmine.createSpy('updateSaleDraft').and.returnValue(of({ id: 99 }));
  paySale = jasmine.createSpy('paySale').and.returnValue(of({ status: 'PAID' }));
  creditSale = jasmine.createSpy('creditSale').and.returnValue(of({ status: 'CREDIT' }));
  deleteOpenTicket = jasmine.createSpy('deleteOpenTicket').and.returnValue(of({}));
  loadHeldOrders = jasmine.createSpy('loadHeldOrders');
  enqueueOffline = jasmine.createSpy('enqueueOffline');
  clearCart = jasmine.createSpy('clearCart');
  resetSyncSuccess() {}
}

class MockSaleService {
  searchSales = jasmine.createSpy('searchSales').and.returnValue(of([]));
  getRecentSales = jasmine.createSpy('getRecentSales').and.returnValue(of([]));
}

class MockShiftService {
  currentShift = signal<any>({ id: 1, storeId: 1 });
  loading = signal(false);
  loadCurrent() {}
}

class MockNetworkService {
  online = signal(true);
}

class MockToastService {
  warning() {}
  error() {}
  info() {}
  success() {}
}

class MockSearchService {
  search() {}
  searchProducts() {}
}

class MockApiService {
  get(url: string) {
    if (url === '/api/customers') {
      return of([{ id: 11, nameEn: 'Alice Sok', paymentTerms: 'Net 15' }]);
    }
    return of([]);
  }
  post = jasmine.createSpy('post').and.returnValue(of({}));
}

class MockLayoutService {
  sidebarOpen = signal(false);
  isMobile = signal(false);
}

class MockKeyboardShortcutService {
  register() {}
  unregister() {}
}

class MockCustomerDisplayService {
  update() {}
  fromCart() {}
}

class MockTableService {
  activeTables = signal<any[]>([{ id: 1, tableNumber: 'T1' }]);
  loadActiveTables() {}
}

describe('PosPageComponent sale flow', () => {
  let fixture: ComponentFixture<PosPageComponent>;
  let component: PosPageComponent;
  let orderService: MockOrderService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    imports: [PosPageComponent, RouterTestingModule],
    providers: [
        SidebarStateService,
        { provide: ProductService, useClass: MockProductService },
        { provide: OrderService, useClass: MockOrderService },
        { provide: SaleService, useClass: MockSaleService },
        { provide: ShiftService, useClass: MockShiftService },
        { provide: NetworkService, useClass: MockNetworkService },
        { provide: ToastService, useClass: MockToastService },
        { provide: SearchService, useClass: MockSearchService },
        { provide: ApiService, useClass: MockApiService },
        { provide: LayoutService, useClass: MockLayoutService },
        { provide: KeyboardShortcutService, useClass: MockKeyboardShortcutService },
        { provide: CustomerDisplayService, useClass: MockCustomerDisplayService },
        { provide: TableService, useClass: MockTableService },
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting()
    ]
}).compileComponents();

    fixture = TestBed.createComponent(PosPageComponent);
    component = fixture.componentInstance;
    orderService = TestBed.inject(OrderService) as unknown as MockOrderService;
    fixture.detectChanges();
  });

  it('builds draft payloads with normalized delivery and other charges', () => {
    component.customers.set([{ id: 11, nameEn: 'Alice Sok', paymentTerms: 'Net 15' }]);
    component.selectedCustomerId = 11;
    component.mode.set('DELIVERY');
    component.deliveryInfo.set({
      recipientName: 'Alice',
      phone: '012345678',
      address: 'Street 1',
      landmark: 'Near market',
      note: 'Call first',
      fee: 2.5
    });
    component.deliveryFeeChargeId = 'delivery_fee';
    orderService.otherCharges.set([
      { id: 'delivery_fee', label: 'Delivery Fee', amount: 2.5 },
      { id: 'packaging', label: 'Packaging', amount: 1.25 }
    ]);

    const payload = component.buildSalePayload();

    expect(payload.paymentTerms).toBe('Net 15');
    expect(payload.deliveryCharge).toBe(2.5);
    expect(payload.otherCharge).toBe(1.25);
    expect('otherCharges' in payload).toBeFalse();
    expect(payload.deliveryRecipientName).toBe('Alice');
  });

  it('updates an existing draft before payment when the cart has changed', () => {
    const firstPayload = component.buildSalePayload();
    (component as any).rememberDraft({ id: 88 }, firstPayload);
    orderService.cartItems.set([
      ...orderService.cartItems(),
      { id: 2, product: { id: 2, nameEn: 'Second Product', nameKm: 'Second Product KM', price: 5, imageUrl: 'two.jpg' }, qty: 1, unitPrice: 5, discount: 0 }
    ]);

    component.confirmPayment([{ method: 'CASH', amount: 15 }]);

    expect(orderService.updateSaleDraft).toHaveBeenCalledWith(88, jasmine.objectContaining({
      lines: jasmine.arrayContaining([
        jasmine.objectContaining({ productId: 1 }),
        jasmine.objectContaining({ productId: 2 })
      ])
    }));
    expect(orderService.paySale).toHaveBeenCalledWith(99, [{ method: 'CASH', amount: 15 }]);
  });
});
