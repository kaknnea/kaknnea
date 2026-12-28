import { Component, computed } from '@angular/core';

import { authSignal, hasAuthPermission } from '../../core/auth/auth.store';
import {
  APP_NAV_DOMAINS,
  APP_NAV_ITEMS,
  NavigationPhase,
} from '../../core/navigation/navigation.config';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-help-page',
  imports: [IconComponent],
  template: `
    <div class="pos-page animate-slideUp help-page">
      <section class="pos-section help-hero">
        <div>
          <div class="pos-label">
            <app-icon name="help" size="1rem" ariaHidden="true"></app-icon>
            Help Center
          </div>
          <div class="pos-heading">System guide and roadmap</div>
          <div class="pos-subtitle">
            Learn the current navigation, key keyboard shortcuts, and what modules are live now
            versus planned next.
          </div>
        </div>
        <div class="help-summary">
          <div>
            <strong>{{ liveModules().length }}</strong>
            <span>live modules</span>
          </div>
          <div>
            <strong>{{ plannedModules().length }}</strong>
            <span>planned modules</span>
          </div>
        </div>
      </section>

      <section class="help-grid">
        <article class="pos-section">
          <div class="section-head">
            <div class="pos-label">
              <app-icon name="travel_explore" size="1rem" ariaHidden="true"></app-icon>
              Navigation map
            </div>
            <div class="pos-heading">Current business domains</div>
            <div class="pos-subtitle">
              The sidebar is organized around operational domains instead of flat admin menus.
            </div>
          </div>

          <div class="domain-grid">
            @for (domain of visibleDomains(); track domain) {
              <div class="domain-card">
                <div class="domain-icon" [style.--domain-accent]="domain.accent">
                  <app-icon [name]="domain.icon" ariaHidden="true"></app-icon>
                </div>
                <div class="domain-copy">
                  <strong>{{ domain.label }}</strong>
                  <span>{{ domain.subtitle }}</span>
                  <small
                    >{{ getLiveItemsForDomain(domain.id).length }} live module{{
                      getLiveItemsForDomain(domain.id).length > 1 ? 's' : ''
                    }}</small
                  >
                </div>
              </div>
            }
          </div>
        </article>

        <article class="pos-section">
          <div class="section-head">
            <div class="pos-label">
              <app-icon name="keyboard" size="1rem" ariaHidden="true"></app-icon>
              Shortcuts
            </div>
            <div class="pos-heading">Fast operator actions</div>
            <div class="pos-subtitle">Keep daily workflows quick, especially at the counter.</div>
          </div>

          <div class="shortcut-list">
            <div class="shortcut-row">
              <kbd>Alt</kbd><kbd>1</kbd>
              <span>Open POS</span>
            </div>
            <div class="shortcut-row">
              <kbd>Alt</kbd><kbd>3</kbd>
              <span>Open transactions</span>
            </div>
            <div class="shortcut-row">
              <kbd>Alt</kbd><kbd>4</kbd>
              <span>Open bills / held orders</span>
            </div>
            <div class="shortcut-row">
              <kbd>Esc</kbd>
              <span>Close sidebar on mobile</span>
            </div>
          </div>
        </article>
      </section>

      <section class="pos-section">
        <div class="section-head">
          <div class="pos-label">
            <app-icon name="view_timeline" size="1rem" ariaHidden="true"></app-icon>
            Roadmap
          </div>
          <div class="pos-heading">Module roadmap</div>
          <div class="pos-subtitle">
            Live modules are available now. Planned modules stay off the operator sidebar until they
            are implemented.
          </div>
        </div>

        @if (showRoadmap()) {
          <div class="roadmap-grid">
            @for (phase of phases; track phase) {
              <div class="roadmap-column">
                <div class="roadmap-column-head">
                  <strong>{{ phase }}</strong>
                  <span>{{ getModulesByPhase(phase).length }} items</span>
                </div>
                @for (item of getModulesByPhase(phase); track item) {
                  <div class="roadmap-item">
                    <div
                      class="roadmap-item-icon"
                      [class.roadmap-item-live]="item.status === 'live'"
                    >
                      <app-icon [name]="item.icon" ariaHidden="true"></app-icon>
                    </div>
                    <div class="roadmap-item-copy">
                      <div class="roadmap-item-top">
                        <strong>{{ item.label }}</strong>
                        <span
                          class="status-pill"
                          [class.status-live]="item.status === 'live'"
                          [class.status-planned]="item.status === 'planned'"
                        >
                          {{ item.status }}
                        </span>
                      </div>
                      <span>{{ getDomainLabel(item.domain) }}</span>
                      <small>{{ item.description }}</small>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        } @else {
          <div class="empty-roadmap">
            <app-icon name="lock" ariaHidden="true"></app-icon>
            <div>
              <strong>Roadmap is visible to admin roles only.</strong>
              <span
                >Use this page for navigation help and shortcuts. Store settings and roadmap details
                are visible to admin roles only.</span
              >
            </div>
          </div>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .help-page {
        display: grid;
        gap: 1.25rem;
      }

      .help-hero {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
      }

      .help-summary {
        display: flex;
        gap: 0.85rem;
        flex-wrap: wrap;
      }

      .help-summary > div {
        min-width: 7.5rem;
        padding: 1rem 1.1rem;
        border-radius: 1.15rem;
        background: linear-gradient(145deg, #edf6f2, #ffffff);
        border: 1px solid rgba(39, 105, 92, 0.12);
        box-shadow: 0 12px 24px rgba(18, 42, 34, 0.06);
      }

      .help-summary strong {
        display: block;
        font-size: 1.4rem;
        color: #16362d;
      }

      .help-summary span {
        color: #64748b;
        font-size: 0.9rem;
      }

      .help-grid {
        display: grid;
        gap: 1.25rem;
        grid-template-columns: 1.4fr 0.9fr;
      }

      .section-head {
        margin-bottom: 1rem;
      }

      .domain-grid {
        display: grid;
        gap: 0.85rem;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      }

      .domain-card {
        display: flex;
        gap: 0.9rem;
        align-items: flex-start;
        padding: 1rem;
        border-radius: 1.1rem;
        background: #f8fbfa;
        border: 1px solid rgba(39, 105, 92, 0.1);
      }

      .domain-icon {
        --domain-accent: #27695c;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: 0.9rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: color-mix(in srgb, var(--domain-accent) 12%, white);
        color: var(--domain-accent);
        flex-shrink: 0;
      }

      .domain-copy {
        display: grid;
        gap: 0.18rem;
      }

      .domain-copy strong {
        color: #16362d;
        font-size: 1rem;
      }

      .domain-copy span,
      .domain-copy small {
        color: #64748b;
      }

      .shortcut-list {
        display: grid;
        gap: 0.8rem;
      }

      .shortcut-row {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.9rem 1rem;
        border-radius: 1rem;
        background: #f8fbfa;
        border: 1px solid rgba(39, 105, 92, 0.1);
      }

      kbd {
        min-width: 2rem;
        padding: 0.35rem 0.5rem;
        border-radius: 0.7rem;
        background: #16362d;
        color: #fff;
        text-align: center;
        font-weight: 700;
        font-size: 0.82rem;
      }

      .roadmap-grid {
        display: grid;
        gap: 1rem;
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .roadmap-column {
        padding: 1rem;
        border-radius: 1.1rem;
        background: #fbfcfd;
        border: 1px solid #e2e8f0;
        display: grid;
        gap: 0.8rem;
        align-content: start;
      }

      .roadmap-column-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding-bottom: 0.6rem;
        border-bottom: 1px solid #e2e8f0;
      }

      .roadmap-column-head strong {
        color: #16362d;
        font-size: 1rem;
      }

      .roadmap-column-head span {
        color: #64748b;
        font-size: 0.85rem;
      }

      .roadmap-item {
        display: flex;
        gap: 0.8rem;
        align-items: flex-start;
        padding: 0.9rem;
        border-radius: 0.95rem;
        background: #fff;
        border: 1px solid #e2e8f0;
      }

      .roadmap-item-icon {
        width: 2.2rem;
        height: 2.2rem;
        border-radius: 0.8rem;
        background: #eef2f7;
        color: #5b6b7d;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .roadmap-item-live {
        background: #e7f4ee;
        color: #27695c;
      }

      .roadmap-item-copy {
        display: grid;
        gap: 0.18rem;
        min-width: 0;
      }

      .roadmap-item-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
      }

      .roadmap-item-copy strong {
        color: #16362d;
      }

      .roadmap-item-copy span,
      .roadmap-item-copy small {
        color: #64748b;
      }

      .status-pill {
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        font-weight: 700;
        background: #eef2f7;
        color: #526071;
        flex-shrink: 0;
      }

      .status-live {
        background: #e7f4ee;
        color: #27695c;
      }

      .status-planned {
        background: #fff5db;
        color: #9a6b11;
      }

      .empty-roadmap {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        padding: 1rem 1.1rem;
        border-radius: 1rem;
        background: #f8fbfa;
        border: 1px solid rgba(39, 105, 92, 0.1);
        color: #64748b;
      }

      .empty-roadmap strong {
        display: block;
        color: #16362d;
        margin-bottom: 0.15rem;
      }

      @media (max-width: 1100px) {
        .help-grid,
        .roadmap-grid {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 720px) {
        .help-hero {
          flex-direction: column;
        }
      }
    `,
  ],
})
export class HelpPageComponent {
  readonly phases: NavigationPhase[] = ['Now', 'Next', 'Later'];
  readonly liveModules = computed(() => APP_NAV_ITEMS.filter(item => item.status === 'live'));
  readonly plannedModules = computed(() => APP_NAV_ITEMS.filter(item => item.status === 'planned'));

  visibleDomains() {
    return APP_NAV_DOMAINS.filter(domain =>
      APP_NAV_ITEMS.some(item => item.domain === domain.id && item.status === 'live')
    );
  }

  getLiveItemsForDomain(domainId: string) {
    return APP_NAV_ITEMS.filter(item => item.domain === domainId && item.status === 'live');
  }

  getModulesByPhase(phase: NavigationPhase) {
    return APP_NAV_ITEMS.filter(item => item.phase === phase && item.status !== 'hidden');
  }

  getDomainLabel(domainId: string) {
    return APP_NAV_DOMAINS.find(domain => domain.id === domainId)?.label ?? domainId;
  }

  showRoadmap() {
    return hasAuthPermission('SETTINGS_MANAGE');
  }
}
