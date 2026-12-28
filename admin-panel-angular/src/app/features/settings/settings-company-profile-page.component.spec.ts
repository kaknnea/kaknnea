import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsCompanyProfilePageComponent } from './settings-company-profile-page.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SettingsCompanyProfilePageComponent', () => {
  let fixture: ComponentFixture<SettingsCompanyProfilePageComponent>;
  let component: SettingsCompanyProfilePageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', [
      'getCompanyProfile',
      'saveCompanyProfile'
    ]);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.getCompanyProfile.and.returnValue(
      of({
        businessName: 'KAKNNEA POS',
        logoUrl: '/media/logo.png',
        address: 'Phnom Penh',
        phone: '+85512345678',
        receiptFooter: 'Thank you'
      })
    );
    settingsService.saveCompanyProfile.and.callFake(payload => of(payload));

    await TestBed.configureTestingModule({
    imports: [SettingsCompanyProfilePageComponent],
    providers: [
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService },
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting()
    ]
}).compileComponents();

    fixture = TestBed.createComponent(SettingsCompanyProfilePageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads company profile settings on init', () => {
    expect(settingsService.getCompanyProfile).toHaveBeenCalled();
    expect(component.form.businessName).toBe('KAKNNEA POS');
    expect(component.form.logoUrl).toBe('/media/logo.png');
  });

  it('saves the company profile and shows success feedback', () => {
    component.form.businessName = 'Updated Company';
    component.save();

    expect(settingsService.saveCompanyProfile).toHaveBeenCalledWith(
      jasmine.objectContaining({ businessName: 'Updated Company' })
    );
    expect(toastService.success).toHaveBeenCalledWith('Company profile saved');
    expect(component.saving()).toBeFalse();
  });

  it('shows error feedback when loading fails', () => {
    settingsService.getCompanyProfile.and.returnValue(
      throwError(() => ({ error: { message: 'Profile failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsCompanyProfilePageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Profile failed');
  });
});
