import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { SettingsPrintersPageComponent } from './settings-printers-page.component';

describe('SettingsPrintersPageComponent', () => {
  let fixture: ComponentFixture<SettingsPrintersPageComponent>;
  let component: SettingsPrintersPageComponent;
  let settingsService: jasmine.SpyObj<SettingsDataService>;
  let toastService: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsDataService>('SettingsDataService', [
      'getPrinters',
      'savePrinters'
    ]);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    settingsService.getPrinters.and.returnValue(
      of({
        printerName: 'Epson TM-T20',
        printerType: 'USB',
        printerAddress: 'USB001',
        defaultInvoiceFormat: 'STANDARD',
        defaultReceiptFormat: 'THERMAL',
        invoicePrefix: 'INV',
        nextInvoiceNumber: 12,
        invoiceFooter: 'Thank you'
      })
    );
    settingsService.savePrinters.and.callFake(payload => of(payload));

    await TestBed.configureTestingModule({
      imports: [SettingsPrintersPageComponent],
      providers: [
        { provide: SettingsDataService, useValue: settingsService },
        { provide: ToastService, useValue: toastService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsPrintersPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads printer settings on init', () => {
    expect(settingsService.getPrinters).toHaveBeenCalled();
    expect(component.form.printerName).toBe('Epson TM-T20');
    expect(component.form.nextInvoiceNumber).toBe(12);
  });

  it('saves printer settings and shows success feedback', () => {
    component.form.printerAddress = '192.168.1.10:9100';
    component.save();

    expect(settingsService.savePrinters).toHaveBeenCalledWith(
      jasmine.objectContaining({ printerAddress: '192.168.1.10:9100' })
    );
    expect(toastService.success).toHaveBeenCalledWith('Printer settings saved');
    expect(component.saving()).toBeFalse();
  });

  it('shows error feedback when loading fails', () => {
    settingsService.getPrinters.and.returnValue(
      throwError(() => ({ error: { message: 'Printer failed' } }))
    );

    const failedFixture = TestBed.createComponent(SettingsPrintersPageComponent);
    failedFixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Printer failed');
  });
});
