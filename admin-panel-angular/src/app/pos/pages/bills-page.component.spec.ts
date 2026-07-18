import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { BillsPageComponent } from './bills-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import en from '../../../assets/i18n/en.json';

class MockApiService {
  get = jasmine.createSpy('get').and.callFake((url: string) => {
    switch (url) {
      case '/api/settings/currencies?page=0&size=50&active=true':
        return of({ content: [{ id: 1, code: 'USD', symbol: '$', defaultCurrency: true, active: true }] });
      case '/api/pos/open-tickets':
        return of([
          {
            id: 11,
            code: 'TKT-11',
            status: 'HOLD',
            total: 30,
            createdAt: '2026-03-29T10:00:00Z',
            updatedAt: '2026-03-29T10:10:00Z',
            displayName: 'Counter ticket',
            comment: 'open ticket',
            items: [
              {
                id: '1',
                qty: 1,
                discount: 0,
                unitPrice: 30,
                product: { id: 1, nameEn: 'Coffee' }
              }
            ]
          }
        ]);
      case '/api/pos/sales?status=DRAFT':
        return of([
          {
            id: 22,
            invoiceNumber: 'SALE-22',
            status: 'DRAFT',
            grandTotal: 75,
            createdAt: '2026-03-29T09:00:00Z',
            endDate: '2026-03-29T09:30:00Z',
            displayName: 'Draft order',
            note: 'saved sale',
            lines: [
              {
                id: 201,
                quantity: 2,
                unitPrice: 20,
                productId: 2,
                productNameEn: 'Noodles'
              }
            ]
          }
        ]);
      case '/api/pos/sales?status=HOLD':
        return of([
          {
            id: 33,
            invoiceNumber: 'SALE-33',
            status: 'HOLD',
            grandTotal: 50,
            createdAt: '2026-03-29T08:00:00Z',
            endDate: '2026-03-29T08:20:00Z',
            displayName: 'Held sale',
            lines: []
          }
        ]);
      case '/api/users':
        return of([{ id: 10, fullName: 'Owner User', active: true }]);
      default:
        return of([]);
    }
  });

  post = jasmine.createSpy('post').and.returnValue(of({}));
  put = jasmine.createSpy('put').and.returnValue(of({}));
  patch = jasmine.createSpy('patch').and.returnValue(of({}));
  delete = jasmine.createSpy('delete').and.returnValue(of({}));
}

class MockToastService {
  success = jasmine.createSpy('success');
  error = jasmine.createSpy('error');
  warning = jasmine.createSpy('warning');
}

class MockCurrencyService {
  symbol = signal('$').asReadonly();
  load() {}
}

class MockI18nService {
  lang = signal<'en' | 'km'>('en').asReadonly();
  dict = signal(en as Record<string, string>).asReadonly();

  t(key: string): string {
    return (en as Record<string, string>)[key] || key;
  }
}

describe('BillsPageComponent', () => {
  let fixture: ComponentFixture<BillsPageComponent>;
  let component: BillsPageComponent;
  let api: MockApiService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BillsPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: ApiService, useClass: MockApiService },
        { provide: ToastService, useClass: MockToastService },
        { provide: CurrencyService, useClass: MockCurrencyService },
        { provide: I18nService, useClass: MockI18nService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BillsPageComponent);
    component = fixture.componentInstance;
    api = TestBed.inject(ApiService) as unknown as MockApiService;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('loads draft sale cards from open tickets and sales endpoints', () => {
    expect(api.get).toHaveBeenCalledWith('/api/pos/open-tickets');
    expect(api.get).toHaveBeenCalledWith('/api/pos/sales?status=DRAFT');
    expect(api.get).toHaveBeenCalledWith('/api/pos/sales?status=HOLD');
    expect(component.holds().length).toBe(3);
    expect(component.draftCount()).toBe(1);
    expect(component.holdCount()).toBe(2);
  });

  it('supports draft and hold filtering plus item-name search', () => {
    component.activeFilter.set('DRAFT');
    expect(component.filteredHolds().map(hold => hold.id)).toEqual([22]);

    component.activeFilter.set('HOLD');
    expect(component.filteredHolds().map(hold => hold.id)).toEqual([11, 33]);

    component.activeFilter.set('ALL');
    component.query.set('noodles');
    expect(component.filteredHolds().map(hold => hold.id)).toEqual([22]);
  });

  it('limits sale-record actions to delete and uses sale-specific labels', () => {
    const saleHold = component.holds().find(hold => hold.id === 22)!;
    const ticketHold = component.holds().find(hold => hold.id === 11)!;

    expect(component.ticketSourceLabel(saleHold)).toBe('Sale');
    expect(component.resumeLabel(saleHold)).toBe('Resume Draft');
    expect(component.deleteActionLabel(saleHold)).toBe('Void Sale');
    expect(component.supportsTicketAction(saleHold, 'rename')).toBeFalse();
    expect(component.supportsTicketAction(saleHold, 'delete')).toBeTrue();

    expect(component.ticketSourceLabel(ticketHold)).toBe('Ticket');
    expect(component.resumeLabel(ticketHold)).toBe('Resume Hold');
    expect(component.deleteActionLabel(ticketHold)).toBe('Delete Ticket');
    expect(component.supportsTicketAction(ticketHold, 'rename')).toBeTrue();
  });

  it('voids sale records through the sales API', () => {
    const saleHold = component.holds().find(hold => hold.id === 22)!;

    component['submitDelete'](saleHold);

    expect(api.put).toHaveBeenCalledWith('/api/pos/sales/22/void', {
      reason: 'Deleted from Draft Sale page'
    });
    expect(api.delete).not.toHaveBeenCalled();
  });
});
