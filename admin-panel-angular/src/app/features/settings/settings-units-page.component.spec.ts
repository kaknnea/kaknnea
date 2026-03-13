import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsUnitsPageComponent } from './settings-units-page.component';

describe('SettingsUnitsPageComponent', () => {
  let fixture: ComponentFixture<SettingsUnitsPageComponent>;
  let component: SettingsUnitsPageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;
  let i18nService: Pick<I18nService, 'lang' | 't'>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', ['listUnits', 'updateUnitStatus']);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.listUnits.and.returnValue(
      of({
        content: [{
          id: 1,
          code: 'EACH',
          name: 'Each',
          nameEn: 'Each',
          nameKm: 'ឯកតា',
          symbol: 'ea',
          baseUnitGroup: 'COUNT',
          baseUnit: true,
          conversionFactor: 1,
          active: true,
          usageCount: 1,
          productUsageCount: 1,
          supplierCatalogUsageCount: 0
        }],
        totalPages: 1,
        totalElements: 1,
        number: 0,
        size: 20
      } as any)
    );
    settingsService.updateUnitStatus.and.returnValue(of({
      id: 1,
      code: 'EACH',
      name: 'Each',
      nameEn: 'Each',
      nameKm: 'ឯកតា',
      symbol: 'ea',
      baseUnitGroup: 'COUNT',
      baseUnit: true,
      conversionFactor: 1,
      active: false
    } as any));
    i18nService = {
      lang: signal<'en' | 'km'>('en').asReadonly(),
      t: (key: string) => {
        const map: Record<string, string> = {
          'units.master_label': 'Measurement master',
          'units.title': 'Units & Measurements',
          'units.subtitle': 'Manage multilingual units, base relationships, and standard measurement rules across products and purchasing.',
          'units.new': 'New unit',
          'units.search': 'Search code, English name, Khmer name, symbol, family, or base unit',
          'units.status_all': 'All statuses',
          'units.status_active': 'Active',
          'units.status_inactive': 'Inactive',
          'units.code': 'Code',
          'units.name': 'Name',
          'units.symbol': 'Symbol',
          'units.family': 'Family',
          'units.base_unit': 'Base Unit',
          'units.base_self': 'Base unit',
          'units.factor': 'Conversion Factor',
          'units.usage': 'Usage',
          'units.products': 'products',
          'units.suppliers': 'suppliers',
          'units.actions': 'Actions',
          'units.items': 'units',
          'units.family_count': 'Count',
          'common.clear': 'Clear',
          'common.edit': 'Edit',
          'common.activate': 'Activate',
          'common.deactivate': 'Deactivate',
          'common.page': 'Page',
          'common.of': 'of',
          'common.prev': 'Prev',
          'common.next': 'Next',
          'units.activated': 'Unit activated',
          'units.deactivated': 'Unit deactivated',
          'units.empty': 'No units match the current filters.'
        };
        return map[key] || key;
      }
    };

    await TestBed.configureTestingModule({
      imports: [SettingsUnitsPageComponent],
      providers: [
        provideRouter([]),
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService },
        { provide: I18nService, useValue: i18nService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsUnitsPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads units on init', () => {
    expect(settingsService.listUnits).toHaveBeenCalled();
    expect(component.units().length).toBe(1);
    expect(component.units()[0].code).toBe('EACH');
  });

  it('shows unit information in the template', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Each');
    expect(text).toContain('ឯកតា');
    expect(text).toContain('EACH');
    expect(text).toContain('Count');
  });

  it('deactivates a unit through the status endpoint', () => {
    component.toggleStatus(component.units()[0]);

    expect(settingsService.updateUnitStatus).toHaveBeenCalledWith(1, false);
    expect(toastService.success).toHaveBeenCalledWith('Unit deactivated');
  });

  it('shows error feedback when loading fails', () => {
    settingsService.listUnits.and.returnValue(
      throwError(() => ({ error: { message: 'Units failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsUnitsPageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Units failed');
  });
});
