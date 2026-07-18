import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SuppliersPageComponent } from './suppliers-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { clearAuth, setAuth } from '../../core/auth/auth.store';

describe('SuppliersPageComponent', () => {
  let fixture: ComponentFixture<SuppliersPageComponent>;
  let component: SuppliersPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    setAuth({
      token: 'test-token',
      user: {
        id: 1,
        email: 'owner@example.com',
        fullName: 'Owner User',
        roles: ['OWNER'],
        permissions: ['SUPPLIER_MANAGE', 'PURCHASE_MANAGE']
      }
    });

    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put', 'delete']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    api.get.and.callFake((url: string): any => {
      if (url === '/api/suppliers') return of([{ id: 1, name: 'Bean Supply', contactPerson: 'Mara', phone: '012', email: 'bean@example.com', paymentTerms: 'Net 15', leadTimeDays: 3, address: 'PP' }]);
      if (url === '/api/products/purchasable-catalog') return of([{ id: 10, nameEn: 'Coffee Bean' }]);
      if (url === '/api/units') return of([{ id: 1, code: 'EACH', name: 'Each', nameEn: 'Each', nameKm: 'ឯកតា', symbol: 'ea', baseUnitGroup: 'COUNT', baseUnit: true, conversionFactor: 1, active: true }]);
      if (url.startsWith('/api/supplier-catalog?supplierId=1')) return of([]);
      return of([]) as any;
    });
    api.post.and.returnValue(of({}));
    api.put.and.returnValue(of({}));
    api.delete.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [SuppliersPageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SuppliersPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    clearAuth();
  });

  it('renders supplier directory entries', () => {
    expect(fixture.nativeElement.textContent).toContain('Bean Supply');
    expect(fixture.nativeElement.textContent).toContain('Net 15');
  });

  it('posts supplier catalog mappings through the canonical endpoint', () => {
    component.selectedSupplier.set({ id: 1, name: 'Bean Supply' });

    component.saveCatalogItem({
      supplierId: 1,
      productId: 10,
      supplierSku: 'BEAN-001',
      purchaseUnitId: 1,
      lastCost: 4.5,
      active: true
    });

    expect(api.post).toHaveBeenCalledWith('/api/supplier-catalog', jasmine.objectContaining({
      supplierId: 1,
      productId: 10,
      supplierSku: 'BEAN-001',
      purchaseUnitId: 1,
      lastCost: 4.5
    }));
    expect(toast.success).toHaveBeenCalled();
  });

  it('shows a vertical more options menu for row actions', () => {
    component.toggleActionMenu(1);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain(component.t('suppliers.table.create_bill'));
    expect(text).toContain(component.t('suppliers.table.make_payment'));
    expect(text).toContain(component.t('suppliers.table.catalog'));
    expect(text).toContain(component.t('common.edit'));
    expect(text).toContain(component.t('common.delete'));
  });
});
