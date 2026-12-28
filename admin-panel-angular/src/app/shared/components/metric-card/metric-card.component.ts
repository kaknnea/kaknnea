import { Component, Input } from '@angular/core';

import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-metric-card',
  imports: [IconComponent],
  template: `
    <div
      class="metric-card"
      [class.warning]="warning"
      role="group"
      [attr.aria-label]="computedAriaLabel"
    >
      <div class="metric-header">
        <div class="metric-icon" [class.alert]="warning">
          @if (iconName) {
            <app-icon [name]="iconName" size="1.5rem" ariaHidden="true"></app-icon>
          } @else {
            <span class="icon-emoji" aria-hidden="true">{{ iconEmoji }}</span>
          }
        </div>
        @if (trendIcon || trendIconName || trendValue) {
          <div class="metric-trend" [class]="trendClass">
            @if (trendIconName) {
              <app-icon [name]="trendIconName" size="1rem" ariaHidden="true"></app-icon>
            } @else {
              <span class="trend-icon">{{ trendIcon }}</span>
            }
            <span class="trend-value">{{ trendValue }}</span>
          </div>
        }
        @if (badgeText) {
          <div class="metric-badge">
            <span class="badge-text">{{ badgeText }}</span>
          </div>
        }
        <!-- slot for extra header content such as shift status -->
        <ng-content select=".header-extra"></ng-content>
      </div>
      <div class="metric-content">
        <div class="metric-value">{{ value }}</div>
        <div class="metric-label">{{ label }}</div>
        <div class="metric-subtitle">{{ subtitle }}</div>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .metric-card {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding: 1.25rem 1.35rem;
        border-radius: 1.25rem;
        border: 1px solid rgba(16, 35, 29, 0.07);
        background: #ffffff;
        box-shadow:
          0 4px 16px rgba(31, 61, 52, 0.07),
          0 1px 3px rgba(0, 0, 0, 0.04);
        overflow: hidden;
        transition:
          transform 0.2s ease,
          box-shadow 0.2s ease;
      }

      .metric-card::before {
        content: '';
        position: absolute;
        inset: 0 0 auto 0;
        height: 3px;
        background: linear-gradient(90deg, #27695c, #67c2a8);
        border-radius: 1.25rem 1.25rem 0 0;
      }

      .metric-card.warning::before {
        background: linear-gradient(90deg, #b45309, #f59e0b);
      }

      .metric-card:hover {
        transform: translateY(-2px);
        box-shadow:
          0 10px 28px rgba(31, 61, 52, 0.12),
          0 2px 6px rgba(0, 0, 0, 0.06);
      }

      .metric-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .metric-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.6rem;
        height: 2.6rem;
        border-radius: 0.85rem;
        background: linear-gradient(135deg, rgba(39, 105, 92, 0.12), rgba(103, 194, 168, 0.18));
        color: #27695c;
        font-size: 1.25rem;
        flex-shrink: 0;
      }

      .metric-icon.alert {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(251, 191, 36, 0.2));
        color: #b45309;
      }

      .metric-trend {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.25rem 0.6rem;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.02em;
      }

      .metric-trend.positive {
        background: rgba(34, 197, 94, 0.1);
        color: #15803d;
      }

      .metric-trend.negative {
        background: rgba(239, 68, 68, 0.1);
        color: #b91c1c;
      }

      .metric-trend.neutral {
        background: rgba(100, 116, 139, 0.1);
        color: #475569;
      }

      .metric-badge {
        display: inline-flex;
        align-items: center;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        background: rgba(245, 158, 11, 0.15);
        color: #b45309;
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }

      .metric-content {
        display: grid;
        gap: 0.15rem;
      }

      .metric-value {
        font-size: 2rem;
        font-weight: 800;
        line-height: 1;
        color: #10231d;
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.02em;
      }

      .metric-label {
        font-size: 0.82rem;
        font-weight: 600;
        color: #3d6057;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }

      .metric-subtitle {
        font-size: 0.78rem;
        color: #7a9490;
      }

      .warning .metric-value {
        color: #b45309;
      }
    `,
  ],
})
export class MetricCardComponent {
  @Input() iconEmoji = '';
  @Input() iconName?: string;
  @Input() value: string | number = '';
  @Input() label = '';
  @Input() subtitle = '';
  @Input() trendClass = '';
  @Input() trendIcon = '';
  @Input() trendIconName?: string;
  @Input() trendValue = '';
  @Input() warning = false;
  @Input() badgeText?: string;
  /**
   * Optional aria-label override. If not provided, a label is synthesized from
   * the main label/subtitle.
   */
  @Input() ariaLabel?: string;

  // computed aria label when not explicitly provided
  get computedAriaLabel(): string {
    if (this.ariaLabel) {
      return this.ariaLabel;
    }
    let text = this.label || 'metric';
    if (this.subtitle) {
      text += ' - ' + this.subtitle;
    }
    return text;
  }
}
