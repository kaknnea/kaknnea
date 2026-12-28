import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgClass } from '@angular/common';
import { Category } from '../models/product.model';

@Component({
  selector: 'pos-category-tabs',
  imports: [NgClass],
  template: `
    <div
      class="flex gap-3 overflow-x-auto scrollbar-thin scrollbar-thumb-blue-200 scrollbar-track-blue-50 py-2 px-1"
      style="-webkit-overflow-scrolling: touch;"
    >
      <button
        class="category-tab flex flex-col items-center justify-center min-w-[110px] max-w-[140px] px-4 py-3 rounded-2xl font-semibold text-xs transition-all border-2 border-transparent focus:outline-none focus:ring-2 focus:ring-blue-300 shadow-md"
        [ngClass]="
          selectedId === null
            ? 'active bg-blue-600 text-white scale-105 border-blue-600 shadow-lg'
            : 'bg-white text-slate-700 hover:bg-blue-50 hover:border-blue-300 border-slate-200'
        "
        (click)="select(null)"
        aria-label="All Items"
      >
        <span class="text-2xl mb-1">📦</span>
        <span class="font-bold text-base mt-1">ទាំងអស់</span>
        <span
          class="text-[11px] mt-0.5"
          [ngClass]="selectedId === null ? 'text-white/80' : 'text-slate-500'"
          >All Items</span
        >
        @if (selectedId === null) {
          <span class="text-xl mt-2">✓</span>
        }
      </button>
      @for (c of categories; track trackByCategoryId($index, c)) {
        <button
          class="category-tab flex flex-col items-center justify-center min-w-[110px] max-w-[140px] px-4 py-3 rounded-2xl font-semibold text-xs transition-all border-2 border-transparent focus:outline-none focus:ring-2 focus:ring-blue-300 shadow-md"
          [ngClass]="
            selectedId === c.id
              ? 'active bg-blue-600 text-white scale-105 border-blue-600 shadow-lg'
              : 'bg-white text-slate-700 hover:bg-blue-50 hover:border-blue-300 border-slate-200'
          "
          (click)="select(c.id)"
          [title]="c.nameEn"
          [attr.aria-label]="c.nameEn"
        >
          <span class="text-2xl mb-1">{{ getCategoryIcon(c.nameEn) }}</span>
          <span class="font-bold text-base mt-1">{{ c.nameKm }}</span>
          <span
            class="text-[11px] mt-0.5"
            [ngClass]="selectedId === c.id ? 'text-white/80' : 'text-slate-500'"
            >{{ c.nameEn }}</span
          >
          @if (selectedId === c.id) {
            <span class="text-xl mt-2">✓</span>
          }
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
    if (lower.includes('coffee')) return '☕';
    if (lower.includes('tea')) return '🍵';
    if (lower.includes('drink') || lower.includes('beverage')) return '🥤';
    if (lower.includes('food') || lower.includes('meal')) return '🍽️';
    if (lower.includes('dessert') || lower.includes('sweet')) return '🍰';
    if (lower.includes('snack')) return '🍿';
    return '📋';
  }
}
