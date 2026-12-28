import { Component, inject, OnInit, OnDestroy, HostListener } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { NgClass } from '@angular/common';
import { authSignal, clearAuth } from '../auth/auth.store';
import { LayoutService } from './layout.service';
import { ToastContainerComponent } from '../components/toast-container.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { NotificationContainerComponent } from '../../shared/components/notification-container/notification-container.component';
import { SidebarStateService } from './sidebar-state.service';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgClass,
    ToastContainerComponent,
    LoadingOverlayComponent,
    NotificationContainerComponent,
  ],
  template: `
    <div class="pos-shell">
      <app-toast-container></app-toast-container>
      <app-loading-overlay></app-loading-overlay>
      <app-notification-container></app-notification-container>
      <div class="flex min-h-screen">
        <!-- Sidebar Overlay (Mobile) -->
        @if (layout.sidebarOpen() && layout.isMobile()) {
          <div
            class="fixed inset-0 z-30 bg-gray-900/50 lg:hidden"
            (click)="toggleSidebar()"
            role="presentation"
            aria-hidden="true"
          ></div>
        }

        <!-- Sidebar -->
        <aside
          class="pos-sidebar"
          [class.hidden]="!layout.sidebarOpen()"
          [class.sidebar-min]="sidebarState.minimized()"
          [attr.aria-hidden]="!layout.sidebarOpen()"
          role="navigation"
          aria-label="Main navigation"
        >
          <div class="flex items-center gap-3 mb-8">
            <div
              class="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white"
            >
              K
            </div>
            <div class="flex-1">
              <div class="text-lg font-semibold text-gray-900">KAKNNEA</div>
              <div class="text-xs text-gray-500">POS Console</div>
            </div>
            <!-- Sidebar Close Button -->
            <button
              class="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              (click)="toggleSidebar()"
              [attr.aria-label]="'Close menu'"
            >
              <span class="text-lg">✕</span>
            </button>
            <!-- Sidebar Min/Max Button -->
            <button
              class="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              (click)="toggleSidebarMin()"
              [attr.aria-label]="sidebarState.minimized() ? 'Expand sidebar' : 'Minimize sidebar'"
            >
              <span class="text-lg">{{ sidebarState.minimized() ? '⮞' : '⮜' }}</span>
            </button>
          </div>

          <!-- Sidebar Navigation Menu -->
          <nav class="flex flex-col gap-2">
            @if (can('POS_SALE')) {
              <a
                routerLink="/pos"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">🧾</span>
                <span class="text-sm font-medium">POS</span>
              </a>
            }
            @if (can('POS_SALE')) {
              <a
                routerLink="/dashboard"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">📊</span>
                <span class="text-sm font-medium">Dashboard</span>
              </a>
            }
            @if (can('SHIFT_MANAGE')) {
              <a
                routerLink="/shifts"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">⏱️</span>
                <span class="text-sm font-medium">Shifts</span>
              </a>
            }
            @if (can('PRODUCT_MANAGE')) {
              <a
                routerLink="/products"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">📦</span>
                <span class="text-sm font-medium">Products</span>
              </a>
            }
            @if (can('PRODUCT_MANAGE')) {
              <a
                routerLink="/tables"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">🪑</span>
                <span class="text-sm font-medium">Tables</span>
              </a>
            }
            @if (can('PERM_MODIFIER_MANAGE') || can('PRODUCT_MANAGE')) {
              <a
                routerLink="/modifiers"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">🧩</span>
                <span class="text-sm font-medium">Modifiers</span>
              </a>
            }
            @if (can('CUSTOMER_MANAGE')) {
              <a
                routerLink="/customers"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">👥</span>
                <span class="text-sm font-medium">Customers</span>
              </a>
            }
            @if (can('USERS_MANAGE')) {
              <a
                routerLink="/users"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">🧑‍💼</span>
                <span class="text-sm font-medium">Users</span>
              </a>
            }
            @if (can('REPORTS_VIEW')) {
              <a
                routerLink="/reports"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">📈</span>
                <span class="text-sm font-medium">Reports</span>
              </a>
            }
            @if (can('SETTINGS_MANAGE')) {
              <a
                routerLink="/settings"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">⚙️</span>
                <span class="text-sm font-medium">Settings</span>
              </a>
            }
            @if (can('INVENTORY_MANAGE')) {
              <a
                routerLink="/inventory"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">📊</span>
                <span class="text-sm font-medium">Inventory</span>
              </a>
            }
            @if (can('SUPPLIER_MANAGE')) {
              <a
                routerLink="/suppliers"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">🏭</span>
                <span class="text-sm font-medium">Suppliers</span>
              </a>
            }
            @if (can('PURCHASE_MANAGE')) {
              <a
                routerLink="/purchases"
                routerLinkActive="sidebar-nav-active"
                class="sidebar-nav-link"
                (click)="closeSidebarMobile()"
              >
                <span class="sidebar-nav-icon">🧾</span>
                <span class="text-sm font-medium">Purchases</span>
              </a>
            }
          </nav>
        </aside>
        <div class="flex min-h-screen flex-1 flex-col">
          <header class="sticky top-0 z-20 border-b border-gray-200 bg-white shadow-sm">
            <div class="flex items-center justify-between gap-4 px-6 py-2.5">
              <!-- Left: Brand + Menu Toggle -->
              <div class="flex items-center gap-6">
                <div class="flex items-center gap-3">
                  <div
                    class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-xs font-bold text-white shadow-sm"
                  >
                    K
                  </div>
                  <div>
                    <div class="text-sm font-semibold text-gray-900">KAKNNEA</div>
                    <div class="text-xs text-gray-500">POS Console</div>
                  </div>
                </div>

                <!-- Hamburger Menu Button -->
                @if (layout.isMobile() || !layout.sidebarOpen()) {
                  <button
                    class="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors lg:hidden"
                    (click)="toggleSidebar()"
                    [attr.aria-label]="layout.sidebarOpen() ? 'Close menu' : 'Open menu'"
                    [attr.aria-expanded]="layout.sidebarOpen()"
                    type="button"
                  >
                    <span class="text-lg">☰</span>
                  </button>
                }

                <!-- Desktop Close Button (when sidebar is open) -->
                @if (!layout.isMobile() && layout.sidebarOpen()) {
                  <button
                    class="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
                    (click)="toggleSidebar()"
                    [attr.aria-label]="'Close menu'"
                    [attr.aria-expanded]="layout.sidebarOpen()"
                    type="button"
                  >
                    <span class="text-lg">✕</span>
                  </button>
                }
              </div>

              <!-- Center: Status (if on POS page) -->
              <div class="hidden flex-1 items-center justify-center gap-2 text-xs md:flex">
                <span
                  class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600"
                >
                  🟢 Live
                </span>
              </div>

              <!-- Right: Actions -->
              <div class="flex items-center gap-2">
                <div class="hidden items-center gap-2 md:flex">
                  <a
                    routerLink="/cashdrawer"
                    class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    >💰 Cash</a
                  >
                  <a
                    routerLink="/transactions"
                    class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    >📊 Trans</a
                  >
                  <a
                    routerLink="/bills"
                    class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    >📄 Bills</a
                  >
                </div>
                <div class="group relative">
                  <div
                    class="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 text-xs font-bold text-white cursor-pointer hover:shadow-md transition-all"
                  >
                    {{ initials() }}
                  </div>
                  <div
                    class="absolute right-0 top-10 hidden group-hover:block whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-xs text-white shadow-lg z-50"
                  >
                    {{ authSignal().user?.email }}
                  </div>
                </div>
                <button
                  class="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition-all hover:bg-red-100 active:scale-95"
                  (click)="logout()"
                >
                  Logout
                </button>
              </div>
            </div>
          </header>
          <main class="flex-1 overflow-auto bg-slate-50">
            <div class="p-1">
              <router-outlet></router-outlet>
            </div>
          </main>
        </div>
      </div>
    </div>
  `,
})
export class AppShellComponent implements OnInit, OnDestroy {
  authSignal = authSignal;
  layout = inject(LayoutService);
  sidebarState = inject(SidebarStateService);

  ngOnInit(): void {
    // Component initialization if needed
  }

  ngOnDestroy(): void {
    // Cleanup if needed
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    this.layout.handleKeyboardEvent(event);
  }

  can(permission: string) {
    const perms = this.authSignal().user?.permissions || [];
    return perms.includes(permission);
  }

  initials() {
    const name = this.authSignal().user?.fullName || '';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    return parts
      .slice(0, 2)
      .map(p => p[0].toUpperCase())
      .join('');
  }

  toggleSidebar() {
    this.layout.toggleSidebarResponsive();
  }

  toggleSidebarMin() {
    this.sidebarState.toggleMinimize();
  }

  closeSidebarMobile() {
    this.layout.closeSidebarOnMobile();
  }

  logout() {
    clearAuth();
    window.location.href = '/login';
  }
}
