import { ComponentFixture, TestBed } from '@angular/core/testing';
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
      customerName: 'Test Customer',
      cashierName: 'Test Cashier',
      grossAmount: 100,
      netAmount: 90,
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
    totalTax: 5,
    totalDiscount: 5,
    totalSalesCount: 1,
    totalItemsSold: 1,
    averageSaleAmount: 90
  },
  customers: [{ value: '10', label: 'Customer A' }],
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
  lang = () => 'en';
  t(key: string) {
    return key;
  }
}

describe('DetailSaleReportPageComponent', () => {
  let fixture: ComponentFixture<DetailSaleReportPageComponent>;
  let component: DetailSaleReportPageComponent;
  let api: MockApiService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailSaleReportPageComponent],
      providers: [
        { provide: ApiService, useClass: MockApiService },
        { provide: I18nService, useClass: MockI18nService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DetailSaleReportPageComponent);
    component = fixture.componentInstance;
    api = TestBed.inject(ApiService) as unknown as MockApiService;
    fixture.detectChanges();
  });

  it('loads report data on init and populates rows', () => {
    expect(component.rows().length).toBe(1);
    expect(component.rows()[0].saleNumber).toBe('INV-001');
  });

  it('calls report API with filters when onFilterChange is invoked', () => {
    component.filters.customerId = '10';
    component.filters.cashierId = '20';
    component.filters.payment = 'CASH';
    component.filters.from = '2026-03-01';
    component.filters.to = '2026-03-31';

    component.onFilterChange();

    expect(api.lastUrl).toContain('/api/reports/sales?');
    expect(api.lastUrl).toContain('customerId=10');
    expect(api.lastUrl).toContain('cashierId=20');
    expect(api.lastUrl).toContain('payment=CASH');
    expect(api.lastUrl).toContain('from=2026-03-01');
    expect(api.lastUrl).toContain('to=2026-03-31');
  });
});
