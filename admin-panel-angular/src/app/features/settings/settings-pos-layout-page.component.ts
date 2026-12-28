import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { ApiService } from '../../core/services/api.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Category } from '../../pos/models/product.model';
import { ProductService } from '../../pos/services/product.service';
import { SettingsDataService } from './settings-data.service';
import {
  OpenTicketSettings,
  PosCategoryPresentation,
  PosLayoutPresetId,
  PosOrderMode,
  PosOtherChargePreset,
  TerminalMenuProfile,
} from './settings.models';

@Component({
  selector: 'app-settings-pos-layout-page',
  imports: [FormsModule, IconComponent],
  template: `
    <section class="settings-domain-card pos-layout-page">
      <div class="settings-domain-card-header pos-layout-hero">
        <div>
          <div class="pos-label">
            <app-icon name="dashboard_customize" size="1rem" ariaHidden="true"></app-icon>
            Cashier workspace
          </div>
          <div class="pos-heading">POS Layout</div>
          <div class="pos-subtitle">
            Set the default selling flow, cashier buttons, category quick bar, and draft ticket
            behavior used on every terminal.
          </div>
        </div>
        <div class="pos-layout-save">
          <button
            class="pos-button pos-button-secondary"
            type="button"
            (click)="reload()"
            [disabled]="loading() || saving()"
          >
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            Reload
          </button>
          <button
            class="pos-button"
            type="button"
            [disabled]="saving() || !canSave()"
            (click)="save()"
          >
            <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
            {{ saving() ? 'Saving...' : 'Save layout' }}
          </button>
        </div>
      </div>

      <div class="settings-domain-card-body">
        @if (loading()) {
          <div class="pos-layout-loading">Loading POS layout...</div>
        }
        @if (!loading()) {
          <div class="pos-layout-workspace">
            <div class="pos-layout-main">
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Business flow</div>
                    <div class="settings-note">
                      Choose the closest store type, then adjust only what your cashier needs.
                    </div>
                  </div>
                  <button
                    class="pos-button pos-button-secondary"
                    type="button"
                    (click)="applyPreset(layout.preset)"
                  >
                    <app-icon name="auto_fix_high" size="1rem" ariaHidden="true"></app-icon>
                    Apply preset
                  </button>
                </div>
                <div class="pos-preset-grid">
                  <button
                    type="button"
                    class="pos-preset-card"
                    [class.pos-preset-active]="layout.preset === 'LOYVERSE_RETAIL'"
                    (click)="selectPreset('LOYVERSE_RETAIL')"
                  >
                    <strong>Retail</strong>
                    <span>Fast sale, barcode, take-away by default.</span>
                  </button>
                  <button
                    type="button"
                    class="pos-preset-card"
                    [class.pos-preset-active]="layout.preset === 'LOYVERSE_CAFE'"
                    (click)="selectPreset('LOYVERSE_CAFE')"
                  >
                    <strong>Cafe</strong>
                    <span>Dine-in and takeaway with held tickets.</span>
                  </button>
                  <button
                    type="button"
                    class="pos-preset-card"
                    [class.pos-preset-active]="layout.preset === 'LOYVERSE_RESTAURANT'"
                    (click)="selectPreset('LOYVERSE_RESTAURANT')"
                  >
                    <strong>Restaurant</strong>
                    <span>Tables, drafts, and service workflow.</span>
                  </button>
                  <button
                    type="button"
                    class="pos-preset-card"
                    [class.pos-preset-active]="layout.preset === 'HYBRID'"
                    (click)="selectPreset('HYBRID')"
                  >
                    <strong>Hybrid</strong>
                    <span>Retail counter plus food service options.</span>
                  </button>
                </div>
                <div class="pos-layout-fields">
                  <div>
                    <label class="pos-label">Default sale mode</label>
                    <select
                      class="pos-input"
                      [(ngModel)]="layout.defaultMode"
                      (ngModelChange)="enforceBusinessRules()"
                    >
                      <option value="DINE_IN">Dine in</option>
                      <option value="TAKEAWAY">Takeaway</option>
                      <option value="DELIVERY">Delivery</option>
                    </select>
                  </div>
                  <div>
                    <label class="pos-label">Opening section</label>
                    <select
                      class="pos-input"
                      [(ngModel)]="layout.defaultCashierSection"
                      (ngModelChange)="enforceBusinessRules()"
                    >
                      @for (section of enabledMenuSections(); track section) {
                        <option [value]="section.id">{{ section.label }}</option>
                      }
                    </select>
                  </div>
                </div>
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Cashier features</div>
                    <div class="settings-note">
                      Keep the sale screen focused. Enable only controls cashiers use daily.
                    </div>
                  </div>
                </div>
                <div class="pos-feature-grid">
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showBarcode" />
                    <span
                      ><strong>Barcode scan</strong
                      ><em>Show scan shortcut in sale screen.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showCustomerPanel" />
                    <span
                      ><strong>Customer controls</strong
                      ><em>Attach customer and view balance.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input
                      type="checkbox"
                      [(ngModel)]="layout.showHeldSales"
                      (ngModelChange)="setDraftEnabled(layout.showHeldSales)"
                    />
                    <span><strong>Draft sales</strong><em>Hold orders before payment.</em></span>
                  </label>
                  <label class="pos-feature-toggle">
                    <input
                      type="checkbox"
                      [(ngModel)]="layout.showTables"
                      (ngModelChange)="setTablesEnabled(layout.showTables)"
                    />
                    <span><strong>Tables</strong><em>Use dine-in table workflow.</em></span>
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showDeliveryOrders" />
                    <span
                      ><strong>Delivery shortcuts</strong
                      ><em>Quick access to delivery orders.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showReceivables" />
                    <span><strong>Receivables</strong><em>Show customer credit actions.</em></span>
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showMoreOptionsButton" />
                    <span
                      ><strong>More Options button</strong
                      ><em>Show the action menu in the toolbar.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showKeyboardShortcuts" />
                    <span
                      ><strong>Keyboard shortcut button</strong
                      ><em>Show the compact keyboard icon.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showPayButton" />
                    <span
                      ><strong>Pay button</strong
                      ><em>Show the main checkout button in the cart.</em></span
                    >
                  </label>
                  <div>
                    <label class="pos-label">More Options label</label>
                    <input
                      class="pos-input"
                      [(ngModel)]="layout.moreOptionsLabel"
                      placeholder="More Options"
                    />
                  </div>
                  <div>
                    <label class="pos-label">More Options icon</label>
                    <select class="pos-input" [(ngModel)]="layout.moreOptionsIcon">
                      @for (icon of toolbarIconOptions; track icon) {
                        <option [value]="icon">{{ icon }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="pos-label">Pay button label</label>
                    <input
                      class="pos-input"
                      [(ngModel)]="layout.payButtonLabel"
                      placeholder="Pay Now"
                    />
                  </div>
                  <div>
                    <label class="pos-label">Pay button icon</label>
                    <select class="pos-input" [(ngModel)]="layout.payButtonIcon">
                      @for (icon of payButtonIconOptions; track icon) {
                        <option [value]="icon">{{ icon }}</option>
                      }
                    </select>
                  </div>
                </div>
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Order modes</div>
                    <div class="settings-note">
                      Control the mode pills shown on the sale toolbar.
                    </div>
                  </div>
                </div>
                <div class="pos-order-list">
                  @for (mode of layout.orderModes; track mode; let i = $index) {
                    <div
                      class="pos-order-row pos-mode-row"
                      [class.pos-row-disabled]="!mode.enabled"
                    >
                      <div class="pos-order-handle">{{ i + 1 }}</div>
                      <app-icon
                        [name]="mode.icon || 'radio_button_checked'"
                        size="1.15rem"
                        ariaHidden="true"
                      ></app-icon>
                      <input
                        class="pos-input pos-inline-input"
                        [(ngModel)]="mode.label"
                        (blur)="normalizeLabels()"
                      />
                      <select class="pos-input pos-icon-select" [(ngModel)]="mode.icon">
                        @for (icon of orderModeIconOptions; track icon) {
                          <option [value]="icon">{{ icon }}</option>
                        }
                      </select>
                      <label class="pos-mini-toggle">
                        <input
                          type="checkbox"
                          [(ngModel)]="mode.enabled"
                          (ngModelChange)="onOrderModeEnabledChange(mode)"
                        />
                        <span>Enabled</span>
                      </label>
                      <div class="pos-row-actions">
                        <button
                          type="button"
                          [disabled]="i === 0"
                          (click)="moveOrderMode(i, -1)"
                          aria-label="Move mode up"
                        >
                          <app-icon
                            name="keyboard_arrow_up"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                        <button
                          type="button"
                          [disabled]="i === layout.orderModes.length - 1"
                          (click)="moveOrderMode(i, 1)"
                          aria-label="Move mode down"
                        >
                          <app-icon
                            name="keyboard_arrow_down"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Cashier navigation</div>
                    <div class="settings-note">
                      These are the top sections available in the POS workspace.
                    </div>
                  </div>
                </div>
                <div class="pos-order-list">
                  @for (section of layout.menuSections; track section; let i = $index) {
                    <div class="pos-order-row" [class.pos-row-disabled]="!section.enabled">
                      <div class="pos-order-handle">{{ i + 1 }}</div>
                      <app-icon
                        [name]="section.icon || 'apps'"
                        size="1.15rem"
                        ariaHidden="true"
                      ></app-icon>
                      <input
                        class="pos-input pos-inline-input"
                        [(ngModel)]="section.label"
                        (blur)="normalizeLabels()"
                      />
                      <select class="pos-input pos-icon-select" [(ngModel)]="section.icon">
                        @for (icon of sectionIconOptions; track icon) {
                          <option [value]="icon">{{ icon }}</option>
                        }
                      </select>
                      <label class="pos-mini-toggle">
                        <input
                          type="checkbox"
                          [(ngModel)]="section.enabled"
                          (ngModelChange)="onSectionEnabledChange(section)"
                        />
                        <span>Enabled</span>
                      </label>
                      <div class="pos-row-actions">
                        <button
                          type="button"
                          [disabled]="i === 0"
                          (click)="moveSection(i, -1)"
                          aria-label="Move section up"
                        >
                          <app-icon
                            name="keyboard_arrow_up"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                        <button
                          type="button"
                          [disabled]="i === layout.menuSections.length - 1"
                          (click)="moveSection(i, 1)"
                          aria-label="Move section down"
                        >
                          <app-icon
                            name="keyboard_arrow_down"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Quick actions</div>
                    <div class="settings-note">
                      Buttons shown above search. Put high-frequency actions first.
                    </div>
                  </div>
                </div>
                <div class="pos-order-list">
                  @for (action of layout.quickActions; track action; let i = $index) {
                    <div
                      class="pos-order-row pos-action-row"
                      [class.pos-row-disabled]="!action.enabled"
                    >
                      <div class="pos-order-handle">{{ i + 1 }}</div>
                      <app-icon
                        [name]="action.icon || 'bolt'"
                        size="1.15rem"
                        ariaHidden="true"
                      ></app-icon>
                      <input
                        class="pos-input pos-inline-input"
                        [(ngModel)]="action.label"
                        (blur)="normalizeLabels()"
                      />
                      <select class="pos-input pos-icon-select" [(ngModel)]="action.icon">
                        @for (icon of quickActionIconOptions; track icon) {
                          <option [value]="icon">{{ icon }}</option>
                        }
                      </select>
                      <label class="pos-mini-toggle"
                        ><input type="checkbox" [(ngModel)]="action.enabled" /><span
                          >Enabled</span
                        ></label
                      >
                      <label class="pos-mini-toggle"
                        ><input type="checkbox" [(ngModel)]="action.visibleInRestaurant" /><span
                          >Restaurant</span
                        ></label
                      >
                      <label class="pos-mini-toggle"
                        ><input type="checkbox" [(ngModel)]="action.visibleInRetail" /><span
                          >Retail</span
                        ></label
                      >
                      <div class="pos-row-actions">
                        <button
                          type="button"
                          [disabled]="i === 0"
                          (click)="moveQuickAction(i, -1)"
                          aria-label="Move action up"
                        >
                          <app-icon
                            name="keyboard_arrow_up"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                        <button
                          type="button"
                          [disabled]="i === layout.quickActions.length - 1"
                          (click)="moveQuickAction(i, 1)"
                          aria-label="Move action down"
                        >
                          <app-icon
                            name="keyboard_arrow_down"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Other charges</div>
                    <div class="settings-note">
                      Manage the charge panel and preset buttons shown beside the cart.
                    </div>
                  </div>
                </div>
                <div class="pos-feature-grid">
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.showOtherCharges" />
                    <span
                      ><strong>Other charges panel</strong
                      ><em>Show packaging, service, rush, and custom charges.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="layout.allowCustomOtherCharges" />
                    <span
                      ><strong>Custom charge entry</strong
                      ><em>Allow cashiers to add a manual label and amount.</em></span
                    >
                  </label>
                  <div>
                    <label class="pos-label">Panel title</label>
                    <input
                      class="pos-input"
                      [(ngModel)]="layout.otherChargesTitle"
                      placeholder="Other Charges"
                    />
                  </div>
                  <div>
                    <label class="pos-label">Panel icon</label>
                    <select class="pos-input" [(ngModel)]="layout.otherChargesIcon">
                      @for (icon of otherChargeIconOptions; track icon) {
                        <option [value]="icon">{{ icon }}</option>
                      }
                    </select>
                  </div>
                </div>
                <div class="pos-order-list pos-charge-preset-list">
                  @for (preset of layout.otherChargePresets; track preset; let i = $index) {
                    <div
                      class="pos-order-row pos-charge-row"
                      [class.pos-row-disabled]="!preset.enabled"
                    >
                      <div class="pos-order-handle">{{ i + 1 }}</div>
                      <app-icon
                        [name]="preset.icon || 'add_circle'"
                        size="1.15rem"
                        ariaHidden="true"
                      ></app-icon>
                      <input
                        class="pos-input pos-inline-input"
                        [(ngModel)]="preset.label"
                        (blur)="normalizeLabels()"
                      />
                      <input
                        class="pos-input pos-inline-input"
                        [(ngModel)]="preset.chargeLabel"
                        (blur)="normalizeLabels()"
                        placeholder="Receipt label"
                      />
                      <select class="pos-input pos-icon-select" [(ngModel)]="preset.icon">
                        @for (icon of otherChargeIconOptions; track icon) {
                          <option [value]="icon">{{ icon }}</option>
                        }
                      </select>
                      <select class="pos-input pos-small-select" [(ngModel)]="preset.amountType">
                        <option value="FIXED">Fixed</option>
                        <option value="PERCENT">Percent</option>
                      </select>
                      <input
                        class="pos-input pos-number-input"
                        type="number"
                        min="0"
                        step="0.01"
                        [(ngModel)]="preset.amount"
                        [disabled]="preset.amountType === 'PERCENT'"
                      />
                      <input
                        class="pos-input pos-number-input"
                        type="number"
                        min="0"
                        step="0.01"
                        [(ngModel)]="preset.percent"
                        [disabled]="preset.amountType === 'FIXED'"
                      />
                      <label class="pos-mini-toggle"
                        ><input type="checkbox" [(ngModel)]="preset.enabled" /><span
                          >Enabled</span
                        ></label
                      >
                      <label class="pos-mini-toggle"
                        ><input type="checkbox" [(ngModel)]="preset.visibleInRestaurant" /><span
                          >Restaurant</span
                        ></label
                      >
                      <label class="pos-mini-toggle"
                        ><input type="checkbox" [(ngModel)]="preset.visibleInRetail" /><span
                          >Retail</span
                        ></label
                      >
                      <div class="pos-row-actions">
                        <button
                          type="button"
                          [disabled]="i === 0"
                          (click)="moveOtherChargePreset(i, -1)"
                          aria-label="Move charge up"
                        >
                          <app-icon
                            name="keyboard_arrow_up"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                        <button
                          type="button"
                          [disabled]="i === layout.otherChargePresets.length - 1"
                          (click)="moveOtherChargePreset(i, 1)"
                          aria-label="Move charge down"
                        >
                          <app-icon
                            name="keyboard_arrow_down"
                            size="1rem"
                            ariaHidden="true"
                          ></app-icon>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Category quick bar</div>
                    <div class="settings-note">
                      Use favorites for the first categories a cashier should see.
                    </div>
                  </div>
                </div>
                @if (categoryPresentation().length === 0) {
                  <div class="pos-empty-state">
                    No categories found. Create product categories first, then return here.
                  </div>
                }
                @if (categoryPresentation().length > 0) {
                  <div class="pos-category-list">
                    @for (
                      presentation of categoryPresentation();
                      track presentation;
                      let i = $index
                    ) {
                      <div class="pos-category-row">
                        <div
                          class="pos-color-swatch"
                          [style.background]="presentation.color || '#dbe7e1'"
                        ></div>
                        <div class="pos-category-name">
                          {{ categoryName(presentation.categoryId) }}
                        </div>
                        <input
                          class="pos-input pos-color-input"
                          [(ngModel)]="presentation.color"
                          placeholder="#27695c"
                        />
                        <label class="pos-mini-toggle"
                          ><input type="checkbox" [(ngModel)]="presentation.favorite" /><span
                            >Favorite</span
                          ></label
                        >
                        <label class="pos-mini-toggle"
                          ><input
                            type="checkbox"
                            [(ngModel)]="presentation.visibleOnQuickBar"
                          /><span>Quick bar</span></label
                        >
                        <label class="pos-mini-toggle"
                          ><input
                            type="checkbox"
                            [(ngModel)]="presentation.visibleInRestaurant"
                          /><span>Restaurant</span></label
                        >
                        <label class="pos-mini-toggle"
                          ><input type="checkbox" [(ngModel)]="presentation.visibleInRetail" /><span
                            >Retail</span
                          ></label
                        >
                        <div class="pos-row-actions">
                          <button
                            type="button"
                            [disabled]="i === 0"
                            (click)="moveCategory(i, -1)"
                            aria-label="Move category up"
                          >
                            <app-icon
                              name="keyboard_arrow_up"
                              size="1rem"
                              ariaHidden="true"
                            ></app-icon>
                          </button>
                          <button
                            type="button"
                            [disabled]="i === categoryPresentation().length - 1"
                            (click)="moveCategory(i, 1)"
                            aria-label="Move category down"
                          >
                            <app-icon
                              name="keyboard_arrow_down"
                              size="1rem"
                              ariaHidden="true"
                            ></app-icon>
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                }
              </section>
              <section class="pos-layout-panel">
                <div class="pos-layout-panel-head">
                  <div>
                    <div class="pos-section-title">Draft ticket rules</div>
                    <div class="settings-note">
                      Controls table orders, saved carts, and handoff between staff.
                    </div>
                  </div>
                </div>
                @if (activeTicketWarning(); as warning) {
                  <div class="pos-active-warning">
                    <div>
                      <strong
                        >{{ warning.inProgressCount }} active ticket{{
                          warning.inProgressCount === 1 ? '' : 's'
                        }}
                        must be resolved before closing the shift.</strong
                      >
                      <span
                        >Complete payment, save as held, or void them in POS. Turning off draft
                        tickets only stops new active tickets.</span
                      >
                    </div>
                    <div class="pos-warning-actions">
                      <button
                        type="button"
                        class="pos-button pos-button-secondary"
                        (click)="openPosForTickets()"
                      >
                        <app-icon name="point_of_sale" size="1rem" ariaHidden="true"></app-icon>
                        Open POS
                      </button>
                      <button
                        type="button"
                        class="pos-button pos-button-secondary"
                        (click)="loadActiveTicketWarning()"
                        [disabled]="checkingTickets()"
                      >
                        <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
                        {{ checkingTickets() ? 'Checking...' : 'Recheck' }}
                      </button>
                    </div>
                  </div>
                }
                <div class="pos-feature-grid">
                  <label class="pos-feature-toggle">
                    <input
                      type="checkbox"
                      [(ngModel)]="openTickets.enableOpenTickets"
                      (ngModelChange)="setDraftEnabled(openTickets.enableOpenTickets)"
                    />
                    <span
                      ><strong>Enable draft sales</strong><em>Save a cart before payment.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input
                      type="checkbox"
                      [(ngModel)]="openTickets.enableTables"
                      (ngModelChange)="setTablesEnabled(openTickets.enableTables)"
                    />
                    <span
                      ><strong>Predefined tables</strong
                      ><em>Use table numbers for dine-in.</em></span
                    >
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="openTickets.enableSplitMerge" />
                    <span><strong>Split / merge</strong><em>Move items between tickets.</em></span>
                  </label>
                  <label class="pos-feature-toggle">
                    <input type="checkbox" [(ngModel)]="openTickets.enableTransfer" />
                    <span
                      ><strong>Transfer tickets</strong
                      ><em>Move service between staff or tables.</em></span
                    >
                  </label>
                  <div>
                    <label class="pos-label">Ticket prefix</label>
                    <input
                      class="pos-input"
                      maxlength="6"
                      [(ngModel)]="openTickets.predefinedTicketPrefix"
                      (blur)="normalizeTicketPrefix()"
                      placeholder="T"
                    />
                  </div>
                </div>
              </section>
            </div>
            <aside class="pos-preview-panel">
              <div class="pos-preview-card">
                <div class="pos-preview-title">Cashier preview</div>
                <div class="pos-preview-mode">
                  {{ presetLabel(layout.preset) }} · {{ modeLabel(layout.defaultMode) }}
                </div>
                <div class="pos-preview-nav">
                  @for (section of enabledMenuSections(); track section) {
                    <button
                      type="button"
                      [class.active]="section.id === layout.defaultCashierSection"
                    >
                      <app-icon [name]="section.icon" size="0.95rem" ariaHidden="true"></app-icon>
                      {{ section.label }}
                    </button>
                  }
                </div>
                <div class="pos-preview-actions">
                  @for (action of enabledQuickActions().slice(0, 6); track action) {
                    <span>
                      <app-icon [name]="action.icon" size="0.9rem" ariaHidden="true"></app-icon>
                      {{ action.label }}
                    </span>
                  }
                </div>
                <div class="pos-preview-categories">
                  @for (category of quickBarCategories().slice(0, 8); track category) {
                    <span [style.borderColor]="category.color || '#d8e3de'">
                      {{ categoryName(category.categoryId) }}
                    </span>
                  }
                </div>
              </div>
              <div class="pos-health-card">
                <div>
                  <strong>{{ enabledMenuSections().length }}</strong
                  ><span>Sections</span>
                </div>
                <div>
                  <strong>{{ enabledQuickActions().length }}</strong
                  ><span>Actions</span>
                </div>
                <div>
                  <strong>{{ quickBarCategories().length }}</strong
                  ><span>Quick categories</span>
                </div>
              </div>
              @if (!canSave()) {
                <div class="pos-warning">{{ validationMessage() }}</div>
              }
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css'],
  styles: [
    `
      .pos-layout-page {
        background: #fff;
      }
      .pos-layout-hero {
        align-items: center;
      }
      .pos-layout-save {
        display: flex;
        gap: 0.6rem;
        align-items: center;
        flex-wrap: wrap;
      }
      .pos-layout-loading {
        padding: 2rem;
        border: 1px solid #d8e5df;
        border-radius: 0.75rem;
        color: #60756d;
        background: #f7faf8;
      }
      .pos-layout-workspace {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 320px;
        gap: 1.25rem;
        align-items: start;
      }
      .pos-layout-main {
        display: grid;
        gap: 1rem;
        min-width: 0;
      }
      .pos-layout-panel,
      .pos-preview-card,
      .pos-health-card,
      .pos-warning {
        border: 1px solid #d7e2dd;
        border-radius: 0.8rem;
        background: #fff;
        box-shadow: 0 8px 22px rgba(15, 35, 28, 0.04);
      }
      .pos-layout-panel {
        padding: 1rem;
      }
      .pos-layout-panel-head {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
        margin-bottom: 0.9rem;
      }
      .pos-section-title {
        font-size: 1.05rem;
        font-weight: 900;
        color: #132a22;
      }
      .pos-preset-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.75rem;
      }
      .pos-preset-card {
        min-height: 6.2rem;
        padding: 0.9rem;
        border: 1px solid #d7e2dd;
        border-radius: 0.7rem;
        background: #fbfdfc;
        text-align: left;
        cursor: pointer;
      }
      .pos-preset-card strong {
        display: block;
        color: #132a22;
        font-size: 0.98rem;
      }
      .pos-preset-card span {
        display: block;
        margin-top: 0.35rem;
        color: #65766f;
        font-size: 0.82rem;
        line-height: 1.35;
      }
      .pos-preset-active {
        border-color: #17845f;
        background: #edf8f2;
        box-shadow: inset 0 0 0 1px #17845f;
      }
      .pos-layout-fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
        margin-top: 1rem;
      }
      .pos-feature-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.7rem;
      }
      .pos-feature-toggle {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0.7rem;
        align-items: flex-start;
        padding: 0.85rem;
        border: 1px solid #dbe5e0;
        border-radius: 0.7rem;
        background: #fbfdfc;
        cursor: pointer;
      }
      .pos-feature-toggle input,
      .pos-mini-toggle input {
        accent-color: #17845f;
      }
      .pos-feature-toggle strong {
        display: block;
        color: #1f2937;
        font-size: 0.92rem;
      }
      .pos-feature-toggle em {
        display: block;
        margin-top: 0.15rem;
        color: #64756f;
        font-size: 0.78rem;
        font-style: normal;
        line-height: 1.35;
      }
      .pos-order-list,
      .pos-category-list {
        display: grid;
        gap: 0.55rem;
      }
      .pos-order-row,
      .pos-category-row {
        display: grid;
        grid-template-columns: 2rem 1.9rem minmax(130px, 1fr) minmax(130px, 0.7fr) auto auto;
        gap: 0.55rem;
        align-items: center;
        padding: 0.65rem;
        border: 1px solid #dbe5e0;
        border-radius: 0.65rem;
        background: #fff;
      }
      .pos-action-row {
        grid-template-columns: 2rem 1.9rem minmax(130px, 1fr) minmax(
            130px,
            0.7fr
          ) auto auto auto auto;
      }
      .pos-mode-row {
        grid-template-columns: 2rem 1.9rem minmax(130px, 1fr) minmax(130px, 0.7fr) auto auto;
      }
      .pos-charge-preset-list {
        margin-top: 0.9rem;
      }
      .pos-charge-row {
        grid-template-columns: 2rem 1.9rem minmax(95px, 0.8fr) minmax(125px, 1fr) minmax(
            115px,
            0.7fr
          ) minmax(86px, 0.45fr) minmax(72px, 0.4fr) minmax(72px, 0.4fr) auto auto auto auto;
      }
      .pos-small-select,
      .pos-number-input {
        min-width: 0;
      }
      .pos-category-row {
        grid-template-columns: 1.6rem minmax(130px, 1fr) 8rem auto auto auto auto auto;
      }
      .pos-order-handle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.7rem;
        height: 1.7rem;
        border-radius: 999px;
        background: #edf4f1;
        color: #376354;
        font-weight: 900;
        font-size: 0.78rem;
      }
      .pos-row-disabled {
        opacity: 0.58;
      }
      .pos-inline-input,
      .pos-icon-select,
      .pos-color-input {
        min-height: 2.35rem;
      }
      .pos-mini-toggle {
        display: inline-flex;
        gap: 0.35rem;
        align-items: center;
        white-space: nowrap;
        color: #374151;
        font-weight: 700;
        font-size: 0.78rem;
      }
      .pos-row-actions {
        display: inline-flex;
        gap: 0.25rem;
      }
      .pos-row-actions button {
        width: 2rem;
        height: 2rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid #d2ded8;
        border-radius: 0.45rem;
        background: #fff;
        color: #286553;
        cursor: pointer;
      }
      .pos-row-actions button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .pos-color-swatch {
        width: 1.2rem;
        height: 1.2rem;
        border-radius: 999px;
        border: 1px solid #cbd8d2;
      }
      .pos-category-name {
        font-weight: 800;
        color: #1f2937;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pos-empty-state {
        padding: 1rem;
        border: 1px dashed #cbd8d2;
        border-radius: 0.65rem;
        color: #64756f;
        background: #fbfdfc;
      }
      .pos-preview-panel {
        position: sticky;
        top: 1rem;
        display: grid;
        gap: 0.8rem;
      }
      .pos-preview-card {
        padding: 1rem;
        background: linear-gradient(180deg, #ffffff 0%, #f8fbf9 100%);
      }
      .pos-preview-title {
        font-size: 1rem;
        font-weight: 900;
        color: #132a22;
      }
      .pos-preview-mode {
        margin-top: 0.25rem;
        color: #60756d;
        font-size: 0.82rem;
        font-weight: 700;
      }
      .pos-preview-nav {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-top: 1rem;
      }
      .pos-preview-nav button {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        min-height: 2rem;
        border: 1px solid #d7e2dd;
        border-radius: 999px;
        background: #fff;
        padding: 0.3rem 0.65rem;
        color: #315c50;
        font-weight: 800;
        font-size: 0.78rem;
      }
      .pos-preview-nav button.active {
        background: #163f34;
        color: #fff;
        border-color: #163f34;
      }
      .pos-preview-actions,
      .pos-preview-categories {
        display: grid;
        gap: 0.45rem;
        margin-top: 1rem;
      }
      .pos-preview-actions span,
      .pos-preview-categories span {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        min-height: 2.25rem;
        border: 1px solid #d8e3de;
        border-radius: 0.55rem;
        padding: 0.35rem 0.55rem;
        background: #fff;
        font-weight: 800;
        color: #213a32;
        font-size: 0.8rem;
      }
      .pos-preview-categories {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .pos-preview-categories span {
        border-left-width: 4px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pos-health-card {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding: 0.85rem;
        gap: 0.5rem;
        text-align: center;
      }
      .pos-health-card strong {
        display: block;
        color: #132a22;
        font-size: 1.25rem;
      }
      .pos-health-card span {
        color: #6b7d76;
        font-weight: 800;
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .pos-active-warning {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 0.9rem;
        padding: 0.85rem;
        border: 1px solid #f1c46c;
        border-radius: 0.7rem;
        background: #fffbeb;
        color: #713f12;
      }
      .pos-active-warning strong,
      .pos-active-warning span {
        display: block;
      }
      .pos-active-warning span {
        margin-top: 0.25rem;
        font-size: 0.82rem;
        font-weight: 700;
        color: #854d0e;
      }
      .pos-warning-actions {
        display: flex;
        gap: 0.45rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .pos-warning {
        padding: 0.85rem;
        color: #92400e;
        background: #fff7ed;
        border-color: #fed7aa;
        font-weight: 800;
        font-size: 0.85rem;
      }
      @media (max-width: 1180px) {
        .pos-layout-workspace {
          grid-template-columns: 1fr;
        }
        .pos-preview-panel {
          position: static;
        }
        .pos-preset-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 760px) {
        .pos-layout-hero,
        .pos-layout-panel-head {
          display: grid;
        }
        .pos-layout-fields,
        .pos-feature-grid,
        .pos-preset-grid {
          grid-template-columns: 1fr;
        }
        .pos-order-row,
        .pos-action-row,
        .pos-category-row {
          grid-template-columns: 1fr;
        }
        .pos-row-actions {
          justify-content: flex-start;
        }
        .pos-preview-categories {
          grid-template-columns: 1fr;
        }
        .pos-active-warning {
          align-items: stretch;
          flex-direction: column;
        }
        .pos-warning-actions {
          justify-content: flex-start;
        }
      }
    `,
  ],
})
export class SettingsPosLayoutPageComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private settings = inject(SettingsDataService);
  private products = inject(ProductService);
  private toast = inject(ToastService);

  loading = signal(true);
  saving = signal(false);
  checkingTickets = signal(false);
  activeTicketWarning = signal<any | null>(null);
  categories = signal<Category[]>([]);
  categoryPresentation = signal<PosCategoryPresentation[]>([]);
  private posLayoutLoaded = false;
  private ticketsLoaded = false;
  private categoriesSynced = false;
  readonly sectionIconOptions = [
    'point_of_sale',
    'receipt_long',
    'people',
    'event_seat',
    'payments',
    'more_horiz',
  ];
  readonly quickActionIconOptions = [
    'schedule',
    'receipt_long',
    'sell',
    'person',
    'sticky_note_2',
    'delete_sweep',
    'payments',
    'qr_code_scanner',
    'local_shipping',
    'undo',
    'credit_card',
    'keyboard',
  ];
  readonly orderModeIconOptions = [
    'restaurant',
    'shopping_bag',
    'local_shipping',
    'table_restaurant',
    'takeout_dining',
    'moped',
  ];
  readonly toolbarIconOptions = ['more_vert', 'more_horiz', 'apps', 'menu', 'bolt'];
  readonly payButtonIconOptions = [
    'credit_card',
    'payments',
    'point_of_sale',
    'shopping_cart_checkout',
    'paid',
  ];
  readonly otherChargeIconOptions = [
    'add_circle',
    'inventory_2',
    'room_service',
    'bolt',
    'receipt_long',
    'payments',
    'local_shipping',
    'redeem',
  ];
  layout: TerminalMenuProfile = this.buildDefaultLayout();
  openTickets: OpenTicketSettings = {
    enableOpenTickets: true,
    enableTables: true,
    enableSplitMerge: true,
    enableTransfer: true,
    predefinedTicketPrefix: 'T',
  };

  constructor() {
    this.products.loadCategories();
    effect(
      () => {
        const categories = this.products.categories();
        this.categories.set(categories);
        if (categories.length && !this.categoriesSynced) {
          this.syncCategoryPresentation(categories);
          this.categoriesSynced = true;
        }
      },
      { allowSignalWrites: true }
    );

    this.loadSettings();
    this.loadActiveTicketWarning();
  }

  reload() {
    this.posLayoutLoaded = false;
    this.ticketsLoaded = false;
    this.categoriesSynced = false;
    this.loading.set(true);
    this.loadSettings();
    this.products.loadCategories();
    this.loadActiveTicketWarning();
  }

  loadActiveTicketWarning() {
    if (this.checkingTickets()) return;
    this.checkingTickets.set(true);
    const queryShiftId = Number(this.route.snapshot.queryParamMap.get('shiftId'));
    if (Number.isFinite(queryShiftId) && queryShiftId > 0) {
      this.loadTicketWarningForShift(queryShiftId);
      return;
    }
    this.api.get<any>('/api/shifts/current').subscribe({
      next: shift => {
        if (!shift?.id) {
          this.activeTicketWarning.set(null);
          this.checkingTickets.set(false);
          return;
        }
        this.loadTicketWarningForShift(shift.id);
      },
      error: () => {
        this.activeTicketWarning.set(null);
        this.checkingTickets.set(false);
      },
    });
  }

  private loadTicketWarningForShift(shiftId: number) {
    this.api.get<any>(`/api/shifts/${shiftId}/close-precheck`).subscribe({
      next: precheck => {
        this.activeTicketWarning.set(Number(precheck?.inProgressCount || 0) > 0 ? precheck : null);
        this.checkingTickets.set(false);
      },
      error: () => {
        this.activeTicketWarning.set(null);
        this.checkingTickets.set(false);
      },
    });
  }

  openPosForTickets() {
    const firstTicket = this.activeTicketWarning()?.inProgressTickets?.[0];
    this.router.navigate(['/pos'], {
      queryParams: firstTicket?.saleId ? { saleId: firstTicket.saleId } : undefined,
    });
  }

  private loadSettings() {
    this.settings.getPosLayout().subscribe({
      next: layout => {
        this.layout = this.buildDefaultLayout(layout);
        this.posLayoutLoaded = true;
        this.syncCategoryPresentation(this.products.categories());
        this.categoriesSynced = true;
        this.enforceBusinessRules();
        this.updateLoadingState();
      },
      error: () => {
        this.toast.error('Failed to load POS layout');
        this.posLayoutLoaded = true;
        this.updateLoadingState();
      },
    });

    this.settings.getOpenTicketSettings().subscribe({
      next: settings => {
        this.openTickets = settings;
        this.ticketsLoaded = true;
        this.reconcileLayoutAndTicketRules();
        this.updateLoadingState();
      },
      error: () => {
        this.toast.error('Failed to load open ticket settings');
        this.ticketsLoaded = true;
        this.updateLoadingState();
      },
    });
  }

  private updateLoadingState() {
    this.reconcileLayoutAndTicketRules();
    this.loading.set(!(this.posLayoutLoaded && this.ticketsLoaded));
  }

  moveSection(index: number, delta: number) {
    this.layout.menuSections = this.reorder(this.layout.menuSections, index, delta);
  }

  moveQuickAction(index: number, delta: number) {
    this.layout.quickActions = this.reorder(this.layout.quickActions, index, delta);
  }

  moveOrderMode(index: number, delta: number) {
    this.layout.orderModes = this.reorder(this.layout.orderModes || [], index, delta);
  }

  moveOtherChargePreset(index: number, delta: number) {
    this.layout.otherChargePresets = this.reorder(
      this.layout.otherChargePresets || [],
      index,
      delta
    );
  }

  moveCategory(index: number, delta: number) {
    this.categoryPresentation.set(
      this.reorder(this.categoryPresentation(), index, delta, 'displayOrder')
    );
  }

  applyPreset(preset: PosLayoutPresetId) {
    const next = this.buildDefaultLayout({ preset });
    this.layout = {
      ...next,
      categoryPresentation: this.categoryPresentation(),
    };
    this.setDraftEnabled(this.layout.showHeldSales);
    this.setTablesEnabled(this.layout.showTables);
    this.enforceBusinessRules();
  }

  selectPreset(preset: PosLayoutPresetId) {
    this.layout.preset = preset;
    this.applyPreset(preset);
  }

  categoryName(categoryId: number): string {
    const category = this.categories().find(item => item.id === categoryId);
    return category?.nameKm || category?.nameEn || `Category #${categoryId}`;
  }

  save() {
    if (this.saving()) return;
    this.normalizeBeforeSave();
    if (!this.canSave()) {
      this.toast.error(this.validationMessage());
      return;
    }
    this.saving.set(true);
    const payload: TerminalMenuProfile = {
      ...this.layout,
      categoryPresentation: this.categoryPresentation(),
    };
    forkJoin({
      layout: this.settings.savePosLayout(payload),
      tickets: this.settings.saveOpenTicketSettings(this.openTickets),
    }).subscribe({
      next: ({ layout, tickets }) => {
        this.layout = this.buildDefaultLayout(layout);
        this.openTickets = tickets;
        this.categoryPresentation.set(layout.categoryPresentation);
        this.toast.success('POS layout saved and applied');
      },
      error: () => this.toast.error('Failed to save POS layout'),
      complete: () => this.saving.set(false),
    });
  }

  onSectionEnabledChange(section: TerminalMenuProfile['menuSections'][number]) {
    if (!section.enabled && section.id === this.layout.defaultCashierSection) {
      this.layout.defaultCashierSection = (this.enabledMenuSections()[0]?.id ||
        'sale') as TerminalMenuProfile['defaultCashierSection'];
    }
    this.enforceBusinessRules();
  }

  onOrderModeEnabledChange(mode: PosOrderMode) {
    if (mode.id === 'DINE_IN' && !mode.enabled) {
      this.setTablesEnabled(false);
    }
    if (mode.id === this.layout.defaultMode && !mode.enabled) {
      this.layout.defaultMode = this.enabledOrderModes()[0]?.id || 'TAKEAWAY';
    }
    this.enforceBusinessRules();
  }

  setDraftEnabled(enabled: boolean) {
    this.layout.showHeldSales = enabled;
    this.openTickets.enableOpenTickets = enabled;
    if (!enabled) {
      this.openTickets.enableSplitMerge = false;
      this.openTickets.enableTransfer = false;
      if (this.layout.defaultCashierSection === 'orders') {
        this.layout.defaultCashierSection = 'sale';
      }
    }
  }

  setTablesEnabled(enabled: boolean) {
    this.layout.showTables = enabled;
    this.openTickets.enableTables = enabled;
    if (enabled) {
      this.setDraftEnabled(true);
    } else if (this.layout.defaultCashierSection === 'tables') {
      this.layout.defaultCashierSection = 'sale';
    }
  }

  enforceBusinessRules() {
    if (!this.enabledOrderModes().some(mode => mode.id === this.layout.defaultMode)) {
      this.layout.defaultMode = this.enabledOrderModes()[0]?.id || 'TAKEAWAY';
    }
    if (this.layout.defaultMode === 'DINE_IN') {
      this.layout.showTables = true;
      this.openTickets.enableTables = true;
      this.openTickets.enableOpenTickets = true;
      this.layout.showHeldSales = true;
    }
    const defaultSection = this.layout.menuSections.find(
      section => section.id === this.layout.defaultCashierSection
    );
    if (!defaultSection?.enabled) {
      this.layout.defaultCashierSection = (this.enabledMenuSections()[0]?.id ||
        'sale') as TerminalMenuProfile['defaultCashierSection'];
    }
  }

  enabledMenuSections() {
    return [...this.layout.menuSections]
      .filter(section => section.enabled)
      .sort((a, b) => a.order - b.order);
  }

  enabledOrderModes() {
    return [...(this.layout.orderModes || [])]
      .filter(mode => mode.enabled)
      .sort((a, b) => a.order - b.order);
  }

  enabledQuickActions() {
    const restaurant = this.layout.defaultMode === 'DINE_IN';
    return [...this.layout.quickActions]
      .filter(
        action =>
          action.enabled && (restaurant ? action.visibleInRestaurant : action.visibleInRetail)
      )
      .sort((a, b) => a.order - b.order);
  }

  quickBarCategories() {
    const restaurant = this.layout.defaultMode === 'DINE_IN';
    return this.categoryPresentation()
      .filter(item => item.visibleOnQuickBar || item.favorite)
      .filter(item => (restaurant ? item.visibleInRestaurant : item.visibleInRetail))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.displayOrder - b.displayOrder);
  }

  canSave(): boolean {
    return (
      this.enabledMenuSections().length > 0 &&
      this.enabledOrderModes().length > 0 &&
      this.enabledQuickActions().length > 0 &&
      Boolean(this.layout.defaultCashierSection) &&
      Boolean(this.openTickets.predefinedTicketPrefix?.trim())
    );
  }

  validationMessage(): string {
    if (!this.enabledMenuSections().length) return 'Enable at least one cashier section.';
    if (!this.enabledOrderModes().length) return 'Enable at least one order mode.';
    if (!this.enabledQuickActions().length)
      return 'Enable at least one quick action for the selected cashier mode.';
    if (!this.layout.defaultCashierSection) return 'Choose an opening cashier section.';
    if (!this.openTickets.predefinedTicketPrefix?.trim()) return 'Ticket prefix is required.';
    return '';
  }

  presetLabel(preset: PosLayoutPresetId): string {
    return {
      LOYVERSE_RETAIL: 'Retail',
      LOYVERSE_CAFE: 'Cafe',
      LOYVERSE_RESTAURANT: 'Restaurant',
      HYBRID: 'Hybrid',
    }[preset];
  }

  modeLabel(mode: TerminalMenuProfile['defaultMode']): string {
    return {
      DINE_IN: 'Dine in',
      TAKEAWAY: 'Takeaway',
      DELIVERY: 'Delivery',
    }[mode];
  }

  normalizeLabels() {
    this.layout.menuSections = this.layout.menuSections.map(section => ({
      ...section,
      label: section.label.trim() || this.defaultSectionLabel(section.id),
    }));
    this.layout.quickActions = this.layout.quickActions.map(action => ({
      ...action,
      label: action.label.trim() || this.defaultActionLabel(action.id),
    }));
    this.layout.orderModes = (this.layout.orderModes || []).map(mode => ({
      ...mode,
      label: mode.label.trim() || this.defaultOrderModeLabel(mode.id),
    }));
    this.layout.otherChargePresets = (this.layout.otherChargePresets || []).map(preset => ({
      ...preset,
      label: preset.label.trim() || this.defaultOtherChargePresetLabel(preset.id),
      chargeLabel:
        preset.chargeLabel.trim() ||
        preset.label.trim() ||
        this.defaultOtherChargePresetLabel(preset.id),
    }));
    this.layout.moreOptionsLabel = (this.layout.moreOptionsLabel || '').trim() || 'More Options';
    this.layout.payButtonLabel = (this.layout.payButtonLabel || '').trim() || 'Pay Now';
    this.layout.otherChargesTitle = (this.layout.otherChargesTitle || '').trim() || 'Other Charges';
  }

  normalizeTicketPrefix() {
    this.openTickets.predefinedTicketPrefix =
      (this.openTickets.predefinedTicketPrefix || 'T').trim().toUpperCase().slice(0, 6) || 'T';
  }

  private normalizeBeforeSave() {
    this.normalizeLabels();
    this.normalizeTicketPrefix();
    this.reconcileLayoutAndTicketRules();
    this.enforceBusinessRules();
    this.layout.enabledCashierSections = this.enabledMenuSections().map(section => section.id);
    this.layout.menuSections = this.reindex(this.layout.menuSections, 'order');
    this.layout.quickActions = this.reindex(this.layout.quickActions, 'order');
    this.layout.orderModes = this.reindex(this.layout.orderModes || [], 'order');
    this.layout.otherChargePresets = this.reindex(
      (this.layout.otherChargePresets || []).map(preset => ({
        ...preset,
        amount: Math.max(0, Number(preset.amount || 0)),
        percent: Math.max(0, Number(preset.percent || 0)),
        amountType: preset.amountType === 'PERCENT' ? 'PERCENT' : 'FIXED',
      })),
      'order'
    );
    this.categoryPresentation.set(
      this.reindex(
        this.categoryPresentation().map(item => ({
          ...item,
          color: this.normalizeColor(item.color, '#27695c'),
        })),
        'displayOrder'
      )
    );
    this.layout.categoryPresentation = this.categoryPresentation();
  }

  private reconcileLayoutAndTicketRules() {
    if (!this.posLayoutLoaded || !this.ticketsLoaded) return;
    if (this.layout.defaultMode === 'DINE_IN') {
      this.layout.showTables = true;
      this.layout.showHeldSales = true;
      this.openTickets.enableTables = true;
      this.openTickets.enableOpenTickets = true;
      return;
    }
    const draftsEnabled =
      this.layout.showHeldSales !== false && this.openTickets.enableOpenTickets !== false;
    const tablesEnabled =
      this.layout.showTables !== false && this.openTickets.enableTables !== false;
    this.layout.showHeldSales = draftsEnabled;
    this.openTickets.enableOpenTickets = draftsEnabled;
    this.layout.showTables = tablesEnabled;
    this.openTickets.enableTables = tablesEnabled;
    this.layout.quickActions = this.layout.quickActions.map(action =>
      action.id === 'hold' ? { ...action, enabled: draftsEnabled && action.enabled } : action
    );
    this.layout.menuSections = this.layout.menuSections.map(section =>
      section.id === 'tables' ? { ...section, enabled: tablesEnabled && section.enabled } : section
    );
  }

  private syncCategoryPresentation(categories: Category[]) {
    const byId = new Map(this.categoryPresentation().map(item => [item.categoryId, item]));
    const next = categories.map(
      (category, index) =>
        byId.get(category.id) ||
        ({
          categoryId: category.id,
          displayOrder: (index + 1) * 10,
          favorite: false,
          visibleInRestaurant: true,
          visibleInRetail: true,
          visibleOnQuickBar: false,
          predefinedTicketEligible: true,
          color: '',
          image: '',
          modifierPriority: (index + 1) * 10,
        } as PosCategoryPresentation)
    );
    const normalized = next
      .map(item => ({
        ...item,
        color: this.normalizeColor(item.color, '#27695c'),
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder);
    this.categoryPresentation.set(normalized);
    this.layout.categoryPresentation = normalized;
  }

  private defaultSectionLabel(id: string): string {
    return (
      this.buildDefaultLayout().menuSections.find(section => section.id === id)?.label || 'Section'
    );
  }

  private defaultActionLabel(id: string): string {
    return (
      this.buildDefaultLayout().quickActions.find(action => action.id === id)?.label || 'Action'
    );
  }

  private defaultOrderModeLabel(id: PosOrderMode['id']): string {
    return this.buildDefaultLayout().orderModes?.find(mode => mode.id === id)?.label || 'Mode';
  }

  private defaultOtherChargePresetLabel(id: string): string {
    return (
      this.buildDefaultLayout().otherChargePresets?.find(preset => preset.id === id)?.label ||
      'Charge'
    );
  }

  private reindex<T extends { order?: number; displayOrder?: number }>(
    items: T[],
    orderKey: 'order' | 'displayOrder'
  ): T[] {
    return [...items].map((item, itemIndex) => ({
      ...item,
      [orderKey]: (itemIndex + 1) * 10,
    }));
  }

  private buildDefaultLayout(partial?: Partial<TerminalMenuProfile>): TerminalMenuProfile {
    const preset = partial?.preset || 'LOYVERSE_RESTAURANT';
    const restaurant = preset !== 'LOYVERSE_RETAIL';
    const defaults: TerminalMenuProfile = {
      preset,
      defaultMode: restaurant ? 'DINE_IN' : 'TAKEAWAY',
      defaultCashierSection: 'sale',
      enabledCashierSections: ['sale', 'orders', 'customers', 'tables'],
      showBarcode: true,
      showCustomerPanel: true,
      showHeldSales: true,
      showTables: restaurant,
      showDeliveryOrders: true,
      showReceivables: true,
      showProductionInAdmin: true,
      showMoreOptionsButton: true,
      moreOptionsLabel: 'More Options',
      moreOptionsIcon: 'more_vert',
      showKeyboardShortcuts: true,
      showPayButton: true,
      payButtonLabel: 'Pay Now',
      payButtonIcon: 'credit_card',
      orderModes: [
        { id: 'DINE_IN', label: 'Dining In', icon: 'restaurant', enabled: restaurant, order: 10 },
        { id: 'TAKEAWAY', label: 'Takeaway', icon: 'shopping_bag', enabled: true, order: 20 },
        { id: 'DELIVERY', label: 'Delivery', icon: 'local_shipping', enabled: true, order: 30 },
      ],
      showOtherCharges: true,
      otherChargesTitle: 'Other Charges',
      otherChargesIcon: 'add_circle',
      allowCustomOtherCharges: true,
      otherChargePresets: [
        {
          id: 'packaging',
          label: 'Pack',
          chargeLabel: 'Packaging',
          icon: 'inventory_2',
          enabled: true,
          order: 10,
          amountType: 'FIXED',
          amount: 1000,
          percent: 0,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'service_10',
          label: 'Service 10%',
          chargeLabel: 'Service Charge',
          icon: 'room_service',
          enabled: true,
          order: 20,
          amountType: 'PERCENT',
          amount: 0,
          percent: 10,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'rush',
          label: 'Rush',
          chargeLabel: 'Rush Fee',
          icon: 'bolt',
          enabled: true,
          order: 30,
          amountType: 'FIXED',
          amount: 2000,
          percent: 0,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
      ],
      menuSections: [
        {
          id: 'sale',
          label: 'Sale',
          icon: 'point_of_sale',
          enabled: true,
          order: 10,
          groupKey: 'cashier',
        },
        {
          id: 'orders',
          label: 'Sales Activity',
          icon: 'receipt_long',
          enabled: true,
          order: 20,
          groupKey: 'cashier',
        },
        {
          id: 'customers',
          label: 'Customers',
          icon: 'people',
          enabled: false,
          order: 30,
          groupKey: 'cashier',
        },
        {
          id: 'tables',
          label: 'Tables',
          icon: 'event_seat',
          enabled: false,
          order: 40,
          groupKey: 'cashier',
        },
      ],
      quickActions: [
        {
          id: 'hold',
          label: 'Save Draft',
          icon: 'schedule',
          enabled: true,
          order: 10,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'orders',
          label: 'Sales Activity',
          icon: 'receipt_long',
          enabled: true,
          order: 20,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'discount',
          label: 'Discount',
          icon: 'sell',
          enabled: true,
          order: 30,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'customer',
          label: 'Customer',
          icon: 'person',
          enabled: true,
          order: 40,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'note',
          label: 'Note',
          icon: 'sticky_note_2',
          enabled: true,
          order: 50,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'clear',
          label: 'Clear',
          icon: 'delete_sweep',
          enabled: true,
          order: 60,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'charge',
          label: 'Charge',
          icon: 'payments',
          enabled: true,
          order: 70,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'bill',
          label: 'Print Bill',
          icon: 'receipt_long',
          enabled: true,
          order: 80,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'refund',
          label: 'Refund Sale',
          icon: 'undo',
          enabled: true,
          order: 90,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'credit',
          label: 'Credit Sale',
          icon: 'credit_card',
          enabled: true,
          order: 100,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
        {
          id: 'shortcuts',
          label: 'Keyboard Shortcuts',
          icon: 'keyboard',
          enabled: true,
          order: 110,
          visibleInRestaurant: true,
          visibleInRetail: true,
        },
      ],
      categoryPresentation: partial?.categoryPresentation || [],
    };
    const merged: TerminalMenuProfile = {
      ...defaults,
      ...(partial || {}),
      preset,
      defaultMode: (partial?.defaultMode ||
        defaults.defaultMode) as TerminalMenuProfile['defaultMode'],
      defaultCashierSection: (partial?.defaultCashierSection ||
        defaults.defaultCashierSection) as TerminalMenuProfile['defaultCashierSection'],
      enabledCashierSections: partial?.enabledCashierSections || defaults.enabledCashierSections,
      showBarcode: partial?.showBarcode ?? defaults.showBarcode,
      showCustomerPanel: partial?.showCustomerPanel ?? defaults.showCustomerPanel,
      showHeldSales: partial?.showHeldSales ?? defaults.showHeldSales,
      showTables: partial?.showTables ?? defaults.showTables,
      showDeliveryOrders: partial?.showDeliveryOrders ?? defaults.showDeliveryOrders,
      showReceivables: partial?.showReceivables ?? defaults.showReceivables,
      showProductionInAdmin: partial?.showProductionInAdmin ?? defaults.showProductionInAdmin,
      showMoreOptionsButton: partial?.showMoreOptionsButton ?? defaults.showMoreOptionsButton,
      moreOptionsLabel: partial?.moreOptionsLabel || defaults.moreOptionsLabel,
      moreOptionsIcon: partial?.moreOptionsIcon || defaults.moreOptionsIcon,
      showKeyboardShortcuts: partial?.showKeyboardShortcuts ?? defaults.showKeyboardShortcuts,
      showPayButton: partial?.showPayButton ?? defaults.showPayButton,
      payButtonLabel: partial?.payButtonLabel || defaults.payButtonLabel,
      payButtonIcon: partial?.payButtonIcon || defaults.payButtonIcon,
      orderModes: partial?.orderModes?.length ? partial.orderModes : defaults.orderModes,
      showOtherCharges: partial?.showOtherCharges ?? defaults.showOtherCharges,
      otherChargesTitle: partial?.otherChargesTitle || defaults.otherChargesTitle,
      otherChargesIcon: partial?.otherChargesIcon || defaults.otherChargesIcon,
      allowCustomOtherCharges: partial?.allowCustomOtherCharges ?? defaults.allowCustomOtherCharges,
      otherChargePresets: partial?.otherChargePresets?.length
        ? partial.otherChargePresets
        : defaults.otherChargePresets,
      menuSections: partial?.menuSections?.length ? partial.menuSections : defaults.menuSections,
      quickActions: partial?.quickActions?.length ? partial.quickActions : defaults.quickActions,
      categoryPresentation: partial?.categoryPresentation || defaults.categoryPresentation,
    };
    return {
      ...merged,
      menuSections: this.reindex(
        [...merged.menuSections].sort((a, b) => a.order - b.order),
        'order'
      ),
      quickActions: this.reindex(
        [...merged.quickActions].sort((a, b) => a.order - b.order),
        'order'
      ),
      orderModes: this.reindex(
        [...(merged.orderModes || [])].sort((a, b) => a.order - b.order),
        'order'
      ),
      otherChargePresets: this.reindex(
        [...(merged.otherChargePresets || [])].sort((a, b) => a.order - b.order),
        'order'
      ),
      categoryPresentation: [...merged.categoryPresentation]
        .map(item => ({ ...item, color: this.normalizeColor(item.color, '#27695c') }))
        .sort((a, b) => a.displayOrder - b.displayOrder),
    };
  }

  private normalizeColor(value: string | undefined, fallback: string): string {
    const raw = String(value || '').trim();
    const ascii = raw.replace(/[０-９]/g, char => String.fromCharCode(char.charCodeAt(0) - 0xfee0));
    const match = ascii.match(/^#?[0-9a-fA-F]{6}$/);
    return match ? `#${ascii.replace('#', '').toLowerCase()}` : fallback;
  }

  private reorder<T extends { order?: number; displayOrder?: number }>(
    items: T[],
    index: number,
    delta: number,
    orderKey: 'order' | 'displayOrder' = 'order'
  ): T[] {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return next;
    [next[index], next[target]] = [next[target], next[index]];
    return next.map((item, itemIndex) => ({
      ...item,
      [orderKey]: (itemIndex + 1) * 10,
    }));
  }
}
