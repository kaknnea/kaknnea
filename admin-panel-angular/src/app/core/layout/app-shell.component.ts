import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { authSignal, clearAuth, hasAuthPermission, hasAuthRole } from '../auth/auth.store';
import { LayoutService } from './layout.service';
import { SidebarStateService } from './sidebar-state.service';
import { ApiService } from '../services/api.service';
import { I18nService } from '../services/i18n.service';
import { ToastService } from '../services/toast.service';
import { ToastContainerComponent } from '../components/toast-container.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { NotificationContainerComponent } from '../../shared/components/notification-container/notification-container.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  APP_NAV_DOMAINS,
  APP_NAV_ITEMS,
  NavigationDomain,
  NavigationItem,
} from '../navigation/navigation.config';

interface SidebarGroup extends NavigationDomain {
  items: NavigationItem[];
}

type ShellRoleProfile = 'cashier' | 'manager' | 'admin';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgClass,
    FormsModule,
    ToastContainerComponent,
    LoadingOverlayComponent,
    NotificationContainerComponent,
    IconComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrls: ['./app-shell.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent implements OnDestroy {
  private router = inject(Router);
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);

  authSignal = authSignal;
  layout = inject(LayoutService);
  sidebarState = inject(SidebarStateService);
  language = this.i18n.lang;
  businessSettings = signal<{ logoUrl?: string }>({ logoUrl: '' });
  businessLogoUrl = computed(() => this.businessSettings().logoUrl || '');
  accountMenuOpen = signal(false);
  profileModalOpen = signal(false);
  passwordModalOpen = signal(false);
  passwordSaving = signal(false);
  passwordForm = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  };

  permissionSet = computed(() => new Set(this.authSignal().user?.permissions || []));
  roleSet = computed(() => new Set(this.authSignal().user?.roles || []));
  isElevatedAdmin = computed(() => {
    const roles = this.roleSet();
    return roles.has('OWNER') || roles.has('ADMIN') || roles.has('SYSTEM_ADMIN');
  });
  isSystemAdmin = computed(() => {
    return this.roleSet().has('SYSTEM_ADMIN');
  });
  roleProfile = computed<ShellRoleProfile>(() => {
    const roles = this.roleSet();
    if (roles.has('OWNER') || roles.has('ADMIN') || roles.has('ACCOUNTANT')) {
      return 'admin';
    }
    if (roles.has('MANAGER')) {
      return 'manager';
    }
    return 'cashier';
  });

  readonly sidebarGroups = computed<SidebarGroup[]>(() => {
    // Add language signal dependency so sidebar updates on language change
    this.i18n.lang();
    return this.getDomainOrder()
      .flatMap(domainId =>
        APP_NAV_DOMAINS.filter(domain => domain.id === domainId).map(domain => {
          const items = APP_NAV_ITEMS.filter(
            item =>
              item.domain === domain.id && item.status !== 'hidden' && this.canAccessItem(item)
          );
          return { ...domain, items };
        })
      )
      .filter(domain => domain.items.length > 0);
  });

  constructor() {
    this.api.get<any>('/api/settings/business').subscribe({
      next: res => {
        this.businessSettings.set(res || { logoUrl: '' });
      },
    });

    effect(
      () => {
        this.sidebarState.ensureGroups(
          this.sidebarGroups().map(group => ({
            name: group.label,
            defaultOpen: group.defaultOpen,
          }))
        );
        this.openActiveGroup();
      },
      { allowSignalWrites: true }
    );

    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(() => {
      this.openActiveGroup();
    });
  }

  can(permission?: string) {
    if (!permission) return true;
    if (this.isElevatedAdmin()) return true;
    // Also check if this permission maps to a role the user already has
    const roleMap: Record<string, string[]> = {
      EXPENSE_MANAGE: ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'],
      REPORT_VIEW: ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'],
      REPORTS_VIEW: ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'],
      SUPPLIER_MANAGE: ['OWNER', 'ADMIN', 'MANAGER'],
      PURCHASE_MANAGE: ['OWNER', 'ADMIN', 'MANAGER'],
      INVENTORY_MANAGE: ['OWNER', 'ADMIN', 'MANAGER'],
    };
    const roles = roleMap[permission];
    if (roles?.some(r => hasAuthRole(r))) return true;
    return hasAuthPermission(permission);
  }

  canAccessItem(item: NavigationItem) {
    if (item.status === 'hidden') {
      return false;
    }
    if (item.domain === 'tools') {
      return this.isSystemAdmin();
    }
    return this.can(item.permission);
  }

  isItemNavigable(item: NavigationItem) {
    return item.status === 'live' && !!item.path;
  }

  isGroupOpen(groupName: string) {
    return this.sidebarState.groups()[groupName] ?? true;
  }

  toggleGroup(groupName: string) {
    if (this.sidebarState.minimized() && !this.layout.isMobile()) {
      this.sidebarState.setMinimized(false);
      this.sidebarState.setGroupState(groupName, true);
      return;
    }
    this.sidebarState.toggleGroup(groupName);
  }

  isItemActive(path: string) {
    return this.router.isActive(path, {
      paths: 'subset',
      queryParams: 'ignored',
      fragment: 'ignored',
      matrixParams: 'ignored',
    });
  }

  toggleSidebar() {
    this.layout.toggleSidebarResponsive();
  }

  toggleSidebarMin() {
    const next = !this.sidebarState.minimized();
    this.sidebarState.setMinimized(next);
    if (next) {
      for (const group of this.sidebarGroups()) {
        this.sidebarState.setGroupState(group.label, false);
      }
      return;
    }
    this.openActiveGroup();
  }

  closeSidebarMobile() {
    this.layout.closeSidebarOnMobile();
  }

  private activeNavGroup = signal<string | null>(null);
  private topNavNavigateTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly topNavNavigateDelayMs = 90;

  navDropdownOpen() {
    return this.activeNavGroup() !== null;
  }
  navGroupOpen(name: string) {
    return this.activeNavGroup() === name;
  }
  toggleNavGroup(name: string) {
    this.cancelPendingMenuNavigation();
    this.accountMenuOpen.set(false);
    this.activeNavGroup.set(this.activeNavGroup() === name ? null : name);
  }
  closeNavDropdowns() {
    this.activeNavGroup.set(null);
    this.closeSidebarMobile();
  }
  closeFloatingMenus() {
    this.activeNavGroup.set(null);
    this.accountMenuOpen.set(false);
  }

  navigateFromMenu(event: MouseEvent, item: NavigationItem, mobile = false) {
    if (!this.isItemNavigable(item) || !item.path) {
      return;
    }

    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      this.closeFloatingMenus();
      if (mobile) {
        this.closeSidebarMobile();
      }
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    this.closeFloatingMenus();
    if (mobile) {
      this.closeSidebarMobile();
    }

    this.cancelPendingMenuNavigation();

    const path = item.path;
    const queryParams = item.queryParams;
    this.topNavNavigateTimer = setTimeout(() => {
      this.topNavNavigateTimer = null;
      void this.router.navigate([path], { queryParams });
    }, this.topNavNavigateDelayMs);
  }

  private cancelPendingMenuNavigation() {
    if (this.topNavNavigateTimer) {
      clearTimeout(this.topNavNavigateTimer);
      this.topNavNavigateTimer = null;
    }
  }

  toggleAccountMenu() {
    this.activeNavGroup.set(null);
    this.accountMenuOpen.update(open => !open);
  }

  openProfileModal() {
    this.accountMenuOpen.set(false);
    this.profileModalOpen.set(true);
  }

  closeProfileModal() {
    this.profileModalOpen.set(false);
  }

  openPasswordModal() {
    this.accountMenuOpen.set(false);
    this.passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
    this.passwordModalOpen.set(true);
  }

  closePasswordModal() {
    if (this.passwordSaving()) {
      return;
    }
    this.passwordModalOpen.set(false);
    this.passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
  }

  submitPasswordChange() {
    if (this.passwordSaving()) {
      return;
    }
    if (
      !this.passwordForm.currentPassword ||
      !this.passwordForm.newPassword ||
      !this.passwordForm.confirmPassword
    ) {
      this.toast.error(this.t('shell.account.password_required', 'Fill in all password fields'));
      return;
    }
    if (this.passwordForm.newPassword.length < 8) {
      this.toast.error(
        this.t('shell.account.password_min_length', 'New password must be at least 8 characters')
      );
      return;
    }
    if (this.passwordForm.newPassword !== this.passwordForm.confirmPassword) {
      this.toast.error(
        this.t('shell.account.password_mismatch', 'New password and confirmation do not match')
      );
      return;
    }

    this.passwordSaving.set(true);
    this.api
      .post<{ message?: string }>('/api/auth/change-password', {
        currentPassword: this.passwordForm.currentPassword,
        newPassword: this.passwordForm.newPassword,
      })
      .subscribe({
        next: () => {
          this.passwordSaving.set(false);
          this.passwordModalOpen.set(false);
          this.passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
          this.toast.success(this.t('shell.account.password_changed', 'Password changed'));
        },
        error: err => {
          this.passwordSaving.set(false);
          this.toast.error(
            err?.error?.message ||
              this.t('shell.account.password_change_failed', 'Failed to change password')
          );
        },
      });
  }

  logout() {
    this.accountMenuOpen.set(false);
    clearAuth();
    this.router.navigate(['/login']);
  }

  setLanguage(lang: 'km' | 'en') {
    void this.i18n.load(lang);
  }

  t(key: string, fallback: string) {
    const translated = this.i18n.t(key);
    return translated === key ? fallback : translated;
  }

  groupLabel(group: NavigationDomain) {
    return this.t(`nav.domain.${group.id}.label`, group.label);
  }

  groupSubtitle(group: NavigationDomain) {
    return this.t(`nav.domain.${group.id}.subtitle`, group.subtitle);
  }

  itemLabel(item: NavigationItem) {
    return this.t(`nav.item.${item.id}.label`, item.label);
  }

  itemDescription(item: NavigationItem) {
    return this.t(`nav.item.${item.id}.description`, item.description);
  }

  showSectionHeader(items: NavigationItem[], index: number) {
    const section = items[index]?.section;
    if (!section) return false;
    return index === 0 || items[index - 1]?.section !== section;
  }

  trackDomain(index: number, group: SidebarGroup) {
    return group.id || index;
  }

  trackItem(index: number, item: NavigationItem) {
    return item.id || index;
  }

  itemSectionLabel(item: NavigationItem) {
    const section = item.section || '';
    const key = section.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    return this.t(`nav.section.${key}`, section);
  }

  phaseLabel(phase: NavigationItem['phase']) {
    return this.t(`nav.phase.${phase.toLowerCase()}`, phase);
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

  primaryRoleLabel() {
    const roles = this.authSignal().user?.roles || [];
    return roles[0] || 'USER';
  }

  userRolesLabel() {
    const roles = this.authSignal().user?.roles || [];
    return roles.length ? roles.join(', ') : 'USER';
  }

  userPermissionsCount() {
    return this.authSignal().user?.permissions?.length || 0;
  }

  private getDomainOrder(): NavigationDomain['id'][] {
    switch (this.roleProfile()) {
      case 'cashier':
        return ['sales', 'lists', 'reports', 'tools'];
      case 'manager':
        return [
          'create',
          'lists',
          'sales',
          'purchases',
          'products',
          'staff',
          'accounting',
          'reports',
          'tools',
        ];
      default:
        return [
          'create',
          'lists',
          'sales',
          'purchases',
          'products',
          'staff',
          'accounting',
          'reports',
          'tools',
        ];
    }
  }

  private openActiveGroup() {
    if (this.sidebarState.minimized() && !this.layout.isMobile()) {
      return;
    }
    const active = APP_NAV_ITEMS.find(
      item =>
        this.isItemNavigable(item) && this.canAccessItem(item) && this.isItemActive(item.path!)
    );
    if (active) {
      const group = APP_NAV_DOMAINS.find(domain => domain.id === active.domain);
      if (group) {
        this.sidebarState.openGroupForRoute(group.label);
      }
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      this.closeFloatingMenus();
      this.closeProfileModal();
      this.closePasswordModal();
      return;
    }
    this.layout.handleKeyboardEvent(event);
  }

  ngOnDestroy() {
    this.cancelPendingMenuNavigation();
  }
}
