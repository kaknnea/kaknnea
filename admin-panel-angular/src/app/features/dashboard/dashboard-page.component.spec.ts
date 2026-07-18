import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { DashboardPageComponent } from './dashboard-page.component';
import { SaleService } from '../../pos/services/sale.service';
import { ShiftService } from '../../pos/services/shift.service';
import { ProductService } from '../../pos/services/product.service';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { setAuth, clearAuth } from '../../core/auth/auth.store';

class MockSaleService {
  searchSales() {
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
  getTodaysSales() {
    return of({ total: 4560, count: 12 });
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
  get(url: string) {
    if (url === '/api/finance/ar-summary') {
      return of({
        invoices: [
          {
            saleId: 31,
            invoiceNumber: 'INV-00031',
            customerId: 9,
            customerName: 'Beta Market',
            status: 'CREDIT',
            createdAt: '2026-04-01T08:00:00Z',
            dueAt: '2026-04-03T08:00:00Z',
            grandTotal: 900,
            paidAmount: 300,
            outstandingAmount: 600,
            ageDays: 3,
          },
          {
            saleId: 22,
            invoiceNumber: 'INV-00022',
            customerId: 5,
            customerName: 'Alpha Store',
            status: 'CREDIT',
            createdAt: '2026-04-01T08:00:00Z',
            dueAt: '2026-04-10T08:00:00Z',
            grandTotal: 1000,
            paidAmount: 200,
            outstandingAmount: 800,
            ageDays: -4,
          },
        ]
      });
    }

    if (url === '/api/finance/ap-summary') {
      return of({ invoices: [] });
    }

    if (url.startsWith('/api/expenses')) {
      return of([]);
    }

    if (url === '/api/purchases') {
      return of([]);
    }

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
    'dashboard.summary.sale.title': 'ការលក់',
    'dashboard.summary.collection.title': 'ត្រូវទទួល',
    'dashboard.summary.view_all': 'មើលទាំងអស់',
    'dashboard.summary.sale.empty': 'មិនមានការលក់',
    'dashboard.summary.collection.col_invoice': 'វិក្កយបត្រ #',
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
    'dashboard.summary.collection.overdue': 'ហួសកំណត់',
    'dashboard.summary.collection.due_today': 'ដល់ថ្ងៃនេះ',
    'dashboard.today': 'ថ្ងៃនេះ',
    'dashboard.draft': 'ព្រាង',
    'transactions.status_credit': 'ជំពាក់',
    'transactions.view_receipt': 'មើលបង្កាន់ដៃ',
    'transactions.open_sale_invoice': 'បើកវិក្កយបត្រលក់',
    'sales_orders.action.collect_payment': 'ប្រមូលការទូទាត់'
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
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    clearAuth();
  });

  it('renders the hero and statistics sections' , () => {
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('#dashboardTitle')?.textContent).toContain('សូមស្វាគមន៍ត្រឡប់មកវិញ');
    expect(root.querySelectorAll('app-metric-card').length).toBe(0);
    expect(root.textContent).toContain('ការលក់');
    expect(root.textContent).toContain('ត្រូវទទួល');
  });

  it('renders summary sales from the signal-backed response', () => {
    const root = fixture.nativeElement as HTMLElement;

    expect(component.summarySales().length).toBe(1);
    expect(root.textContent).toContain('INV-1001');
    expect(root.textContent).not.toContain('No results');
  });

  it('formats dashboard helpers consistently', () => {
    expect(component.formatCurrency(4560)).toBe('$ 4,560.00');
    expect(component.getSaleStatusClass('COMPLETED')).toBe('completed');
  });

  it('prioritizes overdue collections and uses outstanding balance', () => {
    const sorted = component.sortedCollections();

    expect(sorted.length).toBe(2);
    expect(sorted[0].invoiceNumber).toBe('INV-00031');
    expect(component.collectionBalance(sorted[0])).toBe(600);
    expect(component.collectionDueLabel(sorted[0])).toBe('ហួសកំណត់');
  });

  it('routes collection actions to the balance workflow', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);
    const target = component.sortedCollections()[0];

    component.openCollectionList();
    expect(navigateSpy).toHaveBeenCalledWith(['/sales-invoices'], { queryParams: { view: 'balance' } });

    navigateSpy.calls.reset();
    component.openCustomer(target.customerId);
    expect(navigateSpy).toHaveBeenCalledWith(['/customers', target.customerId]);

    navigateSpy.calls.reset();
    component.openCollectionActions(target);
    component.runCollectionAction('collect');
    expect(navigateSpy).toHaveBeenCalledWith(['/customers', target.customerId], {
      queryParams: { collect: 1, saleId: target.saleId }
    });
  });
});
