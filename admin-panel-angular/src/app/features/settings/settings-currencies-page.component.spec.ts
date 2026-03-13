import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsCurrenciesPageComponent } from './settings-currencies-page.component';

describe('SettingsCurrenciesPageComponent', () => {
  let fixture: ComponentFixture<SettingsCurrenciesPageComponent>;
  let component: SettingsCurrenciesPageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', [
      'listCurrencies',
      'updateCurrencyStatus'
    ]);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.listCurrencies.and.returnValue(
      of({
        content: [
          {
            id: 1,
            code: 'KHR',
            name: 'Khmer Riel',
            symbol: '៛',
            exchangeRate: 1,
            displayOrder: 10,
            defaultCurrency: true,
            active: true
          }
        ],
        totalPages: 1,
        totalElements: 1,
        number: 0,
        size: 20
      } as any)
    );
    settingsService.updateCurrencyStatus.and.returnValue(of({
      id: 1,
      code: 'KHR',
      name: 'Khmer Riel',
      symbol: '៛',
      exchangeRate: 1,
      displayOrder: 10,
      defaultCurrency: true,
      active: false
    }));

    await TestBed.configureTestingModule({
      imports: [SettingsCurrenciesPageComponent],
      providers: [
        provideRouter([]),
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsCurrenciesPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads currencies on init', () => {
    expect(settingsService.listCurrencies).toHaveBeenCalled();
    expect(component.currencies().length).toBe(1);
    expect(component.currencies()[0].code).toBe('KHR');
  });

  it('deactivates a currency through the status endpoint', () => {
    component.toggleStatus(component.currencies()[0]);

    expect(settingsService.updateCurrencyStatus).toHaveBeenCalledWith(1, false);
    expect(toastService.success).toHaveBeenCalledWith('Currency deactivated');
  });

  it('shows error feedback when loading fails', () => {
    settingsService.listCurrencies.and.returnValue(
      throwError(() => ({ error: { message: 'Currencies failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsCurrenciesPageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Currencies failed');
  });
});
