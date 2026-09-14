import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsGeneralPageComponent } from './settings-general-page.component';

describe('SettingsGeneralPageComponent', () => {
  let fixture: ComponentFixture<SettingsGeneralPageComponent>;
  let component: SettingsGeneralPageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', [
      'getGeneral',
      'getCompanyProfile',
      'saveGeneral'
    ]);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.getGeneral.and.returnValue(
      of({
        defaultLanguage: 'km',
        currency: 'USD',
        receiptFooter: 'See you again',
        defaultInvoiceFormat: 'STANDARD',
        defaultReceiptFormat: 'THERMAL',
        showKhqr: false,
        requireShiftForSales: false,
        showDemoAccount: true
      })
    );
    settingsService.getCompanyProfile.and.returnValue(
      of({
        businessName: 'KAKNNEA',
        logoUrl: '',
        address: '',
        phone: '',
        receiptFooter: '',
        khqrImageUrl: ''
      })
    );
    settingsService.saveGeneral.and.callFake(payload => of(payload));

    await TestBed.configureTestingModule({
      imports: [SettingsGeneralPageComponent],
      providers: [
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsGeneralPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads general settings on init', () => {
    expect(settingsService.getGeneral).toHaveBeenCalled();
    expect(component.form.defaultLanguage).toBe('km');
    expect(component.form.currency).toBe('USD');
    expect(component.form.showKhqr).toBeFalse();
    expect(component.form.requireShiftForSales).toBeFalse();
    expect(component.form.showDemoAccount).toBeTrue();
  });

  it('saves the form and shows success feedback', () => {
    component.form.currency = 'KHR';
    component.form.requireShiftForSales = false;
    component.save();

    expect(settingsService.saveGeneral).toHaveBeenCalledWith(jasmine.objectContaining({
      currency: 'KHR',
      requireShiftForSales: false
    }));
    expect(toastService.success).toHaveBeenCalledWith('General settings saved');
    expect(component.saving()).toBeFalse();
  });

  it('shows error feedback when loading fails', async () => {
    settingsService.getGeneral.and.returnValue(
      throwError(() => ({ error: { message: 'Load failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsGeneralPageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Load failed');
  });
});
