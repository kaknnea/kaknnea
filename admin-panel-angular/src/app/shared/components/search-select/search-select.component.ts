import { CommonModule, NgStyle } from '@angular/common';
import { Component, ElementRef, HostListener, Input, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';

export interface SearchSelectOption {
  value: any;
  label: string;
  meta?: string | null;
  searchText?: string | null;
  disabled?: boolean;
}

@Component({
  selector: 'app-search-select',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, NgStyle],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SearchSelectComponent),
      multi: true
    }
  ],
  template: `
    <div class="search-select" [class.search-select-open]="open">
      <button
        type="button"
        class="pos-input search-select-trigger"
        [disabled]="disabled"
        (click)="toggle()"
        (blur)="markTouched()">
        <span class="search-select-trigger-value">
          <span class="search-select-trigger-label">{{ selectedLabel() || placeholder }}</span>
          <span *ngIf="selectedMeta()" class="search-select-trigger-meta">{{ selectedMeta() }}</span>
        </span>
        <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
      </button>

      <div *ngIf="open" class="search-select-panel" [ngStyle]="panelStyle">
        <input
          *ngIf="searchable"
          class="pos-input search-select-input"
          [(ngModel)]="query"
          [placeholder]="searchPlaceholder"
          autocomplete="off" />

        <div class="search-select-list">
          <button
            *ngFor="let option of filteredOptions()"
            type="button"
            class="search-select-option"
            [disabled]="option.disabled"
            (click)="select(option)">
            <span>{{ option.label }}</span>
            <span *ngIf="option.meta" class="search-select-meta">{{ option.meta }}</span>
          </button>

          <div *ngIf="!filteredOptions().length" class="search-select-empty">
            {{ emptyMessage }}
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .search-select {
      position: relative;
      width: 100%;
    }
    .search-select.search-select-open {
      z-index: 60;
    }
    .search-select-trigger {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      text-align: left;
      min-height: 4.4rem;
      padding: 0.95rem 1.15rem !important;
      border-radius: 1rem;
    }
    .search-select-trigger-value {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      overflow: hidden;
    }
    .search-select-trigger-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.95rem;
    }
    .search-select-trigger-meta {
      flex-shrink: 0;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #537369;
      background: #eef6f2;
      border-radius: 999px;
      padding: 0.2rem 0.5rem;
    }
    .search-select-panel {
      position: fixed;
      z-index: 35;
      display: grid;
      gap: 0.75rem;
      border-radius: 1rem;
      border: 1px solid rgba(39, 105, 92, 0.14);
      background: rgba(255, 255, 255, 0.99);
      box-shadow: 0 18px 36px rgba(15, 23, 42, 0.14);
      padding: 0.85rem;
    }
    .search-select-input {
      min-height: 3rem;
      padding: 0.7rem 0.9rem !important;
    }
    .search-select-list {
      max-height: min(22rem, calc(100vh - 8rem));
      overflow: auto;
      display: grid;
      gap: 0.2rem;
    }
    .search-select-option {
      width: 100%;
      border-radius: 0.65rem;
      padding: 0.8rem 0.9rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      text-align: left;
      color: #16362d;
      background: #fff;
      white-space: nowrap;
      overflow: hidden;
      font-size: 0.875rem;
    }
    .search-select-option > span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
      min-width: 0;
    }
    .search-select-option:hover:not(:disabled) {
      background: #eef6f2;
    }
    .search-select-option:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .search-select-meta {
      flex-shrink: 0;
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #537369;
      background: #eef6f2;
      border-radius: 999px;
      padding: 0.1rem 0.45rem;
    }
    .search-select-empty {
      padding: 0.9rem;
      border-radius: 0.85rem;
      background: #f8fafc;
      color: #64748b;
      font-size: 0.9rem;
      text-align: center;
    }
  `]
})
export class SearchSelectComponent implements ControlValueAccessor {
  private host = inject(ElementRef<HTMLElement>);

  @Input() options: SearchSelectOption[] = [];
  @Input() placeholder = 'Select option';
  @Input() emptyMessage = 'No matching options.';
  @Input() searchPlaceholder = 'Search';
  @Input() searchable = true;
  @Input() disabled = false;

  open = false;
  query = '';
  value: any = null;
  panelStyle: Record<string, string> = {};

  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: any): void {
    this.value = value;
  }

  registerOnChange(fn: (value: any) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  markTouched() {
    this.onTouched();
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
  }

  toggle() {
    if (this.disabled) return;
    this.open = !this.open;
    if (this.open) {
      this.updatePanelPosition();
      return;
    }
    this.query = '';
  }

  select(option: SearchSelectOption) {
    if (option.disabled) return;
    this.value = option.value;
    this.onChange(option.value);
    this.onTouched();
    this.open = false;
    this.query = '';
    this.panelStyle = {};
  }

  selectedLabel() {
    return this.options.find((option) => option.value === this.value)?.label || '';
  }

  selectedMeta() {
    return this.options.find((option) => option.value === this.value)?.meta || '';
  }

  filteredOptions() {
    const query = this.query.trim().toLowerCase();
    if (!query) return this.options;
    return this.options.filter((option) => {
      const haystack = `${option.label} ${option.meta || ''} ${option.searchText || ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  private updatePanelPosition() {
    requestAnimationFrame(() => {
      const rect = this.host.nativeElement.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const belowSpace = viewportHeight - rect.bottom - 12;
      const aboveSpace = rect.top - 12;
      const openUpward = belowSpace < 280 && aboveSpace > belowSpace;
      const maxHeight = Math.max(160, Math.min(320, openUpward ? aboveSpace - 8 : belowSpace - 8));
      const top = openUpward
        ? Math.max(12, rect.top - Math.min(320, maxHeight + 56))
        : rect.bottom + 8;

      const panelWidth = Math.max(380, rect.width);
      // clamp left so panel doesn't overflow viewport
      const left = Math.min(rect.left, window.innerWidth - panelWidth - 8);

      this.panelStyle = {
        position: 'fixed',
        top: `${top}px`,
        left: `${Math.max(8, left)}px`,
        width: `${panelWidth}px`,
        zIndex: '1000',
        maxHeight: `${Math.max(200, maxHeight + 56)}px`
      };
    });
  }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: MouseEvent) {
    if (!this.open) return;
    const target = event.target as Node | null;
    if (target && !this.host.nativeElement.contains(target)) {
      this.open = false;
      this.query = '';
      this.panelStyle = {};
    }
  }

  @HostListener('document:keydown.escape')
  handleEscape() {
    if (!this.open) return;
    this.open = false;
    this.query = '';
    this.panelStyle = {};
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  handleViewportChange() {
    if (!this.open) return;
    this.updatePanelPosition();
  }
}
