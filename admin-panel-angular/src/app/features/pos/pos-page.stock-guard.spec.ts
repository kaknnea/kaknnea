import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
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
import { ActivatedRoute } from '@angular/router';

class MockProductService {
  products = signal<any[]>([]);
  categories = signal<any[]>([]);
  loading = signal(false);
  catalogRevision = signal(0);
  loadCategories() {}
  loadProducts() {}
}

class MockOrderService {
  cartItems = signal<any[]>([]);
  subtotal = computed(() => this.cartItems().reduce((sum, item) => sum + ((item.unitPrice ?? item.product.price) * item.qty), 0));
  invoiceDiscount = signal(0);
  taxRate = signal(0);
  taxAmount = computed(() => 0);
  total = computed(() => this.subtotal());
  lastAddedId = signal<string | null>(null);
  otherCharges = signal<any[]>([]);
  offlineQueue = signal([]);
  lastSyncSuccessCount = signal(0);
  updateQty = jasmine.createSpy('updateQty').and.callFake((id: string, qty: number) => {
    this.cartItems.set(this.cartItems().map(item => item.id === id ? { ...item, qty } : item));
  });
  addItem = jasmine.createSpy('addItem').and.callFake((product: any, modifiers?: any, qty = 1) => {
    this.cartItems.set([
      ...this.cartItems(),
      { id: `line_${this.cartItems().length + 1}`, product, qty, unitPrice: product.price, discount: 0 }
    ]);
  });
  removeItem = jasmine.createSpy('removeItem');
  loadHeldOrders() {}
  updateOtherCharge() {}
  addOtherCharge() {}
  removeOtherCharge() {}
}

class MockShiftService {
  currentShift = signal<any>({ id: 1, storeId: 1 });
  loading = signal(false);
  loadCurrent() {}
}

class MockSaleService {
  searchSales = jasmine.createSpy('searchSales').and.returnValue(of([]));
  getRecentSales = jasmine.createSpy('getRecentSales').and.returnValue(of([]));
}

class MockNetworkService { online = signal(true); }
class MockToastService {
  success() {}
  info() {}
  warning() {}
  error() {}
  show() {}
}
class MockSearchService { search() {} searchProducts() {} }
class MockApiService { get = jasmine.createSpy('get').and.returnValue(of([])); post = jasmine.createSpy('post').and.returnValue(of({})); }
class MockLayoutService { sidebarOpen = signal(false); isMobile = signal(false); }
class MockKeyboardShortcutService { register() {} unregister() {} }
class MockCustomerDisplayService { update() {} fromCart() {} }
class MockTableService { activeTables = signal<any[]>([]); loadActiveTables() {} }
class MockActivatedRoute {
  snapshot = { queryParamMap: { get: () => null } };
  queryParamMap = of({ get: () => null });
}

describe('PosPageComponent stock guard', () => {
  let fixture: ComponentFixture<PosPageComponent>;
  let component: PosPageComponent;
  let orderService: MockOrderService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PosPageComponent],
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
        { provide: ActivatedRoute, useClass: MockActivatedRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PosPageComponent);
    component = fixture.componentInstance;
    orderService = TestBed.inject(OrderService) as unknown as MockOrderService;
    fixture.detectChanges();
  });

  it('clamps count-based tracked items to available stock', () => {
    orderService.cartItems.set([{
      id: 'line_1',
      product: {
        id: 10,
        nameEn: 'Tracked Each',
        nameKm: 'Tracked Each',
        price: 2,
        trackInventory: true,
        saleUnitCode: 'EACH',
        saleUnitBaseGroup: 'COUNT',
        availableSaleQty: 2
      },
      qty: 1,
      unitPrice: 2,
      discount: 0
    }]);

    component.incrementItem('line_1');
    expect(orderService.updateQty).toHaveBeenCalledWith('line_1', 2);

    orderService.updateQty.calls.reset();
    component.incrementItem('line_1');
    expect(orderService.updateQty).toHaveBeenCalledWith('line_1', 2);
  });

  it('uses decimal step for KG products', () => {
    orderService.cartItems.set([{
      id: 'line_kg',
      product: {
        id: 20,
        nameEn: 'Beef',
        nameKm: 'Beef',
        price: 20,
        trackInventory: true,
        saleUnitCode: 'KG',
        saleUnitBaseGroup: 'WEIGHT',
        availableSaleQty: 10
      },
      qty: 1.2,
      unitPrice: 20,
      discount: 0
    }]);

    component.incrementItem('line_kg');
    expect(orderService.updateQty).toHaveBeenCalledWith('line_kg', 1.3);
  });
});
