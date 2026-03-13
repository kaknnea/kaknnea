import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkWithHref } from '@angular/router';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'outline';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkWithHref],
  template: `
    <button
      class="app-btn"
      [ngClass]="variantClass"
      [disabled]="disabled"
      [attr.aria-label]="ariaLabel"
      [routerLink]="routerLink"
      [type]="nativeType"
    >
      <ng-content></ng-content>
    </button>
  `,
  styles: [
    `
      .app-btn {
        @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2;
      }

      /* variants */
      .primary {
        @apply bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-300;
      }
      .secondary {
        @apply border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 focus-visible:ring-blue-300;
      }
      .tertiary {
        @apply bg-transparent text-gray-700 hover:bg-gray-100 focus-visible:ring-blue-300;
      }
      .danger {
        @apply bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-300;
      }
      .outline {
        @apply border border-blue-600 text-blue-600 bg-white hover:bg-blue-50 focus-visible:ring-blue-300;
      }

      .app-btn[disabled] {
        @apply opacity-60 cursor-not-allowed;
      }
    `
  ]
})
export class ButtonComponent {
  /** variant affecting colors and border */
  @Input() variant: ButtonVariant = 'primary';
  @Input() disabled = false;
  @Input() ariaLabel?: string;

  /** routerLink input, optional */
  @Input() routerLink?: any[] | string;

  /** native button type */
  @Input() nativeType: 'button' | 'submit' | 'reset' = 'button';

  get variantClass(): string {
    return this.variant;
  }
}
