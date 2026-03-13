import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { InventoryPageComponent } from './inventory-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

describe('InventoryPageComponent', () => {
  let fixture: ComponentFixture<InventoryPageComponent>;
  let component: InventoryPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    api.get.and.callFake((url: string): any => {
      if (url === '/api/products/inventory-catalog') return of([{ id: 10, nameEn: 'Coffee Bean', stockUnitCode: 'EACH' }]);
      if (url === '/api/stores') return of([{ id: 1, name: 'Main Store' }, { id: 2, name: 'Warehouse' }]);
      if (url === '/api/inventory/stocks?storeId=1') return of([{ productNameEn: 'Coffee Bean', productNameKm: 'គ្រាប់កាហ្វេ', storeId: 1, lowStockThreshold: 3, quantity: 7, stockUnitCode: 'EACH' }]);
      if (url === '/api/inventory/valuation?storeId=1') return of({ totalValue: 100 });
      if (url === '/api/inventory/movements?storeId=1') return of([{ movementType: 'PRODUCTION_IN', productId: 10, productNameEn: 'Coffee Bean', quantity: 2, reason: 'Batch output', storeName: 'Main Store', createdAt: '2026-03-08T00:00:00Z' }]);
      if (url.startsWith('/api/inventory/counts?')) return of([]);
      return of([]) as any;
    });
    api.post.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [InventoryPageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders tracked stock rows', () => {
    expect(fixture.nativeElement.textContent).toContain('Inventory Workspace');
    expect(fixture.nativeElement.textContent).toContain('Coffee Bean');
    expect(fixture.nativeElement.textContent).toContain('Stock Levels');
    expect(fixture.nativeElement.textContent).toContain('Inventory History');
  });

  it('creates inventory count snapshots through the canonical endpoint', () => {
    component.countDate = '2026-03-07';
    component.createSnapshot();

    expect(api.post).toHaveBeenCalledWith('/api/inventory/snapshots?date=2026-03-07&storeId=1', {});
    expect(toast.success).toHaveBeenCalled();
  });
});
