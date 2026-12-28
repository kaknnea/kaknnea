import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from './settings-data.service';
import { UnitSetting } from './settings.models';

@Component({
  selector: 'app-settings-units-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <section class="units-page">
      <div class="units-header">
        <div>
          <div class="pos-label">
            <app-icon name="straighten" size="1rem" ariaHidden="true"></app-icon>
            {{ t('units.master_label') }}
          </div>
          <div class="units-title">{{ t('units.title') }}</div>
          <div class="units-subtitle">{{ t('units.subtitle') }}</div>
        </div>
        <a class="pos-button" routerLink="/settings/units/new">
          <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
          {{ t('units.new') }}
        </a>
      </div>

      <div class="units-table-card">
        <div class="units-filters">
          <input
            class="pos-input"
            [(ngModel)]="query"
            (keyup.enter)="reload()"
            [placeholder]="t('units.search')"
          />
          <select class="pos-input" [(ngModel)]="activeFilter" (change)="reload()">
            <option value="ALL">{{ t('units.status_all') }}</option>
            <option value="ACTIVE">{{ t('units.status_active') }}</option>
            <option value="INACTIVE">{{ t('units.status_inactive') }}</option>
          </select>
          <button class="pos-secondary-button" (click)="clearFilters()">
            {{ t('common.clear') }}
          </button>
        </div>

        <div class="units-table-wrap">
          <table class="units-table">
            <thead>
              <tr>
                <th>{{ t('units.code') }}</th>
                <th>{{ t('units.name') }}</th>
                <th>{{ t('units.symbol') }}</th>
                <th>{{ t('units.family') }}</th>
                <th>{{ t('units.base_unit') }}</th>
                <th>{{ t('units.factor') }}</th>
                <th>{{ t('units.usage') }}</th>
                <th>{{ t('units.status') }}</th>
                <th class="units-actions-head">{{ t('units.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (unit of units(); track unit) {
                <tr>
                  <td class="units-code">{{ unit.code }}</td>
                  <td>
                    <div class="units-name-primary">{{ unitPrimaryName(unit) }}</div>
                    <div class="units-name-secondary">{{ unitSecondaryName(unit) }}</div>
                  </td>
                  <td>{{ unit.symbol }}</td>
                  <td>
                    <span class="units-group-pill">{{ formatBaseGroup(unit.baseUnitGroup) }}</span>
                  </td>
                  <td>
                    <div class="units-base">
                      {{ unit.baseUnit ? t('units.base_self') : unit.baseUnitCode || '—' }}
                    </div>
                    @if (!unit.baseUnit) {
                      <div class="units-base-copy">{{ unitBaseName(unit) }}</div>
                    }
                  </td>
                  <td>
                    <div class="units-factor">{{ unit.conversionFactor | number: '1.0-6' }}</div>
                  </td>
                  <td>
                    <div class="units-usage">{{ unit.usageCount || 0 }}</div>
                    <div class="units-usage-copy">
                      {{ unit.productUsageCount || 0 }} {{ t('units.products') }} •
                      {{ unit.supplierCatalogUsageCount || 0 }} {{ t('units.suppliers') }}
                    </div>
                  </td>
                  <td>
                    <span
                      class="pos-pill"
                      [ngClass]="unit.active ? 'pos-pill-success' : 'pos-pill-muted'"
                    >
                      {{ unit.active ? t('units.status_active') : t('units.status_inactive') }}
                    </span>
                  </td>
                  <td>
                    <div class="units-actions">
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="edit(unit)"
                      >
                        {{ t('common.edit') }}
                      </button>
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                        (click)="toggleStatus(unit)"
                      >
                        {{ unit.active ? t('common.deactivate') : t('common.activate') }}
                      </button>
                    </div>
                  </td>
                </tr>
              }
              @if (!units().length) {
                <tr>
                  <td colspan="9" class="units-empty">{{ t('units.empty') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="units-footer">
          <div class="units-meta">
            {{ t('common.page') }} {{ page() + 1 }} {{ t('common.of') }} {{ totalPages() || 1 }} ·
            {{ totalElements() }} {{ t('units.items') }}
          </div>
          <div class="units-pagination">
            <button class="pos-secondary-button" (click)="previousPage()" [disabled]="page() === 0">
              {{ t('common.prev') }}
            </button>
            <button
              class="pos-secondary-button"
              (click)="nextPage()"
              [disabled]="page() + 1 >= totalPages()"
            >
              {{ t('common.next') }}
            </button>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .units-page {
        display: grid;
        gap: 1rem;
      }

      .units-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .units-title {
        margin-top: 0.35rem;
        font-size: 2rem;
        line-height: 1.05;
        letter-spacing: -0.04em;
        font-weight: 800;
        color: #10231d;
      }

      .units-subtitle {
        margin-top: 0.5rem;
        color: #64748b;
        max-width: 760px;
      }

      .units-table-card {
        border: 1px solid rgba(39, 105, 92, 0.12);
        border-radius: 1.5rem;
        background: linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.98) 0%,
          rgba(247, 251, 249, 0.98) 100%
        );
        box-shadow: 0 18px 45px rgba(17, 38, 31, 0.06);
        overflow: hidden;
      }

      .units-filters {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 180px auto;
        gap: 0.75rem;
        padding: 1.1rem 1.1rem 0;
      }

      .units-table-wrap {
        overflow-x: auto;
        margin-top: 1rem;
      }

      .units-table {
        width: 100%;
        min-width: 1180px;
        border-collapse: collapse;
        font-size: 0.92rem;
      }

      .units-table thead th {
        text-align: left;
        padding: 0.95rem 1.1rem;
        background: #f8fafc;
        border-top: 1px solid rgba(226, 232, 240, 0.9);
        border-bottom: 1px solid rgba(226, 232, 240, 0.9);
        color: #475569;
        font-weight: 700;
      }

      .units-table tbody td {
        padding: 1rem 1.1rem;
        border-bottom: 1px solid #eef2f7;
        color: #334155;
        vertical-align: middle;
      }

      .units-table tbody tr:last-child td {
        border-bottom: none;
      }

      .units-code {
        font-weight: 800;
        color: #0f172a;
        letter-spacing: 0.02em;
      }

      .units-name-primary,
      .units-base,
      .units-factor,
      .units-usage {
        font-weight: 700;
        color: #0f172a;
      }

      .units-name-secondary,
      .units-base-copy,
      .units-usage-copy {
        margin-top: 0.2rem;
        font-size: 0.78rem;
        color: #64748b;
      }

      .units-group-pill {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        background: #edf5f2;
        color: #1f6a57;
        padding: 0.3rem 0.65rem;
        font-size: 0.76rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .units-actions-head {
        text-align: right;
      }

      .units-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        flex-wrap: wrap;
      }

      .units-empty {
        text-align: center;
        color: #94a3b8 !important;
        padding: 2.5rem 1rem !important;
      }

      .units-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1rem 1.1rem 1.15rem;
        border-top: 1px solid rgba(226, 232, 240, 0.9);
        flex-wrap: wrap;
      }

      .units-meta {
        font-size: 0.78rem;
        color: #94a3b8;
      }

      .units-pagination {
        display: flex;
        gap: 0.5rem;
      }

      @media (max-width: 900px) {
        .units-filters {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class SettingsUnitsPageComponent {
  private settings = inject(SettingsDataService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private i18n = inject(I18nService);

  readonly lang = this.i18n.lang;
  readonly isKhmer = computed(() => this.lang() === 'km');

  query = '';
  activeFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';
  page = signal(0);
  size = 20;
  units = signal<UnitSetting[]>([]);
  totalPages = signal(0);
  totalElements = signal(0);

  constructor() {
    this.reload();
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  reload() {
    this.settings
      .listUnits({
        q: this.query,
        active: this.activeFilter === 'ALL' ? null : this.activeFilter === 'ACTIVE',
        page: this.page(),
        size: this.size,
      })
      .subscribe({
        next: res => {
          this.units.set(res.content || []);
          this.totalPages.set(res.totalPages || 0);
          this.totalElements.set(res.totalElements || 0);
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to load units'),
      });
  }

  clearFilters() {
    this.query = '';
    this.activeFilter = 'ALL';
    this.page.set(0);
    this.reload();
  }

  previousPage() {
    if (this.page() === 0) return;
    this.page.set(this.page() - 1);
    this.reload();
  }

  nextPage() {
    if (this.page() + 1 >= this.totalPages()) return;
    this.page.set(this.page() + 1);
    this.reload();
  }

  unitPrimaryName(unit: UnitSetting) {
    return this.isKhmer()
      ? unit.nameKm || unit.nameEn || unit.name || unit.code
      : unit.nameEn || unit.name || unit.nameKm || unit.code;
  }

  unitSecondaryName(unit: UnitSetting) {
    return this.isKhmer()
      ? `${unit.nameEn || unit.code} • ${unit.code}`
      : `${unit.nameKm || unit.code} • ${unit.code}`;
  }

  unitBaseName(unit: UnitSetting) {
    return this.isKhmer()
      ? unit.baseUnitNameKm || unit.baseUnitNameEn || unit.baseUnitName || '—'
      : unit.baseUnitNameEn || unit.baseUnitName || unit.baseUnitNameKm || '—';
  }

  formatBaseGroup(value: string) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    switch (normalized) {
      case 'COUNT':
        return this.t('units.family_count');
      case 'WEIGHT':
        return this.t('units.family_weight');
      case 'VOLUME':
        return this.t('units.family_volume');
      case 'LENGTH':
        return this.t('units.family_length');
      default:
        return normalized || this.t('units.family_other');
    }
  }

  edit(unit: UnitSetting) {
    this.router.navigate(['/settings/units', unit.id, 'edit']);
  }

  toggleStatus(unit: UnitSetting) {
    this.settings.updateUnitStatus(unit.id!, !unit.active).subscribe({
      next: () => {
        this.toast.success(unit.active ? this.t('units.deactivated') : this.t('units.activated'));
        this.reload();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to update unit status'),
    });
  }
}
