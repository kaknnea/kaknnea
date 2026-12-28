import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type SeedBusinessType =
  | 'COFFEE_SHOP'
  | 'RESTAURANT'
  | 'MART'
  | 'BAKERY'
  | 'SALON'
  | 'MEATBALL_RETAIL'
  | 'WHOLESALE'
  | 'PRODUCTION';

interface BusinessSeedOption {
  id: SeedBusinessType;
  label: string;
  reason: string;
  icon: string;
  description: string;
  includes: string[];
  family: 'Generic' | 'Meatball';
}

interface SeedOptionGroup {
  label: string;
  description: string;
  options: BusinessSeedOption[];
}

interface DataTool {
  title: string;
  description: string;
  icon: string;
  path?: string;
  queryParams?: Record<string, string>;
  badge?: string;
  templateType?: string;
}

interface SetupStep {
  step: string;
  title: string;
  description: string;
  icon: string;
  path?: string;
  queryParams?: Record<string, string>;
}

@Component({
  selector: 'app-settings-import-export-page',
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <section class="settings-panel">
      <div class="settings-panel-header">
        <div>
          <div class="pos-label">
            <app-icon name="import_export" size="1rem" ariaHidden="true"></app-icon>
            System tools
          </div>
          <div class="pos-heading">Import / Export</div>
          <div class="pos-subtitle">
            Seed realistic sample data by business type now, and use this workspace later for CSV
            imports, exports, and backup workflows.
          </div>
        </div>
      </div>

      <div class="settings-panel-body">
        <div class="settings-page-grid">
          <div class="settings-section-stack">
            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">Sample Data Profiles</div>
                  <div class="pos-subtitle">
                    Choose the closest operating model so categories, products, and inventory
                    examples start from something useful for client demos.
                  </div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="business-type-group-stack">
                  @for (group of businessTypeGroups(); track group) {
                    <section class="business-type-group">
                      <div class="business-type-group-header">
                        <div>
                          <div class="business-type-group-title">{{ group.label }}</div>
                          <div class="business-type-group-copy">{{ group.description }}</div>
                        </div>
                        <div class="settings-pill business-type-group-pill">
                          {{ group.options.length }} profiles
                        </div>
                      </div>
                      <div class="business-type-grid">
                        @for (option of group.options; track option) {
                          <button
                            type="button"
                            class="business-type-card"
                            [class.business-type-card-active]="
                              sampleSeed.businessType === option.id
                            "
                            (click)="selectBusinessType(option.id)"
                          >
                            <div class="business-type-card-top">
                              <div class="business-type-icon">
                                <app-icon
                                  [name]="option.icon"
                                  size="1.1rem"
                                  ariaHidden="true"
                                ></app-icon>
                              </div>
                              <div class="business-type-reason">{{ option.reason }}</div>
                            </div>
                            <div class="business-type-title">{{ option.label }}</div>
                            <div class="business-type-description">{{ option.description }}</div>
                            <div class="settings-pills business-type-pills">
                              @for (item of option.includes; track item) {
                                <span class="settings-pill">{{ item }}</span>
                              }
                            </div>
                          </button>
                        }
                      </div>
                    </section>
                  }
                </div>
              </div>
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">Seed Controls</div>
                  <div class="pos-subtitle">
                    Generate categories and products for the selected business type.
                  </div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="settings-form-grid">
                  <div class="settings-field-card">
                    <label class="pos-label">Selected Business Type</label>
                    <select class="pos-input" [(ngModel)]="sampleSeed.businessType">
                      @for (option of businessTypes; track option) {
                        <option [value]="option.id">{{ option.label }}</option>
                      }
                    </select>
                  </div>
                  <div class="settings-field-card">
                    <label class="settings-toggle">
                      <input type="checkbox" [(ngModel)]="sampleSeed.resetAll" />
                      <span>Reset current commercial data before seeding</span>
                    </label>
                    <div class="settings-note settings-note-danger" style="margin-top:0.85rem;">
                      Reset deletes current sales, payments, stock, products, and categories before
                      seeding sample data.
                    </div>
                  </div>
                </div>

                <!-- Seed confirm strip -->
                @if (showSeedConfirm()) {
                  <div
                    class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3"
                  >
                    <span class="text-sm font-medium text-amber-800">
                      This will reset current commercial data and seed a
                      {{ selectedBusinessType().label }} profile. Continue?
                    </span>
                    <div class="flex gap-2">
                      <button
                        class="pos-secondary-button text-xs"
                        (click)="showSeedConfirm.set(false)"
                      >
                        Cancel
                      </button>
                      <button class="pos-button text-xs" (click)="confirmSeedSamples()">
                        Yes, Reset &amp; Seed
                      </button>
                    </div>
                  </div>
                }

                <div class="settings-inline-actions mt-6">
                  <button class="pos-button" [disabled]="seeding()" (click)="seedSamples()">
                    <app-icon name="bolt" size="1rem" ariaHidden="true"></app-icon>
                    {{ seeding() ? 'Generating...' : 'Generate Sample Data' }}
                  </button>
                </div>

                <div class="settings-note" style="margin-top: 1rem;">
                  Use the generic profiles for fast client demos, then switch to meatball-specific
                  profiles when you want a more realistic food-production sample set.
                </div>
              </div>
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">Inventory and Related Setup</div>
                  <div class="pos-subtitle">
                    Move from demo data into real stock, supplier, purchase, transfer, and
                    production setup using the existing modules.
                  </div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="data-tool-grid">
                  @for (tool of inventoryTools; track tool) {
                    <a
                      class="data-tool-card"
                      [routerLink]="tool.path"
                      [queryParams]="tool.queryParams"
                    >
                      <div class="data-tool-top">
                        <div class="data-tool-icon">
                          <app-icon [name]="tool.icon" size="1.05rem" ariaHidden="true"></app-icon>
                        </div>
                        @if (tool.badge) {
                          <span class="settings-pill">{{ tool.badge }}</span>
                        }
                      </div>
                      <div class="data-tool-title">{{ tool.title }}</div>
                      <div class="data-tool-description">{{ tool.description }}</div>
                    </a>
                  }
                </div>
              </div>
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">CSV Templates</div>
                  <div class="pos-subtitle">
                    Download starter files for the main client data lanes before building real
                    import actions.
                  </div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="data-tool-grid">
                  @for (tool of templateTools; track tool) {
                    <button
                      type="button"
                      class="data-tool-card data-tool-card-button"
                      (click)="downloadTemplate(tool)"
                    >
                      <div class="data-tool-top">
                        <div class="data-tool-icon">
                          <app-icon [name]="tool.icon" size="1.05rem" ariaHidden="true"></app-icon>
                        </div>
                        @if (tool.badge) {
                          <span class="settings-pill">{{ tool.badge }}</span>
                        }
                      </div>
                      <div class="data-tool-title">{{ tool.title }}</div>
                      <div class="data-tool-description">{{ tool.description }}</div>
                    </button>
                  }
                </div>
              </div>
            </div>

            <div class="settings-panel">
              <div class="settings-panel-header">
                <div>
                  <div class="settings-section-title">Client Setup Workflow</div>
                  <div class="pos-subtitle">
                    Use this order when moving a client from demo data into real inventory
                    operations.
                  </div>
                </div>
              </div>
              <div class="settings-panel-body">
                <div class="workflow-step-list">
                  @for (item of setupSteps; track item) {
                    <a
                      class="workflow-step-card"
                      [routerLink]="item.path"
                      [queryParams]="item.queryParams"
                    >
                      <div class="workflow-step-index">{{ item.step }}</div>
                      <div class="workflow-step-icon">
                        <app-icon [name]="item.icon" size="1rem" ariaHidden="true"></app-icon>
                      </div>
                      <div class="workflow-step-content">
                        <div class="workflow-step-title">{{ item.title }}</div>
                        <div class="workflow-step-description">{{ item.description }}</div>
                      </div>
                    </a>
                  }
                </div>
              </div>
            </div>
          </div>

          <aside class="settings-section-stack">
            <div class="settings-summary-card">
              <div class="settings-summary-title">Selected Profile</div>
              <div class="settings-summary-copy">
                {{ selectedBusinessType().description }}
              </div>
              <div class="settings-summary-list">
                <div class="settings-summary-list-item">
                  <app-icon name="category" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Focus</strong>
                    <span>{{ selectedBusinessType().reason }}</span>
                  </div>
                </div>
                <div class="settings-summary-list-item">
                  <app-icon name="inventory_2" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Seed content</strong>
                    <span>{{ selectedBusinessType().includes.join(', ') }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-summary-card">
              <div class="settings-summary-title">Inventory Data Lanes</div>
              <div class="settings-summary-copy">
                Real client onboarding usually needs more than product seeding. These are the data
                lanes that matter once the sample profile is accepted.
              </div>
              <div class="settings-summary-list">
                @for (tool of inventoryReadiness; track tool) {
                  <div class="settings-summary-list-item">
                    <app-icon [name]="tool.icon" size="1rem" ariaHidden="true"></app-icon>
                    <div>
                      <strong>{{ tool.title }}</strong>
                      <span>{{ tool.description }}</span>
                    </div>
                  </div>
                }
              </div>
            </div>

            <div class="settings-summary-card">
              <div class="settings-summary-title">Data Movement Roadmap</div>
              <div class="settings-summary-copy">
                This page should help you seed realistic client demos now, then move into real
                catalog and inventory setup without leaving the settings workflow.
              </div>
              <div class="settings-summary-list">
                <a
                  class="settings-summary-list-item settings-summary-link"
                  [routerLink]="'/products'"
                >
                  <app-icon name="upload_file" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Catalog import</strong>
                    <span
                      >Products, categories, modifiers, and price lists from CSV or spreadsheet
                      templates.</span
                    >
                  </div>
                </a>
                <a
                  class="settings-summary-list-item settings-summary-link"
                  [routerLink]="'/inventory'"
                >
                  <app-icon name="inventory_2" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Opening stock and counts</strong>
                    <span
                      >Move seeded products into real stock positions, cycle counts, and low-stock
                      control.</span
                    >
                  </div>
                </a>
                <a
                  class="settings-summary-list-item settings-summary-link"
                  [routerLink]="'/purchases'"
                >
                  <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Suppliers and purchases</strong>
                    <span
                      >Set vendors, purchasing flows, and receiving history after the initial sample
                      import.</span
                    >
                  </div>
                </a>
                <div class="settings-summary-list-item">
                  <app-icon name="archive" size="1rem" ariaHidden="true"></app-icon>
                  <div>
                    <strong>Backup tools</strong>
                    <span
                      >Controlled snapshots for demo refreshes, testing, and pre-launch environment
                      resets.</span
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
  styleUrls: ['./settings-shared.css', './settings-import-export-page.component.css'],
})
export class SettingsImportExportPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  readonly businessTypes: BusinessSeedOption[] = [
    {
      id: 'COFFEE_SHOP',
      label: 'Coffee Shop',
      reason: 'very common',
      icon: 'local_cafe',
      description:
        'Popular cafe menu with coffee, tea, pastries, and quick counter-selling flow for common client demos.',
      includes: ['Coffee', 'Tea', 'Pastries', 'Counter Combos'],
      family: 'Generic',
    },
    {
      id: 'RESTAURANT',
      label: 'Restaurant',
      reason: 'table & kitchen',
      icon: 'restaurant',
      description:
        'Dine-in menu with mains, starters, drinks, and service-friendly categories for table and kitchen workflows.',
      includes: ['Starters', 'Main Dishes', 'Drinks', 'Desserts'],
      family: 'Generic',
    },
    {
      id: 'MART',
      label: 'Mart',
      reason: 'retail barcode',
      icon: 'storefront',
      description:
        'Retail sample products with barcode-friendly packaged goods, household staples, and fast cashier flow.',
      includes: ['Packaged Foods', 'Drinks', 'Household', 'Personal Care'],
      family: 'Generic',
    },
    {
      id: 'BAKERY',
      label: 'Bakery',
      reason: 'food production',
      icon: 'bakery_dining',
      description:
        'Bakery-focused sample data with breads, cakes, pastries, and basic production-oriented stock items.',
      includes: ['Bread', 'Pastries', 'Cakes', 'Ingredients'],
      family: 'Generic',
    },
    {
      id: 'SALON',
      label: 'Salon',
      reason: 'service POS',
      icon: 'content_cut',
      description:
        'Service-based setup with appointments, treatments, products, and retail add-ons for beauty businesses.',
      includes: ['Hair Services', 'Spa Services', 'Retail Products', 'Packages'],
      family: 'Generic',
    },
    {
      id: 'MEATBALL_RETAIL',
      label: 'Meatball Retail',
      reason: 'ready-to-sell counter flow',
      icon: 'lunch_dining',
      description:
        'Retail-focused meatball snacks, noodle bowls, drinks, and combo sets for fast cashier service.',
      includes: ['Meatballs', 'Soup & Noodles', 'Drinks', 'Combo Sets'],
      family: 'Meatball',
    },
    {
      id: 'WHOLESALE',
      label: 'Wholesale',
      reason: 'bulk packs and distributor pricing',
      icon: 'inventory',
      description:
        'Bulk cartons, frozen goods, packaging materials, and distributor-ready packs for larger orders.',
      includes: ['Bulk Meatballs', 'Frozen Goods', 'Packaging', 'Distributor Packs'],
      family: 'Meatball',
    },
    {
      id: 'PRODUCTION',
      label: 'Meatball Production',
      reason: 'raw materials to finished packs',
      icon: 'precision_manufacturing',
      description:
        'End-to-end meatball production demo with ingredients, packaging, starting stock, and a ready beef meatball recipe.',
      includes: ['Ingredients', 'Packaging', 'Starting Stock', 'Ready Recipe'],
      family: 'Meatball',
    },
  ];

  readonly inventoryTools: DataTool[] = [
    {
      title: 'Point of Sale (POS)',
      description:
        'Review the live selling screen after seeding so category order, customer lookup, and tender flow match the client workflow.',
      icon: 'point_of_sale',
      path: '/pos',
      badge: 'POS',
    },
    {
      title: 'Orders',
      description:
        'Use held sales, open tickets, and order queues to validate dine-in, takeaway, or retail recall flow.',
      icon: 'receipt_long',
      path: '/draftsale',
      badge: 'Orders',
    },
    {
      title: 'Inventory',
      description:
        'Review stock items, starting quantities, and low-stock behavior after loading sample products.',
      icon: 'inventory_2',
      path: '/inventory',
      badge: 'Stock',
    },
    {
      title: 'Suppliers',
      description:
        'Create vendors and purchasing partners before you receive real inventory into the system.',
      icon: 'local_shipping',
      path: '/suppliers',
      badge: 'Vendors',
    },
    {
      title: 'Purchases',
      description:
        'Move from demo products into purchase orders, receipts, and invoice-backed stock intake.',
      icon: 'receipt_long',
      path: '/purchases',
      queryParams: { tab: 'PO' },
      badge: 'Buying',
    },
    {
      title: 'Production',
      description:
        'Set up recipe, prep, and finished-goods output flows for bakery or production-style client operations.',
      icon: 'precision_manufacturing',
      path: '/production',
      badge: 'Prep',
    },
    {
      title: 'Finance',
      description:
        'Review AR and AP balances once credit sales, supplier invoices, and repayments start flowing.',
      icon: 'account_balance_wallet',
      path: '/finance',
      queryParams: { tab: 'AP' },
      badge: 'AR/AP',
    },
    {
      title: 'Delivery Notes',
      description:
        'Validate delivery-document flow for customer orders that need dispatch, handoff, or delivery proof.',
      icon: 'local_shipping',
      path: '/delivery-notes',
      badge: 'Dispatch',
    },
    {
      title: 'Transfers',
      description:
        'Set up stock movement between stores or prep locations when the client runs more than one site.',
      icon: 'swap_horiz',
      path: '/transfers',
      badge: 'Stores',
    },
    {
      title: 'Inventory Reports',
      description:
        'Check stock valuation, low-stock trends, and movement history after the initial sample setup.',
      icon: 'analytics',
      path: '/reports/inventory',
      badge: 'Audit',
    },
    {
      title: 'Products',
      description:
        'Refine seeded items, categories, and pricing once the client chooses a sample profile they like.',
      icon: 'category',
      path: '/products',
      badge: 'Catalog',
    },
  ];

  readonly inventoryReadiness: DataTool[] = [
    {
      title: 'Opening stock',
      description:
        'Set actual on-hand balances after the catalog is cleaned up so low-stock rules start from real quantities.',
      icon: 'inventory_2',
    },
    {
      title: 'Supplier masters',
      description:
        'Map vendors, lead times, and preferred purchasing sources before the first live receiving cycle.',
      icon: 'local_shipping',
    },
    {
      title: 'Purchase intake',
      description:
        'Use purchase and receiving flows instead of manual stock edits once the client goes live.',
      icon: 'receipt_long',
    },
    {
      title: 'Production and prep',
      description:
        'For bakery or meatball operations, define prep and production items before daily stock movement begins.',
      icon: 'precision_manufacturing',
    },
    {
      title: 'Sales orders and held tickets',
      description:
        'Confirm the cashier queue, held orders, and delivery-note flow before live customers use the system.',
      icon: 'receipt_long',
    },
  ];

  readonly templateTools: DataTool[] = [
    {
      title: 'Products Template',
      description: 'Starter CSV for products, categories, price points, and inventory flags.',
      icon: 'upload_file',
      badge: 'CSV',
      templateType: 'products',
    },
    {
      title: 'Opening Stock Template',
      description:
        'Starter CSV for opening balances, unit cost, and low-stock thresholds by store.',
      icon: 'inventory_2',
      badge: 'CSV',
      templateType: 'opening-stock',
    },
    {
      title: 'Suppliers Template',
      description: 'Starter CSV for supplier master data, contacts, terms, and tax numbers.',
      icon: 'local_shipping',
      badge: 'CSV',
      templateType: 'suppliers',
    },
    {
      title: 'Purchases Template',
      description: 'Starter CSV for purchase documents, supplier references, and line-level costs.',
      icon: 'receipt_long',
      badge: 'CSV',
      templateType: 'purchases',
    },
  ];

  readonly setupSteps: SetupStep[] = [
    {
      step: '01',
      title: 'Seed a client profile',
      description:
        'Start from the nearest sample set so the client can review a realistic product and category structure immediately.',
      icon: 'bolt',
      path: '/settings/import-export',
    },
    {
      step: '02',
      title: 'Clean catalog and pricing',
      description:
        'Rename products, remove anything unnecessary, and confirm sell prices before touching stock.',
      icon: 'category',
      path: '/products',
    },
    {
      step: '03',
      title: 'Set suppliers and purchases',
      description:
        'Create real vendors and purchasing flows so stock intake comes from PO, GRN, invoices, and returns.',
      icon: 'receipt_long',
      path: '/purchases',
      queryParams: { tab: 'PO' },
    },
    {
      step: '04',
      title: 'Load stock and production',
      description:
        'Move the cleaned catalog into real on-hand balances, counts, low-stock thresholds, and production setup.',
      icon: 'inventory_2',
      path: '/inventory',
    },
    {
      step: '05',
      title: 'Validate sales and finance flow',
      description:
        'Confirm cashier sale, held orders, delivery notes, AR/AP balances, valuation, and transfers before go-live.',
      icon: 'point_of_sale',
      path: '/finance',
      queryParams: { tab: 'AP' },
    },
  ];

  seeding = signal(false);
  showSeedConfirm = signal(false);
  sampleSeed: { businessType: SeedBusinessType; resetAll: boolean } = {
    businessType: 'COFFEE_SHOP',
    resetAll: true,
  };

  selectedBusinessType = computed(
    () =>
      this.businessTypes.find(option => option.id === this.sampleSeed.businessType) ??
      this.businessTypes[0]
  );

  businessTypeGroups = computed<SeedOptionGroup[]>(() => [
    {
      label: 'Generic Client Samples',
      description:
        'Common business templates you can use for fast client setup, demos, and training.',
      options: this.businessTypes.filter(option => option.family === 'Generic'),
    },
    {
      label: 'Meatball Business Samples',
      description:
        'Realistic meatball retail, wholesale, and production flows for your own operational demos.',
      options: this.businessTypes.filter(option => option.family === 'Meatball'),
    },
  ]);

  selectBusinessType(type: SeedBusinessType) {
    this.sampleSeed.businessType = type;
  }

  downloadTemplate(tool: DataTool) {
    if (!tool.templateType) {
      return;
    }
    this.api.getBlob(`/api/settings/import-templates/${tool.templateType}`).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${tool.templateType}-template.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        this.toast.error(err?.error?.message || 'Failed to download CSV template');
      },
    });
  }

  seedSamples() {
    if (this.seeding()) return;
    if (this.sampleSeed.resetAll) {
      this.showSeedConfirm.set(true);
      return;
    }
    this.doSeedSamples();
  }

  confirmSeedSamples() {
    this.showSeedConfirm.set(false);
    this.doSeedSamples();
  }

  private doSeedSamples() {
    this.seeding.set(true);
    this.api.post<any>('/api/products/seed-samples', this.sampleSeed).subscribe({
      next: res => {
        this.toast.success(
          `Generated ${res?.productsCreated ?? 0} products and ${res?.categoriesCreated ?? 0} categories`
        );
      },
      error: err => {
        this.seeding.set(false);
        this.toast.error(err?.error?.message || 'Failed to generate sample data');
      },
      complete: () => this.seeding.set(false),
    });
  }
}
