import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { UnitFormValue, UnitSetting } from './settings.models';

@Component({
  selector: 'app-settings-unit-form-page',
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <section class="settings-domain-card unit-form-page">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="straighten" size="1rem" ariaHidden="true"></app-icon>
            {{ t('units.master_label') }}
          </div>
          <div class="pos-heading">
            {{ isEdit() ? t('units.edit_title') : t('units.new_title') }}
          </div>
          <div class="pos-subtitle">{{ t('units.form_subtitle') }}</div>
        </div>
        <a class="pos-secondary-button" routerLink="/settings/units">{{ t('units.back') }}</a>
      </div>

      <div class="settings-domain-card-body unit-form-body">
        <div class="grid gap-4 md:grid-cols-2">
          <div>
            <label class="pos-label">{{ t('units.code') }}</label>
            <input class="pos-input" [(ngModel)]="form.code" placeholder="EACH" />
          </div>
          <div>
            <label class="pos-label">{{ t('units.symbol') }}</label>
            <input class="pos-input" [(ngModel)]="form.symbol" placeholder="ea" />
          </div>
          <div>
            <label class="pos-label">{{ t('units.name_en') }}</label>
            <input class="pos-input" [(ngModel)]="form.nameEn" placeholder="Each" />
          </div>
          <div>
            <label class="pos-label">{{ t('units.name_km') }}</label>
            <input class="pos-input" [(ngModel)]="form.nameKm" placeholder="ឯកតា" />
          </div>
          <div>
            <label class="pos-label">{{ t('units.family') }}</label>
            <select
              class="pos-input"
              [(ngModel)]="form.baseUnitGroup"
              (ngModelChange)="onFamilyChange()"
            >
              @for (group of familyOptions(); track group) {
                <option [ngValue]="group.value">{{ group.label }}</option>
              }
            </select>
          </div>
          <div class="unit-form-toggle">
            <input
              id="unit-base-toggle"
              type="checkbox"
              [checked]="form.baseUnit"
              (change)="setBaseUnit($any($event.target).checked)"
            />
            <label for="unit-base-toggle">
              <span class="unit-form-toggle-title">{{ t('units.base_toggle') }}</span>
              <div class="unit-form-toggle-copy">{{ t('units.base_toggle_help') }}</div>
            </label>
          </div>
          <div>
            <label class="pos-label">{{ t('units.base_unit') }}</label>
            <select class="pos-input" [disabled]="form.baseUnit" [(ngModel)]="form.baseUnitId">
              <option [ngValue]="null">{{ t('units.select_base_unit') }}</option>
              @for (unit of baseUnitOptions(); track unit) {
                <option [ngValue]="unit.id">{{ unitOptionLabel(unit) }}</option>
              }
            </select>
          </div>
          <div>
            <label class="pos-label">{{ t('units.factor') }}</label>
            <input
              class="pos-input"
              type="number"
              step="0.000001"
              min="0.000001"
              [disabled]="form.baseUnit"
              [(ngModel)]="form.conversionFactor"
            />
            <div class="unit-form-help">{{ t('units.factor_help') }}</div>
          </div>
        </div>

        <label class="settings-toggle">
          <input type="checkbox" [(ngModel)]="form.active" />
          <span>{{ t('units.active') }}</span>
        </label>

        @if (isEdit() && (form.usageCount || 0) > 0) {
          <div class="unit-usage-card">
            <div class="unit-usage-title">{{ t('units.usage') }}</div>
            <div class="unit-usage-copy">
              {{ form.usageCount || 0 }} {{ t('units.items_in_use') }} ·
              {{ form.productUsageCount || 0 }} {{ t('units.products') }} ·
              {{ form.supplierCatalogUsageCount || 0 }} {{ t('units.suppliers') }}
            </div>
          </div>
        }

        <div class="mt-6 flex flex-wrap gap-3">
          <button class="pos-button" [disabled]="saving()" (click)="save(false)">
            {{ t('common.save') }}
          </button>
          <button class="pos-secondary-button" [disabled]="saving()" (click)="save(true)">
            {{ t('units.save_back') }}
          </button>
          <a class="pos-secondary-button" routerLink="/settings/units">{{ t('common.cancel') }}</a>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .unit-form-page {
        display: grid;
        gap: 1rem;
      }

      .unit-form-body {
        display: grid;
        gap: 1rem;
      }

      .unit-form-toggle {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        border: 1px solid #e2e8f0;
        border-radius: 1rem;
        padding: 1rem;
        background: #fff;
      }

      .unit-form-toggle-title {
        display: block;
        font-weight: 700;
        color: #334155;
      }

      .unit-form-toggle-copy,
      .unit-form-help {
        margin-top: 0.2rem;
        font-size: 0.78rem;
        color: #94a3b8;
      }

      .unit-usage-card {
        border: 1px solid #dbeafe;
        border-radius: 1rem;
        padding: 1rem;
        background: #f8fbff;
      }

      .unit-usage-title {
        font-weight: 700;
        color: #1e3a8a;
      }

      .unit-usage-copy {
        margin-top: 0.3rem;
        font-size: 0.85rem;
        color: #475569;
      }
    `,
  ],
  styleUrls: ['./settings-shared.css'],
})
export class SettingsUnitFormPageComponent {
  private settings = inject(SettingsDataService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);

  readonly lang = this.i18n.lang;
  readonly isKhmer = computed(() => this.lang() === 'km');

  saving = signal(false);
  isEdit = signal(false);
  allUnits = signal<UnitSetting[]>([]);
  readonly familyOptions = computed(() => [
    { value: 'COUNT', label: this.i18n.t('units.family_count') },
    { value: 'WEIGHT', label: this.i18n.t('units.family_weight') },
    { value: 'VOLUME', label: this.i18n.t('units.family_volume') },
    { value: 'LENGTH', label: this.i18n.t('units.family_length') },
  ]);

  form: UnitFormValue = {
    code: '',
    name: '',
    nameEn: '',
    nameKm: '',
    symbol: '',
    baseUnitGroup: 'COUNT',
    baseUnitId: null,
    baseUnit: true,
    conversionFactor: 1,
    active: true,
  };

  readonly baseUnitOptions = computed(() =>
    this.allUnits().filter(
      unit =>
        unit.baseUnit && unit.baseUnitGroup === this.form.baseUnitGroup && unit.id !== this.form.id
    )
  );

  constructor() {
    this.loadUnits();
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit.set(true);
      this.settings.getUnit(id).subscribe({
        next: res => {
          this.form = { ...res, conversionFactor: Number(res.conversionFactor || 1) };
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to load unit'),
      });
    }
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  loadUnits() {
    this.settings.listUnits({ page: 0, size: 500 }).subscribe({
      next: res => this.allUnits.set(res.content || []),
    });
  }

  unitOptionLabel(unit: UnitSetting) {
    const primary = this.isKhmer()
      ? unit.nameKm || unit.nameEn || unit.code
      : unit.nameEn || unit.name || unit.nameKm || unit.code;
    const secondary = this.isKhmer() ? unit.nameEn || unit.code : unit.nameKm || unit.code;
    return `${unit.code} • ${primary} • ${secondary}`;
  }

  setBaseUnit(checked: boolean) {
    this.form.baseUnit = checked;
    if (checked) {
      this.form.baseUnitId = null;
      this.form.conversionFactor = 1;
    }
  }

  onFamilyChange() {
    if (this.form.baseUnit) {
      return;
    }
    const stillValid = this.baseUnitOptions().some(unit => unit.id === this.form.baseUnitId);
    if (!stillValid) {
      this.form.baseUnitId = null;
    }
  }

  save(backAfterSave: boolean) {
    if (this.saving()) return;
    if (
      !this.form.code.trim() ||
      !this.form.symbol.trim() ||
      !this.form.nameEn.trim() ||
      !this.form.nameKm.trim()
    ) {
      this.toast.error(this.t('units.validation_required'));
      return;
    }
    if (!this.form.baseUnit && !this.form.baseUnitId) {
      this.toast.error(this.t('units.validation_base_required'));
      return;
    }
    if (!this.form.baseUnit && Number(this.form.conversionFactor || 0) <= 0) {
      this.toast.error(this.t('units.validation_factor'));
      return;
    }

    const payload: UnitFormValue = {
      ...this.form,
      name: this.form.nameEn.trim(),
      code: this.form.code.trim().toUpperCase(),
      nameEn: this.form.nameEn.trim(),
      nameKm: this.form.nameKm.trim(),
      symbol: this.form.symbol.trim(),
      baseUnitGroup: this.form.baseUnitGroup,
      baseUnitId: this.form.baseUnit ? null : this.form.baseUnitId,
      baseUnit: !!this.form.baseUnit,
      conversionFactor: this.form.baseUnit ? 1 : Number(this.form.conversionFactor || 1),
    };

    this.saving.set(true);
    const isUpdate = !!this.form.id;
    const request = isUpdate
      ? this.settings.updateUnit(this.form.id!, payload)
      : this.settings.createUnit(payload);
    request.subscribe({
      next: res => {
        this.form = { ...res, conversionFactor: Number(res.conversionFactor || 1) };
        this.toast.success(isUpdate ? this.t('units.saved') : this.t('units.created'));
        if (backAfterSave) {
          this.router.navigate(['/settings/units']);
        }
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save unit'),
      complete: () => this.saving.set(false),
    });
  }
}
