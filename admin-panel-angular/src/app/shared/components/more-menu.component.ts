import { Component, EventEmitter, Input, Output } from '@angular/core';

import { IconComponent } from './icon/icon.component';

@Component({
  selector: 'app-more-menu',
  imports: [IconComponent],
  template: `
    <div class="relative inline-block text-left">
      <button
        type="button"
        class="app-btn secondary p-2 rounded-full"
        (click)="toggleMenu()"
        aria-label="More options"
        title="More actions"
      >
        <app-icon name="more_vert" size="1.5rem" ariaHidden="true"></app-icon>
      </button>
      @if (open) {
        <div
          class="absolute right-0 z-10 mt-2 w-36 origin-top-right rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none"
        >
          @for (item of items; track item) {
            <button
              (click)="onSelect(item)"
              class="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              [disabled]="item.disabled"
            >
              {{ item.label }}
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .app-btn.secondary {
        border: 1px solid #e5e7eb;
        background: #fff;
        color: #374151;
      }
      .app-btn.secondary:hover {
        background: #f3f4f6;
      }
      .app-btn.secondary:active {
        background: #e5e7eb;
      }
      .app-btn.secondary svg {
        display: block;
        margin: auto;
      }
      .app-btn.secondary:focus {
        outline: 2px solid #2563eb;
        outline-offset: 2px;
      }
    `,
  ],
})
export class MoreMenuComponent {
  @Input() items: { label: string; action: string; disabled?: boolean }[] = [];
  @Output() select = new EventEmitter<string>();
  open = false;

  toggleMenu() {
    this.open = !this.open;
  }

  onSelect(item: { label: string; action: string; disabled?: boolean }) {
    if (!item.disabled) {
      this.select.emit(item.action);
      this.open = false;
    }
  }
}
