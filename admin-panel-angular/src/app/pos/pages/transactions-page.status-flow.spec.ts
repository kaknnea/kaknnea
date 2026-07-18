import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TransactionsPageComponent } from './transactions-page.component';
import { SaleService } from '../services/sale.service';
import { ShiftService } from '../services/shift.service';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

class MockSaleService {
  sales = signal<any[]>([]);
  loadAll() {}
  searchSales = jasmine.createSpy('searchSales').and.returnValue(of([]));
}

class MockShiftService {
  currentShift = signal({ id: 1, status: 'OPEN' });
  loadCurrent() {}
}

class MockI18nService {
  t(key: string) { return key; }
}

describe('TransactionsPageComponent status flow', () => {
  let fixture: ComponentFixture<TransactionsPageComponent>;
  let component: TransactionsPageComponent;
  let saleService: MockSaleService;

  beforeEach(async () => {
    const api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post']);
    api.get.and.returnValue(of({}));
    await TestBed.configureTestingModule({
      imports: [TransactionsPageComponent],
      providers: [
        provideRouter([]),
        { provide: SaleService, useClass: MockSaleService },
        { provide: ShiftService, useClass: MockShiftService },
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning']) },
        { provide: I18nService, useClass: MockI18nService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionsPageComponent);
    component = fixture.componentInstance;
    saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    fixture.detectChanges();
  });

  it('maps held sales to hold status and resume route', () => {
    const sale = {
      id: 14,
      invoiceNumber: '14',
      createdAt: new Date().toISOString(),
      status: 'HOLD',
      customerName: 'Customer',
      grandTotal: 600000,
      paidAmount: 0,
      cashierName: 'Owner'
    } as any;

    expect(component.saleDisplayStatus(sale)).toBe('HOLD');
    expect(component.statusLabel(component.saleDisplayStatus(sale))).toBe('transactions.status_hold');
    expect(component.saleRowLink(sale)).toEqual(['/pos']);
    expect(component.saleRowQueryParams(sale)).toEqual({ holdId: 14 });
  });

  it('maps partially paid finalized sales to partial status', () => {
    const sale = {
      id: 21,
      invoiceNumber: '21',
      createdAt: new Date().toISOString(),
      status: 'OPEN',
      customerName: 'Customer',
      grandTotal: 100,
      paidAmount: 40,
      cashierName: 'Owner'
    } as any;

    expect(component.saleDisplayStatus(sale)).toBe('PARTIAL');
    expect(component.matchesStatusFilter(sale, 'PARTIAL')).toBeTrue();
  });

  it('filters refund bucket to include partially refunded sales', () => {
    saleService.sales.set([
      {
        id: 31,
        invoiceNumber: '31',
        createdAt: new Date().toISOString(),
        status: 'PARTIALLY_REFUNDED',
        customerName: 'Customer',
        grandTotal: 100,
        paidAmount: 100,
        cashierName: 'Owner'
      } as any
    ]);

    component.statusFilter.set('REFUNDED');
    fixture.detectChanges();

    expect(component.filteredSales().length).toBe(1);
    expect(component.saleDisplayStatus(component.filteredSales()[0] as any)).toBe('PARTIALLY_REFUNDED');
  });
});
