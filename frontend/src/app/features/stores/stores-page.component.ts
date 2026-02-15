import { Component, inject, signal } from '@angular/core';
import { NgFor } from '@angular/common';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-stores-page',
  standalone: true,
  imports: [NgFor],
  template: `
    <div class="pos-page">
      <div class="pos-panel">
        <div class="pos-label">Locations</div>
        <div class="pos-heading">Stores</div>
        <div class="pos-subtitle">Multi-store configuration and contact info.</div>
        <div class="mt-4 pos-list">
          <div *ngFor="let s of stores()" class="pos-list-item">
            <div>
              <div class="font-semibold text-slate-900">{{ s.name }}</div>
              <div class="text-xs text-slate-500">{{ s.address }}</div>
            </div>
            <div class="text-xs text-slate-500">{{ s.phone }}</div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class StoresPageComponent {
  private api = inject(ApiService);
  stores = signal<any[]>([]);

  constructor() {
    this.api.get<any>('/api/stores').subscribe(res => this.stores.set(res || []));
  }
}
