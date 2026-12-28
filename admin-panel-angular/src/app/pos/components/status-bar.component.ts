import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgClass } from '@angular/common';

@Component({
  selector: 'pos-status-bar',
  imports: [RouterLink, NgClass],
  template: `
    <div
      class="flex items-center justify-between gap-2 border-b border-slate-200/50 bg-white/80 backdrop-blur px-4 py-2.5"
    >
      <!-- Left: Menu Toggle -->
      <button
        (click)="toggleMenu()"
        class="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-all active:scale-95"
        title="Toggle menu"
      >
        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
      </button>

      <!-- Right: Action Links -->
      <div class="flex items-center gap-2">
        <a
          routerLink="/cashdrawer"
          class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-all active:scale-95"
        >
          💰 Cash
        </a>
        <a
          routerLink="/salehistory"
          class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-all active:scale-95"
        >
          📊 Trans
        </a>
        <a
          routerLink="/draftsale"
          class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-all active:scale-95"
        >
          📄 Bills
        </a>
      </div>
    </div>
  `,
})
export class StatusBarComponent {
  @Input() shiftStatus: 'OPEN' | 'CLOSED' = 'CLOSED';
  @Input() staffName = 'សេវាកម្ម';
  @Input() online = true;
  @Output() menuToggled = new EventEmitter<boolean>();

  menuOpen = signal(false);

  toggleMenu() {
    this.menuOpen.update(v => !v);
    this.menuToggled.emit(this.menuOpen());
  }
}
