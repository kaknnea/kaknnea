import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { ImageUploadFieldComponent } from '../../shared/components/image-upload-field.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { CompanyProfileSettings } from './settings.models';

@Component({
  selector: 'app-settings-company-profile-page',
  imports: [FormsModule, IconComponent, ImageUploadFieldComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="business" size="1rem" ariaHidden="true"></app-icon>
            Brand identity
          </div>
          <div class="pos-heading">Company Profile</div>
          <div class="pos-subtitle">
            Manage business name, logo, address, phone number, and receipt identity text.
          </div>
        </div>
      </div>
      <div class="settings-domain-card-body">
        <div class="settings-form-grid">
          <div>
            <label class="pos-label">Business Name</label>
            <input
              class="pos-input"
              [(ngModel)]="form.businessName"
              placeholder="KAKNNEA POS System"
            />
          </div>
          <div>
            <label class="pos-label">Phone</label>
            <input class="pos-input" [(ngModel)]="form.phone" placeholder="+855 XX XXX XXX" />
          </div>
          <div class="full">
            <label class="pos-label">Logo</label>
            <app-image-upload-field
              [value]="form.logoUrl"
              title="Business logo"
              (valueChange)="form.logoUrl = $event"
            ></app-image-upload-field>
          </div>
          <div class="full">
            <label class="pos-label">Address</label>
            <input
              class="pos-input"
              [(ngModel)]="form.address"
              placeholder="Phnom Penh, Cambodia"
            />
          </div>
          <div class="full">
            <label class="pos-label">Brand Receipt Footer</label>
            <textarea
              class="pos-input settings-textarea"
              [(ngModel)]="form.receiptFooter"
              placeholder="Thank you for your business!"
            ></textarea>
          </div>
          <div class="full">
            <label class="pos-label">KHQR Image</label>
            <div class="pos-subtitle mb-2" style="font-size:0.78rem; color:#5f736a;">
              Upload your bank-issued KHQR code image. It will appear on all printed receipts so
              customers can scan to pay.
            </div>
            <app-image-upload-field
              [value]="form.khqrImageUrl || ''"
              title="KHQR code image"
              (valueChange)="setKhqrImage($event)"
            ></app-image-upload-field>
            @if (form.khqrImageUrl) {
              <div class="khqr-preview mt-3">
                <img [src]="form.khqrImageUrl" alt="KHQR preview" class="khqr-preview-img" />
                <div class="khqr-preview-label">KHQR preview</div>
                <button class="khqr-clear-btn" (click)="setKhqrImage('')">
                  <app-icon name="close" size="0.85rem" ariaHidden="true"></app-icon> Remove
                </button>
              </div>
            }
          </div>
        </div>

        <div class="settings-inline-actions mt-6">
          <button class="pos-button" [disabled]="saving()" (click)="save()">
            <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
            {{ saving() ? 'Saving...' : 'Save Company Profile' }}
          </button>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css'],
  styles: [
    `
      .khqr-preview {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0.75rem;
        background: #f0faf5;
        border: 1px solid #c6dfd5;
        border-radius: 0.75rem;
      }
      .khqr-preview-img {
        width: 80px;
        height: 80px;
        object-fit: contain;
        border: 1px solid #d1ddd8;
        border-radius: 0.5rem;
        background: #fff;
        padding: 4px;
      }
      .khqr-preview-label {
        font-size: 0.75rem;
        font-weight: 700;
        color: #27695c;
        flex: 1;
      }
      .khqr-clear-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        font-size: 0.72rem;
        font-weight: 600;
        color: #dc2626;
        background: #fff0ee;
        border: 1px solid #fecaca;
        border-radius: 0.5rem;
        padding: 0.3rem 0.6rem;
        cursor: pointer;
      }
      .khqr-clear-btn:hover {
        background: #fee2e2;
      }
    `,
  ],
})
export class SettingsCompanyProfilePageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);

  saving = signal(false);
  form: CompanyProfileSettings = {
    businessName: '',
    logoUrl: '',
    address: '',
    phone: '',
    receiptFooter: '',
  };

  constructor() {
    this.settings.getCompanyProfile().subscribe({
      next: res => (this.form = { ...this.form, ...(res || {}) }),
      error: err => this.toast.error(err?.error?.message || 'Failed to load company profile'),
    });
  }

  setKhqrImage(url: string) {
    this.form = { ...this.form, khqrImageUrl: url };
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    this.settings.saveCompanyProfile(this.form).subscribe({
      next: res => {
        // Merge response so fields the backend may not return (e.g. khqrImageUrl) are preserved
        this.form = { ...this.form, ...(res || {}) };
        this.toast.success('Company profile saved');
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save company profile'),
      complete: () => this.saving.set(false),
    });
  }
}
