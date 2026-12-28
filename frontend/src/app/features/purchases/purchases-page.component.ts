import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-purchases-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-label">Procurement</div>
        <div class="pos-heading">Purchases</div>
        <div class="pos-subtitle">Create purchase orders and track deliveries.</div>
        <div class="mt-4 grid gap-3 md:grid-cols-3">
          <input
            class="pos-input"
            placeholder="Supplier ID"
            type="number"
            [(ngModel)]="form.supplierId"
          />
          <input
            class="pos-input"
            placeholder="Product ID"
            type="number"
            [(ngModel)]="line.productId"
          />
          <input class="pos-input" placeholder="Qty" type="number" [(ngModel)]="line.quantity" />
          <input
            class="pos-input"
            placeholder="Unit Cost"
            type="number"
            [(ngModel)]="line.unitCost"
          />
        </div>
        <div class="mt-4 flex gap-2">
          <button class="pos-button" (click)="addLine()">Add Line</button>
          <button class="pos-secondary-button" (click)="create()">Create Purchase</button>
        </div>
      </div>

      <div class="pos-panel">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">Purchase List</div>
            <div class="text-lg font-semibold text-slate-900">Recent orders</div>
          </div>
          <div class="pos-pill border-slate-200 bg-slate-50 text-slate-600">
            {{ purchases().length }} orders
          </div>
        </div>
        <div class="mt-4 pos-list">
          @for (p of purchases(); track p) {
            <div class="pos-list-item">
              <div>
                <div class="font-semibold text-slate-900">
                  Purchase #{{ p.id }} - {{ p.status }}
                </div>
                <div class="text-xs text-slate-500">
                  Supplier {{ p.supplierId }} | Total {{ p.totalAmount }}
                </div>
              </div>
              <div class="flex gap-2">
                <button class="pos-secondary-button min-h-[40px] px-3" (click)="receive(p.id)">
                  Receive
                </button>
                <button class="pos-secondary-button min-h-[40px] px-3" (click)="pay(p.id)">
                  Pay
                </button>
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class PurchasesPageComponent {
  private api = inject(ApiService);
  purchases = signal<any[]>([]);
  form: any = { supplierId: 1, taxRate: 0, lines: [] };
  line: any = { productId: 1, quantity: 1, unitCost: 1 };

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any>('/api/purchases').subscribe(res => this.purchases.set(res || []));
  }

  addLine() {
    this.form.lines.push({ ...this.line });
  }

  create() {
    this.api.post('/api/purchases', this.form).subscribe(() => {
      this.form.lines = [];
      this.load();
    });
  }

  receive(id: number) {
    this.api.post(`/api/purchases/${id}/receive`, {}).subscribe(() => this.load());
  }

  pay(id: number) {
    const amount = prompt('Pay amount') || '0';
    this.api
      .post(`/api/purchases/${id}/pay`, { amount: Number(amount) })
      .subscribe(() => this.load());
  }
}
