import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ToastService } from '../../core/services/toast.service';
import { I18nService } from '../../core/services/i18n.service';
import { SettingsDataService } from './settings-data.service';
import { GeneralSettings } from './settings.models';

@Component({
  selector: 'app-settings-general-page',
  imports: [FormsModule, IconComponent],
  template: `
    <section class="settings-panel general-settings-page">
      <div class="settings-panel-header general-settings-header">
        <div>
          <div class="pos-label">
            <app-icon name="tune" size="1rem" ariaHidden="true"></app-icon>
            Core
          </div>
          <div class="pos-heading">General Settings</div>
        </div>
        <button class="pos-button general-save-button" [disabled]="saving()" (click)="save()">
          <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
          {{ saving() ? t('common.saving') : t('common.save') }}
        </button>
      </div>
      <div class="settings-panel-body">
        @if (loading()) {
          <div class="settings-loading-banner">
            <app-icon name="progress_activity" size="1rem" ariaHidden="true"></app-icon>
            Loading current business defaults...
          </div>
        }
        <div class="general-settings-grid">
          <div class="settings-section-stack">
            <div class="settings-panel">
              <div class="settings-panel-header">
                <div class="settings-section-title">Defaults</div>
              </div>
              <div class="settings-panel-body">
                <div class="settings-form-grid">
                  <div class="settings-field-card">
                    <label class="pos-label">Default Language</label>
                    <select
                      class="pos-input"
                      [(ngModel)]="form.defaultLanguage"
                      [disabled]="loading() || saving()"
                    >
                      <option value="km">Khmer</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div class="settings-field-card">
                    <label class="pos-label">Operating Currency</label>
                    <input
                      class="pos-input"
                      [ngModel]="form.currency"
                      (ngModelChange)="setCurrency($event)"
                      [disabled]="loading() || saving()"
                      maxlength="3"
                      placeholder="KHR"
                    />
                    @if (formErrors().currency) {
                      <div class="settings-field-error">{{ formErrors().currency }}</div>
                    }
                  </div>
                  <div class="settings-field-card">
                    <label class="pos-label">Default Invoice Format</label>
                    <select
                      class="pos-input"
                      [(ngModel)]="form.defaultInvoiceFormat"
                      [disabled]="loading() || saving()"
                    >
                      <option value="STANDARD">Standard (A4)</option>
                      <option value="THERMAL">Thermal (80mm)</option>
                    </select>
                  </div>
                  <div class="settings-field-card">
                    <label class="pos-label">Default Receipt Format</label>
                    <select
                      class="pos-input"
                      [(ngModel)]="form.defaultReceiptFormat"
                      [disabled]="loading() || saving()"
                    >
                      <option value="THERMAL">Thermal (80mm)</option>
                      <option value="STANDARD">Standard (A4)</option>
                    </select>
                  </div>
                  <div class="settings-field-card full">
                    <div
                      class="khqr-receipt-card"
                      [class.khqr-disabled]="!form.showKhqr"
                      [class.khqr-missing]="form.showKhqr && !hasKhqrImage()"
                    >
                      <div class="khqr-toggle-row">
                        <div>
                          <label class="pos-label">Show KHQR on Receipts</label>
                          <div class="pos-subtitle">
                            Print your uploaded bank KHQR on A4 invoices and terminal receipts so
                            customers can scan to pay.
                          </div>
                        </div>
                        <label class="toggle-switch">
                          <input
                            type="checkbox"
                            [(ngModel)]="form.showKhqr"
                            [disabled]="loading() || saving()"
                          />
                          <span class="toggle-slider"></span>
                        </label>
                      </div>
                      <div class="khqr-status-row">
                        <div
                          class="khqr-status-badge"
                          [class.ready]="form.showKhqr && hasKhqrImage()"
                          [class.off]="!form.showKhqr"
                        >
                          {{ khqrStatusLabel() }}
                        </div>
                        <button
                          class="pos-button pos-button-secondary khqr-setup-button"
                          type="button"
                          (click)="openCompanyProfile()"
                        >
                          <app-icon name="qr_code_2" size="1rem" ariaHidden="true"></app-icon>
                          {{ hasKhqrImage() ? 'Change KHQR image' : 'Upload KHQR image' }}
                        </button>
                      </div>
                      @if (hasKhqrImage()) {
                        <div class="khqr-preview-strip">
                          <img [src]="khqrImageUrl()" alt="KHQR preview" />
                          <div>
                            <strong>KHQR image is ready</strong>
                            <span
                              >This image will replace the digital receipt QR on printed customer
                              documents.</span
                            >
                          </div>
                        </div>
                      }
                      @if (form.showKhqr && !hasKhqrImage()) {
                        <div class="khqr-warning">
                          KHQR is enabled, but no KHQR image is uploaded yet. Receipts will not
                          print a payment QR until you upload one.
                        </div>
                      }
                    </div>
                  </div>
                  <div class="settings-field-card full">
                    <div class="khqr-toggle-row">
                      <div>
                        <label class="pos-label">Require Shift for Sales</label>
                        <div class="pos-subtitle">
                          When enabled, cashiers must open a shift before taking payments, credit
                          sales, or repayments.
                        </div>
                      </div>
                      <label class="toggle-switch">
                        <input
                          type="checkbox"
                          [(ngModel)]="form.requireShiftForSales"
                          [disabled]="loading() || saving()"
                        />
                        <span class="toggle-slider"></span>
                      </label>
                    </div>
                    <div class="general-note">
                      Recommended for cashier accountability: enabled for real stores, optional only
                      for test or admin-only environments.
                    </div>
                  </div>
                  <div class="settings-field-card full">
                    <div class="khqr-toggle-row">
                      <div>
                        <label class="pos-label">Show Demo Account on Login</label>
                        <div class="pos-subtitle">
                          When enabled, a &ldquo;Demo account&rdquo; button appears on the login
                          page for quick access with demo credentials.
                        </div>
                      </div>
                      <label class="toggle-switch">
                        <input
                          type="checkbox"
                          [(ngModel)]="form.showDemoAccount"
                          [disabled]="loading() || saving()"
                        />
                        <span class="toggle-slider"></span>
                      </label>
                    </div>
                    <div class="general-note">
                      Disable this for production environments where you don't want users to see the
                      demo login option.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div class="settings-section-title">Receipt Footer</div>
              </div>
              <div class="settings-panel-body">
                <div class="settings-form-grid">
                  <div class="full">
                    <label class="pos-label">Default Receipt Footer</label>
                    <textarea
                      class="pos-input settings-textarea"
                      [(ngModel)]="form.receiptFooter"
                      [disabled]="loading() || saving()"
                      maxlength="255"
                      placeholder="Thank you for your business!"
                    ></textarea>
                    <div class="settings-help-row">
                      @if (formErrors().receiptFooter) {
                        <span class="settings-field-error">{{ formErrors().receiptFooter }}</span>
                      }
                      <span>{{ footerLength() }}/255</span>
                    </div>
                  </div>
                </div>
                <div class="settings-inline-actions general-bottom-actions">
                  <button class="pos-button" [disabled]="saving()" (click)="save()">
                    <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
                    {{ saving() ? t('common.saving') : t('common.save') }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <aside class="settings-section-stack">
            <div class="settings-summary-card general-snapshot-card">
              <div class="settings-summary-title">Current Snapshot</div>
              <div class="settings-mini-grid">
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Language</div>
                  <div class="settings-mini-stat-value">
                    {{ form.defaultLanguage === 'km' ? 'Khmer' : 'English' }}
                  </div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Currency</div>
                  <div class="settings-mini-stat-value">{{ form.currency || 'KHR' }}</div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Invoice</div>
                  <div class="settings-mini-stat-value">
                    {{ form.defaultInvoiceFormat || 'STANDARD' }}
                  </div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Receipt</div>
                  <div class="settings-mini-stat-value">
                    {{ form.defaultReceiptFormat || 'THERMAL' }}
                  </div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">Shift</div>
                  <div class="settings-mini-stat-value">
                    {{ form.requireShiftForSales ? 'Required' : 'Optional' }}
                  </div>
                </div>
                <div class="settings-mini-stat">
                  <div class="settings-mini-stat-label">KHQR</div>
                  <div class="settings-mini-stat-value">{{ khqrStatusLabel() }}</div>
                </div>
              </div>
            </div>

            <div class="settings-summary-card general-flow-card">
              <div class="settings-summary-title">Connected Workflow</div>
              <div class="general-flow-list">
                <div class="general-flow-item" [class.good]="form.requireShiftForSales">
                  <app-icon
                    [name]="form.requireShiftForSales ? 'verified_user' : 'warning'"
                    size="1.05rem"
                    ariaHidden="true"
                  ></app-icon>
                  <div>
                    <strong>{{
                      form.requireShiftForSales ? 'Shift control active' : 'Shift control optional'
                    }}</strong>
                    <span>{{
                      form.requireShiftForSales
                        ? 'POS payment actions require an open cashier shift.'
                        : 'Cashiers can sell without opening a shift.'
                    }}</span>
                  </div>
                </div>
                <div
                  class="general-flow-item"
                  [class.good]="form.showKhqr && hasKhqrImage()"
                  [class.warn]="form.showKhqr && !hasKhqrImage()"
                >
                  <app-icon
                    [name]="form.showKhqr && hasKhqrImage() ? 'qr_code_2' : 'info'"
                    size="1.05rem"
                    ariaHidden="true"
                  ></app-icon>
                  <div>
                    <strong>Receipt QR behavior</strong>
                    <span>{{ khqrWorkflowText() }}</span>
                  </div>
                </div>
                <div class="general-flow-item good">
                  <app-icon name="receipt_long" size="1.05rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Print defaults</strong>
                    <span
                      >Invoices open as {{ formatLabel(form.defaultInvoiceFormat) }}. POS receipts
                      open as {{ formatLabel(form.defaultReceiptFormat) }}.</span
                    >
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css'],
  styles: [
    `
      .khqr-receipt-card {
        display: grid;
        gap: 0.8rem;
        padding: 0.9rem;
        border: 1px solid #cfe3d7;
        border-radius: 0.7rem;
        background: #f7fcf9;
      }

      .khqr-receipt-card.khqr-disabled {
        border-color: #d8dee5;
        background: #f8fafc;
      }

      .khqr-receipt-card.khqr-missing {
        border-color: #f7c56b;
        background: #fffaf0;
      }

      .khqr-status-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
      }

      .khqr-status-badge {
        display: inline-flex;
        align-items: center;
        min-height: 2rem;
        border-radius: 999px;
        padding: 0.25rem 0.75rem;
        background: #fff3cd;
        color: #8a5a00;
        font-size: 0.76rem;
        font-weight: 900;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      .khqr-status-badge.ready {
        background: #dff6e8;
        color: #176b3a;
      }

      .khqr-status-badge.off {
        background: #e9eef3;
        color: #52606d;
      }

      .khqr-setup-button {
        min-height: 2.15rem;
      }

      .khqr-preview-strip {
        display: grid;
        grid-template-columns: 3.5rem 1fr;
        gap: 0.75rem;
        align-items: center;
        padding: 0.7rem;
        border: 1px solid #d7e8de;
        border-radius: 0.6rem;
        background: #ffffff;
      }

      .khqr-preview-strip img {
        width: 3.5rem;
        height: 3.5rem;
        object-fit: contain;
        border: 1px solid #dbe5df;
        border-radius: 0.45rem;
        background: #fff;
      }

      .khqr-preview-strip strong {
        display: block;
        color: #16382e;
        font-size: 0.88rem;
      }

      .khqr-preview-strip span,
      .khqr-warning {
        display: block;
        margin-top: 0.2rem;
        color: #64756f;
        font-size: 0.78rem;
        line-height: 1.35;
      }

      .khqr-warning {
        margin-top: 0;
        color: #8a5a00;
        font-weight: 700;
      }

      .settings-loading-banner,
      .general-note,
      .settings-help-row {
        font-size: 0.8rem;
        line-height: 1.4;
        color: #64756f;
      }

      .settings-loading-banner {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        margin-bottom: 1rem;
        padding: 0.75rem 0.9rem;
        border: 1px solid #d7e8de;
        border-radius: 0.65rem;
        background: #f7fcf9;
        font-weight: 800;
        color: #1f6a57;
      }

      .settings-field-error {
        color: #b91c1c;
        font-size: 0.78rem;
        font-weight: 800;
      }

      .settings-help-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-top: 0.35rem;
      }

      .general-flow-card {
        border-radius: 0.75rem;
        background: #fff;
        box-shadow: none;
      }

      .general-flow-list {
        display: grid;
        gap: 0.7rem;
        margin-top: 0.9rem;
      }

      .general-flow-item {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 0.65rem;
        padding: 0.75rem;
        border: 1px solid #dce5e1;
        border-radius: 0.65rem;
        background: #fbfcfd;
        color: #52606d;
      }

      .general-flow-item.good {
        border-color: #cfe3d7;
        background: #f7fcf9;
        color: #176b3a;
      }

      .general-flow-item.warn {
        border-color: #f7c56b;
        background: #fffaf0;
        color: #8a5a00;
      }

      .general-flow-item strong,
      .general-flow-item span {
        display: block;
      }

      .general-flow-item strong {
        color: #1f2937;
        font-size: 0.86rem;
      }

      .general-flow-item span {
        margin-top: 0.15rem;
        font-size: 0.78rem;
        line-height: 1.35;
      }
    `,
  ],
})
export class SettingsGeneralPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);
  private router = inject(Router);

  loading = signal(true);
  saving = signal(false);
  khqrImageUrl = signal('');
  formErrors = signal<{ currency?: string; receiptFooter?: string }>({});
  form: GeneralSettings = {
    defaultLanguage: 'km',
    currency: 'KHR',
    receiptFooter: '',
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL',
    showKhqr: true,
    requireShiftForSales: true,
    showDemoAccount: true,
  };

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.settings.getGeneral().subscribe({
      next: res => {
        this.form = this.normalizeSettings(res);
        this.formErrors.set({});
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to load general settings'),
      complete: () => this.loading.set(false),
    });
    this.settings.getCompanyProfile().subscribe({
      next: profile => this.khqrImageUrl.set(profile?.khqrImageUrl || ''),
      error: () => this.khqrImageUrl.set(''),
    });
  }

  save() {
    if (this.saving()) return;
    const payload = this.normalizeSettings(this.form);
    if (!this.validate(payload)) return;
    this.saving.set(true);
    this.settings.saveGeneral(payload).subscribe({
      next: res => {
        this.form = this.normalizeSettings(res);
        this.toast.success('General settings saved');
        if (this.form.showKhqr && !this.hasKhqrImage()) {
          this.toast.error('Upload a KHQR image before expecting receipts to print a payment QR.');
        }
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save general settings'),
      complete: () => this.saving.set(false),
    });
  }

  private normalizeSettings(settings?: Partial<GeneralSettings> | null): GeneralSettings {
    return {
      ...this.form,
      ...(settings || {}),
      defaultLanguage: this.normalizeLanguage(settings?.defaultLanguage),
      currency: this.normalizeCurrency(settings?.currency ?? this.form.currency),
      receiptFooter: String(settings?.receiptFooter ?? this.form.receiptFooter ?? '').slice(0, 255),
      defaultInvoiceFormat: this.normalizeFormat(
        settings?.defaultInvoiceFormat ?? this.form.defaultInvoiceFormat,
        'STANDARD'
      ),
      defaultReceiptFormat: this.normalizeFormat(
        settings?.defaultReceiptFormat ?? this.form.defaultReceiptFormat,
        'THERMAL'
      ),
      showKhqr: settings?.showKhqr ?? this.form.showKhqr ?? true,
      requireShiftForSales:
        settings?.requireShiftForSales ?? this.form.requireShiftForSales ?? true,
      showDemoAccount: settings?.showDemoAccount ?? this.form.showDemoAccount ?? true,
    };
  }

  private normalizeCurrency(currency: string | null | undefined): string {
    return (
      String(currency || 'KHR')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 3) || 'KHR'
    );
  }

  private normalizeFormat(
    format: string | null | undefined,
    fallback: 'STANDARD' | 'THERMAL'
  ): string {
    return String(format || '').toUpperCase() === 'THERMAL'
      ? 'THERMAL'
      : String(format || '').toUpperCase() === 'STANDARD'
        ? 'STANDARD'
        : fallback;
  }

  private validate(payload: GeneralSettings): boolean {
    const errors: { currency?: string; receiptFooter?: string } = {};
    if (!/^[A-Z]{3}$/.test(payload.currency)) {
      errors.currency = 'Use a 3-letter currency code, for example KHR or USD.';
    }
    if ((payload.receiptFooter || '').length > 255) {
      errors.receiptFooter = 'Receipt footer must be 255 characters or less.';
    }
    this.formErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.toast.error('Review the highlighted settings before saving');
      return false;
    }
    this.form = payload;
    return true;
  }

  setCurrency(value: string) {
    this.form.currency = this.normalizeCurrency(value);
    if (this.formErrors().currency && /^[A-Z]{3}$/.test(this.form.currency)) {
      this.formErrors.set({ ...this.formErrors(), currency: undefined });
    }
  }

  private normalizeLanguage(language: string | null | undefined): 'km' | 'en' {
    return String(language || '').toLowerCase() === 'en' ? 'en' : 'km';
  }

  hasKhqrImage(): boolean {
    return Boolean(this.khqrImageUrl().trim());
  }

  khqrStatusLabel(): string {
    if (!this.form.showKhqr) return 'Off';
    return this.hasKhqrImage() ? 'Ready' : 'Needs image';
  }

  khqrWorkflowText(): string {
    if (!this.form.showKhqr) {
      return 'Printed documents will not show a payment KHQR.';
    }
    if (!this.hasKhqrImage()) {
      return 'KHQR is enabled but needs an uploaded image before receipts can print it.';
    }
    return 'Printed invoices and terminal receipts will use the uploaded KHQR payment image.';
  }

  formatLabel(format: string | null | undefined): string {
    return this.normalizeFormat(format, 'STANDARD') === 'THERMAL' ? 'Thermal 80mm' : 'A4 standard';
  }

  footerLength(): number {
    return (this.form.receiptFooter || '').length;
  }

  openCompanyProfile() {
    this.router.navigate(['/settings/company-profile']);
  }

  t(key: string) {
    return this.i18n.t(key);
  }
}
