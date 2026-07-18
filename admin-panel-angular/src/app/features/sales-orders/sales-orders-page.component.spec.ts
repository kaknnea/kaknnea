import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject, of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import en from '../../../assets/i18n/en.json';
import { SalesOrdersPageComponent } from './sales-orders-page.component';

describe('SalesOrdersPageComponent', () => {
  let fixture: ComponentFixture<SalesOrdersPageComponent>;
  let component: SalesOrdersPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let router: Router;
  let queryParamMap$: BehaviorSubject<any>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put', 'delete']);
    api.get.and.returnValue(of([]));
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [SalesOrdersPageComponent, RouterTestingModule],
      providers: [
        { provide: ApiService, useValue: api },
        {
          provide: CurrencyService,
          useValue: {
            symbol: () => '៛',
            load: jasmine.createSpy('load')
          }
        },
        {
          provide: I18nService,
          useValue: {
            lang: () => 'en',
            t: (key: string) => (en as any)[key] || key
          }
        },
        {
          provide: ToastService,
          useValue: jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning'])
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { data: { listMode: 'invoices' } },
            queryParamMap: queryParamMap$.asObservable()
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SalesOrdersPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture.detectChanges();
  });

  it('keeps non-credit outstanding orders collectable before due date', () => {
    const order = {
      id: 14,
      customerId: 38,
      status: 'OPEN',
      grandTotal: 100,
      paidAmount: 0,
      orderDate: '2099-01-10',
      deliveryDate: '2099-01-12'
    };

    expect(component.invoiceState(order)).toBe('UNPAID');
    expect(component.canCollectPayment(order)).toBeTrue();
  });

  it('marks only credit sales past creditDueAt as overdue', () => {
    const creditOrder = {
      id: 21,
      customerId: 8,
      status: 'CREDIT',
      grandTotal: 120,
      paidAmount: 20,
      creditDueAt: '2024-01-01T00:00:00Z',
      orderDate: '2099-01-10',
      deliveryDate: '2099-01-12'
    };

    expect(component.invoiceState(creditOrder)).toBe('OVERDUE');
    expect(component.dueDate(creditOrder)).toBe('2024-01-01T00:00:00Z');
  });

  it('does not mark non-credit orders overdue just because order date is old', () => {
    const regularOrder = {
      id: 22,
      customerId: 8,
      status: 'OPEN',
      grandTotal: 120,
      paidAmount: 0,
      orderDate: '2024-01-01',
      deliveryDate: null
    };

    expect(component.invoiceState(regularOrder)).toBe('UNPAID');
  });

  it('navigates collect payment with saleId for collectable orders', () => {
    const order = {
      id: 14,
      saleId: 14,
      customerId: 38,
      status: 'PARTIAL',
      grandTotal: 100,
      paidAmount: 70
    };

    component.collectPayment(order);

    expect(router.navigate).toHaveBeenCalledWith(['/customers', 38], {
      queryParams: {
        collect: 1,
        saleId: 14
      }
    });
  });

  it('allows settled orders to open collect payment from Options', () => {
    const order = {
      id: 15,
      customerId: 38,
      status: 'PAID',
      grandTotal: 100,
      paidAmount: 100
    };

    component.collectPayment(order);

    expect(router.navigate).toHaveBeenCalledWith(['/customers', 38], {
      queryParams: {
        collect: 1,
        saleId: 15
      }
    });
  });

  it('allows held orders to open collect payment from Options', () => {
    const order = {
      id: 14,
      saleId: 14,
      customerId: 38,
      status: 'HOLD',
      grandTotal: 100,
      paidAmount: 0
    };

    expect(component.canCollectPayment(order)).toBeTrue();

    component.collectPayment(order);

    expect(router.navigate).toHaveBeenCalledWith(['/customers', 38], {
      queryParams: {
        collect: 1,
        saleId: 14
      }
    });
  });

  it('switches to balance invoices view from query params', () => {
    queryParamMap$.next(convertToParamMap({ view: 'balance' }));
    fixture.detectChanges();

    expect(component.viewMode()).toBe('BALANCE');
  });

  it('shows only unpaid balance invoices in balance view', () => {
    component.orders.set([
      { id: 1, status: 'OPEN', grandTotal: 100, paidAmount: 0 },
      { id: 2, status: 'PARTIAL', grandTotal: 100, paidAmount: 40 },
      { id: 3, status: 'PAID', grandTotal: 100, paidAmount: 100 },
      { id: 4, status: 'DRAFT', grandTotal: 100, paidAmount: 0 },
      { id: 5, status: 'VOID', grandTotal: 100, paidAmount: 0 }
    ]);

    queryParamMap$.next(convertToParamMap({ view: 'balance' }));
    fixture.detectChanges();

    expect(component.filteredOrders().map((order) => order.id)).toEqual([1, 2]);
  });

  it('opens invoice modal actions from invoice content', () => {
    const order = { id: 44, status: 'OPEN', grandTotal: 100, paidAmount: 0 };

    component.openInvoiceActions(order);

    expect(component.actionOrder()).toEqual(order);
  });

  it('routes collect payment from invoice modal action', () => {
    const order = {
      id: 14,
      saleId: 14,
      customerId: 38,
      status: 'PARTIAL',
      grandTotal: 100,
      paidAmount: 70
    };

    component.openInvoiceActions(order);
    component.runInvoiceAction('collect');

    expect(component.actionOrder()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/customers', 38], {
      queryParams: {
        collect: 1,
        saleId: 14
      }
    });
  });
});
