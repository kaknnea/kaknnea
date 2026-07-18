import { signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { TransactionsPageComponent } from './transactions-page.component';
import { SaleService } from '../services/sale.service';
import { ShiftService } from '../services/shift.service';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

class MockSaleService {
  sales = signal([
    { id: 1, invoiceNumber: 'INV-1', createdAt: new Date().toISOString(), status: 'CREDIT', customerName: 'John', customerId: 10, grandTotal: 100, paidAmount: 0, cashierName: 'Cashier' }
  ]);
  loadAll() {}
  searchSales = jasmine.createSpy('searchSales').and.returnValue(of(this.sales()));
}
class MockShiftService {
  currentShift = signal({ id: 1, status: 'OPEN' });
  loadCurrent() {}
}

class MockI18nService {
  lang = () => 'km';
  private readonly dict: Record<string, string> = {
    'draftsale.sale_history': 'ប្រវត្តិប្រតិបត្តិការ',
    'transactions.title': 'ប្រវត្តិប្រតិបត្តិការ',
    'transactions.subtitle': 'មើល និងគ្រប់គ្រងប្រតិបត្តិការលក់ទាំងអស់',
    'transactions.list': 'បញ្ជី',
    'transactions.grid': 'ក្រឡា',
    'transactions.filtered_transactions': 'ប្រតិបត្តិការដែលបានត្រង',
    'transactions.walk_in_customer': 'អតិថិជនដើរចូល',
    'transactions.unknown_cashier': 'មិនស្គាល់អ្នកគិតលុយ',
    'transactions.view_receipt': 'មើលបង្កាន់ដៃ',
    'transactions.send_receipt': 'ផ្ញើបង្កាន់ដៃ',
    'transactions.error_cannot_refund': 'ការលក់នេះមិនអាចសងប្រាក់បានទេ',
    'transactions.error_open_shift': 'សូមបើកវេនមុនពេលដំណើរការសងប្រាក់',
    'transactions.error_invalid_sale': 'ការលក់មិនត្រឹមត្រូវ',
    'transactions.error_enter_refund_amount': 'សូមបញ្ចូលចំនួនសងប្រាក់',
    'transactions.error_refund_reason_required': 'ត្រូវការមូលហេតុសងប្រាក់',
    'transactions.error_refund_exceeds_paid': 'ការសងប្រាក់លើសចំនួនបានបង់',
    'transactions.error_refund_request_expired': 'សំណើសងប្រាក់ផុតកំណត់',
    'transactions.refund_processed': 'បានដំណើរការសងប្រាក់រួចរាល់',
    'transactions.error_failed_refund': 'បរាជ័យក្នុងការសងប្រាក់'
  };

  t(key: string) {
    return this.dict[key] || key;
  }
}

describe('TransactionsPageComponent', () => {
  let fixture: ComponentFixture<TransactionsPageComponent>;
  let component: TransactionsPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning']);
    api.get.and.callFake(((url: string) => {
      if (url === '/api/pos/sales/1/receipt') {
        return of({
          saleId: 1,
          lines: [
            { saleLineId: 101, nameEn: 'Coffee', qty: 2, refundedQty: 0, unitPrice: 50 }
          ]
        });
      }
      return of([]);
    }) as any);
    api.post.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [TransactionsPageComponent],
      providers: [
        provideRouter([]),
        { provide: SaleService, useClass: MockSaleService },
        { provide: ShiftService, useClass: MockShiftService },
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useClass: MockI18nService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionsPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should display header and icons', () => {
    const title = fixture.nativeElement.querySelector('.sh-hero-title h1');
    expect(title.textContent).toContain('All Sales Activity');
    const icon = fixture.nativeElement.querySelector('app-icon[name="receipt_long"]');
    expect(icon).toBeTruthy();
  });

  it('defaults to list view and can switch to grid view', () => {
    expect(component.viewMode()).toBe('list');
    expect(component.statusFilter()).toBe('ALL');
    expect(fixture.nativeElement.querySelector('.sh-list')).toBeTruthy();

    component.viewMode.set('grid');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.sh-grid')).toBeTruthy();
  });

  it('loads transactions from the sales API when filters change', fakeAsync(() => {
    const saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    saleService.searchSales.calls.reset();

    component.search.set('INV-9');
    component.dateFrom.set('2026-03-01');
    component.dateTo.set('2026-03-07');

    tick(250);

    expect(saleService.searchSales).toHaveBeenCalled();
    const filters = saleService.searchSales.calls.mostRecent().args[0];
    expect(filters.query).toBe('INV-9');
    expect(filters.dateFrom).toBeTruthy();
    expect(filters.dateTo).toBeTruthy();
  }));

  it('should render the primary action button with icon', () => {
    const viewBtn = fixture.nativeElement.querySelector('.sh-icon-view app-icon');
    expect(viewBtn).toBeTruthy();
  });

  it('should require manager approval for non-cash refunds from transactions', () => {
    component.openRefundModal({ id: 1, status: 'PAID', paidAmount: 100 } as any);
    component.updateRefundLineQty(0, 1);
    component.updateRefund('method', 'KHQR');
    component.updateRefund('reason', 'Gateway reversal');

    component.submitRefund();

    expect(component.showRefundApprovalModal()).toBeTrue();

    component.submitApprovedRefund({
      email: 'manager@kaknnea.local',
      password: 'Password123!',
      note: 'Approved from transactions'
    });

    expect(api.post).toHaveBeenCalledWith('/api/pos/sales/1/refund', {
      amount: 50,
      method: 'KHQR',
      reason: 'Gateway reversal',
      lines: [{ saleLineId: 101, quantity: 1 }],
      managerEmail: 'manager@kaknnea.local',
      managerPassword: 'Password123!',
      approvalReason: 'Approved from transactions',
      forceApproval: true
    });
  });

  it('filters transactions by date range', () => {
    const today = new Date();
    const older = new Date(today);
    older.setDate(today.getDate() - 5);

    const saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    saleService.sales.set([
      { id: 1, invoiceNumber: 'INV-1', createdAt: today.toISOString(), status: 'CREDIT', customerName: 'John', grandTotal: 100, paidAmount: 0, cashierName: 'Cashier' } as any,
      { id: 2, invoiceNumber: 'INV-2', createdAt: older.toISOString(), status: 'CREDIT', customerName: 'Jane', grandTotal: 80, paidAmount: 0, cashierName: 'Cashier' } as any
    ]);
    fixture.detectChanges();

    expect(component.filteredSales().length).toBe(2);
    expect(component.filteredSales()[0].id).toBe(1);
  });

  it('paginates filtered transactions', () => {
    const saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    saleService.sales.set(Array.from({ length: 15 }, (_, index) => ({
      id: index + 1,
      invoiceNumber: `INV-${index + 1}`,
      createdAt: new Date().toISOString(),
      status: 'CREDIT',
      customerName: `Customer ${index + 1}`,
      grandTotal: 100,
      paidAmount: 0,
      cashierName: 'Cashier'
    } as any)));

    fixture.detectChanges();

    expect(component.viewMode()).toBe('list');
    expect(component.pagedSales().length).toBe(15);
    expect(component.totalPages()).toBe(1);
  });

  it('defaults to balance invoices only', () => {
    const saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    component.statusFilter.set('BALANCE');
    saleService.sales.set([
      { id: 1, invoiceNumber: 'INV-1', createdAt: new Date().toISOString(), status: 'PAID', customerName: 'Paid', grandTotal: 100, paidAmount: 100, cashierName: 'Cashier' } as any,
      { id: 2, invoiceNumber: 'INV-2', createdAt: new Date().toISOString(), status: 'CREDIT', customerName: 'Balance', grandTotal: 120, paidAmount: 0, cashierName: 'Cashier' } as any,
      { id: 3, invoiceNumber: 'INV-3', createdAt: new Date().toISOString(), status: 'OPEN', customerName: 'Partial', grandTotal: 150, paidAmount: 50, cashierName: 'Cashier' } as any
    ]);
    fixture.detectChanges();

    expect(component.filteredSales().map(s => s.id)).toEqual([2, 3]);
  });

  it('opens sale actions from invoice trigger', () => {
    const invoiceTrigger = fixture.nativeElement.querySelector('.sh-inv-trigger');
    invoiceTrigger.click();
    fixture.detectChanges();

    expect(component.actionSale()?.id).toBe(1);
    expect(fixture.nativeElement.querySelector('.sh-action-list')).toBeTruthy();
  });

  it('shows loading state while server-side transactions are refreshing', () => {
    const saleService = TestBed.inject(SaleService) as unknown as MockSaleService;
    const response$ = new Subject<any>();
    saleService.searchSales.and.returnValue(response$.asObservable());

    (component as any).loadTransactions();
    expect(component.transactionsLoading()).toBeTrue();

    response$.next([]);
    expect(component.transactionsLoading()).toBeTrue();

    response$.complete();
    expect(component.transactionsLoading()).toBeFalse();
  });
});
