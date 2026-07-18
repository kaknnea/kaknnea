import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ReportsPageComponent } from './reports-page.component';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { of } from 'rxjs';

class MockApiService {
  get(url: string) {
    if (url.startsWith('/api/reports/sales-summary')) {
      return of({
        stores: [{ value: '1', label: 'Main Store' }],
        cashiers: [{ value: '2', label: 'Sokha' }],
        payments: [{ value: 'CASH', label: 'Cash' }],
        rows: [
          {
            date: '2026-03-01',
            orders: 45,
            quantity: 120,
            gross: 1200,
            discount: 30,
            tax: 96,
            net: 1266
          }
        ],
        totals: {
          totalSales: 1266,
          gross: 1200,
          discount: 30,
          tax: 96,
          net: 1266,
          quantity: 120,
          orders: 45
        }
      });
    }
    if (url === '/api/settings/business') {
      return of({ currency: 'USD' });
    }
    return of(null);
  }
}

class MockI18nService {
  lang = () => 'km';

  private readonly dict: Record<string, string> = {
    'reports.sales_summary.label': 'របាយការណ៍លក់',
    'reports.sales_summary.title': 'របាយការណ៍សង្ខេបការលក់',
    'reports.sales_summary.subtitle': 'ពិនិត្យការលក់ប្រចាំថ្ងៃ បរិមាណ ការបញ្ចុះតម្លៃ ពន្ធ និងចំណូលសុទ្ធតាមចន្លោះកាលបរិច្ឆេទ។',
    'reports.sales_summary.orders': 'បញ្ជាទិញ',
    'reports.sales_summary.qty': 'បរិមាណ',
    'reports.sales_summary.gross': 'ចំនួនទឹកប្រាក់',
    'reports.sales_summary.discount': 'បញ្ចុះតម្លៃ',
    'reports.sales_summary.tax': 'ពន្ធ',
    'reports.sales_summary.net': 'សរុប',
    'reports.sales_summary.empty': 'មិនមានទិន្នន័យរបាយការណ៍សម្រាប់លក្ខខណ្ឌដែលបានជ្រើសរើសទេ។',
    'reports.sales_summary.total_sales': 'ការលក់សរុប',
    'reports.sales_summary.total_row': 'សរុប',
    'common.search': 'ស្វែងរក',
    'common.export_excel': 'នាំចេញ Excel',
    'common.print': 'បោះពុម្ព',
    'common.date_from': 'ចាប់ពីថ្ងៃទី',
    'common.date_to': 'ដល់ថ្ងៃទី',
    'common.store': 'សាខា',
    'common.cashier': 'អ្នកគិតលុយ',
    'common.payment': 'ការទូទាត់',
    'common.all': 'ទាំងអស់',
    'common.date': 'កាលបរិច្ឆេទ',
    'common.loading': 'កំពុងផ្ទុក...'
  };

  t(key: string) {
    return this.dict[key] || key;
  }
}

describe('ReportsPageComponent', () => {
  let fixture: ComponentFixture<ReportsPageComponent>;
  let component: ReportsPageComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportsPageComponent],
      providers: [
        { provide: ApiService, useClass: MockApiService },
        { provide: I18nService, useClass: MockI18nService },
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReportsPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders the sales summary heading and totals', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('របាយការណ៍សង្ខេបការលក់');
    expect(text).toContain('ការលក់សរុប');
    expect(text).toContain('$ 1266.00');
  });

  it('renders summary rows from the report response', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('01 Mar 2026');
    expect(text).toContain('45');
    expect(text).toContain('$ 1200.00');
    expect(text).toContain('$ 1266.00');
  });

  it('uses updated amount and total column labels', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('ចំនួនទឹកប្រាក់');
    expect(text).toContain('សរុប');
  });

  it('opens sales detail report with matching from/to date for the clicked row', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);
    component.filters.storeId = '1';
    component.filters.cashierId = '2';
    component.filters.payment = 'CASH';

    component.openSalesDetail(component.rows()[0]);

    expect(navigateSpy).toHaveBeenCalledWith(['/reports/sales-detail'], {
      queryParams: {
        from: '2026-03-01',
        to: '2026-03-01',
        storeId: '1',
        cashierId: '2',
        payment: 'CASH'
      }
    });
  });

  it('populates filter select options from the response', () => {
    expect(component.storeOptions().length).toBe(1);
    expect(component.cashierOptions().length).toBe(1);
    expect(component.paymentOptions().length).toBe(1);
  });
});
