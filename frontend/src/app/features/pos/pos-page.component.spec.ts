import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, computed } from '@angular/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { PosPageComponent } from './pos-page.component';
import { ProductCardComponent } from '../../pos/components/product-card.component';
import { CartPanelComponent } from '../../pos/components/cart-panel.component';
import { CategoryTabsComponent } from '../../pos/components/category-tabs.component';
import { SidebarStateService } from '../../core/layout/sidebar-state.service';
import { of } from 'rxjs';
import { ProductService } from '../../pos/services/product.service';
import { OrderService } from '../../pos/services/order.service';
import { ShiftService } from '../../pos/services/shift.service';
import { NetworkService } from '../../pos/services/network.service';
import { ToastService } from '../../core/services/toast.service';
import { SearchService } from '../../core/services/search.service';
import { ApiService } from '../../core/services/api.service';
import { LayoutService } from '../../core/layout/layout.service';
import { KeyboardShortcutService } from '../../core/services/keyboard-shortcut.service';
import { CustomerDisplayService } from '../../pos/services/customer-display.service';
import { By } from '@angular/platform-browser';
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

  loadCategories() {}
  loadProducts() {}
}

class MockOrderService {
  cartItems = signal([
    { id: 1, product: { id: 1, nameEn: 'Test Product', nameKm: 'Test Product KM', price: 10.00, imageUrl: 'test.jpg' }, qty: 1, unitPrice: 10.00, discount: 0 }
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
}

class MockShiftService {
  currentShift = signal(null);
  loading = signal(false);

  loadCurrent() {}
}

class MockNetworkService {
  online = signal(true);
}

class MockToastService {
  show() {}
}

class MockSearchService {
  search() {}
  searchProducts() {}
}

class MockApiService {
  get() { return of([]); }
  post() { return of({}); }
}

class MockLayoutService {
  sidebarOpen = signal(false);
}

class MockKeyboardShortcutService {
  register() {}
  unregister() {}
}

class MockCustomerDisplayService {
  update() {}
  fromCart() {}
}

// Add other imports as needed

describe('PosPageComponent UI/UX', () => {
  let fixture: ComponentFixture<PosPageComponent>;
  let component: PosPageComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    imports: [PosPageComponent,
        ProductCardComponent,
        CartPanelComponent,
        CategoryTabsComponent,
        RouterTestingModule],
    providers: [
        SidebarStateService,
        { provide: ProductService, useClass: MockProductService },
        { provide: OrderService, useClass: MockOrderService },
        { provide: ShiftService, useClass: MockShiftService },
        { provide: NetworkService, useClass: MockNetworkService },
        { provide: ToastService, useClass: MockToastService },
        { provide: SearchService, useClass: MockSearchService },
        { provide: ApiService, useClass: MockApiService },
        { provide: LayoutService, useClass: MockLayoutService },
        { provide: KeyboardShortcutService, useClass: MockKeyboardShortcutService },
        { provide: CustomerDisplayService, useClass: MockCustomerDisplayService },
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting()
    ]
}).compileComponents();
    fixture = TestBed.createComponent(PosPageComponent);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  it('should render product cards with image, name, price, and add button', () => {
    const cards = fixture.nativeElement.querySelectorAll('pos-product-card');
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((card: Element) => {
      expect(card.querySelector('.product-image')).toBeTruthy();
      expect(card.querySelector('.product-name')).toBeTruthy();
      expect(card.querySelector('.product-price')).toBeTruthy();
      expect(card.querySelector('.quick-add-btn')).toBeTruthy();
    });
  });

  it('should display category tabs and highlight active tab', () => {
    const tabs = fixture.debugElement.queryAll(By.directive(CategoryTabsComponent));
    expect(tabs.length).toBeGreaterThan(0);
    const activeTab = fixture.nativeElement.querySelector('.category-tab.active');
    expect(activeTab).toBeTruthy();
  });

  it('should show cart panel with thumbnails and sticky action bar', (done) => {
    setTimeout(() => {
      fixture.detectChanges();
      const cartPanel = fixture.nativeElement.querySelector('pos-cart-panel');
      expect(cartPanel).toBeTruthy();
      expect(cartPanel.querySelector('.cart-thumbnail')).toBeTruthy();
      expect(cartPanel.querySelector('.sticky-action-bar')).toBeTruthy();
      done();
    }, 100);
  });

  it('should render header with logo, date/time, and sidebar toggle', () => {
    const header = fixture.nativeElement.querySelector('header');
    expect(header).toBeTruthy();
    expect(header.querySelector('.logo')).toBeTruthy();
    expect(header.querySelector('.date-time')).toBeTruthy();
    expect(header.querySelector('.sidebar-toggle')).toBeTruthy();
  });

  it('should display prominent search/barcode input', () => {
    const search = fixture.nativeElement.querySelector('.search-bar');
    expect(search).toBeTruthy();
    expect(search.querySelector('input[type="text"]')).toBeTruthy();
  });

  it('should be responsive (no horizontal scroll on mobile)', () => {
    fixture.nativeElement.style.width = '375px'; // simulate mobile
    fixture.detectChanges();
    expect(fixture.nativeElement.scrollWidth).toBeLessThanOrEqual(fixture.nativeElement.clientWidth);
  });
});
