import { Injectable, signal, computed, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class LayoutService {
  /** Platform ID for SSR/browser detection */
  private readonly platformId = inject(PLATFORM_ID);
  /** Expose router for template use (readonly) */
  public readonly router = inject(Router);

  /** Sidebar open state (signal) */
  private _sidebarOpen = signal(true);
  /** Computed: is sidebar open? */
  sidebarOpen = computed(() => this._sidebarOpen());
  /** Is mobile device (signal) */
  isMobile = signal(false);
  /** Is desktop device (computed) */
  isDesktop = computed(() => !this.isMobile());
  /** Is tablet device (computed) */
  isTablet = computed(() => {
    if (!isPlatformBrowser(this.platformId)) return false;
    const w = window.innerWidth;
    return w >= 640 && w < 1024;
  });

  /** Event: sidebar state changed (for analytics, etc) */
  onSidebarStateChange?: (open: boolean) => void;

  // Auto-close sidebar on mobile when navigating
  private autoCloseOnNavigation = true;

  constructor() {
    // Initialize responsive state
    this.updateResponsiveState();

    // Listen for window resize
    if (isPlatformBrowser(this.platformId)) {
      window.addEventListener('resize', () => this.updateResponsiveState());

      // Auto-close sidebar on route changes for mobile
      this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(() => {
        if (this.autoCloseOnNavigation && this.isMobile()) {
          this.closeSidebar();
        }
      });
    }
  }

  /**
   * Toggle sidebar state and emit event
   */
  toggleSidebar(): void {
    const next = !this._sidebarOpen();
    this._sidebarOpen.set(next);
    if (this.onSidebarStateChange) this.onSidebarStateChange(next);
  }

  /**
   * Open sidebar and emit event
   */
  openSidebar(): void {
    this._sidebarOpen.set(true);
    if (this.onSidebarStateChange) this.onSidebarStateChange(true);
  }

  /**
   * Close sidebar and emit event
   */
  closeSidebar(): void {
    this._sidebarOpen.set(false);
    if (this.onSidebarStateChange) this.onSidebarStateChange(false);
  }

  /**
   * Set sidebar state explicitly and emit event
   */
  setSidebarState(open: boolean): void {
    this._sidebarOpen.set(open);
    if (this.onSidebarStateChange) this.onSidebarStateChange(open);
  }

  /**
   * Toggle sidebar on all screen sizes for user control
   */
  toggleSidebarResponsive(): void {
    this.toggleSidebar();
  }

  /**
   * Close sidebar only on mobile devices
   */
  closeSidebarOnMobile(): void {
    if (this.isMobile()) {
      this.closeSidebar();
    }
  }

  /**
   * Handle keyboard events for accessibility
   */
  handleKeyboardEvent(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.sidebarOpen()) {
      this.closeSidebar();
      event.preventDefault();
    }
  }

  /**
   * Update responsive state based on window size
   * Improved: also triggers sidebar close if switching to mobile
   */
  private updateResponsiveState(): void {
    if (isPlatformBrowser(this.platformId)) {
      const w = window.innerWidth;
      const isMobileView = w < 640; // sm breakpoint for true mobile
      this.isMobile.set(isMobileView);

      // Auto-close sidebar when switching to mobile
      if (isMobileView && this.sidebarOpen()) {
        this.closeSidebar();
      }
    }
  }

  /**
   * Get current sidebar state for debugging
   */
  getSidebarState(): { open: boolean; isMobile: boolean; isTablet: boolean; isDesktop: boolean } {
    return {
      open: this.sidebarOpen(),
      isMobile: this.isMobile(),
      isTablet: this.isTablet(),
      isDesktop: this.isDesktop(),
    };
  }
}
