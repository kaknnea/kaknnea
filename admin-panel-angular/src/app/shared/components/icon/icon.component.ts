import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg
      class="app-icon"
      [attr.aria-hidden]="ariaHidden ? 'true' : null"
      [attr.width]="size"
      [attr.height]="size"
      [style.color]="color"
      role="img"
      fill="currentColor"
    >
      <use [attr.href]="spriteHref"></use>
      <title *ngIf="title">{{ title }}</title>
    </svg>
  `,
  styles: [
    `
      .app-icon {
        display: inline-block;
        vertical-align: middle;
        user-select: none;
        line-height: 1;
        fill: currentColor;
      }
      .app-icon path,
      .app-icon circle,
      .app-icon rect,
      .app-icon polygon,
      .app-icon line,
      .app-icon polyline {
        fill: currentColor !important;
      }
    `
  ]
})
export class IconComponent {
  /** Icon name matching an <symbol id="..."> element in assets/icons.svg */
  @Input() name = '';
  /** Optional title for accessibility */
  @Input() title?: string;
  /** CSS font-size value (e.g. '24px', '1.5rem') */
  @Input() size = '1em';
  /** optional color override */
  @Input() color?: string;
  /** hide from assistive tech by default */
  @Input() ariaHidden = true;

  get spriteHref() {
    return `assets/icons.svg#${this.name}`;
  }
}
