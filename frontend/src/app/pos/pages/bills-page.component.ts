import { Component, inject, signal } from '@angular/core';

import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-bills-page',
  imports: [],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-heading">Held Bills</div>
        <div class="pos-subtitle">Orders on hold</div>
      </div>
      <div class="pos-panel">
        <div class="pos-list">
          @for (h of holds(); track h) {
            <div class="pos-list-item">
              <div>
                <div class="font-semibold">#{{ h.id }} • {{ h.status }}</div>
                <div class="text-xs text-slate-500">Total: $ {{ h.grandTotal }}</div>
              </div>
              <button class="pos-secondary-button min-h-[40px] px-3" (click)="openHold(h)">
                Open
              </button>
            </div>
          }
        </div>
      </div>
    </div>
  `,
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
