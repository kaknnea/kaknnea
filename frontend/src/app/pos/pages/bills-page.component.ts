import { Component, inject, signal } from '@angular/core';
import { CommonModule, NgFor } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-bills-page',
  standalone: true,
  imports: [CommonModule, NgFor],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-heading">Held Bills</div>
        <div class="pos-subtitle">Orders on hold</div>
      </div>
      <div class="pos-panel">
        <div class="pos-list">
          <div *ngFor="let h of holds()" class="pos-list-item">
            <div>
              <div class="font-semibold">#{{ h.id }} • {{ h.status }}</div>
              <div class="text-xs text-slate-500">Total: $ {{ h.grandTotal }}</div>
            </div>
            <button class="pos-secondary-button min-h-[40px] px-3" (click)="openHold(h)">Open</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class BillsPageComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  holds = signal<any[]>([]);

  constructor() {
    this.api.get<any[]>('/api/pos/sales?status=HOLD').subscribe(res => this.holds.set(res || []));
  }

  openHold(hold: any) {
    this.router.navigate(['/pos'], { queryParams: { holdId: hold?.id } });
  }
}
