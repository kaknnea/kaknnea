import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-users-page',
  imports: [FormsModule, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="badge" size="1.2rem" ariaHidden="true"></app-icon> Access
            </div>
            <div class="pos-heading">Users & Roles</div>
            <div class="pos-subtitle">Create staff accounts and control operational access.</div>
          </div>
          <div class="flex gap-2">
            <div class="pos-tag">{{ users().length }} users</div>
            <button class="pos-secondary-button" (click)="load()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-[0.95fr_1.25fr]">
        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">User Form</div>
              <div class="text-lg font-semibold text-slate-900">Create staff account</div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="resetForm()">
              Reset
            </button>
          </div>

          <div class="mt-4 grid gap-3">
            <div>
              <label class="pos-label">Email</label>
              <input class="pos-input" placeholder="staff@kaknnea.local" [(ngModel)]="form.email" />
            </div>
            <div>
              <label class="pos-label">Full Name</label>
              <input class="pos-input" placeholder="John Doe" [(ngModel)]="form.fullName" />
            </div>
            <div>
              <label class="pos-label">Password</label>
              <input
                class="pos-input"
                placeholder="••••••••"
                type="password"
                [(ngModel)]="form.password"
              />
            </div>
            <div>
              <label class="pos-label">Role</label>
              <select class="pos-input" [(ngModel)]="form.role">
                @for (role of roles(); track role) {
                  <option [value]="role.name">{{ role.name }}</option>
                }
              </select>
            </div>
          </div>

          <div class="mt-4">
            <button class="pos-button" (click)="createUser()">
              <app-icon name="person_add" size="1rem" ariaHidden="true"></app-icon>
              Create User
            </button>
          </div>
        </div>

        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">User Directory</div>
              <div class="text-lg font-semibold text-slate-900">Current active accounts</div>
            </div>
            <input
              class="pos-input !min-h-0 w-64 px-3 py-2"
              placeholder="Search user"
              [(ngModel)]="query"
            />
          </div>

          @if (filteredUsers().length === 0) {
            <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
              <div class="text-5xl opacity-30">
                <app-icon name="groups" size="5rem" ariaHidden="true"></app-icon>
              </div>
              <div class="mt-3 text-sm font-semibold text-slate-600">No users found</div>
              <div class="text-xs text-slate-400">
                Create your first staff account using the form.
              </div>
            </div>
          }

          @if (filteredUsers().length > 0) {
            <div class="mt-4 grid gap-3">
              @for (user of filteredUsers(); track user) {
                <div class="rounded-2xl border border-slate-200 bg-white/80 p-4">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div class="font-semibold text-slate-900">{{ user.fullName }}</div>
                      <div class="text-sm text-slate-500">{{ user.email }}</div>
                      <div class="mt-2 flex flex-wrap gap-1">
                        @for (role of user.roles || []; track role) {
                          <span class="pos-tag border-slate-200 bg-slate-50 text-slate-700">{{
                            role
                          }}</span>
                        }
                      </div>
                    </div>
                    <div class="flex flex-col items-end gap-2">
                      <span
                        class="pos-pill"
                        [ngClass]="user.active ? 'pos-pill-success' : 'pos-pill-danger'"
                        >{{ user.active ? 'Active' : 'Disabled' }}</span
                      >
                      <button
                        class="pos-secondary-button min-h-0 px-3 py-2"
                        (click)="toggleStatus(user)"
                      >
                        {{ user.active ? 'Disable' : 'Enable' }}
                      </button>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class UsersPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  users = signal<any[]>([]);
  roles = signal<any[]>([]);
  query = '';
  form: any = { email: '', fullName: '', password: '', role: '' };
  filteredUsers = computed(() => {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.users();
    return this.users().filter(user =>
      [user.fullName, user.email, ...(user.roles || [])].some((value: string) =>
        (value || '').toLowerCase().includes(q)
      )
    );
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any[]>('/api/users').subscribe({
      next: res => this.users.set(res || []),
      error: err => this.toast.error(err.error?.message || 'Failed to load users'),
    });
    this.api.get<any[]>('/api/roles').subscribe({
      next: res => {
        this.roles.set(res || []);
        if (!this.form.role && res?.length) this.form.role = res[0].name;
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load roles'),
    });
  }

  resetForm() {
    this.form = { email: '', fullName: '', password: '', role: this.roles()[0]?.name || '' };
  }

  createUser() {
    if (!this.form.email.trim() || !this.form.fullName.trim() || !this.form.password) {
      this.toast.error('Email, full name, and password are required');
      return;
    }
    const payload = {
      email: this.form.email.trim(),
      fullName: this.form.fullName.trim(),
      password: this.form.password,
      roles: [this.form.role],
    };
    this.api.post('/api/users', payload).subscribe({
      next: () => {
        this.toast.success('User created');
        this.resetForm();
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to create user'),
    });
  }

  toggleStatus(user: any) {
    this.api.put(`/api/users/${user.id}/status`, { active: !user.active }).subscribe({
      next: () => {
        this.toast.success(user.active ? 'User disabled' : 'User enabled');
        this.load();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to update user status'),
    });
  }
}
