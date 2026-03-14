import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { CustomersPageComponent } from './customers-page.component';

describe('CustomersPageComponent', () => {
  let fixture: ComponentFixture<CustomersPageComponent>dfdsfsdfdsf
  let component: CustomersPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put', 'delete']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning']);

    api.get.and.callFake(((url: string) => {
      if (url.startsWith('/api/customers')) {
        return of([
          {
            id: 1,
            code: 'CUST00001',
            displayName: 'Dara Coffee Shop',
            nameEn: 'Dara Coffee Shop',
            type: 'BUSINESS',
            phone: '+85512345678',
            email: 'dara@coffee.com',
            totalSales: 5450,
            creditBalance: 420,
            status: 'ACTIVE',
            contactPerson: 'Dara'
          },
          {
            id: 2,
            code: 'CUST00002',
            displayName: 'Sokha Mart',
            nameEn: 'Sokha Mart',
            type: 'RETAIL',
            phone: '+85598765432',
            email: 'sokha@gmail.com',
            totalSales: 1230,
            creditBalance: 0,
            status: 'INACTIVE'
          }
        ]);
      }
      return of([]);
    }) as any);
    api.post.and.returnValue(of({}));
    api.put.and.returnValue(of({}));
    api.delete.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [CustomersPageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CustomersPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders ERP-style customer columns', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Code');
    expect(text).toContain('Customer Name');
    expect(text).toContain('Total Sales');
    expect(text).toContain('Balance');
    expect(text).toContain('Status');
    expect(text).toContain('Dara Coffee Shop');
    expect(text).toContain('dara@coffee.com');
  });

  it('filters by status locally', () => {
    component.updateStatusFilter('INACTIVE');
    fixture.detectChanges();

    expect(component.filteredCustomers().length).toBe(1);
    expect(component.filteredCustomers()[0].code).toBe('CUST00002');
  });

  it('opens row action menu for a customer', () => {
    component.toggleActionMenu(1);
    fixture.detectChanges();

    expect(component.actionMenuOpen()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Collect Payment');
  });
});
