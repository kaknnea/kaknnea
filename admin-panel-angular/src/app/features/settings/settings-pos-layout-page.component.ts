import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Category } from '../../pos/models/product.model';
import { ProductService } from '../../pos/services/product.service';
import { SettingsDataService } from './settings-data.service';
import {
  OpenTicketSettings,
  PosCategoryPresentation,
  PosLayoutPresetId,
  TerminalMenuProfile
} from './settings.models';

@Component({
  selector: 'app-settings-pos-layout-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <section class="settings-domain-card">
      <div class="settings-domain-card-header">
        <div>
          <div class="pos-label">
            <app-icon name="dashboard_customize" size="1rem" ariaHidden="true"></app-icon>
            Loyverse-style cashier flow
          </div>
          <div class="pos-heading">POS Experience & Menu Layout</div>
          <div class="pos-subtitle">Control cashier sections, quick action order, category presentation, and open ticket behavior from one page.</div>
        </div>
      </div>

      <div class="settings-domain-card-body">
        <div class="settings-form-grid">
          <div>
            <label class="pos-label">Preset</label>
            <select class="pos-input" [(ngModel)]="layout.preset">
              <option value="LOYVERSE_RETAIL">Loyverse Retail</option>
              <option value="LOYVERSE_CAFE">Loyverse Cafe</option>
              <option value="LOYVERSE_RESTAURANT">Loyverse Restaurant</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Default Cashier Mode</label>
            <select class="pos-input" [(ngModel)]="layout.defaultMode">
              <option value="DINE_IN">Dining In</option>
              <option value="TAKEAWAY">Takeaway</option>
              <option value="DELIVERY">Delivery</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Default Cashier Section</label>
            <select class="pos-input" [(ngModel)]="layout.defaultCashierSection">
              <option value="sale">Sale</option>
              <option value="orders">Orders</option>
              <option value="customers">Customers</option>
              <option value="payment">Payment</option>
              <option value="tables">Tables</option>
              <option value="more">More</option>
            </select>
          </div>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="layout.showBarcode" />
            <span>Show barcode scan action</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="layout.showCustomerPanel" />
            <span>Show customer switch controls</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="layout.showHeldSales" />
            <span>Show Open Tickets / Held Sales</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="layout.showTables" />
            <span>Show tables in cashier shell</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="layout.showDeliveryOrders" />
            <span>Show delivery-order shortcuts</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="layout.showReceivables" />
            <span>Show receivable shortcuts</span>
          </label>
        </div>

        <div class="settings-inline-actions mt-6">
          <button class="pos-button pos-button-secondary" (click)="applyPreset(layout.preset)">
            <app-icon name="auto_fix_high" size="1rem" ariaHidden="true"></app-icon>
            Apply preset defaults
          </button>
        </div>

        <div class="settings-toolbar mt-8">
          <div>
            <div class="pos-heading text-xl">Cashier Sections</div>
            <div class="settings-note" style="margin-top:0.35rem;">Reorder the Loyverse-style top navigation buttons used in the cashier workspace.</div>
          </div>
        </div>
        <div class="settings-list">
          <div class="settings-list-card" *ngFor="let section of layout.menuSections; let i = index">
            <div class="settings-list-card-grid">
              <div>
                <label class="pos-label">Label</label>
                <input class="pos-input" [(ngModel)]="section.label" />
              </div>
              <div>
                <label class="pos-label">Icon</label>
                <input class="pos-input" [(ngModel)]="section.icon" />
              </div>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="section.enabled" />
                <span>Enabled</span>
              </label>
            </div>
            <div class="settings-inline-actions mt-4">
              <button class="pos-button pos-button-secondary" [disabled]="i === 0" (click)="moveSection(i, -1)">Move up</button>
              <button class="pos-button pos-button-secondary" [disabled]="i === layout.menuSections.length - 1" (click)="moveSection(i, 1)">Move down</button>
            </div>
          </div>
        </div>

        <div class="settings-toolbar mt-8">
          <div>
            <div class="pos-heading text-xl">Quick Actions</div>
            <div class="settings-note" style="margin-top:0.35rem;">These buttons appear above product search on the sale screen.</div>
          </div>
        </div>
        <div class="settings-list">
          <div class="settings-list-card" *ngFor="let action of layout.quickActions; let i = index">
            <div class="settings-list-card-grid">
              <div>
                <label class="pos-label">Label</label>
                <input class="pos-input" [(ngModel)]="action.label" />
              </div>
              <div>
                <label class="pos-label">Icon</label>
                <input class="pos-input" [(ngModel)]="action.icon" />
              </div>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="action.enabled" />
                <span>Enabled</span>
              </label>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="action.visibleInRestaurant" />
                <span>Restaurant</span>
              </label>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="action.visibleInRetail" />
                <span>Retail</span>
              </label>
            </div>
            <div class="settings-inline-actions mt-4">
              <button class="pos-button pos-button-secondary" [disabled]="i === 0" (click)="moveQuickAction(i, -1)">Move up</button>
              <button class="pos-button pos-button-secondary" [disabled]="i === layout.quickActions.length - 1" (click)="moveQuickAction(i, 1)">Move down</button>
            </div>
          </div>
        </div>

        <div class="settings-toolbar mt-8">
          <div>
            <div class="pos-heading text-xl">Category Presentation</div>
            <div class="settings-note" style="margin-top:0.35rem;">Control category order, favorites, quick-bar visibility, and restaurant/retail availability.</div>
          </div>
        </div>
        <div class="settings-list">
          <div class="settings-list-card" *ngFor="let presentation of categoryPresentation(); let i = index">
            <div class="settings-list-card-grid">
              <div>
                <label class="pos-label">Category</label>
                <input class="pos-input" [value]="categoryName(presentation.categoryId)" readonly />
              </div>
              <div>
                <label class="pos-label">Color</label>
                <input class="pos-input" [(ngModel)]="presentation.color" placeholder="#27695c" />
              </div>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="presentation.favorite" />
                <span>Favorite</span>
              </label>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="presentation.visibleOnQuickBar" />
                <span>Quick bar</span>
              </label>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="presentation.visibleInRestaurant" />
                <span>Restaurant</span>
              </label>
              <label class="settings-toggle">
                <input type="checkbox" [(ngModel)]="presentation.visibleInRetail" />
                <span>Retail</span>
              </label>
            </div>
            <div class="settings-inline-actions mt-4">
              <button class="pos-button pos-button-secondary" [disabled]="i === 0" (click)="moveCategory(i, -1)">Move up</button>
              <button class="pos-button pos-button-secondary" [disabled]="i === categoryPresentation().length - 1" (click)="moveCategory(i, 1)">Move down</button>
            </div>
          </div>
        </div>

        <div class="settings-toolbar mt-8">
          <div>
            <div class="pos-heading text-xl">Open Ticket Settings</div>
            <div class="settings-note" style="margin-top:0.35rem;">Configure held sales and table-driven tickets from the same Loyverse-style settings area.</div>
          </div>
        </div>
        <div class="settings-form-grid">
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="openTickets.enableOpenTickets" />
            <span>Enable Open Tickets / Held Sales</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="openTickets.enableTables" />
            <span>Enable predefined tables</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="openTickets.enableSplitMerge" />
            <span>Enable split / merge</span>
          </label>
          <label class="settings-toggle">
            <input type="checkbox" [(ngModel)]="openTickets.enableTransfer" />
            <span>Enable transfer ticket actions</span>
          </label>
          <div>
            <label class="pos-label">Predefined ticket prefix</label>
            <input class="pos-input" [(ngModel)]="openTickets.predefinedTicketPrefix" placeholder="T" />
          </div>
        </div>

        <div class="settings-inline-actions mt-8">
          <button class="pos-button" [disabled]="saving()" (click)="save()">
            <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
            {{ saving() ? 'Saving...' : 'Save POS Layout' }}
          </button>
        </div>
      </div>
    </section>
  `,
  styleUrls: ['./settings-shared.css']
})
export class SettingsPosLayoutPageComponent {
  private settings = inject(SettingsDataService);
  private products = inject(ProductService);
  private toast = inject(ToastService);

  saving = signal(false);
  categories = signal<Category[]>([]);
  categoryPresentation = signal<PosCategoryPresentation[]>([]);
  layout: TerminalMenuProfile = this.buildDefaultLayout();
  openTickets: OpenTicketSettings = {
    enableOpenTickets: true,
    enableTables: true,
    enableSplitMerge: true,
    enableTransfer: true,
    predefinedTicketPrefix: 'T'
  };

  constructor() {
    this.products.loadCategories();
    this.categories.set(this.products.categories());

    this.settings.getPosLayout().subscribe({
      next: (layout) => {
        this.layout = this.buildDefaultLayout(layout);
        this.syncCategoryPresentation(this.products.categories());
      },
      error: () => this.toast.error('Failed to load POS layout')
    });

    this.settings.getOpenTicketSettings().subscribe({
      next: (settings) => this.openTickets = settings,
      error: () => this.toast.error('Failed to load open ticket settings')
    });

    setTimeout(() => {
      const categories = this.products.categories();
      this.categories.set(categories);
      this.syncCategoryPresentation(categories);
    });
  }

  moveSection(index: number, delta: number) {
    this.layout.menuSections = this.reorder(this.layout.menuSections, index, delta);
  }

  moveQuickAction(index: number, delta: number) {
    this.layout.quickActions = this.reorder(this.layout.quickActions, index, delta);
  }

  moveCategory(index: number, delta: number) {
    this.categoryPresentation.set(this.reorder(this.categoryPresentation(), index, delta, 'displayOrder'));
  }

  applyPreset(preset: PosLayoutPresetId) {
    const next = this.buildDefaultLayout({ preset });
    this.layout = {
      ...next,
      categoryPresentation: this.categoryPresentation()
    };
  }

  categoryName(categoryId: number): string {
    const category = this.categories().find((item) => item.id === categoryId);
    return category?.nameKm || category?.nameEn || `Category #${categoryId}`;
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    const payload: TerminalMenuProfile = {
      ...this.layout,
      categoryPresentation: this.categoryPresentation()
    };
    this.settings.savePosLayout(payload).subscribe({
      next: (layout) => {
        this.layout = layout;
        this.categoryPresentation.set(layout.categoryPresentation);
        this.toast.success('POS layout saved');
      },
      error: () => this.toast.error('Failed to save POS layout'),
      complete: () => {
        this.settings.saveOpenTicketSettings(this.openTickets).subscribe();
        this.saving.set(false);
      }
    });
  }

  private syncCategoryPresentation(categories: Category[]) {
    const byId = new Map(this.categoryPresentation().map((item) => [item.categoryId, item]));
    const next = categories.map((category, index) => byId.get(category.id) || ({
      categoryId: category.id,
      displayOrder: (index + 1) * 10,
      favorite: false,
      visibleInRestaurant: true,
      visibleInRetail: true,
      visibleOnQuickBar: false,
      predefinedTicketEligible: true,
      color: '',
      image: '',
      modifierPriority: (index + 1) * 10
    } as PosCategoryPresentation));
    this.categoryPresentation.set(next.sort((a, b) => a.displayOrder - b.displayOrder));
    this.layout.categoryPresentation = next;
  }

  private buildDefaultLayout(partial?: Partial<TerminalMenuProfile>): TerminalMenuProfile {
    const preset = partial?.preset || 'LOYVERSE_RESTAURANT';
    const restaurant = preset !== 'LOYVERSE_RETAIL';
    return {
      preset,
      defaultMode: restaurant ? 'DINE_IN' : 'TAKEAWAY',
      defaultCashierSection: 'sale',
      enabledCashierSections: ['sale', 'orders', 'customers', 'payment', 'tables', 'more'],
      showBarcode: true,
      showCustomerPanel: true,
      showHeldSales: true,
      showTables: restaurant,
      showDeliveryOrders: true,
      showReceivables: true,
      showProductionInAdmin: true,
      menuSections: [
        { id: 'sale', label: 'Sale', icon: 'point_of_sale', enabled: true, order: 10, groupKey: 'cashier' },
        { id: 'orders', label: 'Orders', icon: 'receipt_long', enabled: true, order: 20, groupKey: 'cashier' },
        { id: 'customers', label: 'Customers', icon: 'people', enabled: true, order: 30, groupKey: 'cashier' },
        { id: 'payment', label: 'Payment', icon: 'payments', enabled: true, order: 40, groupKey: 'cashier' },
        { id: 'tables', label: 'Tables', icon: 'event_seat', enabled: restaurant, order: 50, groupKey: 'cashier' },
        { id: 'more', label: 'More', icon: 'more_horiz', enabled: true, order: 60, groupKey: 'cashier' }
      ],
      quickActions: [
        { id: 'hold', label: restaurant ? 'Save Ticket' : 'Hold Sale', icon: 'schedule', enabled: true, order: 10, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'orders', label: 'Orders', icon: 'receipt_long', enabled: true, order: 20, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'discount', label: 'Discount', icon: 'sell', enabled: true, order: 30, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'customer', label: 'Customer', icon: 'person', enabled: true, order: 40, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'note', label: 'Note', icon: 'sticky_note_2', enabled: true, order: 50, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'clear', label: 'Clear', icon: 'delete_sweep', enabled: true, order: 60, visibleInRestaurant: true, visibleInRetail: true },
        { id: 'charge', label: 'Charge', icon: 'payments', enabled: true, order: 70, visibleInRestaurant: true, visibleInRetail: true }
      ],
      categoryPresentation: partial?.categoryPresentation || []
    };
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
      [orderKey]: (itemIndex + 1) * 10
    }));
  }
}
