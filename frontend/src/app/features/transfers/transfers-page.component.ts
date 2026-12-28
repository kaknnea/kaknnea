import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-transfers-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-label">Logistics</div>
        <div class="pos-heading">Stock Transfers</div>
        <div class="pos-subtitle">Move stock between stores and finalize transfers.</div>
        <div class="mt-4 grid gap-3 md:grid-cols-3">
          <input
            class="pos-input"
            placeholder="From Store ID"
            type="number"
            [(ngModel)]="form.fromStoreId"
          />
          <input
            class="pos-input"
            placeholder="To Store ID"
            type="number"
            [(ngModel)]="form.toStoreId"
          />
          <input
            class="pos-input"
            placeholder="Product ID"
            type="number"
            [(ngModel)]="line.productId"
          />
          <input class="pos-input" placeholder="Qty" type="number" [(ngModel)]="line.quantity" />
        </div>
        <div class="mt-4 flex gap-2">
          <button class="pos-button" (click)="addLine()">Add Line</button>
          <button class="pos-secondary-button" (click)="create()">Create Transfer</button>
        </div>
      </div>

      <div class="pos-panel">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">Transfers</div>
            <div class="text-lg font-semibold text-slate-900">Recent requests</div>
          </div>
          <div class="pos-pill border-slate-200 bg-slate-50 text-slate-600">
            {{ transfers().length }} transfers
          </div>
        </div>
        <div class="mt-4 pos-list">
          @for (t of transfers(); track t) {
            <div class="pos-list-item">
              <div>
                <div class="font-semibold text-slate-900">
                  Transfer #{{ t.id }} - {{ t.status }}
                </div>
                <div class="text-xs text-slate-500">{{ t.fromStoreId }} -> {{ t.toStoreId }}</div>
              </div>
              <button class="pos-secondary-button min-h-[40px] px-3" (click)="complete(t.id)">
                Complete
              </button>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class TransfersPageComponent {
  private api = inject(ApiService);
  transfers = signal<any[]>([]);
  form: any = { fromStoreId: 1, toStoreId: 1, lines: [] };
  line: any = { productId: 1, quantity: 1 };

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any>('/api/inventory/transfers').subscribe(res => this.transfers.set(res || []));
  }

  addLine() {
    this.form.lines.push({ ...this.line });
  }

  create() {
    this.api.post('/api/inventory/transfers', this.form).subscribe(() => {
      this.form.lines = [];
      this.load();
    });
  }

  complete(id: number) {
    this.api.post(`/api/inventory/transfers/${id}/complete`, {}).subscribe(() => this.load());
  }
}
