import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TransfersPageComponent } from './transfers-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

describe('TransfersPageComponent', () => {
  let fixture: ComponentFixture<TransfersPageComponent>;
  let component: TransfersPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;
  let capturedTransferPayload: any = null;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    api.get.and.callFake((url: string): any => {
      if (url === '/api/inventory/transfers') return of([{ id: 5, status: 'DRAFT', fromStoreId: 1, toStoreId: 2, lines: [{ productId: 10, productNameEn: 'Coffee Bean', quantity: 2, stockUnitCode: 'EACH' }] }]);
      if (url === '/api/products/inventory-catalog') return of([{ id: 10, nameEn: 'Coffee Bean', stockUnitCode: 'EACH' }]);
      if (url === '/api/stores') return of([{ id: 1, name: 'Main Store' }, { id: 2, name: 'Warehouse' }]);
      return of([]) as any;
    });
    api.post.and.callFake((url: string, payload: any): any => {
      if (url === '/api/inventory/transfers') {
        capturedTransferPayload = structuredClone(payload);
      }
      return of({});
    });

    await TestBed.configureTestingModule({
      imports: [TransfersPageComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TransfersPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders transfer requests with tracked products', () => {
    expect(fixture.nativeElement.textContent).toContain('Stock Transfers');
    expect(fixture.nativeElement.textContent).toContain('TRF-5');
    expect(fixture.nativeElement.textContent).toContain('Coffee Bean');
  });

  it('creates transfers through the inventory transfer endpoint', () => {
    component.fromStoreId = 1;
    component.toStoreId = 2;
    component.pendingLines.set([{ productId: 10, quantity: 2 }]);

    component.create();

    expect(api.post).toHaveBeenCalledWith('/api/inventory/transfers', jasmine.any(Object));
    expect(capturedTransferPayload).toEqual(jasmine.objectContaining({
      fromStoreId: 1,
      toStoreId: 2,
      lines: [{ productId: 10, quantity: 2 }]
    }));
    expect(toast.success).toHaveBeenCalled();
  });
});
