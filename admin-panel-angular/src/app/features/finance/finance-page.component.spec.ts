import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FinancePageComponent } from './finance-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

describe('FinancePageComponent', () => {
  let fixture: ComponentFixture<FinancePageComponent>;
  let component: FinancePageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    api.get.and.callFake((url: string): any => {
      if (url === '/api/finance/ap-summary') {
        return of({
          totalOutstanding: 550,
          totalOpenInvoices: 700,
          invoiceCount: 2,
          aging: [{ bucket: '61+ days', amount: 125, count: 1 }],
          invoices: [
            { invoiceNumber: 'SUP-001', supplierName: 'Alpha Supply', invoiceDate: '2026-03-01', status: 'OPEN', totalAmount: 400, paidAmount: 100, outstandingAmount: 300, ageDays: 7 }
          ]
        });
      }
      if (url === '/api/finance/ar-summary') {
        return of({
          totalOutstanding: 225,
          totalCreditLimit: 1000,
          invoiceCount: 1,
          aging: [{ bucket: '1-30 days', amount: 225, count: 1 }],
          invoices: [
            { saleId: 14, invoiceNumber: 'SALE-014', customerId: 9, customerName: 'Beta Market', createdAt: '2026-03-01T08:00:00Z', status: 'CREDIT', grandTotal: 300, paidAmount: 75, outstandingAmount: 225, ageDays: 6 }
          ]
        });
      }
      if (url === '/api/finance/ap-ledger') {
        return of([
          {
            occurredAt: '2026-03-02',
            entryType: 'BILL',
            supplierName: 'Alpha Supply',
            documentNumber: 'SUP-001',
            debit: 0,
            credit: 300,
            balanceImpact: 300
          }
        ]);
      }
      return of([]);
    });

    await TestBed.configureTestingModule({
      imports: [FinancePageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ tab: 'AR' }) } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FinancePageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads the requested tab from query params', () => {
    expect(component.tab()).toBe('AR');
  });

  it('renders AR data and customer links', () => {
    expect(fixture.nativeElement.textContent).toContain('Accounts Receivable');
    expect(fixture.nativeElement.textContent).toContain('Beta Market');
    expect(component.agingAmount(component.arSummary().aging, '1-30 days')).toBe(225);
  });

  it('can still expose AP data when tab is switched', () => {
    component.tab.set('AP');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Alpha Supply');
    expect(component.agingAmount(component.apSummary().aging, '61+ days')).toBe(125);
  });
});
