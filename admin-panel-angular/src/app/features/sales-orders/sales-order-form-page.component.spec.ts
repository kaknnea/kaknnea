import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { signal } from '@angular/core';

import { SalesOrderFormPageComponent } from './sales-order-form-page.component';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyService } from '../../core/services/currency.service';

class MockApiService {
  post = jasmine.createSpy('post').and.callFake((url: string) => {
    if (url === '/api/pos/sales') {
      return of({
        id: 41,
        status: 'DRAFT',
        paidAmount: 0,
        grandTotal: 100,
        lines: [],
      });
    }
    if (url === '/api/pos/sales/41/confirm') {
      return of({
        id: 41,
        status: 'CREDIT',
        paidAmount: 0,
        grandTotal: 100,
        lines: [],
      });
    }
    return of({});
  });

  put = jasmine.createSpy('put').and.returnValue(of({}));

  get(url: string) {
    if (url.startsWith('/api/customers')) return of({ content: [] });
    if (url.startsWith('/api/products')) return of({ content: [] });
    if (url.startsWith('/api/units')) return of({ content: [] });
    return of({});
  }
}

class MockI18nService {
  t(key: string) { return key; }
  lang() { return 'en'; }
}

class MockToastService {
  error() {}
  success() {}
}

class MockCurrencyService {
  symbol = signal('$');
  load() {}
}

describe('SalesOrderFormPageComponent', () => {
  let fixture: ComponentFixture<SalesOrderFormPageComponent>;
  let component: SalesOrderFormPageComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SalesOrderFormPageComponent, RouterTestingModule],
      providers: [
        { provide: ApiService, useClass: MockApiService },
        { provide: I18nService, useClass: MockI18nService },
        { provide: ToastService, useClass: MockToastService },
        { provide: CurrencyService, useClass: MockCurrencyService },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(new Map()),
            snapshot: {
              paramMap: {
                get: () => null
              }
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SalesOrderFormPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('includes otherCharge in the computed total', () => {
    component.form.set({
      ...component.form(),
      invoiceDiscount: 0,
      taxRate: 0,
      deliveryCharge: 5,
      otherCharge: 3,
      lines: [
        { productId: 1, quantity: 2, unitId: null, unitPrice: 10, note: '' }
      ]
    });

    expect(component.total()).toBe(28);
  });

  it('shows only the customer name and current balance in customer select options', () => {
    component.customers.set([
      {
        id: 7,
        displayName: 'Acme Market',
        customerCode: 'CUST-007',
        creditBalance: 128.5,
        phone: '012345678'
      }
    ]);

    expect(component.customerOptions()).toEqual([
      jasmine.objectContaining({
        value: 7,
        label: 'Acme Market',
        meta: '$ 128.50'
      })
    ]);
  });

  it('confirms outstanding invoices through the confirm endpoint instead of hold', () => {
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    component.form.set({
      ...component.form(),
      customerId: 1,
      paymentTerms: 'CASH',
      depositAmount: 0,
      lines: [
        { productId: 1, quantity: 1, unitId: null, unitPrice: 100, note: '' }
      ]
    });

    component.confirmOrder();

    expect(api.post).toHaveBeenCalledWith('/api/pos/sales', jasmine.anything());
    expect(api.post).toHaveBeenCalledWith('/api/pos/sales/41/confirm', {});
  });

  it('routes collect payment to customer detail with saleId', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    component.form.set({
      ...component.form(),
      id: 191,
      customerId: 38
    });
    component.currentOrder.set({
      id: 191,
      customerId: 38,
      status: 'CREDIT',
      grandTotal: 250,
      paidAmount: 100
    });

    expect(component.canCollectPayment()).toBeTrue();
    component.collectPayment();

    expect(router.navigate).toHaveBeenCalledWith(['/customers', 38], {
      queryParams: {
        collect: 1,
        saleId: 191
      }
    });
  });
});
