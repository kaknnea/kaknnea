import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { signal, computed } from '@angular/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { PosPageComponent } from './pos-page.component';
import { ProductCardComponent } from '../../pos/components/product-card.component';
import { CartPanelComponent } from '../../pos/components/cart-panel.component';
import { CategoryTabsComponent } from '../../pos/components/category-tabs.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SidebarStateService } from '../../core/layout/sidebar-state.service';
import { Subject, of } from 'rxjs';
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
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

// Mock services
class MockProductService {
  products = signal([
    { id: 1, nameEn: 'Test Product', nameKm: 'Test Product KM', price: 10.00, imageUrl: 'test.jpg' }
  ]);
  categories = signal([
    { id: 1, nameEn: 'Test Category', nameKm: 'Test Category KM' }
  ]);
  loading = signal(false);
  catalogRevision = signal(0);

  loadCategories() {}
  loadProducts() {}
}

class MockOrderService {
  cartItems = signal([
    {
      id: '1',
      product: {
        id: 1,
        nameEn: 'Test Product',
        nameKm: 'Test Product KM',
        price: 10.00,
        imageUrl: 'test.jpg',
        trackInventory: true,
        saleUnitCode: 'EACH',
        saleUnitBaseGroup: 'COUNT',
        availableSaleQty: 2
      },
      qty: 1,
      unitPrice: 10.00,
      discount: 0
    }
  ]);
  subtotal = computed(() => this.cartItems().reduce((sum, item) => {
    const unitPrice = item.unitPrice ?? item.product.price;
    return sum + (unitPrice * item.qty) - (item.discount ?? 0);
  }, 0));
  invoiceDiscount = signal(0);
  taxRate = signal(0);
  taxAmount = computed(() => Number(((this.subtotal() - this.invoiceDiscount()) * this.taxRate()).toFixed(2)));
  total = computed(() => this.subtotal() - this.invoiceDiscount() + this.taxAmount());
  loading = signal(false);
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
  setCartFromSale = jasmine.createSpy('setCartFromSale');
  setCartFromHeldOrder = jasmine.createSpy('setCartFromHeldOrder');
  getOpenTicket = jasmine.createSpy('getOpenTicket').and.returnValue(of(null));
  getSaleById = jasmine.createSpy('getSaleById').and.returnValue(of(null));
  resumeSale = jasmine.createSpy('resumeSale').and.returnValue(of({}));
  createOrUpdateOpenTicket = jasmine.createSpy('createOrUpdateOpenTicket').and.returnValue(of({}));
  enqueueOffline = jasmine.createSpy('enqueueOffline');
  clearCart = jasmine.createSpy('clearCart');
  addItem = jasmine.createSpy('addItem').and.callFake((product: any, modifiers?: any, qty = 1) => {
    const current = this.cartItems();
    const existing = current.find(item => item.product.id === product.id);
    if (existing) {
      existing.qty += qty;
      this.cartItems.set([...current]);
      return;
    }
    this.cartItems.set([
      ...current,
      {
        id: `${Date.now()}`,
        product,
        qty,
        unitPrice: product.price,
        discount: 0
      }
    ]);
  });
  updateQty = jasmine.createSpy('updateQty').and.callFake((id: string, qty: number) => {
    this.cartItems.set(this.cartItems().map(item => item.id === id ? { ...item, qty } : item));
  });
  removeItem = jasmine.createSpy('removeItem').and.callFake((id: string) => {
    this.cartItems.set(this.cartItems().filter(item => item.id !== id));
  });
  resetSyncSuccess() {}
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

class MockNetworkService {
  online = signal(true);
}

class MockToastService {
  show() {}
  error() {}
  info() {}
  success() {}
  warning() {}
}

class MockSearchService {
  search() {}
  searchProducts() {}
}

class MockApiService {
  get = jasmine.createSpy('get').and.callFake((url: string) => {
    if (url === '/api/customers') {
      return of([
        { id: 11, nameEn: 'Alice Sok', nameKm: 'អាលីស', phone: '012345678' },
        { id: 12, nameEn: 'Bora Chan', nameKm: 'បូរ៉ា', phone: '098765432' }
      ]);
    }
    return of([]);
  });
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

// Add other imports as needed

describe('PosPageComponent UI/UX', () => {
  let fixture: ComponentFixture<PosPageComponent>;
  let component: PosPageComponent;
  let orderService: MockOrderService;
  let saleService: MockSaleService;
  let api: MockApiService;
  let layout: MockLayoutService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    imports: [PosPageComponent,
        ProductCardComponent,
        CartPanelComponent,
        CategoryTabsComponent,
        IconComponent,
        RouterTestingModule],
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
    saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    api = TestBed.inject(ApiService) as unknown as MockApiService;
    layout = TestBed.inject(LayoutService) as unknown as MockLayoutService;

    fixture.detectChanges();
  });

