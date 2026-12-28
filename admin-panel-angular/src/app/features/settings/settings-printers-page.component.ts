import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { PrinterSettings } from './settings.models';

@Component({
  selector: 'app-settings-printers-page',
  imports: [FormsModule, IconComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
            Device defaults
          </div>
          <div class="pos-heading">Printers & Hardware</div>
          <div class="pos-subtitle">
            Set printer connection details, print formats, and invoice numbering defaults used by
            billing output.
          </div>
        </div>
      </div>
      <div class="settings-domain-card-body">
        <div class="settings-form-section">
          <h3 class="settings-section-title">Printer Details</h3>
          <div class="settings-form-grid">
            <div>
              <label class="pos-label">Printer Name</label>
              <input class="pos-input" [(ngModel)]="form.printerName" placeholder="Epson TM-T20" />
            </div>
            <div>
              <label class="pos-label">Printer Type</label>
              <select class="pos-input" [(ngModel)]="form.printerType">
                <option value="USB">USB</option>
                <option value="NETWORK">Network</option>
                <option value="BLUETOOTH">Bluetooth</option>
              </select>
            </div>
            <div class="full">
              <label class="pos-label">Printer Address</label>
              <input
                class="pos-input"
                [(ngModel)]="form.printerAddress"
                placeholder="USB path or IP:port"
              />
            </div>
          </div>
        </div>
        <div class="settings-form-section">
          <h3 class="settings-section-title">Invoice Settings</h3>
          <div class="settings-form-grid">
            <div>
              <label class="pos-label">Default Invoice Format</label>
              <select class="pos-input" [(ngModel)]="form.defaultInvoiceFormat">
                <option value="STANDARD">Standard (A4)</option>
                <option value="THERMAL">Thermal (80mm)</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Default Receipt Format</label>
              <select class="pos-input" [(ngModel)]="form.defaultReceiptFormat">
                <option value="THERMAL">Thermal (80mm)</option>
                <option value="STANDARD">Standard (A4)</option>
              </select>
            </div>
            <div>
              <label class="pos-label">Invoice Prefix</label>
              <input class="pos-input" [(ngModel)]="form.invoicePrefix" placeholder="INV" />
            </div>
            <div>
              <label class="pos-label">Next Invoice Number</label>
              <input class="pos-input" type="number" min="1" [(ngModel)]="form.nextInvoiceNumber" />
            </div>
            <div class="full">
              <label class="pos-label">Invoice Footer</label>
              <textarea
                class="pos-input settings-textarea"
                [(ngModel)]="form.invoiceFooter"
              ></textarea>
            </div>
          </div>
        </div>
        <div class="settings-note">
          Use this page for hardware and invoice output defaults. Tax visibility and business
          identity live in their own settings modules now.
        </div>
        <div class="settings-inline-actions mt-6 center-actions">
          <button class="pos-button" [disabled]="saving()" (click)="save()">
            <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
            {{ saving() ? 'Saving...' : 'Save Printer Settings' }}
          </button>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css'],
})
export class SettingsPrintersPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);

  saving = signal(false);
  form: PrinterSettings = {
    printerName: '',
    printerType: 'USB',
    printerAddress: '',
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL',
    invoicePrefix: 'INV',
    nextInvoiceNumber: 1,
    invoiceFooter: '',
  };

  constructor() {
    this.settings.getPrinters().subscribe({
      next: res => (this.form = { ...this.form, ...(res || {}) }),
      error: err => this.toast.error(err?.error?.message || 'Failed to load printer settings'),
    });
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    this.settings.savePrinters(this.form).subscribe({
      next: res => {
        this.form = res;
        this.toast.success('Printer settings saved');
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save printer settings'),
      complete: () => this.saving.set(false),
    });
  }
}
