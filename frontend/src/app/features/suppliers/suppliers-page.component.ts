import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgFor } from '@angular/common';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-suppliers-page',
  standalone: true,
  imports: [FormsModule, NgFor],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-label">Vendors</div>
        <div class="pos-heading">Suppliers</div>
        <div class="pos-subtitle">Maintain vendor contacts for purchasing.</div>
        <div class="mt-4 grid gap-3 md:grid-cols-2">
          <input class="pos-input" placeholder="Name" [(ngModel)]="form.name" />
          <input class="pos-input" placeholder="Phone" [(ngModel)]="form.phone" />
          <input class="pos-input" placeholder="Email" [(ngModel)]="form.email" />
          <input class="pos-input" placeholder="Address" [(ngModel)]="form.address" />
        </div>
        <div class="mt-4 flex gap-2">
          <button class="pos-button" (click)="create()">Add Supplier</button>
          <button class="pos-secondary-button" (click)="load()">Refresh</button>
        </div>
      </div>

      <div class="pos-panel">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">Supplier List</div>
            <div class="text-lg font-semibold text-slate-900">Active suppliers</div>
          </div>
          <div class="pos-pill border-slate-200 bg-slate-50 text-slate-600">{{ suppliers().length }} vendors</div>
        </div>
        <div class="mt-4 pos-list">
          <div *ngFor="let s of suppliers()" class="pos-list-item">
            <div>
              <div class="font-semibold text-slate-900">{{ s.name }}</div>
              <div class="text-xs text-slate-500">{{ s.phone }}</div>
            </div>
            <div class="text-xs text-slate-500">{{ s.email }}</div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class SuppliersPageComponent {
  private api = inject(ApiService);
  suppliers = signal<any[]>([]);
  form: any = { name: '', phone: '', email: '', address: '' };

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any>('/api/suppliers').subscribe(res => this.suppliers.set(res || []));
  }

  create() {
    this.api.post('/api/suppliers', this.form).subscribe(() => {
      this.form = { name: '', phone: '', email: '', address: '' };
      this.load();
    });
  }
}
