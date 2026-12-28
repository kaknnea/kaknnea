import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgClass } from '@angular/common';
import { Category } from '../models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'pos-category-tabs',
  imports: [NgClass, IconComponent],
  template: `
    <div class="flex gap-2 overflow-x-auto py-2 px-2" style="-webkit-overflow-scrolling: touch;">
      <button
        class="category-tab px-4 py-2.5 whitespace-nowrap rounded-full text-sm font-semibold transition-colors focus:outline-none"
        [ngClass]="
          selectedId === null
            ? 'bg-emerald-100 border border-emerald-300 text-emerald-800 shadow-sm'
            : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50'
        "
        (click)="select(null)"
        aria-label="All Items"
      >
        <app-icon
          name="inventory"
          size="1.25rem"
          ariaHidden="true"
          class="inline-block mr-1"
        ></app-icon>
        ទាំងអស់
      </button>
      @for (c of categories; track trackByCategoryId($index, c)) {
        <button
          class="category-tab px-4 py-2.5 whitespace-nowrap rounded-full text-sm font-semibold transition-colors focus:outline-none"
          [ngClass]="
            selectedId === c.id
              ? 'bg-emerald-100 border border-emerald-300 text-emerald-800 shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50'
          "
          (click)="select(c.id)"
          [title]="c.nameEn"
          [attr.aria-label]="c.nameEn"
        >
          <app-icon
            [name]="getCategoryIcon(c.nameEn)"
            size="1.25rem"
            ariaHidden="true"
            class="inline-block mr-1"
          ></app-icon>
          {{ c.nameKm }}
        </button>
      }
    </div>
  `,
})
export class CategoryTabsComponent {
  @Input() categories: Category[] = [];
  @Input() selectedId: number | null = null;
  @Output() selectedIdChange = new EventEmitter<number | null>();

  select(id: number | null) {
    this.selectedIdChange.emit(id);
  }

  trackByCategoryId(index: number, category: Category): number {
    return category.id;
  }

  getCategoryIcon(nameEn: string): string {
    const lower = nameEn.toLowerCase();
    if (lower.includes('coffee') || lower.includes('tea')) {
      // generic cafe/tea icon
      return 'local_cafe';
    }
    if (lower.includes('drink') || lower.includes('beverage')) return 'local_drink';
    if (lower.includes('food') || lower.includes('meal')) return 'restaurant';
    if (lower.includes('dessert') || lower.includes('sweet')) return 'cake';
    if (lower.includes('snack')) return 'popcorn';
    return 'category';
  }
}
