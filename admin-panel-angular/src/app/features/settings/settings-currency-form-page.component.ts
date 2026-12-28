import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { CurrencyFormValue } from './settings.models';

@Component({
  selector: 'app-settings-currency-form-page',
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="attach_money" size="1rem" ariaHidden="true"></app-icon> Monetary setup
          </div>
          <div class="pos-heading">{{ isEdit() ? 'Edit Currency' : 'New Currency' }}</div>
          <div class="pos-subtitle">
            Create or update currency masters used by POS defaults, suppliers, pricing, and
            reporting.
          </div>
        </div>
        <a class="pos-secondary-button" routerLink="/settings/currencies">Back to currencies</a>
      </div>

      <div class="settings-domain-card-body">
        <div class="grid gap-4 md:grid-cols-2">
          <div>
            <label class="pos-label">Code</label>
            <input class="pos-input" [(ngModel)]="form.code" placeholder="USD" />
          </div>
          <div>
            <label class="pos-label">Name</label>
            <input class="pos-input" [(ngModel)]="form.name" placeholder="US Dollar" />
          </div>
          <div>
            <label class="pos-label">Symbol</label>
            <input class="pos-input" [(ngModel)]="form.symbol" placeholder="$" />
          </div>
          <div>
            <label class="pos-label">Exchange Rate</label>
            <input
              class="pos-input"
              type="number"
              step="0.000001"
              [(ngModel)]="form.exchangeRate"
            />
          </div>
          <div>
            <label class="pos-label">Display Order</label>
            <input class="pos-input" type="number" [(ngModel)]="form.displayOrder" />
          </div>
          <div class="flex flex-col gap-4 pt-6">
            <label class="settings-toggle">
              <input type="checkbox" [(ngModel)]="form.defaultCurrency" />
              <span>Default currency</span>
            </label>
            <label class="settings-toggle">
              <input type="checkbox" [(ngModel)]="form.active" />
              <span>Active</span>
            </label>
          </div>
        </div>

        <div class="mt-6 flex flex-wrap gap-3">
          <button class="pos-button" [disabled]="saving()" (click)="save(false)">Save</button>
          <button class="pos-secondary-button" [disabled]="saving()" (click)="save(true)">
            Save & Back
          </button>
          <a class="pos-secondary-button" routerLink="/settings/currencies">Cancel</a>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css'],
})
export class SettingsCurrencyFormPageComponent {
  private settings = inject(SettingsDataService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);

  saving = signal(false);
  isEdit = signal(false);
  form: CurrencyFormValue = {
    code: '',
    name: '',
    symbol: '',
    exchangeRate: 1,
    displayOrder: 10,
    defaultCurrency: false,
    active: true,
  };

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit.set(true);
      this.settings.getCurrency(id).subscribe({
        next: res => (this.form = { ...res }),
        error: err => this.toast.error(err?.error?.message || 'Failed to load currency'),
      });
    }
  }

  save(backAfterSave: boolean) {
    if (this.saving()) return;
    this.saving.set(true);
    const isUpdate = !!this.form.id;
    const request = isUpdate
      ? this.settings.updateCurrency(this.form.id!, this.form)
      : this.settings.createCurrency(this.form);
    request.subscribe({
      next: res => {
        this.form = { ...res };
        this.toast.success(isUpdate ? 'Currency saved' : 'Currency created');
        if (backAfterSave) {
          this.router.navigate(['/settings/currencies']);
        }
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save currency'),
      complete: () => this.saving.set(false),
    });
  }
}