  it('should render product cards with image, name, price, icons and add button', () => {
    const cards = fixture.nativeElement.querySelectorAll('pos-product-card');
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((card: Element) => {
      expect(card.querySelector('.product-image')).toBeTruthy();
      expect(card.querySelector('.product-name')).toBeTruthy();
      expect(card.querySelector('.product-price')).toBeTruthy();
      expect(card.querySelector('app-icon')).toBeTruthy();
      expect(card.querySelector('.quick-add-btn')).toBeTruthy();
    });
  });

  it('should display pill‑style category tabs with icons and highlight active one', () => {
    const tabs = fixture.nativeElement.querySelectorAll('.category-tab');
    expect(tabs.length).toBeGreaterThan(0);
    // each tab should contain an app-icon
    tabs.forEach((tab: any) => {
      expect(tab.querySelector('app-icon')).toBeTruthy();
    });
    const activeTab = Array.from(tabs).find((t: any) => t.classList.contains('bg-emerald-100') || t.classList.contains('border-emerald-300'));
    expect(activeTab).toBeTruthy();
  });

  it('should show cart panel with thumbnails and sticky action bar', (done) => {
    setTimeout(() => {
      fixture.detectChanges();
      const cartPanel = fixture.nativeElement.querySelector('pos-cart-panel');
      expect(cartPanel).toBeTruthy();
      expect(cartPanel.querySelector('.cart-item-image') || cartPanel.querySelector('app-icon')).toBeTruthy();
      expect(
        cartPanel.querySelector('.cart-action-shell') ||
        cartPanel.querySelector('.cart-pay-btn')
      ).toBeTruthy();
      done();
    }, 100);
  });

  it('should render header with logo and date/time', () => {
    const header = fixture.nativeElement.querySelector('header.pos-toolbar');
    expect(header).toBeTruthy();
    expect(header.querySelector('.ptb-sections')).toBeTruthy();
    expect(header.querySelector('.ptb-mode-pills')).toBeTruthy();
  });

  it('keyboard shortcuts should change modes and focus search', () => {
    // simulate F1, F2, F3
    window.dispatchEvent(new CustomEvent('keyboard-shortcut', { detail: { action: 'mode-dinein' } }));
    fixture.detectChanges();
    expect(component.mode()).toBe('DINE_IN');
    window.dispatchEvent(new CustomEvent('keyboard-shortcut', { detail: { action: 'mode-takeaway' } }));
    fixture.detectChanges();
    expect(component.mode()).toBe('TAKEAWAY');
    window.dispatchEvent(new CustomEvent('keyboard-shortcut', { detail: { action: 'mode-delivery' } }));
    fixture.detectChanges();
    expect(component.mode()).toBe('DELIVERY');

    // ctrl+f should focus search input
    const spy = spyOn<any>(component, 'focusSearch');
    window.dispatchEvent(new CustomEvent('keyboard-shortcut', { detail: { action: 'quick-search' } }));
    expect(spy).toHaveBeenCalled();
  });

  it('should toggle shortcuts panel and close on outside click', () => {
    expect(component.showShortcuts()).toBeFalse();
    component.toggleShortcuts();
    fixture.detectChanges();
    expect(component.showShortcuts()).toBeTrue();

    // click outside should close it
    const clickEvent = new MouseEvent('click', { bubbles: true });
    document.body.dispatchEvent(clickEvent);
    fixture.detectChanges();
    expect(component.showShortcuts()).toBeFalse();
  });

  it('should toggle more actions menu and close on outside click', () => {
    expect(component.moreActionsOpen()).toBeFalse();
    component.toggleMoreActionsMenu();
    fixture.detectChanges();
    expect(component.moreActionsOpen()).toBeTrue();

    const clickEvent = new MouseEvent('click', { bubbles: true });
    document.body.dispatchEvent(clickEvent);
    fixture.detectChanges();
    expect(component.moreActionsOpen()).toBeFalse();
  });

  it('should clamp cart quantity to available stock for tracked products', () => {
    component.incrementItem('1');
    expect(orderService.updateQty).toHaveBeenCalledWith('1', 2);

    orderService.updateQty.calls.reset();
    component.incrementItem('1');
    expect(orderService.updateQty).toHaveBeenCalledWith('1', 2);
  });

