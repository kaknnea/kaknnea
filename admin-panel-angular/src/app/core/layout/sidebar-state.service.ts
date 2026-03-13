import { Injectable, computed, signal } from '@angular/core';

type GroupState = Record<string, boolean>;

interface SidebarGroupSeed {
  name: string;
  defaultOpen: boolean;
}

@Injectable({ providedIn: 'root' })
export class SidebarStateService {
  private readonly minimizedKey = 'kaknnea_sidebar_minimized';
  private readonly groupsKey = 'kaknnea_sidebar_groups';

  private _minimized = signal(false);
  private _groups = signal<GroupState>({});

  minimized = computed(() => this._minimized());
  groups = computed(() => this._groups());

  constructor() {
    this.restoreState();
  }

  toggleMinimize() {
    const next = !this._minimized();
    this._minimized.set(next);
    this.persistMinimized(next);
  }

  setMinimized(val: boolean) {
    this._minimized.set(val);
    this.persistMinimized(val);
  }

  isGroupOpen(group: string) {
    return computed(() => this._groups()[group] ?? true);
  }

  toggleGroup(group: string) {
    const next = !(this._groups()[group] ?? true);
    this.setGroupState(group, next);
  }

  setGroupState(group: string, open: boolean) {
    this._groups.update((current) => {
      const next = { ...current, [group]: open };
      this.persistGroups(next);
      return next;
    });
  }

  ensureGroups(groups: SidebarGroupSeed[]) {
    this._groups.update((current) => {
      let changed = false;
      const next = { ...current };
      for (const group of groups) {
        if (!(group.name in next)) {
          next[group.name] = group.defaultOpen;
          changed = true;
        }
      }
      if (changed) {
        this.persistGroups(next);
      }
      return changed ? next : current;
    });
  }

  openGroupForRoute(group: string) {
    if (!group) return;
    if (!this._groups()[group]) {
      this.setGroupState(group, true);
    }
  }

  private restoreState() {
    if (typeof localStorage === 'undefined') return;

    const minimizedRaw = localStorage.getItem(this.minimizedKey);
    if (minimizedRaw !== null) {
      this._minimized.set(minimizedRaw === 'true');
    }

    const groupsRaw = localStorage.getItem(this.groupsKey);
    if (!groupsRaw) return;

    try {
      const parsed = JSON.parse(groupsRaw) as GroupState;
      if (parsed && typeof parsed === 'object') {
        this._groups.set(parsed);
      }
    } catch {
      localStorage.removeItem(this.groupsKey);
    }
  }

  private persistMinimized(val: boolean) {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(this.minimizedKey, String(val));
  }

  private persistGroups(groups: GroupState) {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(this.groupsKey, JSON.stringify(groups));
  }
}
