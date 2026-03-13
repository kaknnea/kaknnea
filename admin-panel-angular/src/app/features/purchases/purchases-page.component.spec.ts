import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PurchasesPageComponent } from './purchases-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

describe('PurchasesPageComponent', () => {
  let fixture: ComponentFixture<PurchasesPageComponent>;
  let component: PurchasesPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    api.get.and.callFake((url: string): any => {
      if (url === '/api/suppliers') return of([{ id: 1, name: 'Bean Supply' }]);
      if (url === '/api/stores') return of([{ id: 5, name: 'Main Store' }]);
      if (url === '/api/users') return of([{ id: 7, fullName: 'Sokha Buyer', email: 'sokha@example.com', active: true, roles: ['MANAGER'] }]);
      if (url === '/api/products/purchasable-catalog') return of([{ id: 10, nameEn: 'Coffee Bean', purchaseUnitCode: 'EACH' }]);
      if (url === '/api/products/inventory-catalog') return of([{ id: 10, nameEn: 'Coffee Bean' }]);
      if (url === '/api/purchase-orders') return of([{ id: 100, supplierId: 1, supplierName: 'Bean Supply', status: 'DRAFT', totalAmount: 12.5, lines: [] }]);
      if (url === '/api/goods-receipts') return of([]);
      if (url === '/api/supplier-invoices') return of([]);
      if (url === '/api/supplier-payments') return of([]);
      if (url === '/api/purchase-returns') return of([]);
      if (url === '/api/finance/ap-summary') return of({ totalOutstanding: 12.5, totalOpenInvoices: 12.5, invoiceCount: 1, aging: [] });
      return of([]) as any;
    });
    api.post.and.returnValue(of({}));
    api.put.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [PurchasesPageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ tab: 'GRN' }) } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PurchasesPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders the requested procurement tab and loads only its required data', () => {
    expect(fixture.nativeElement.textContent).toContain('Procurement Workspace');
    expect(fixture.nativeElement.textContent).toContain('Purchase Orders');
    expect(fixture.nativeElement.textContent).toContain('Goods Received Notes');
    expect(component.tab()).toBe('GRN');
    expect(api.get).toHaveBeenCalledWith('/api/purchase-orders');
    expect(api.get).toHaveBeenCalledWith('/api/goods-receipts');
    expect(api.get).not.toHaveBeenCalledWith('/api/supplier-payments');
  });

  it('posts canonical purchase orders instead of legacy purchases', () => {
    component.poForm = {
      id: null,
      supplierId: 1,
      storeId: 5,
      notes: 'Urgent restock',
      taxRate: 10,
      lines: [{ productId: 10, quantity: 5, unitCost: 3.25 }]
    };

    component.savePurchaseOrder();

    expect(api.post).toHaveBeenCalledWith('/api/purchase-orders', jasmine.objectContaining({
      supplierId: 1,
      storeId: 5,
      taxRate: 10,
      lines: [{ productId: 10, quantity: 5, unitCost: 3.25 }]
    }));
    expect(toast.success).toHaveBeenCalled();
  });

  it('blocks invalid supplier payments before posting', () => {
    component.paymentForm = {
      supplierInvoiceId: null,
      amount: 0,
      reference: '',
      notes: ''
    };

    component.saveSupplierPayment();

    expect(api.post).not.toHaveBeenCalledWith('/api/supplier-payments', jasmine.anything());
    expect(toast.error).toHaveBeenCalled();
  });

  it('keeps selected product ids numeric in purchase order lines', () => {
    component.selectTab('PO');
    component.loadPurchasableProducts(true);
    component.addPoLine();

    component.updatePoLine(0, 'productId', '10');

    expect(component.poForm.lines[0].productId).toBe(10);
  });
});
