import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from './settings-data.service';
import { GeneralSettings } from './settings.models';

@Component({
  selector: 'app-settings-general-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <section class="settings-panel">
      <div class="settings-panel-header">
        <div>
          <div class="pos-label">
            <app-icon name="tune" size="1rem" ariaHidden="true"></app-icon>
            Core defaults
          </div>
          <div class="pos-heading">General Settings</div>
          <div class="pos-subtitle">Set the language, operating currency, receipt message, and system-wide print defaults.</div>
        </div>
      </div>
      <div class="settings-panel-body">
        <div class="settings-page-grid">
          <div class="settings-section-stack">
            <div class="settings-note">
              These defaults drive the cashier workspace, printed documents, and receipt behavior across the whole POS. Keep them aligned with how your terminals actually operate.
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">Runtime Defaults</div>
                  <div class="pos-subtitle">Language, tender currency, and default print document behavior.</div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="settings-form-grid">
                  <div class="settings-field-card">
                    <label class="pos-label">Default Language</label>
                    <select class="pos-input" [(ngModel)]="form.defaultLanguage">
                      <option value="km">Khmer</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div class="settings-field-card">
                    <label class="pos-label">Operating Currency</label>
                    <input class="pos-input" [(ngModel)]="form.currency" placeholder="KHR" />
                  </div>
                  <div class="settings-field-card">
                    <label class="pos-label">Default Invoice Format</label>
                    <select class="pos-input" [(ngModel)]="form.defaultInvoiceFormat">
                      <option value="STANDARD">Standard (A4)</option>
                      <option value="THERMAL">Thermal (80mm)</option>
                    </select>
                  </div>
                  <div class="settings-field-card">
                    <label class="pos-label">Default Receipt Format</label>
                    <select class="pos-input" [(ngModel)]="form.defaultReceiptFormat">
                      <option value="THERMAL">Thermal (80mm)</option>
                      <option value="STANDARD">Standard (A4)</option>
                    </select>
                  </div>
                  <div class="settings-field-card full">
                    <div class="khqr-toggle-row">
                      <div>
                        <label class="pos-label" style="margin-bottom:2px;">Show KHQR on Receipts</label>
                        <div class="pos-subtitle" style="font-size:0.75rem;">
                          Display the KHQR payment QR code on printed receipts. Upload your KHQR image in
                          <a href="/settings/company-profile" style="color:#27695c;font-weight:700;">Company Profile</a>.
                        </div>
                      </div>
                      <label class="toggle-switch">
                        <input type="checkbox" [(ngModel)]="form.showKhqr" />
                        <span class="toggle-slider"></span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">Receipt Footer</div>
                  <div class="pos-subtitle">This text appears at the bottom of printed receipts and invoices.</div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="settings-form-grid">
                  <div class="full">
                    <label class="pos-label">Default Receipt Footer</label>
                    <textarea class="pos-input settings-textarea" [(ngModel)]="form.receiptFooter"></textarea>
                  </div>
                </div>
                <div class="settings-inline-actions mt-6">
                  <button class="pos-button" [disabled]="saving()" (click)="save()">
                    <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
                    {{ saving() ? 'Saving...' : 'Save General Settings' }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <aside class="settings-section-stack">
            <div class="settings-summary-card">
              <div class="settings-summary-title">What This Controls</div>
              <div class="settings-summary-copy">
                These defaults are the baseline for new cashier sessions, receipt output, and invoice printing. They should match the hardware and language expectations of your staff.
              </div>
              <div class="settings-summary-list">
                <div class="settings-summary-list-item">
                  <app-icon name="language" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Operator language</strong>
                    <span>Sets the default interface language for the cashier workflow.</span>
                  </div>
                </div>
                <div class="settings-summary-list-item">
                  <app-icon name="payments" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Money display</strong>
                    <span>Controls the operating currency shown in POS summaries and printouts.</span>
                  </div>
                </div>
                <div class="settings-summary-list-item">
                  <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Receipt behavior</strong>
                    <span>Determines default paper format and whether KHQR content is shown by default.</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-summary-card">
              <div class="settings-summary-title">Current Snapshot</div>
              <div class="settings-mini-grid">
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Language</div>
                  <div class="settings-mini-stat-value">{{ form.defaultLanguage === 'km' ? 'Khmer' : 'English' }}</div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Currency</div>
                  <div class="settings-mini-stat-value">{{ form.currency || 'KHR' }}</div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Invoice</div>
                  <div class="settings-mini-stat-value">{{ form.defaultInvoiceFormat || 'STANDARD' }}</div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Receipt</div>
                  <div class="settings-mini-stat-value">{{ form.defaultReceiptFormat || 'THERMAL' }}</div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css']
})
export class SettingsGeneralPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);

  saving = signal(false);
  form: GeneralSettings = {
    defaultLanguage: 'km',
    currency: 'KHR',
    receiptFooter: '',
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL',
    showKhqr: true
  };

  constructor() {
    this.settings.getGeneral().subscribe({
      next: res => {
        this.form = {
          ...this.form,
          ...(res || {}),
          defaultLanguage: this.normalizeLanguage(res?.defaultLanguage)
        };
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to load general settings')
    });
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    const payload = {
      ...this.form,
      defaultLanguage: this.normalizeLanguage(this.form.defaultLanguage)
    };
    this.settings.saveGeneral(payload).subscribe({
      next: res => {
        this.form = {
          ...res,
          defaultLanguage: this.normalizeLanguage(res?.defaultLanguage)
        };
        this.toast.success('General settings saved');
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save general settings'),
      complete: () => this.saving.set(false)
    });
  }

  private normalizeLanguage(language: string | null | undefined): 'km' | 'en' {
    return String(language || '').toLowerCase() === 'en' ? 'en' : 'km';
  }
}
