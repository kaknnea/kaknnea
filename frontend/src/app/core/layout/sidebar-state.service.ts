import { Injectable, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SidebarStateService {
  private _minimized = signal(false);
  minimized = computed(() => this._minimized());

  toggleMinimize() {
    this._minimized.set(!this._minimized());
  }

  setMinimized(val: boolean) {
    this._minimized.set(val);
  }
}
