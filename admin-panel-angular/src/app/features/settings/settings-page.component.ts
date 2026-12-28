import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface SettingsNavGroup {
  label: string;
  items: Array<{
    path: string;
    icon: string;
    label: string;
    description: string;
  }>;
}

@Component({
  selector: 'app-settings-page',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    @if (showUnitsOnlyLayout()) {
      <div class="pos-page animate-slideUp">
        <router-outlet></router-outlet>
      </div>
    } @else {
      <div class="pos-page animate-slideUp">
        <section class="pos-section settings-panel">
          <div class="settings-panel-header">
            <div class="settings-hero">
              <div class="settings-hero-copy">
                <div>
                  <div class="pos-label">
                    <app-icon name="settings" size="1rem" ariaHidden="true"></app-icon>
                    Store settings
                  </div>
                  <div class="pos-heading">Store Settings</div>
                </div>
              </div>
            </div>
          </div>
          <div class="settings-panel-body">
            <div class="settings-shell">
              <aside class="settings-sidebar">
                @for (group of navGroups; track group) {
                  <div class="settings-nav-group">
                    <div class="settings-nav-group-title">{{ group.label }}</div>
                    @for (item of group.items; track item) {
                      <a
                        class="settings-nav-item"
                        [routerLink]="item.path"
                        routerLinkActive="active"
                      >
                        <div class="settings-nav-item-icon">
                          <app-icon [name]="item.icon" size="1.05rem" ariaHidden="true"></app-icon>
                        </div>
                        <div>
                          <div class="settings-nav-item-label">{{ item.label }}</div>
                        </div>
                      </a>
                    }
                  </div>
                }
              </aside>
              <div class="settings-content">
                <router-outlet></router-outlet>
              </div>
            </div>
          </div>
        </section>
      </div>
    }
  `,
  styleUrls: ['./settings-shared.css'],
})
export class SettingsPageComponent {
  private router = inject(Router);

  currentUrl = this.router.url;

  constructor() {
    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(() => {
      this.currentUrl = this.router.url;
    });
  }

  navGroups: SettingsNavGroup[] = [
    {
      label: 'Business Core',
      items: [
        {
          path: '/settings/general',
          icon: 'tune',
          label: 'General Settings',
          description: 'Language, currency, and global receipt defaults.',
        },
        {
          path: '/settings/company-profile',
          icon: 'business',
          label: 'Company Profile',
          description: 'Business identity, logo, and contact details.',
        },
        {
          path: '/settings/tax',
          icon: 'receipt_long',
          label: 'Tax Configuration',
          description: 'Default tax rate and invoice tax visibility.',
        },
      ],
    },
    {
      label: 'Cashier and Commerce',
      items: [
        {
          path: '/settings/payment-methods',
          icon: 'payments',
          label: 'Payment Methods',
          description: 'Configure accepted payment methods and order.',
        },
        {
          path: '/settings/currencies',
          icon: 'attach_money',
          label: 'Currencies',
          description: 'Manage active currencies and default tender.',
        },
        {
          path: '/settings/units',
          icon: 'straighten',
          label: 'Units & Measurements',
          description: 'Review the unit master used by catalog and inventory.',
        },
        {
          path: '/settings/pos-layout',
          icon: 'dashboard_customize',
          label: 'POS Experience & Menu Layout',
          description:
            'Arrange cashier sections, quick actions, categories, and open ticket behavior.',
        },
      ],
    },
    {
      label: 'Hardware',
      items: [
        {
          path: '/settings/printers',
          icon: 'print',
          label: 'Printers & Hardware',
          description: 'Printer connection and print format defaults.',
        },
      ],
    },
    {
      label: 'Sample and Data Setup',
      items: [
        {
          path: '/settings/import-export',
          icon: 'import_export',
          label: 'Import / Export',
          description:
            'Sample data, inventory setup paths, CSV templates, and client onboarding tools.',
        },
      ],
    },
  ];

  showUnitsOnlyLayout() {
    const path = this.currentUrl.split('?')[0];
    return (
      path === '/settings/units' ||
      path === '/settings/units/new' ||
      path.includes('/settings/units/')
    );
  }
}
