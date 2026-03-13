import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { setAuth } from '../../core/auth/auth.store';
import { I18nService } from '../../core/services/i18n.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="login-page">
      <div class="login-background-grid" aria-hidden="true"></div>
      <div class="login-glow login-glow-top" aria-hidden="true"></div>
      <div class="login-glow login-glow-bottom" aria-hidden="true"></div>

      <div class="login-language-switcher" aria-label="Language switcher">
        <button type="button" class="login-lang-btn" [class.active]="language() === 'km'" (click)="setLanguage('km')">KM</button>
        <button type="button" class="login-lang-btn" [class.active]="language() === 'en'" (click)="setLanguage('en')">EN</button>
      </div>

      <div class="login-shell">
        <div class="login-frame">
          <section class="login-hero">
            <div class="login-badge">{{ t('login.badge') }}</div>

            <div class="login-hero-copy">
              <p class="login-kicker">{{ t('login.kicker') }}</p>
              <h1>{{ t('login.hero_title') }}</h1>
              <p class="login-hero-text">
                {{ t('login.hero_subtitle') }}
              </p>
            </div>

            <div class="login-stat-row">
              <div class="login-stat-card">
                <strong>{{ t('login.feature_fast_title') }}</strong>
                <span>{{ t('login.feature_fast_body') }}</span>
              </div>
              <div class="login-stat-card">
                <strong>{{ t('login.feature_stock_title') }}</strong>
                <span>{{ t('login.feature_stock_body') }}</span>
              </div>
            </div>

            <div class="login-hero-footer">
              <div class="login-hero-panel">
                <span class="login-panel-label">{{ t('login.panel_focus_label') }}</span>
                <strong>{{ t('login.panel_focus_body') }}</strong>
              </div>
              <div class="login-hero-panel login-hero-panel-muted">
                <span class="login-panel-label">{{ t('login.panel_design_label') }}</span>
                <strong>{{ t('login.panel_design_body') }}</strong>
              </div>
            </div>
          </section>

          <section class="login-form-column">
            <div class="login-form-card pos-card">
              <div class="login-form-head">
                <div>
                  <p class="login-form-eyebrow">{{ t('login.form_eyebrow') }}</p>
                  <h2>{{ t('login.form_title') }}</h2>
                </div>
                <p class="login-form-subtitle">
                  {{ t('login.form_subtitle') }}
                </p>
              </div>

              <form class="login-form" [formGroup]="form" (ngSubmit)="submit()">
                <div class="login-field">
                  <label class="pos-label" for="login-email">{{ t('login.email') }}</label>
                  <input
                    id="login-email"
                    class="pos-input"
                    [class.login-input-invalid]="showError(emailControl())"
                    formControlName="email"
                    [placeholder]="t('login.email_placeholder')"
                    autocomplete="username" />
                  <p *ngIf="showError(emailControl())" class="login-field-error">
                    {{ emailErrorMessage() }}
                  </p>
                </div>

                <div class="login-field">
                  <label class="pos-label" for="login-password">{{ t('login.password') }}</label>
                  <div class="login-password-wrap">
                    <input
                      id="login-password"
                      class="pos-input login-password-input"
                      [class.login-input-invalid]="showError(passwordControl())"
                      [type]="showPassword() ? 'text' : 'password'"
                      formControlName="password"
                      [placeholder]="t('login.password_placeholder')"
                      autocomplete="current-password" />
                    <button type="button" class="login-password-toggle" (click)="togglePassword()">
                      {{ showPassword() ? t('login.hide_password') : t('login.show_password') }}
                    </button>
                  </div>
                  <p *ngIf="showError(passwordControl())" class="login-field-error">
                    {{ t('login.password_required') }}
                  </p>
                </div>

                <div class="login-field">
                  <label class="pos-label login-label-row" for="login-terminal">
                    <span>{{ t('login.terminal_id') }}</span>
                    <span class="login-label-note">{{ t('login.optional') }}</span>
                  </label>
                  <input
                    id="login-terminal"
                    class="pos-input"
                    formControlName="terminalId"
                    [placeholder]="t('login.terminal_placeholder')"
                    autocomplete="off" />
                </div>

                <div *ngIf="authError()" class="login-alert-error">
                  {{ authError() }}
                </div>

                <button class="pos-button login-submit" type="submit" [disabled]="loading()">
                  {{ loading() ? t('login.signing_in') : t('login.submit') }}
                </button>

                <div class="login-demo-card">
                  <span class="login-demo-label">{{ t('login.demo_label') }}</span>
                  <strong>owner&#64;kaknnea.local</strong>
                  <span>Password123!</span>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>
    </section>
  `,
  styles: [`
    :host {
      display: block;
    }

    .login-page {
      position: relative;
      min-height: 100vh;
      overflow: hidden;
      background:
        radial-gradient(circle at top left, rgba(103, 194, 168, 0.28), transparent 28%),
        radial-gradient(circle at bottom right, rgba(39, 105, 92, 0.18), transparent 30%),
        linear-gradient(135deg, #f4fbf8 0%, #ebf5f0 38%, #f9fcfb 100%);
    }

    .login-background-grid {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(15, 23, 42, 0.035) 1px, transparent 1px),
        linear-gradient(90deg, rgba(15, 23, 42, 0.035) 1px, transparent 1px);
      background-size: 32px 32px;
      mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.55), transparent 90%);
      pointer-events: none;
    }

    .login-glow {
      position: absolute;
      border-radius: 999px;
      filter: blur(70px);
      pointer-events: none;
    }

    .login-glow-top {
      top: -8rem;
      left: -4rem;
      width: 24rem;
      height: 24rem;
      background: rgba(103, 194, 168, 0.34);
    }

    .login-glow-bottom {
      right: -6rem;
      bottom: -10rem;
      width: 26rem;
      height: 26rem;
      background: rgba(22, 54, 45, 0.2);
    }

    .login-shell {
      position: relative;
      z-index: 1;
      display: flex;
      min-height: 100vh;
      align-items: center;
      justify-content: center;
      padding: 2rem;
    }

    .login-frame {
      position: relative;
      width: min(1180px, 100%);
      display: grid;
      grid-template-columns: minmax(0, 1.12fr) minmax(360px, 0.88fr);
      gap: 1.5rem;
      align-items: stretch;
    }

    .login-language-switcher {
      position: fixed;
      top: 1.25rem;
      right: 1.25rem;
      z-index: 5;
      display: inline-flex;
      gap: 0.25rem;
      padding: 0.25rem;
      border-radius: 0.8rem;
      border: 1px solid rgba(215, 224, 220, 0.9);
      background: rgba(255, 255, 255, 0.8);
      backdrop-filter: blur(12px);
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.08);
    }

    .login-lang-btn {
      min-width: 3rem;
      min-height: 2rem;
      border: none;
      border-radius: 0.6rem;
      background: transparent;
      color: #64748b;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      cursor: pointer;
      transition: background 0.12s, color 0.12s;
    }

    .login-lang-btn:hover {
      background: #ffffff;
      color: #0f172a;
    }

    .login-lang-btn.active {
      background: linear-gradient(135deg, #27695c 0%, #16362d 100%);
      color: #ffffff;
      box-shadow: 0 10px 20px rgba(39, 105, 92, 0.2);
    }

    .login-hero {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.25rem;
      min-height: 100%;
      padding: 1.75rem;
      border-radius: 2rem;
      background:
        linear-gradient(155deg, rgba(22, 54, 45, 0.96) 0%, rgba(39, 105, 92, 0.94) 54%, rgba(57, 132, 114, 0.92) 100%);
      box-shadow: 0 32px 80px rgba(22, 54, 45, 0.24);
      color: #ffffff;
      overflow: hidden;
    }

    .login-hero::before {
      content: '';
      position: absolute;
      inset: auto -10% -28% auto;
      width: 19rem;
      height: 19rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      filter: blur(14px);
    }

    .login-hero::after {
      content: '';
      position: absolute;
      top: -10%;
      right: 8%;
      width: 11rem;
      height: 11rem;
      border-radius: 2.5rem;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06);
      transform: rotate(18deg);
    }

    .login-badge,
    .login-hero-copy,
    .login-stat-row,
    .login-hero-footer {
      position: relative;
      z-index: 1;
    }

    .login-badge {
      display: inline-flex;
      width: fit-content;
      align-items: center;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.12);
      padding: 0.45rem 0.9rem;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }

    .login-kicker {
      margin: 0 0 0.75rem;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(220, 252, 231, 0.92);
    }

    .login-hero h1 {
      margin: 0;
      max-width: 10ch;
      font-size: clamp(2rem, 4vw, 3.35rem);
      line-height: 1.02;
      letter-spacing: -0.05em;
      font-weight: 800;
    }

    .login-hero-text {
      margin: 0.75rem 0 0;
      max-width: 28rem;
      color: rgba(240, 253, 250, 0.88);
      font-size: 0.94rem;
      line-height: 1.55;
    }

    .login-stat-row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.9rem;
    }

    .login-stat-card,
    .login-hero-panel {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(10px);
      border-radius: 1.2rem;
    }

    .login-stat-card {
      display: grid;
      gap: 0.35rem;
      min-height: 8.25rem;
      padding: 0.95rem;
    }

    .login-stat-card strong {
      font-size: 0.95rem;
      font-weight: 700;
    }

    .login-stat-card span {
      color: rgba(236, 253, 245, 0.85);
      font-size: 0.8rem;
      line-height: 1.45;
    }

    .login-hero-footer {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 0.9rem;
    }

    .login-hero-panel {
      display: grid;
      gap: 0.4rem;
      padding: 1rem 1.1rem;
    }

    .login-hero-panel-muted {
      background: rgba(255, 255, 255, 0.08);
    }

    .login-panel-label {
      color: rgba(220, 252, 231, 0.78);
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .login-hero-panel strong {
      font-size: 0.95rem;
      line-height: 1.45;
      font-weight: 600;
    }

    .login-form-column {
      display: flex;
      align-items: stretch;
    }

    .login-form-card {
      width: 100%;
      min-height: 100%;
      padding: 1.75rem;
      border-radius: 2rem;
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(18px);
      box-shadow: 0 26px 70px rgba(15, 23, 42, 0.12);
    }

    .login-form-head {
      display: grid;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }

    .login-form-eyebrow {
      margin: 0 0 0.4rem;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #27695c;
    }

    .login-form-head h2 {
      margin: 0;
      font-size: 2rem;
      line-height: 1.05;
      letter-spacing: -0.04em;
      color: #0f172a;
    }

    .login-form-subtitle {
      margin: 0;
      color: #64748b;
      font-size: 0.92rem;
      line-height: 1.6;
    }

    .login-form {
      display: grid;
      gap: 1rem;
    }

    .login-field {
      display: grid;
      gap: 0.4rem;
    }

    .login-label-row {
      justify-content: space-between;
    }

    .login-label-note {
      font-size: 0.62rem;
      letter-spacing: 0.08em;
      color: #94a3b8;
    }

    .login-password-wrap {
      position: relative;
    }

    .login-password-input {
      padding-right: 4.5rem;
    }

    .login-password-toggle {
      position: absolute;
      top: 50%;
      right: 0.8rem;
      transform: translateY(-50%);
      border: none;
      background: transparent;
      color: #27695c;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
    }

    .login-password-toggle:hover {
      color: #16362d;
    }

    .login-input-invalid {
      border-color: #ef4444 !important;
      box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.12);
    }

    .login-field-error {
      margin: 0;
      color: #dc2626;
      font-size: 0.78rem;
      font-weight: 500;
    }

    .login-alert-error {
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: #b91c1c;
      border-radius: 1rem;
      padding: 0.85rem 0.95rem;
      font-size: 0.84rem;
      line-height: 1.5;
    }

    .login-submit {
      width: 100%;
      margin-top: 0.2rem;
    }

    .login-submit[disabled] {
      opacity: 0.7;
      cursor: progress;
    }

    .login-demo-card {
      display: grid;
      gap: 0.15rem;
      border: 1px solid rgba(39, 105, 92, 0.12);
      background: linear-gradient(180deg, rgba(238, 246, 242, 0.95), rgba(248, 251, 249, 0.98));
      border-radius: 1rem;
      padding: 0.95rem 1rem;
      color: #334155;
      font-size: 0.86rem;
    }

    .login-form-card,
    .login-hero {
      height: 100%;
    }

    .login-demo-label {
      color: #27695c;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }

    @media (max-width: 1024px) {
      .login-frame {
        grid-template-columns: 1fr;
      }

      .login-hero h1 {
        max-width: 12ch;
      }
    }

    @media (max-width: 720px) {
      .login-shell {
        padding: 1rem;
      }

      .login-hero,
      .login-form-card {
        padding: 1.35rem;
        border-radius: 1.5rem;
      }

      .login-language-switcher {
        top: 0.9rem;
        right: 0.9rem;
      }

      .login-stat-row,
      .login-hero-footer {
        grid-template-columns: 1fr;
      }

      .login-hero h1 {
        font-size: 2.35rem;
      }

      .login-form-head h2 {
        font-size: 1.7rem;
      }
    }
  `]
})
export class LoginPageComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private router = inject(Router);
  private i18n = inject(I18nService);

  loading = signal(false);
  showPassword = signal(false);
  submitted = signal(false);
  authError = signal('');
  language = this.i18n.lang;

  form = this.fb.group({
    email: ['owner@kaknnea.local', [Validators.required, Validators.email]],
    password: ['Password123!', Validators.required],
    terminalId: ['POS-1']
  });

  emailControl = computed(() => this.form.controls.email);
  passwordControl = computed(() => this.form.controls.password);

  togglePassword() {
    this.showPassword.set(!this.showPassword());
  }

  setLanguage(lang: 'km' | 'en') {
    void this.i18n.load(lang);
  }

  showError(control: AbstractControl | null) {
    if (!control) return false;
    return (this.submitted() || control.touched) && control.invalid;
  }

  emailErrorMessage() {
    const control = this.form.controls.email;
    if (control.hasError('required')) return this.t('login.email_required');
    if (control.hasError('email')) return this.t('login.email_invalid');
    return '';
  }

  submit() {
    this.submitted.set(true);
    this.authError.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.api.post<any>('/api/auth/login', this.form.getRawValue()).subscribe({
      next: (res) => {
        setAuth({ token: res.token, user: res.user });
        this.router.navigateByUrl('/pos');
      },
      error: (err) => {
        this.authError.set(err?.error?.message || this.t('login.error_failed'));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false)
    });
  }

  t(key: string) {
    return this.i18n.t(key);
  }
}
