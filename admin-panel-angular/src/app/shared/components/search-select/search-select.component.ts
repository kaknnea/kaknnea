import { CommonModule, NgStyle } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  forwardRef,
  inject,
} from '@angular/core';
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
  imports: [CommonModule, FormsModule, IconComponent, NgStyle],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SearchSelectComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="search-select"
      [class.search-select-open]="open"
      [class.search-select-compact]="density === 'compact'"
    >
      <button
        type="button"
        class="pos-input search-select-trigger"
        [disabled]="disabled"
        (click)="toggle()"
        (blur)="markTouched()"
      >
        <span class="search-select-trigger-value">
          <span class="search-select-trigger-label">{{ selectedLabel() || placeholder }}</span>
          @if (selectedMeta()) {
            <span class="search-select-trigger-meta">{{ selectedMeta() }}</span>
          }
        </span>
        <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
      </button>

      @if (open) {
        <div class="search-select-panel" [ngStyle]="panelStyle">
          @if (searchable) {
            <input
              class="pos-input search-select-input"
              [(ngModel)]="query"
              [placeholder]="searchPlaceholder"
              autocomplete="off"
            />
          }
          @if (addNewLabel) {
            <button
              type="button"
              class="search-select-add-new"
              (pointerdown)="handleAddNewPointerDown($event)"
              (click)="handleAddNew()"
            >
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
              <span>{{ addNewLabel }}</span>
            </button>
          }
          <div class="search-select-list">
            @for (option of filteredOptions(); track option) {
              <button
                type="button"
                class="search-select-option"
                [class.search-select-option-selected]="option.value === value"
                [disabled]="option.disabled"
                (pointerdown)="selectOnPointerDown(option, $event)"
                (click)="select(option)"
              >
                <span>{{ option.label }}</span>
                @if (option.meta) {
                  <span class="search-select-meta">{{ option.meta }}</span>
                }
              </button>
            }
            @if (!filteredOptions().length) {
              <div class="search-select-empty">
                {{ emptyMessage }}
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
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
      .search-select-add-new {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        width: 100%;
        min-height: 2.7rem;
        border: 0;
        border-radius: 0.65rem;
        background: #f8fafc;
        color: #2563eb;
        padding: 0.65rem 0.85rem;
        font-size: 0.9rem;
        font-weight: 700;
        text-align: left;
        cursor: pointer;
      }
      .search-select-add-new:hover {
        background: #eff6ff;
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
      .search-select-compact .search-select-panel {
        gap: 0;
        border-radius: 0.35rem;
        border-color: #cbd5e1;
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.18);
        padding: 0.35rem;
        overflow: hidden;
      }
      .search-select-compact .search-select-input {
        min-height: 2.25rem;
        border-radius: 0.25rem;
        margin-bottom: 0.35rem;
        padding: 0.4rem 0.6rem !important;
        font-size: 0.86rem;
        font-weight: 500;
      }
      .search-select-compact .search-select-list {
        max-height: min(15.5rem, calc(100vh - 8rem));
        gap: 0;
      }
      .search-select-compact .search-select-add-new {
        min-height: 2.15rem;
        border-radius: 0;
        border-bottom: 1px solid #dbe3ef;
        background: #eef2f6;
        color: #15803d;
        padding: 0.35rem 0.6rem;
        font-size: 0.84rem;
        font-weight: 800;
      }
      .search-select-compact .search-select-add-new:hover {
        background: #e2e8f0;
      }
      .search-select-compact .search-select-option {
        min-height: 2.25rem;
        border-radius: 0;
        border-bottom: 1px solid #edf2f7;
        padding: 0.35rem 0.6rem;
        color: #334155;
        font-size: 0.86rem;
        font-weight: 650;
        line-height: 1.2;
      }
      .search-select-compact .search-select-option:last-child {
        border-bottom: 0;
      }
      .search-select-compact .search-select-option:hover:not(:disabled),
      .search-select-compact .search-select-option-selected {
        background: #158a10;
        color: #ffffff;
      }
      .search-select-compact .search-select-option:hover:not(:disabled) .search-select-meta,
      .search-select-compact .search-select-option-selected .search-select-meta {
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
      }
      .search-select-compact .search-select-meta {
        border-radius: 0.25rem;
        background: #eef6f2;
        color: #537369;
        padding: 0.16rem 0.45rem;
        font-size: 0.66rem;
        font-weight: 850;
        line-height: 1.1;
      }
    `,
  ],
})
export class SearchSelectComponent implements ControlValueAccessor {
  private host = inject(ElementRef<HTMLElement>);

  @Input() options: SearchSelectOption[] = [];
  @Input() placeholder = 'Select option';
  @Input() emptyMessage = 'No matching options.';
  @Input() searchPlaceholder = 'Search';
  @Input() searchable = true;
  @Input() disabled = false;
  @Input() density: 'default' | 'compact' = 'default';
  @Input() panelMinWidth = 380;
  @Input() addNewLabel = '';
  @Output() addNew = new EventEmitter<string>();

  open = false;
  query = '';
  value: any = null;
  panelStyle: Record<string, string> = {};
  private handledAddNewPointerDown = false;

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

  selectOnPointerDown(option: SearchSelectOption, event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.select(option);
  }

  handleAddNew() {
    if (this.handledAddNewPointerDown) return;
    this.completeAddNew();
  }

  private completeAddNew() {
    this.addNew.emit(this.query.trim());
    this.open = false;
    this.query = '';
    this.panelStyle = {};
    this.onTouched();
  }

  handleAddNewPointerDown(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.handledAddNewPointerDown = true;
    this.completeAddNew();
    setTimeout(() => {
      this.handledAddNewPointerDown = false;
    });
  }

  selectedLabel() {
    return this.options.find(option => option.value === this.value)?.label || '';
  }

  selectedMeta() {
    return this.options.find(option => option.value === this.value)?.meta || '';
  }

  filteredOptions() {
    const query = this.query.trim().toLowerCase();
    if (!query) return this.options;
    return this.options.filter(option => {
      const haystack =
        `${option.label} ${option.meta || ''} ${option.searchText || ''}`.toLowerCase();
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
      const preferredHeight = this.density === 'compact' ? 260 : 320;
      const maxHeight = Math.max(
        150,
        Math.min(preferredHeight, openUpward ? aboveSpace - 8 : belowSpace - 8)
      );
      const top = openUpward
        ? Math.max(12, rect.top - Math.min(preferredHeight, maxHeight + 56))
        : rect.bottom + 8;

      const panelWidth = Math.min(Math.max(this.panelMinWidth, rect.width), window.innerWidth - 16);
      // clamp left so panel doesn't overflow viewport
      const left = Math.min(rect.left, window.innerWidth - panelWidth - 8);

      this.panelStyle = {
        position: 'fixed',
        top: `${top}px`,
        left: `${Math.max(8, left)}px`,
        width: `${panelWidth}px`,
        zIndex: '1000',
        maxHeight: `${Math.max(200, maxHeight + 56)}px`,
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
