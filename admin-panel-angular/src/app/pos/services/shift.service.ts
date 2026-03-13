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
  storeId?: number | null;
  storeName?: string | null;
  salesTotal?: number | null;
  salesCount?: number | null;
  cashSales?: number | null;
  cashRefunds?: number | null;
  manualCashEvents?: number | null;
  approvedBy?: number | null;
  approvalNote?: string | null;
}

export interface ShiftClosePrecheck {
  shiftId: number;
  openHeldCount: number;
  inProgressCount: number;
  outstandingCreditAmount: number;
  blockers: string[];
}

@Injectable({ providedIn: 'root' })
export class ShiftService {
  currentShift = signal<Shift | null>(null);
  loading = signal(false);

  constructor(private api: ApiService) {}

  loadCurrent() {
    this.loading.set(true);
    this.api.get<Shift>('/api/shifts/current').subscribe({
      next: shift => {
        this.currentShift.set(shift || null);
      },
      error: () => {
        this.currentShift.set(null);
      },
      complete: () => this.loading.set(false),
    });
  }

  openShift(openingCash: number, storeId?: number | null) {
    return this.api.post<Shift>('/api/shifts/open', { openingCash, storeId: storeId ?? null });
  }

  closeShift(id: number, body: {
    closingCash: number;
    forceClose?: boolean;
    managerEmail?: string;
    managerPassword?: string;
    overrideReason?: string;
  }) {
    return this.api.post<Shift>(`/api/shifts/${id}/close`, body);
  }

  closePrecheck(id: number) {
    return this.api.get<ShiftClosePrecheck>(`/api/shifts/${id}/close-precheck`);
  }

  getCurrentShift() {
    return this.api.get<Shift>('/api/shifts/current').pipe(
      map((shift: Shift) => {
        return shift || null;
      })
    );
  }
}
