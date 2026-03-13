import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-metric-card',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div
      class="metric-card"
      [class.warning]="warning"
      role="group"
      [attr.aria-label]="computedAriaLabel"
    >
      <div class="metric-header">
        <div class="metric-icon" [class.alert]="warning">
          <ng-container *ngIf="iconName; else emojiTpl">
            <app-icon [name]="iconName" size="1.5rem" ariaHidden="true"></app-icon>
          </ng-container>
          <ng-template #emojiTpl>
            <span class="icon-emoji" aria-hidden="true">{{ iconEmoji }}</span>
          </ng-template>
        </div>
        <div *ngIf="trendIcon || trendIconName || trendValue" class="metric-trend" [class]="trendClass">
          <ng-container *ngIf="trendIconName; else trendEmojiTpl">
            <app-icon [name]="trendIconName" size="1rem" ariaHidden="true"></app-icon>
          </ng-container>
          <ng-template #trendEmojiTpl>
            <span class="trend-icon">{{ trendIcon }}</span>
          </ng-template>
          <span class="trend-value">{{ trendValue }}</span>
        </div>
        <div *ngIf="badgeText" class="metric-badge">
          <span class="badge-text">{{ badgeText }}</span>
        </div>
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
  styles: []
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
