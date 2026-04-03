import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { CustomerDetailPageComponent } from './customer-detail-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import en from '../../../assets/i18n/en.json';

describe('CustomerDetailPageComponent', () => {
  let fixture: ComponentFixture<CustomerDetailPageComponent>;
  let component: CustomerDetailPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put', 'delete']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning']);

    api.get.and.callFake(((url: string) => {
      if (url === '/api/settings/invoice') return of({ defaultInvoiceFormat: 'STANDARD' });
      if (url === '/api/customers/1') return of({
        id: 1,
        code: 'CUST00001',
        displayName: 'Test Customer',
        nameEn: 'Test Customer',
        nameKm: 'តេស្ត',
        phone: '+85512345678',
        email: 'test@example.com',
        address: 'Phnom Penh',
        notes: 'Priority customer',
        creditBalance: 40,
        creditLimit: 100
      });
      if (url === '/api/customers/1/history') return of([{ saleId: 10, status: 'CREDIT', grandTotal: 40, paidAmount: 0, createdAt: new Date().toISOString() }]);
      if (url === '/api/payments/customer/1') return of({ payments: [] });
      if (url === '/api/customers/1/credit-ledger') {
        return of({
          entries: [
            { entryType: 'CREDIT_SALE', saleId: 11, invoiceNumber: 'SALE-11', amount: 40, createdAt: '2026-03-08T08:00:00.000Z', note: 'Credit sale' },
            { entryType: 'COLLECTION', paymentId: 3, amount: -10, createdAt: '2026-03-09T08:00:00.000Z', note: 'Repayment' }
          ]
        });
      }
      if (url === '/api/finance/ar-summary') {
        return of({
          totalOutstanding: 40,
          totalCreditLimit: 100,
          invoiceCount: 1,
          aging: [{ bucket: '1-30 days', amount: 40, count: 1 }],
          invoices: [{ saleId: 11, customerId: 1, customerName: 'Test Customer', status: 'CREDIT', outstandingAmount: 40, ageDays: 10 }]
        });
      }
      if (url === '/api/pos/sales/10/receipt') {
        return of({
          saleId: 10,
          lines: [
            { saleLineId: 101, nameEn: 'Coffee', qty: 2, refundedQty: 0, unitPrice: 10 },
            { saleLineId: 102, nameEn: 'Tea', qty: 1, refundedQty: 0, unitPrice: 5 }
          ]
        });
      }
      return of([]);
    }) as any);
    api.post.and.returnValue(of({}));
    api.put.and.returnValue(of({}));
    api.delete.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [CustomerDetailPageComponent, RouterTestingModule],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: '1' }) },
            queryParamMap: of(convertToParamMap({}))
          }
        },
        {
          provide: 'I18nService',
          useValue: {
            lang: 'en',
            setLang: function(l: string) { this.lang = l; },
            t: (key: string) => (en as any)[key] || key
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerDetailPageComponent);
    component = fixture.componentInstance;
    // Set language to English for test consistency
    const i18n = (component as any).i18n || (component as any).i18nService;
    if (i18n && typeof i18n.setLang === 'function') { i18n.setLang('en'); }
    fixture.detectChanges();
  });

  it('should send line-based refund payloads for selected quantities', () => {
    component.openRefundModal({ saleId: 10, paidAmount: 25 });
    component.updateRefundLineQty(0, 1);
    component.updateRefund('reason', 'Returned item');
    component.submitRefund();

    expect(api.post).toHaveBeenCalledWith('/api/pos/sales/10/refund', {
      amount: 10,
      method: 'CASH',
      reason: 'Returned item',
      lines: [{ saleLineId: 101, quantity: 1 }]
    });
  });

  it('should require manager approval for non-cash refunds', () => {
    component.openRefundModal({ saleId: 10, paidAmount: 25 });
    component.updateRefundLineQty(0, 1);
    component.updateRefund('method', 'KHQR');
    component.updateRefund('reason', 'Gateway refund');

    component.submitRefund();

    expect(component.showRefundApprovalModal()).toBeTrue();
    expect(api.post).not.toHaveBeenCalledWith('/api/pos/sales/10/refund', jasmine.objectContaining({
      method: 'KHQR',
      reason: 'Gateway refund'
    }));

    component.submitApprovedRefund({
      email: 'manager@kaknnea.local',
      password: 'Password123!',
      note: 'Approved refund'
    });

    expect(api.post).toHaveBeenCalledWith('/api/pos/sales/10/refund', {
      amount: 10,
      method: 'KHQR',
      reason: 'Gateway refund',
      lines: [{ saleLineId: 101, quantity: 1 }],
      managerEmail: 'manager@kaknnea.local',
      managerPassword: 'Password123!',
      approvalReason: 'Approved refund',
      forceApproval: true
    });
  });

  it('surfaces customer receivable summary cards', () => {
    expect(component.outstanding()).toBe(40);
    expect(component.agingAmount('Current')).toBe(40);
    expect(fixture.nativeElement.textContent).toContain('Test Customer');
    expect(fixture.nativeElement.textContent).toContain('Priority customer');
  });

  it('builds ledger rows with running balance', () => {
    const rows = component.ledgerRows();
    expect(rows.length).toBe(2);
    expect(rows[0].debit).toBe(40);
    expect(rows[0].runningBalance).toBe(40);
    expect(rows[1].credit).toBe(10);
    expect(rows[1].runningBalance).toBe(30);
  });

  it('posts opening balance to the customer opening balance endpoint', () => {
    component.openOpeningBalanceModal();
    component.openingBalanceForm.amount = 2000;
    component.openingBalanceForm.note = 'Carry forward from old system';

    component.submitOpeningBalance();

    expect(api.post).toHaveBeenCalledWith('/api/customers/1/opening-balance', {
      amount: 2000,
      note: 'Carry forward from old system'
    });
    expect(toast.success).toHaveBeenCalled();
  });

  it('rejects zero opening balance amount', () => {
    component.openOpeningBalanceModal();
    component.openingBalanceForm.amount = 0;
    component.openingBalanceForm.note = 'Carry forward from old system';

    component.submitOpeningBalance();

    expect(api.post).not.toHaveBeenCalledWith('/api/customers/1/opening-balance', jasmine.anything());
    expect(toast.error).toHaveBeenCalled();
  });

  it('posts credit note to the customer adjustments endpoint', () => {
    component.openAdjustmentModal('CREDIT_NOTE');
    component.adjustmentForm.amount = 10;
    component.adjustmentForm.reason = 'Price correction';
    component.adjustmentForm.note = 'Approved by manager';

    component.submitAdjustment('CREDIT_NOTE');

    expect(api.post).toHaveBeenCalledWith('/api/customers/1/adjustments', {
      type: 'CREDIT_NOTE',
      amount: 10,
      reason: 'Price correction',
      note: 'Approved by manager'
    });
  });

  it('requires a reason before saving adjustment', () => {
    component.openAdjustmentModal('DEBIT_NOTE');
    component.adjustmentForm.amount = 10;
    component.adjustmentForm.reason = '';
    component.adjustmentForm.note = '';

    component.submitAdjustment('DEBIT_NOTE');

    expect(api.post).not.toHaveBeenCalledWith('/api/customers/1/adjustments', jasmine.anything());
    expect(toast.error).toHaveBeenCalled();
  });

  it('blocks credit note larger than outstanding balance', () => {
    component.openAdjustmentModal('CREDIT_NOTE');
    component.adjustmentForm.amount = 100;
    component.adjustmentForm.reason = 'Over-credit';
    component.adjustmentForm.note = '';

    component.submitAdjustment('CREDIT_NOTE');

    expect(api.post).not.toHaveBeenCalledWith('/api/customers/1/adjustments', jasmine.anything());
    expect(toast.error).toHaveBeenCalled();
  });
});