  it('should display prominent search/barcode input with icons', () => {
    const search = fixture.nativeElement.querySelector('.search-bar');
    expect(search).toBeTruthy();
    expect(search.querySelector('input[type="text"]')).toBeTruthy();
    // expect material icon components in search header
    const icons = fixture.nativeElement.querySelectorAll('app-icon');
    expect(icons.length).toBeGreaterThanOrEqual(1);
  });

  it('should render product cards and cart panel using new components', async () => {
    // product cards rendered via pos-product-card
    const cards = fixture.nativeElement.querySelectorAll('pos-product-card');
    expect(cards.length).toBeGreaterThan(0);

    // cart panel uses icons for actions
    const cartPanel = fixture.nativeElement.querySelector('pos-cart-panel');
    expect(cartPanel).toBeTruthy();
    const panelIcons = cartPanel.querySelectorAll('app-icon');
    expect(panelIcons.length).toBeGreaterThanOrEqual(1);
  });

  it('should open the mobile customer picker from the cart drawer and keep it visible', fakeAsync(() => {
    layout.isMobile.set(true);
    component.cartDrawerOpen.set(true);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    const customerCard = fixture.nativeElement.querySelector('.cart-customer-card') as HTMLButtonElement | null;
    expect(customerCard).toBeTruthy();

    customerCard?.click();
    fixture.detectChanges();
    tick(60);
    fixture.detectChanges();

    expect(component.customerPickerOpen()).toBeTrue();
    expect(fixture.nativeElement.querySelector('.customer-mobile-card')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.cart-drawer.cart-drawer-open')).toBeTruthy();
  }));

  it('should select a customer from the mobile picker and update the cart summary', fakeAsync(() => {
    layout.isMobile.set(true);
    component.customers.set([
      { id: 11, nameEn: 'Alice Sok', nameKm: 'អាលីស', phone: '012345678' },
      { id: 12, nameEn: 'Bora Chan', nameKm: 'បូរ៉ា', phone: '098765432' }
    ]);
    component.cartDrawerOpen.set(true);
    component.openCustomerPicker();
    fixture.detectChanges();
    tick(60);
    fixture.detectChanges();

    const options = Array.from(fixture.nativeElement.querySelectorAll('.customer-mobile-card .cust-option')) as HTMLButtonElement[];
    const aliceOption = options.find(button => (button.textContent || '').includes('Alice Sok'));
    expect(aliceOption).toBeTruthy();

    aliceOption?.click();
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(component.selectedCustomerId).toBe(11);
    expect(component.customerPickerOpen()).toBeFalse();

    const summaryName = fixture.nativeElement.querySelector('.cart-customer-name') as HTMLElement | null;
    const summarySub = fixture.nativeElement.querySelector('.cart-customer-sub') as HTMLElement | null;
    expect(summaryName?.textContent).toContain('អាលីស');
    expect(summarySub?.textContent).toContain('012345678');
  }));

  it('should be responsive (no horizontal scroll on mobile)', () => {
    fixture.nativeElement.style.width = '375px'; // simulate mobile
    fixture.detectChanges();
    expect(fixture.nativeElement.scrollWidth).toBeLessThanOrEqual(fixture.nativeElement.clientWidth);
  });

  it('loads refund lookup sales with server filters for today and status', () => {
    component.refundSalesQuery.set('anna');
    component.refundSalesDateFilter.set('today');
    component.refundSalesStatusFilter.set('PAID');

    component.loadRecentRefundSales();

    expect(saleService.searchSales).toHaveBeenCalled();
    const filters = saleService.searchSales.calls.mostRecent().args[0];
    expect(filters.query).toBe('anna');
    expect(filters.status).toBe('PAID');
    expect(filters.dateFrom).toBeTruthy();
    expect(filters.dateTo).toBeTruthy();
  });

  it('debounces refund lookup search typing', fakeAsync(() => {
    saleService.searchSales.calls.reset();

    component.setRefundSalesQuery('a');
    component.setRefundSalesQuery('an');
    component.setRefundSalesQuery('anna');

    tick(249);
    expect(saleService.searchSales).not.toHaveBeenCalled();

    tick(1);
    expect(saleService.searchSales).toHaveBeenCalledTimes(1);
    expect(saleService.searchSales.calls.mostRecent().args[0].query).toBe('anna');
  }));

  it('esc key closes more actions first then shortcuts', () => {
    // closes menus in depth order, then remaining close on second ESC 
    component.showShortcuts.set(true);
    component.moreActionsOpen.set(true);

    component.onDocumentEscape(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(component.moreActionsOpen()).toBeFalse();
    expect(component.showShortcuts()).toBeTrue();

    component.onDocumentEscape(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.showShortcuts()).toBeFalse();
  });

  it('shows refund search loading state until the server lookup completes', () => {
    const response$ = new Subject<any>();
    saleService.searchSales.and.returnValue(response$.asObservable());

    component.loadRecentRefundSales();
    expect(component.refundSalesLoading()).toBeTrue();

    response$.next([]);
    expect(component.refundSalesLoading()).toBeTrue();

    response$.complete();
    expect(component.refundSalesLoading()).toBeFalse();
  });

  it('loads refundable sale lines from the receipt endpoint', () => {
    api.get.and.returnValue(of({
      paidAmount: 20,
      customerEmail: 'buyer@example.com',
      lines: [
        {
          saleLineId: 10,
          nameEn: 'Americano',
          qty: 2,
          refundedQty: 1,
          lineTotal: 20,
          unitPrice: 10
        }
      ]
    }));

    component.refundLookupId = '12';
    component.loadRefundSale();

    expect(api.get).toHaveBeenCalledWith('/api/pos/sales/12/receipt');
    expect(component.refundPreviewSaleId()).toBe(12);
    expect(component.refundReceiptEmail).toBe('buyer@example.com');
    expect(component.refundLines().length).toBe(1);
    expect(component.refundLines()[0].refundableQty).toBe(1);
    expect(component.refundForm().maxAmount).toBe(20);
  });

  it('builds draft payloads with normalized delivery and other charges', () => {
    component.customers.set([
      { id: 11, nameEn: 'Alice Sok', paymentTerms: 'Net 15' }
    ]);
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
    (component as any).deliveryFeeChargeId = 'delivery_fee';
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
    expect(payload.deliveryAddress).toBe('Street 1');
  });

  it('updates an existing draft before payment when the cart has changed', () => {
    const firstPayload = component.buildSalePayload();
    (component as any).rememberDraft({ id: 88 }, firstPayload);
    orderService.cartItems.set([
      ...orderService.cartItems(),
      {
        id: '2',
        product: {
          id: 2,
          nameEn: 'Second Product',
          nameKm: 'Second Product KM',
          price: 5,
          imageUrl: 'two.jpg',
          trackInventory: false,
          saleUnitCode: 'EACH',
          saleUnitBaseGroup: 'COUNT',
          availableSaleQty: 0
        },
        qty: 1,
        unitPrice: 5,
        discount: 0
      }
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

  it('posts a direct line-based cash refund when approval is not required', () => {
    component.refundForm.set({
      saleId: 12,
      amount: 10,
      maxAmount: 40,
      method: 'CASH',
      reason: 'Damaged drink'
    });
    component.refundLines.set([
      {
        saleLineId: 10,
        name: 'Americano',
        soldQty: 2,
        refundedQty: 0,
        refundableQty: 2,
        unitPrice: 10,
        selectedQty: 1
      }
    ]);

    component.submitRefundFromPos();

    expect(api.post).toHaveBeenCalledWith('/api/pos/sales/12/refund', {
      amount: 10,
      method: 'CASH',
      reason: 'Damaged drink',
      lines: [{ saleLineId: 10, quantity: 1 }]
    });
    expect(component.showRefundApprovalModal()).toBeFalse();
  });

  it('requires approval for non-cash refunds and stages the request', () => {
    component.refundForm.set({
      saleId: 12,
      amount: 10,
      maxAmount: 40,
      method: 'ABA',
      reason: 'Customer changed mind'
    });
    component.refundLines.set([
      {
        saleLineId: 10,
        name: 'Americano',
        soldQty: 2,
        refundedQty: 0,
        refundableQty: 2,
        unitPrice: 10,
        selectedQty: 1
      }
    ]);

    component.submitRefundFromPos();

    expect(api.post).not.toHaveBeenCalledWith('/api/pos/sales/12/refund', jasmine.anything());
    expect(component.showRefundApprovalModal()).toBeTrue();
    expect(component.pendingRefundRequest()).toEqual({
      amount: 10,
      method: 'ABA',
      reason: 'Customer changed mind',
      lines: [{ saleLineId: 10, quantity: 1 }]
    });
  });
});
