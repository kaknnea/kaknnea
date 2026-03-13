import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsPaymentMethodsPageComponent } from './settings-payment-methods-page.component';

describe('SettingsPaymentMethodsPageComponent', () => {
  let fixture: ComponentFixture<SettingsPaymentMethodsPageComponent>;
  let component: SettingsPaymentMethodsPageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', [
      'listPaymentMethods',
      'updatePaymentMethodStatus'
    ]);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.listPaymentMethods.and.returnValue(
      of({
        content: [{ id: 1, code: 'CASH', name: 'Cash', displayOrder: 10, cash: true, active: true }],
        totalPages: 1,
        totalElements: 1,
        number: 0,
        size: 20
      } as any)
    );
    settingsService.updatePaymentMethodStatus.and.returnValue(of({ id: 1, code: 'CASH', name: 'Cash', displayOrder: 10, cash: true, active: false }));

    await TestBed.configureTestingModule({
      imports: [SettingsPaymentMethodsPageComponent],
      providers: [
        provideRouter([]),
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsPaymentMethodsPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads payment methods on init', () => {
    expect(settingsService.listPaymentMethods).toHaveBeenCalled();
    expect(component.methods().length).toBe(1);
    expect(component.methods()[0].code).toBe('CASH');
  });

  it('deactivates a payment method through the status endpoint', () => {
    component.toggleStatus(component.methods()[0]);

    expect(settingsService.updatePaymentMethodStatus).toHaveBeenCalledWith(1, false);
    expect(toastService.success).toHaveBeenCalledWith('Payment method deactivated');
  });

  it('shows error feedback when loading fails', () => {
    settingsService.listPaymentMethods.and.returnValue(
      throwError(() => ({ error: { message: 'Payment methods failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsPaymentMethodsPageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Payment methods failed');
  });
});
