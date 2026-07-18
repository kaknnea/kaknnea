import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { SettingsImportExportPageComponent } from './settings-import-export-page.component';

describe('SettingsImportExportPageComponent', () => {
  let fixture: ComponentFixture<SettingsImportExportPageComponent>;
  let component: SettingsImportExportPageComponent;
  let apiService: jasmine.SpyObj<ApiService>;
  let toastService: jasmine.SpyObj<ToastService>;
  let createObjectUrlSpy: jasmine.Spy;
  let revokeObjectUrlSpy: jasmine.Spy;

  beforeEach(async () => {
    apiService = jasmine.createSpyObj<ApiService>('ApiService', ['post', 'getBlob']);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);
    apiService.post.and.returnValue(of({ productsCreated: 12, categoriesCreated: 4 }));
    apiService.getBlob.and.returnValue(of(new Blob(['csv'])));
    createObjectUrlSpy = spyOn(URL, 'createObjectURL').and.returnValue('blob:demo');
    revokeObjectUrlSpy = spyOn(URL, 'revokeObjectURL');

    await TestBed.configureTestingModule({
      imports: [SettingsImportExportPageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: apiService },
        { provide: ToastService, useValue: toastService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsImportExportPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('exposes all supported business seed profiles', () => {
    const labels = component.businessTypes.map((item) => item.label);
    expect(labels).toEqual([
      'Coffee Shop',
      'Restaurant',
      'Mart',
      'Bakery',
      'Salon',
      'Meatball Retail',
      'Wholesale',
      'Meatball Production'
    ]);
  });

  it('groups sample profiles into generic and meatball families', () => {
    const groups = component.businessTypeGroups();

    expect(groups.map((group) => group.label)).toEqual([
      'Generic Client Samples',
      'Meatball Business Samples'
    ]);
    expect(groups[0].options.map((option) => option.label)).toEqual([
      'Coffee Shop',
      'Restaurant',
      'Mart',
      'Bakery',
      'Salon'
    ]);
    expect(groups[1].options.map((option) => option.label)).toEqual([
      'Meatball Retail',
      'Wholesale',
      'Meatball Production'
    ]);
  });

  it('exposes inventory setup tools and client setup workflow steps', () => {
    expect(component.inventoryTools.map((item) => item.title)).toEqual([
      'Point of Sale (POS)',
      'Orders',
      'Inventory',
      'Suppliers',
      'Purchases',
      'Production',
      'Finance',
      'Delivery Notes',
      'Transfers',
      'Inventory Reports',
      'Products'
    ]);

    expect(component.setupSteps.map((item) => item.title)).toEqual([
      'Seed a client profile',
      'Clean catalog and pricing',
      'Set suppliers and purchases',
      'Load stock and production',
      'Validate sales and finance flow'
    ]);
  });

  it('exposes CSV template tools and downloads them through the settings endpoint', () => {
    const clickSpy = jasmine.createSpy('click');
    const nativeCreateElement = document.createElement.bind(document);
    const createElementSpy = spyOn(document, 'createElement').and.callFake((tagName: string) => {
      if (tagName.toLowerCase() === 'a') {
        return {
          href: '',
          download: '',
          click: clickSpy
        } as unknown as HTMLAnchorElement;
      }
      return nativeCreateElement(tagName);
    });

    expect(component.templateTools.map((item) => item.title)).toEqual([
      'Products Template',
      'Opening Stock Template',
      'Suppliers Template',
      'Purchases Template'
    ]);

    component.downloadTemplate(component.templateTools[0]);

    expect(apiService.getBlob).toHaveBeenCalledWith('/api/settings/import-templates/products');
    expect(createElementSpy).toHaveBeenCalledWith('a');
    expect(clickSpy).toHaveBeenCalled();
    expect(createObjectUrlSpy).toHaveBeenCalled();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:demo');
  });

  it('posts sample generation when confirmed', () => {
    component.seedSamples();
    expect(component.showSeedConfirm()).toBeTrue();
    component.confirmSeedSamples();

    expect(apiService.post).toHaveBeenCalledWith('/api/products/seed-samples', component.sampleSeed);
    expect(toastService.success).toHaveBeenCalledWith('Generated 12 products and 4 categories');
    expect(component.seeding()).toBeFalse();
  });

  it('does not post sample generation when confirmation is rejected', () => {
    component.seedSamples();
    component.showSeedConfirm.set(false);

    expect(apiService.post).not.toHaveBeenCalled();
    expect(component.seeding()).toBeFalse();
  });

  it('posts without confirmation when reset is disabled', () => {
    component.sampleSeed.resetAll = false;
    const confirmSpy = spyOn(window, 'confirm');

    component.seedSamples();

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(apiService.post).toHaveBeenCalled();
  });

  it('shows error feedback when seeding fails', () => {
    apiService.post.and.returnValue(
      throwError(() => ({ error: { message: 'Seed failed' } }))
    );

    component.seedSamples();
    component.confirmSeedSamples();

    expect(toastService.error).toHaveBeenCalledWith('Seed failed');
    expect(component.seeding()).toBeFalse();
  });
});
