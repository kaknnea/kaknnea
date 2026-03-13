import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { ImageUploadFieldComponent } from '../../shared/components/image-upload-field.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { CompanyProfileSettings } from './settings.models';

@Component({
  selector: 'app-settings-company-profile-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, ImageUploadFieldComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="business" size="1rem" ariaHidden="true"></app-icon>
            Brand identity
          </div>
          <div class="pos-heading">Company Profile</div>
          <div class="pos-subtitle">Manage business name, logo, address, phone number, and receipt identity text.</div>
        </div>
      </div>
      <div class="settings-domain-card-body">
        <div class="settings-form-grid">
          <div>
            <label class="pos-label">Business Name</label>
            <input class="pos-input" [(ngModel)]="form.businessName" placeholder="KAKNNEA POS System" />
          </div>
          <div>
            <label class="pos-label">Phone</label>
            <input class="pos-input" [(ngModel)]="form.phone" placeholder="+855 XX XXX XXX" />
          </div>
          <div class="full">
            <label class="pos-label">Logo</label>
            <app-image-upload-field [value]="form.logoUrl" title="Business logo" (valueChange)="form.logoUrl = $event"></app-image-upload-field>
          </div>
          <div class="full">
            <label class="pos-label">Address</label>
            <input class="pos-input" [(ngModel)]="form.address" placeholder="Phnom Penh, Cambodia" />
          </div>
          <div class="full">
            <label class="pos-label">Brand Receipt Footer</label>
            <textarea class="pos-input settings-textarea" [(ngModel)]="form.receiptFooter" placeholder="Thank you for your business!"></textarea>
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
  styleUrls: ['./settings-shared.css']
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
    receiptFooter: ''
  };

  constructor() {
    this.settings.getCompanyProfile().subscribe({
      next: res => (this.form = { ...this.form, ...(res || {}) }),
      error: err => this.toast.error(err?.error?.message || 'Failed to load company profile')
    });
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    this.settings.saveCompanyProfile(this.form).subscribe({
      next: res => {
        this.form = res;
        this.toast.success('Company profile saved');
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save company profile'),
      complete: () => this.saving.set(false)
    });
  }
}
