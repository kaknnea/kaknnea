import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { PaymentInOutReportPageComponent } from './payment-in-out-report-page.component';

class MockApiService {
  lastUrl = '';

  get(url: string) {
    this.lastUrl = url;
    if (url.includes('/customers')) {
      return of([
        { id: 1, nameEn: 'Customer A', nameKm: 'អតិថិជន ក' },
        { id: 2, nameEn: 'Customer B', nameKm: 'អតិថិជន ខ' }
      ]);
    }
    return of({
      rows: [
        {
          date: '2026-05-08',
          direction: 'IN',
          sourceType: 'SALE',
          saleId: 184,
          customerId: 10,
          documentNumber: 'INV-00184',
          referenceNumber: 'PAY-00184',
          counterpartyName: 'Bong Dalin 123',
          storeId: 1,
          storeName: 'Main Store',
          paymentMethod: 'CASH',
          amount: 150
        }
      ],
      totals: {
        incomingAmount: 150,
        outgoingAmount: 0,
        netAmount: 150,
        incomingCount: 1,
        outgoingCount: 0,
        totalCount: 1
      },
      stores: [],
      methods: []
    });
  }
}

class MockCurrencyService {
  symbol = () => '$';
  load() {}
}

class MockI18nService {
  t(key: string) {
    const dict: Record<string, string> = {
      'reports.payment_in_out.label': 'Payment Movement',
      'reports.payment_in_out.title': 'Payment In / Out Report',
      'reports.payment_in_out.subtitle': 'Payment movement subtitle',
      'reports.received_payment.label': 'Received Payment',
      'reports.received_payment.title': 'Received Payment Report',
      'reports.received_payment.subtitle': 'Received payment subtitle',
      'reports.received_payment.summary': 'Received Summary',
      'reports.received_payment.average': 'Average Receipt',
      'reports.payment_in_out.total_in': 'Total In',
      'reports.payment_in_out.total_out': 'Total Out',
      'reports.payment_in_out.net_cash': 'Net Movement',
      'reports.payment_in_out.transactions': 'Transactions',
      'reports.payment_in_out.direction': 'Direction',
      'reports.payment_in_out.direction_in': 'In',
      'reports.payment_in_out.direction_out': 'Out',
      'reports.payment_in_out.source': 'Source',
      'reports.payment_in_out.summary': 'Payment Summary',
      'reports.payment_in_out.incoming_count': 'Incoming Count',
      'reports.payment_in_out.outgoing_count': 'Outgoing Count',
      'reports.payment_in_out.empty': 'Empty',
      'reports.sales_detail.walk_in': 'Walk-in',
      'common.search': 'Search',
      'common.export_excel': 'Export Excel',
      'common.print': 'Print',
      'common.date_from': 'Date From',
      'common.date_to': 'Date To',
      'common.store': 'Store',
      'common.payment_method': 'Payment Method',
      'common.all': 'All',
      'common.date': 'Date',
      'common.reference': 'Reference',
      'common.customer': 'Customer',
      'common.amount': 'Amount',
      'common.loading': 'Loading',
      'common.document': 'Document'
    };
    return dict[key] || key;
  }
}

describe('PaymentInOutReportPageComponent', () => {
  let fixture: ComponentFixture<PaymentInOutReportPageComponent>;
  let component: PaymentInOutReportPageComponent;
  let api: MockApiService;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentInOutReportPageComponent],
      providers: [
        { provide: ApiService, useClass: MockApiService },
        { provide: CurrencyService, useClass: MockCurrencyService },
        { provide: I18nService, useClass: MockI18nService },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({
                view: 'received',
                direction: 'IN',
                from: '2026-05-01',
                to: '2026-05-09'
              })
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentInOutReportPageComponent);
    component = fixture.componentInstance;
    api = TestBed.inject(ApiService) as unknown as MockApiService;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    router.navigate.and.resolveTo(true);
    fixture.detectChanges();
  });

  it('applies received-payment route filters on init', () => {
    expect(component.filters.direction).toBe('IN');
    expect(component.filters.from).toBe('2026-05-01');
    expect(component.filters.to).toBe('2026-05-09');
    expect(api.lastUrl).toContain('direction=IN');
    expect(api.lastUrl).toContain('from=2026-05-01');
    expect(api.lastUrl).toContain('to=2026-05-09');
  });

  it('renders received-payment headings when received view is requested', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Received Payment');
    expect(text).toContain('Received Payment Report');
    expect(text).toContain('Received payment subtitle');
    expect(text).toContain('Received Summary');
    expect(text).toContain('Average Receipt');
  });

  it('clears loading state when the report API fails', () => {
    spyOn(api, 'get').and.returnValue(throwError(() => new Error('404')));

    component.loadReport();

    expect(component.loading()).toBeFalse();
    expect(component.rows()).toEqual([]);
    expect(component.totals().totalCount).toBe(0);
  });

  it('navigates to invoice detail from the document cell', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('INV-00184');

    component.openInvoice(component.rows()[0]);

    expect(router.navigate).toHaveBeenCalledWith(['/invoice', 184]);
  });

  it('navigates to customer detail from the counterparty cell', () => {
    component.openCustomer(component.rows()[0]);

    expect(router.navigate).toHaveBeenCalledWith(['/customers', 10]);
  });
});
