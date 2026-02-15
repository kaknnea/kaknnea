import { Injectable, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';
import { map } from 'rxjs/operators';

export interface Shift {
  id: number;
  status: 'OPEN' | 'CLOSED' | 'PENDING_APPROVAL';
  openedAt: string;
  closedAt?: string | null;
  openingCash: number;
  closingCash?: number | null;
  expectedCash?: number | null;
  variance?: number | null;
  salesTotal?: number | null;
  salesCount?: number | null;
  approvedBy?: number | null;
  approvalNote?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ShiftService {
  currentShift = signal<Shift | null>(null);
  loading = signal(false);

  constructor(private api: ApiService) {}

  loadCurrent() {
    this.loading.set(true);
    this.api.get<Shift[]>('/api/shifts').subscribe({
      next: shifts => {
        const open = (shifts || []).find(s => s.status === 'OPEN');
        this.currentShift.set(open || null);
      },
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false)
    });
  }

  openShift(openingCash: number) {
    return this.api.post<Shift>('/api/shifts/open', { openingCash });
  }

  closeShift(id: number, closingCash: number) {
    return this.api.post<Shift>(`/api/shifts/${id}/close`, { closingCash });
  }

  getCurrentShift() {
    return this.api.get<Shift[]>('/api/shifts').pipe(
      map((shifts: Shift[]) => {
        return (shifts || []).find(s => s.status === 'OPEN') || null;
      })
    );
  }}