import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { DetailSaleReportPageComponent } from './detail-sale-report-page.component';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { of } from 'rxjs';

const mockReportResponse = {
  sales: [
    {
      saleId: 1,
      saleNumber: 'INV-001',
      saleDate: '2026-03-01',
      customerId: 10,
      customerName: 'Test Customer',
      cashierName: 'Test Cashier',
      grossAmount: 100,
      netAmount: 90,
      paidAmount: 60,
      balance: 30,
      taxAmount: 5,
      discountAmount: 5,
      paymentMethod: 'CASH',
      items: [
        { productNameEn: 'Item A', quantity: 1, unitPrice: 100, totalPrice: 100, discount: 0 }
      ]
    }
  ],
  summary: {
    fromDate: '2026-03-01',
    toDate: '2026-03-31',
    totalGrossSales: 100,
    totalNetSales: 90,
    totalPaidAmount: 60,
    totalBalance: 30,
    totalTax: 5,
    totalDiscount: 5,
    totalSalesCount: 1,
    totalItemsSold: 1,
    averageSaleAmount: 90
  },
  customers: [{ value: '10', label: 'Customer A' }],
  stores: [{ value: '1', label: 'Main Store' }],
  cashiers: [{ value: '20', label: 'Cashier A' }],
  paymentOptions: [{ value: 'CASH', label: 'Cash' }]
};

class MockApiService {
  lastUrl = '';
  get(url: string) {
    this.lastUrl = url;
    return of(mockReportResponse);
  }
}

class MockI18nService {
  lang = () => 'km';
  private readonly dict: Record<string, string> = {
    'reports.sales_detail.label': 'របាយការណ៍លម្អិតការលក់',
    'reports.sales_detail.title': 'របាយការណ៍លម្អិតការលក់',
    'reports.sales_detail.subtitle': 'មើលលម្អិតតាមវិក្កយបត្រនីមួយៗ រួមមានទំនិញ អតិថិជន អ្នកគិតលុយ វិធីទូទាត់ ចំនួនបានបង់ និងសមតុល្យនៅសល់។',
    'reports.sales_detail.export_csv': 'នាំចេញ CSV',
    'reports.sales_detail.empty': 'មិនមានទិន្នន័យការលក់សម្រាប់តម្រងដែលបានជ្រើសរើសទេ។',
    'reports.sales_detail.kpi.net_sales': 'ការលក់សរុប',
    'reports.sales_detail.kpi.tax_collected': 'ពន្ធដែលបានប្រមូល',
    'reports.sales_detail.table.orders': 'បញ្ជាទិញ',
    'reports.sales_detail.table.items': 'ទំនិញ',
    'reports.sales_detail.table.lines': 'បន្ទាត់',
    'reports.sales_detail.table.gross': 'ចំនួនទឹកប្រាក់',
    'reports.sales_detail.table.discount': 'បញ្ចុះតម្លៃ',
    'reports.sales_detail.table.tax': 'ពន្ធ',
    'reports.sales_detail.table.net': 'សរុប',
    'reports.sales_detail.table.paid': 'បានបង់',
    'reports.sales_detail.table.balance': 'នៅសល់',
    'reports.sales_detail.table.unit_price': 'តម្លៃឯកតា',
    'reports.sales_detail.table.line_total': 'សរុបបន្ទាត់',
    'reports.sales_detail.footer.total_net_sales': 'សរុបការលក់',
    'reports.sales_detail.footer.orders': 'បញ្ជាទិញ',
    'reports.sales_detail.footer.items': 'ទំនិញ',
    'reports.sales_detail.footer.gross': 'ចំនួនទឹកប្រាក់',
    'reports.sales_detail.footer.discount': 'បញ្ចុះតម្លៃ',
    'reports.sales_detail.footer.tax': 'ពន្ធ',
    'reports.sales_detail.footer.paid': 'បានបង់',
    'reports.sales_detail.footer.balance': 'នៅសល់',
    'reports.sales_detail.footer.avg': 'មធ្យម',
    'reports.sales_detail.payment.cash': 'សាច់ប្រាក់',
    'reports.sales_detail.payment.na': 'មិនមាន',
    'reports.sales_detail.walk_in': 'អតិថិជនដើរចូល',
    'reports.sales_detail.csv.disc_total': 'បញ្ចុះតម្លៃសរុប',
    'reports.sales_detail.csv.total': 'សរុប',
    'common.search': 'ស្វែងរក',
    'common.print': 'បោះពុម្ព',
    'common.loading': 'កំពុងផ្ទុក...',
    'common.date_from': 'ចាប់ពី ថ្ងៃទី',
    'common.date_to': 'ដល់ ថ្ងៃទី',
    'common.customer': 'អតិថិជន',
    'common.store': 'សាខា',
    'common.cashier': 'អ្នកគិតលុយ',
    'common.payment': 'ការទូទាត់',
    'common.all': 'ទាំងអស់',
    'common.clear_filters': 'សម្អាតតម្រង',
    'common.date': 'កាលបរិច្ឆេទ',
    'common.invoice': 'វិក្កយបត្រ',
    'common.product': 'ផលិតផល',
    'common.qty': 'បរិមាណ'
  };
  t(key: string) {
    return this.dict[key] || key;
  }
}

