import { Injectable, signal, computed } from '@angular/core';

export interface LoadingState {
  id: string;
  message?: string;
  showSpinner?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private loadingStates = signal<Map<string, LoadingState>>(new Map());

  // Computed signal for active loading states
  activeLoadings = computed(() => Array.from(this.loadingStates().values()));

  // Computed signal for global loading state
  isLoading = computed(() => this.loadingStates().size > 0);

  // Computed signal for loading message
  loadingMessage = computed(() => {
    const states = this.activeLoadings();
    if (states.length === 0) return '';
    if (states.length === 1) return states[0].message || 'Loading...';
    return `${states.length} operations in progress...`;
  });

  /**
   * Start a loading operation
   */
  startLoading(id: string, message?: string, showSpinner = true): void {
    const state: LoadingState = {
      id,
      message: message || 'Loading...',
      showSpinner
    };

    this.loadingStates.update(states => {
      const newStates = new Map(states);
      newStates.set(id, state);
      return newStates;
    });
  }

  /**
   * Stop a loading operation
   */
  stopLoading(id: string): void {
    this.loadingStates.update(states => {
      const newStates = new Map(states);
      newStates.delete(id);
      return newStates;
    });
  }

  /**
   * Check if a specific operation is loading
   */
  isOperationLoading(id: string): boolean {
    return this.loadingStates().has(id);
  }

  /**
   * Update loading message for an operation
   */
  updateLoadingMessage(id: string, message: string): void {
    this.loadingStates.update(states => {
      const newStates = new Map(states);
      const existing = newStates.get(id);
      if (existing) {
        newStates.set(id, { ...existing, message });
      }
      return newStates;
    });
  }

  /**
   * Clear all loading states
   */
  clearAll(): void {
    this.loadingStates.set(new Map());
  }

  /**
   * Get loading state for a specific operation
   */
  getLoadingState(id: string): LoadingState | undefined {
    return this.loadingStates().get(id);
  }
}