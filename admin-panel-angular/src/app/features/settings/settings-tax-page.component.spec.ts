import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsTaxPageComponent } from './settings-tax-page.component';

describe('SettingsTaxPageComponent', () => {
  let fixture: ComponentFixture<SettingsTaxPageComponent>;
  let component: SettingsTaxPageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', [
      'getTax',
      'saveTax'
    ]);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.getTax.and.returnValue(of({ taxRate: 10, showTax: true }));
    settingsService.saveTax.and.callFake(payload => of(payload));

    await TestBed.configureTestingModule({
      imports: [SettingsTaxPageComponent],
      providers: [
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsTaxPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads tax settings on init', () => {
    expect(settingsService.getTax).toHaveBeenCalled();
    expect(component.form.taxRate).toBe(10);
    expect(component.form.showTax).toBeTrue();
  });

  it('saves tax settings and shows success feedback', () => {
    component.form.taxRate = 7.5;
    component.save();

    expect(settingsService.saveTax).toHaveBeenCalledWith(
      jasmine.objectContaining({ taxRate: 7.5 })
    );
    expect(toastService.success).toHaveBeenCalledWith('Tax settings saved');
    expect(component.saving()).toBeFalse();
  });

  it('shows error feedback when loading fails', () => {
    settingsService.getTax.and.returnValue(
      throwError(() => ({ error: { message: 'Tax failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsTaxPageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Tax failed');
  });
});
