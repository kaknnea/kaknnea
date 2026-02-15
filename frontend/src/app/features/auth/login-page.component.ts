import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { setAuth } from '../../core/auth/auth.store';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="min-h-screen bg-[radial-gradient(circle_at_top,_#ecfeff,_#ffffff_45%,_#f8fafc_100%)] relative overflow-hidden">
      <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-200/40 blur-3xl"></div>
      <div class="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-teal-200/40 blur-3xl"></div>
      <div class="relative mx-auto flex min-h-screen max-w-6xl items-center justify-center p-6">
        <div class="pos-card w-full max-w-4xl p-6 md:p-10">
          <div class="grid gap-8 md:grid-cols-[1.1fr_0.9fr]">
            <div class="flex flex-col justify-between gap-6">
              <div>
                <span class="inline-flex items-center gap-2 rounded-full bg-brand-600/10 px-3 py-1 text-xs font-semibold text-brand-700">
                  Cambodia-first POS
                </span>
                <h1 class="mt-4 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">KAKNNEA POS</h1>
                <p class="mt-3 text-sm text-slate-600">
                  Run checkout, inventory, and staff controls in one fast, reliable system.
                </p>
              </div>
              <div class="grid gap-3">
                <div class="rounded-xl border border-slate-200/70 bg-white/70 p-4">
                  <div class="text-sm font-semibold text-slate-900">Fast checkout</div>
                  <div class="text-xs text-slate-500">Barcode-ready, discounts, tax, and receipts.</div>
                </div>
                <div class="rounded-xl border border-slate-200/70 bg-white/70 p-4">
                  <div class="text-sm font-semibold text-slate-900">Inventory clarity</div>
                  <div class="text-xs text-slate-500">Real-time stock, low alerts, and transfers.</div>
                </div>
                <div class="rounded-xl border border-slate-200/70 bg-white/70 p-4">
                  <div class="text-sm font-semibold text-slate-900">Role-based access</div>
                  <div class="text-xs text-slate-500">Owner, manager, cashier, accountant workflows.</div>
                </div>
              </div>
            </div>
            <div class="rounded-2xl border border-slate-200/70 bg-white/95 p-6 shadow-sm">
              <div class="text-xl font-semibold text-slate-900">Sign in</div>
              <p class="mt-1 text-xs text-slate-500">Use your staff account to continue.</p>
              <form class="mt-6 space-y-4" [formGroup]="form" (ngSubmit)="submit()">
                <div>
                  <label class="pos-label">Email</label>
                  <input class="pos-input" formControlName="email" placeholder="you@kaknnea.local" />
                </div>
                <div>
                  <label class="pos-label">Password</label>
                  <input type="password" class="pos-input" formControlName="password" placeholder="Password123!" />
                </div>
                <div>
                  <label class="pos-label flex items-center justify-between">
                    <span>Terminal ID</span>
                    <span class="text-[10px] font-medium text-slate-400">Optional</span>
                  </label>
                  <input class="pos-input" formControlName="terminalId" placeholder="POS-1" />
                </div>
                <button class="pos-button w-full" type="submit">Sign in</button>
                <div class="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  Demo: owner&#64;kaknnea.local / Password123!
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  `
})
export class LoginPageComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private router = inject(Router);

  form = this.fb.group({
    email: ['owner@kaknnea.local', [Validators.required, Validators.email]],
    password: ['Password123!', Validators.required],
    terminalId: ['POS-1']
  });

  submit() {
    if (this.form.invalid) return;
    this.api.post<any>('/api/auth/login', this.form.value).subscribe(res => {
      setAuth({ token: res.token, user: res.user });
      this.router.navigateByUrl('/pos');
    });
  }
}