describe('DetailSaleReportPageComponent', () => {
  let fixture: ComponentFixture<DetailSaleReportPageComponent>;
  let component: DetailSaleReportPageComponent;
  let api: MockApiService;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailSaleReportPageComponent],
      providers: [
        { provide: ApiService, useClass: MockApiService },
        { provide: I18nService, useClass: MockI18nService },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({
                from: '2026-03-05',
                to: '2026-03-05',
                storeId: '1'
              })
            },
            queryParamMap: of(convertToParamMap({
              from: '2026-03-05',
              to: '2026-03-05',
              storeId: '1'
            }))
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DetailSaleReportPageComponent);
    component = fixture.componentInstance;
    api = TestBed.inject(ApiService) as unknown as MockApiService;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    router.navigate.and.resolveTo(true);
    fixture.detectChanges();
  });

  it('loads report data on init and populates rows', () => {
    expect(component.rows().length).toBe(1);
    expect(component.rows()[0].saleNumber).toBe('INV-001');
    expect(component.rows()[0].paidAmount).toBe(60);
    expect(component.summary()?.totalBalance).toBe(30);
    expect(component.filters.from).toBe('2026-03-05');
    expect(component.filters.to).toBe('2026-03-05');
    expect(component.filters.storeId).toBe('1');
  });

  it('renders Khmer report labels', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('របាយការណ៍លម្អិតការលក់');
    expect(text).toContain('សរុបការលក់');
    expect(text).toContain('បានបង់');
    expect(text).toContain('នៅសល់');
  });

  it('recalculates balance from net minus paid when report values are missing', () => {
    (component as any).report.set((component as any).normalizeReportResponse({
      sales: [
        {
          saleId: 2,
          saleNumber: 'INV-002',
          saleDate: '2026-03-02',
          customerName: 'Walk-in',
          cashierName: 'Cashier',
          grossAmount: 100,
          netAmount: 100,
          paidAmount: null,
          balance: null,
          taxAmount: 0,
          discountAmount: 0,
          paymentMethod: 'N/A',
          items: []
        }
      ],
      summary: {
        fromDate: '2026-03-01',
        toDate: '2026-03-31',
        totalGrossSales: 100,
        totalNetSales: 100,
        totalPaidAmount: null,
        totalBalance: null,
        totalTax: 0,
        totalDiscount: 0,
        totalSalesCount: 1,
        totalItemsSold: 0,
        averageSaleAmount: 100
      }
    }));

    expect(component.rows()[0].paidAmount).toBe(0);
    expect(component.rows()[0].balance).toBe(100);
    expect(component.summary()?.totalPaidAmount).toBe(0);
    expect(component.summary()?.totalBalance).toBe(100);
  });

  it('calls report API with filters when onFilterChange is invoked', () => {
    component.filters.customerId = '10';
    component.filters.storeId = '1';
    component.filters.cashierId = '20';
    component.filters.payment = 'CASH';
    component.filters.from = '2026-03-01';
    component.filters.to = '2026-03-31';

    component.onFilterChange();

    expect(api.lastUrl).toContain('/api/reports/sales?');
    expect(api.lastUrl).toContain('customerId=10');
    expect(api.lastUrl).toContain('storeId=1');
    expect(api.lastUrl).toContain('cashierId=20');
    expect(api.lastUrl).toContain('payment=CASH');
    expect(api.lastUrl).toContain('from=2026-03-01');
    expect(api.lastUrl).toContain('to=2026-03-31');
  });

  it('navigates to invoice detail when invoice content is clicked', () => {
    const invoiceButton: HTMLButtonElement | null = fixture.nativeElement.querySelector('button[class*="font-mono"], .font-mono button');
    invoiceButton?.click();

    expect(router.navigate).toHaveBeenCalledWith(['/invoice', 1]);
  });

  it('navigates to customer detail when customer content is clicked', () => {
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const customerButton = buttons.find(button => button.textContent?.includes('Test Customer'));

    customerButton?.click();

    expect(router.navigate).toHaveBeenCalledWith(['/customers', 10]);
  });
});
