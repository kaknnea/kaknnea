import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { TaxSettings } from './settings.models';

@Component({
  selector: 'app-settings-tax-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
            Commerce tax
          </div>
          <div class="pos-heading">Tax Configuration</div>
          <div class="pos-subtitle">Define the default tax rate and whether invoice and receipt documents expose tax details.</div>
        </div>
      </div>
      <div class="settings-domain-card-body">
        <div class="settings-form-grid">
          <div>
            <label class="pos-label">Default Tax Rate (%)</label>
            <input class="pos-input" type="number" min="0" step="0.01" [(ngModel)]="form.taxRate" />
          </div>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="form.showTax" />
            <span>Show tax on invoices and receipts</span>
          </label>
        </div>

        <div class="settings-note">This setting is used by invoice rendering and default receipt output. Future tax codes can extend this page without changing the route structure.</div>

        <div class="settings-inline-actions mt-6">
          <button class="pos-button" [disabled]="saving()" (click)="save()">
            <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
            {{ saving() ? 'Saving...' : 'Save Tax Settings' }}
          </button>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css']
})
export class SettingsTaxPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);

  saving = signal(false);
  form: TaxSettings = { taxRate: 0, showTax: true };

  constructor() {
    this.settings.getTax().subscribe({
      next: res => (this.form = { ...this.form, ...(res || {}) }),
      error: err => this.toast.error(err?.error?.message || 'Failed to load tax settings')
    });
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    this.settings.saveTax(this.form).subscribe({
      next: res => {
        this.form = res;
        this.toast.success('Tax settings saved');
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save tax settings'),
      complete: () => this.saving.set(false)
    });
  }
}
