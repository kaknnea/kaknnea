import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="app-icon material-symbols-outlined"
      [attr.aria-hidden]="ariaHidden ? 'true' : null"
      [style.fontSize]="size"
      [style.color]="color"
    >
      {{ name }}
    </span>
  `,
  styles: [
    `
      .app-icon {
        display: inline-block;
        vertical-align: middle;
        user-select: none;
        line-height: 1;
      }
    `
  ]
})
export class IconComponent {
  /** Material symbol name, e.g. 'inventory', 'point_of_sale' */
  @Input() name = '';
  /** CSS font-size value (e.g. '24px', '1.5rem') */
  @Input() size = '1em';
  /** optional color override */
  @Input() color?: string;
  /** hide from assistive tech by default */
  @Input() ariaHidden = true;
}
