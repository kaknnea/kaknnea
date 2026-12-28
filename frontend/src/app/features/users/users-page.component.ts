import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-users-page',
  imports: [FormsModule],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Create User Section -->
      <div class="pos-section">
        <div>
          <div class="pos-label">👥 Users</div>
          <div class="pos-heading">Users & Roles</div>
          <div class="pos-subtitle">Create staff accounts and manage access.</div>
        </div>

        <div class="mt-6 grid gap-3 md:grid-cols-2">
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
              @for (r of roles(); track r) {
                <option [value]="r.name">{{ r.name }}</option>
              }
            </select>
          </div>
        </div>

        <div class="mt-4">
          <button class="pos-button w-full md:w-auto" (click)="createUser()">✨ Create User</button>
        </div>
      </div>

      <!-- User List Section -->
      <div class="pos-section">
        <div class="flex items-center justify-between">
          <div>
            <div class="pos-label">📋 User List</div>
            <div class="text-lg font-semibold text-slate-900">Current active accounts</div>
          </div>
          <div class="pos-tag bg-purple-100 text-purple-700 border-purple-200">
            {{ users().length }} users
          </div>
        </div>

        @if (users().length === 0) {
          <div class="mt-6 flex flex-col items-center justify-center py-12 text-center">
            <div class="text-5xl opacity-30">👥</div>
            <div class="mt-3 text-sm font-semibold text-slate-600">No users yet</div>
            <div class="text-xs text-slate-400">
              Create your first staff account using the form above
            </div>
          </div>
        }

        <div class="mt-4 space-y-2 max-h-96 overflow-y-auto">
          @for (u of users(); track u) {
            <div
              class="animate-scaleIn pos-list-item group hover:bg-purple-50/50 hover:border-purple-300"
            >
              <div class="flex-1">
                <div class="font-semibold text-slate-900">{{ u.fullName }}</div>
                <div class="text-xs text-slate-500">{{ u.email }}</div>
                <div class="mt-1 flex gap-1 flex-wrap">
                  @for (role of u.roles || []; track role) {
                    <span class="pos-tag text-xs bg-blue-100 text-blue-700 border-blue-200">{{
                      role
                    }}</span>
                  }
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span
                  [ngClass]="{
                    'bg-green-100 text-green-700': u.active,
                    'bg-red-100 text-red-700': !u.active,
                  }"
                  class="pos-tag"
                >
                  {{ u.active ? '🟢 Active' : '🔴 Disabled' }}
                </span>
                <button
                  [ngClass]="{ 'hover:bg-red-50': u.active, 'hover:bg-green-50': !u.active }"
                  class="pos-secondary-button min-h-[40px] px-3"
                  (click)="toggleStatus(u)"
                >
                  {{ u.active ? '🔴 Disable' : '🟢 Enable' }}
                </button>
              </div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class UsersPageComponent {
  private api = inject(ApiService);
  users = signal<any[]>([]);
  roles = signal<any[]>([]);
  form: any = { email: '', fullName: '', password: '', role: '' };

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any[]>('/api/users').subscribe(res => this.users.set(res || []));
    this.api.get<any[]>('/api/roles').subscribe(res => {
      this.roles.set(res || []);
      if (!this.form.role && res?.length) this.form.role = res[0].name;
    });
  }

  createUser() {
    if (!this.form.email.trim() || !this.form.fullName.trim() || !this.form.password) return;
    const payload = {
      email: this.form.email,
      fullName: this.form.fullName,
      password: this.form.password,
      roles: [this.form.role],
    };
    this.api.post('/api/users', payload).subscribe(() => {
      this.form = { email: '', fullName: '', password: '', role: this.roles()[0]?.name || '' };
      this.load();
    });
  }

  toggleStatus(user: any) {
    this.api
      .put(`/api/users/${user.id}/status`, { active: !user.active })
      .subscribe(() => this.load());
  }
}
