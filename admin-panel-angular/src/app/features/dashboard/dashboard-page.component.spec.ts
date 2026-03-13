import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DashboardPageComponent } from './dashboard-page.component';
import { SaleService } from '../../pos/services/sale.service';
import { ShiftService } from '../../pos/services/shift.service';
import { ProductService } from '../../pos/services/product.service';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { setAuth, clearAuth } from '../../core/auth/auth.store';

class MockSaleService {
  getTodaysSales() {
    return of({ total: 4560, count: 12 });
  }

  getRecentSales() {
    return of({
      content: [
        {
          id: 1001,
          invoiceNumber: 'INV-1001',
          grandTotal: 120,
          orderMode: 'TAKEAWAY',
          createdAt: '2026-02-22T09:00:00Z',
          status: 'COMPLETED',
          customerName: 'John Doe',
        },
      ],
    });
  }
}

class MockShiftService {
  getCurrentShift() {
    return of({
      status: 'OPEN',
      openedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      openingCash: 100,
      salesTotal: 300,
    });
  }
}

class MockProductService {
  getPopularProducts() {
    return of([{ id: 1, name: 'Latte', soldCount: 14 }]);
  }

  getLowStockItems() {
    return of([{ id: 10 }, { id: 11 }]);
  }
}

class MockApiService {
  get() {
    return of({ totalElements: 42 });
  }
}

class MockI18nService {
  lang = () => 'km';

  private readonly dict: Record<string, string> = {
    'dashboard.hero.welcome_back': 'សូមស្វាគមន៍ត្រឡប់មកវិញ',
    'dashboard.hero.subtitle': 'នេះគឺជាទិដ្ឋភាពផ្ទាល់នៃការលក់ ស្ថានភាពវេន និងសម្ពាធស្តុក។',
    'dashboard.fallback_operator': 'បុគ្គលិក',
    'dashboard.greeting.morning': 'អរុណសួស្តី',
    'dashboard.greeting.afternoon': 'ទិវាសួស្តី',
    'dashboard.greeting.evening': 'សាយ័ណ្ហសួស្តី',
    'dashboard.panels.sales_overview': 'ទិដ្ឋភាពការលក់',
    'dashboard.panels.shift_summary': 'សង្ខេបវេន',
    'dashboard.order_mode.takeaway': 'យកតាមខ្លួន',
    'dashboard.recent_sales.empty_title': 'មិនទាន់មានការលក់',
    'dashboard.recent_sales.walk_in_customer': 'អតិថិជនដើរចូល',
    'dashboard.products.empty_title': 'មិនទាន់មានផលិតផលពេញនិយម',
    'dashboard.metrics.todays_orders.label': 'បញ្ជាទិញថ្ងៃនេះ',
    'dashboard.metrics.todays_orders.subtitle': 'ប្រតិបត្តិការបានបញ្ចប់ថ្ងៃនេះ',
    'dashboard.metrics.total_customers.label': 'អតិថិជនសរុប',
    'dashboard.metrics.total_customers.subtitle': 'ប្រវត្តិរូបអតិថិជនដែលបានចុះឈ្មោះ',
    'dashboard.metrics.todays_sales.label': 'ការលក់ថ្ងៃនេះ',
    'dashboard.metrics.todays_sales.subtitle': 'ការលក់សរុបដែលបានកត់ត្រាថ្ងៃនេះ',
    'dashboard.metrics.low_stock.label': 'ទំនិញស្តុកទាប',
    'dashboard.metrics.low_stock.subtitle': 'ផលិតផលក្រោមកម្រិតត្រូវបញ្ជាទិញបន្ថែម',
    'dashboard.trend.live_volume': 'ចរាចរផ្ទាល់',
    'dashboard.trend.profiles_synced': 'ប្រវត្តិរូបបានធ្វើសមកាលកម្ម',
    'dashboard.trend.revenue_coming_in': 'ចំណូលកំពុងចូល',
    'dashboard.trend.no_activity': 'មិនមានសកម្មភាព',
    'dashboard.trend.no_customers': 'មិនទាន់មានអតិថិជន',
    'dashboard.trend.awaiting_first_sale': 'កំពុងរង់ចាំការលក់ដំបូង',
    'dashboard.shift.active': 'វេនសកម្ម',
    'dashboard.shift.closed': 'វេនបិទ',
    'dashboard.shift.awaiting_approval': 'កំពុងរង់ចាំអនុម័ត',
    'dashboard.shift.no_open_shift': 'មិនមានវេនបើក',
    'dashboard.today': 'ថ្ងៃនេះ',
    'dashboard.draft': 'ព្រាង'
  };

  t(key: string) {
    return this.dict[key] || key;
  }
}

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let component: DashboardPageComponent;

  beforeEach(async () => {
    setAuth({
      token: 'test-token',
      user: {
        id: 1,
        email: 'operator@example.com',
        fullName: 'Operator',
        roles: ['OWNER'],
        permissions: ['CUSTOMER_MANAGE', 'REPORTS_VIEW', 'POS_SALE', 'PRODUCT_MANAGE', 'SHIFT_MANAGE'],
      },
    });

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        { provide: SaleService, useClass: MockSaleService },
        { provide: ShiftService, useClass: MockShiftService },
        { provide: ProductService, useClass: MockProductService },
        { provide: ApiService, useClass: MockApiService },
        { provide: I18nService, useClass: MockI18nService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    clearAuth();
  });

  it('renders the hero and statistics sections', () => {
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('#dashboardTitle')?.textContent).toContain('សូមស្វាគមន៍ត្រឡប់មកវិញ');
    expect(root.querySelectorAll('app-metric-card').length).toBe(4);
    expect(root.textContent).toContain('ទិដ្ឋភាពការលក់');
    expect(root.textContent).toContain('សង្ខេបវេន');
  });

  it('renders recent sales from the signal-backed response', () => {
    const root = fixture.nativeElement as HTMLElement;

    expect(component.recentSales().length).toBe(1);
    expect(root.querySelector('.sales-row')?.textContent).toContain('INV-1001');
    expect(root.textContent).not.toContain('No sales yet');
  });

  it('renders popular products and hides the empty state when products exist', () => {
    const root = fixture.nativeElement as HTMLElement;

    expect(component.popularProducts().length).toBe(1);
    expect(root.querySelector('.product-card')?.textContent).toContain('Latte');
    expect(root.textContent).not.toContain('No popular products yet');
  });

  it('formats dashboard helpers consistently', () => {
    expect(component.formatCurrency(4560)).toBe('$4,560');
    expect(component.getSaleStatusClass('COMPLETED')).toBe('completed');
    expect(component.getOrderModeText('TAKEAWAY')).toBe('យកតាមខ្លួន');
  });
});
