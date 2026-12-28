import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { authSignal, loadAuth, setAuth } from '../../core/auth/auth.store';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsDataService } from '../settings/settings-data.service';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <section class="login-page">
      <div class="login-shell">
        <div class="login-card">
          <section class="form-panel">
            <button
              type="button"
              class="language-pill"
              (click)="toggleLanguage()"
              [attr.aria-label]="t('login.change_language')"
            >
              <app-icon name="language" size="1rem" ariaHidden="true"></app-icon>
              <span>{{ language().toUpperCase() }}</span>
              <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
            </button>

            <div class="form-inner">
              <div class="form-heading">
                <h2>{{ t('login.sign_in_account') }}</h2>
                <p>{{ t('login.assigned_account') }}</p>
              </div>

              <form class="login-form" [formGroup]="form" (ngSubmit)="submit()">
                <div class="login-field">
                  <label for="login-email">{{ t('login.email_address') }}</label>
                  <div class="input-shell" [class.input-invalid]="showError(emailControl())">
                    <app-icon name="mail" size="1.05rem" ariaHidden="true"></app-icon>
                    <input
                      id="login-email"
                      formControlName="email"
                      [placeholder]="t('login.email_enter_placeholder')"
                      autocomplete="username"
                    />
                  </div>
                  @if (showError(emailControl())) {
                    <p class="login-field-error">{{ emailErrorMessage() }}</p>
                  }
                </div>

                <div class="login-field">
                  <label for="login-password">{{ t('login.password') }}</label>
                  <div class="input-shell" [class.input-invalid]="showError(passwordControl())">
                    <app-icon name="lock" size="1.05rem" ariaHidden="true"></app-icon>
                    <input
                      id="login-password"
                      [type]="showPassword() ? 'text' : 'password'"
                      formControlName="password"
                      [placeholder]="t('login.password_enter_placeholder')"
                      autocomplete="current-password"
                    />
                    <button
                      type="button"
                      class="icon-button"
                      (click)="togglePassword()"
                      [attr.aria-label]="t('login.toggle_password_visibility')"
                    >
                      <app-icon name="visibility" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                  </div>
                  @if (showError(passwordControl())) {
                    <p class="login-field-error">{{ t('login.password_required') }}</p>
                  }
                </div>

                <div class="login-options">
                  <label class="remember-row">
                    <input
                      type="checkbox"
                      [checked]="rememberMe()"
                      (change)="rememberMe.set(!rememberMe())"
                    />
                    <span>{{ t('login.remember_me') }}</span>
                  </label>
                  <button type="button" class="text-link">{{ t('login.forgot_password') }}</button>
                </div>

                <div class="login-field">
                  <label for="login-terminal">{{ t('login.terminal_id_optional') }}</label>
                  <div class="input-shell">
                    <app-icon name="point_of_sale" size="1.05rem" ariaHidden="true"></app-icon>
                    <input
                      id="login-terminal"
                      formControlName="terminalId"
                      [placeholder]="t('login.terminal_enter_placeholder')"
                      autocomplete="off"
                    />
                  </div>
                </div>

                @if (authError()) {
                  <div class="login-alert-error">{{ authError() }}</div>
                }

                <button
                  class="sign-in-button login-submit"
                  type="submit"
                  [disabled]="loading()"
                  data-testid="login-submit"
                >
                  <span>{{ loading() ? t('login.signing_in') : t('login.submit') }}</span>
                  <app-icon name="send" size="1.05rem" ariaHidden="true"></app-icon>
                </button>

                @if (showDemoAccount()) {
                  <div class="separator">
                    <span>{{ t('login.or') }}</span>
                  </div>
                }

                @if (showDemoAccount()) {
                  <button
                    type="button"
                    class="demo-button"
                    (click)="demoLogin()"
                    [disabled]="loading()"
                  >
                    <app-icon name="business" size="1.1rem" ariaHidden="true"></app-icon>
                    <span>{{ t('login.demo_label') }}</span>
                  </button>
                }

                <p class="contact-admin">
                  {{ t('login.no_account') }} <span>{{ t('login.contact_admin') }}</span>
                </p>
              </form>
            </div>
          </section>
        </div>
      </div>
      <div class="bottom-band" aria-hidden="true"></div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .login-page {
        min-height: 100vh;
        position: relative;
        background:
        /* Warm ancestral glow from top — like temple incense */
          radial-gradient(
            ellipse 1000px 400px at 50% 0%,
            rgba(200, 155, 85, 0.18) 0%,
            transparent 65%
          ),
          radial-gradient(
            ellipse 400px 200px at 12% 0%,
            rgba(210, 165, 95, 0.14) 0%,
            transparent 55%
          ),
          radial-gradient(
            ellipse 400px 200px at 88% 0%,
            rgba(210, 165, 95, 0.14) 0%,
            transparent 55%
          ),
          /* Soft green glow — blessings from nature */
          radial-gradient(
              ellipse 800px 500px at 50% 105%,
              rgba(16, 185, 129, 0.1) 0%,
              transparent 55%
            ),
          radial-gradient(
            ellipse 500px 300px at 25% 100%,
            rgba(110, 180, 100, 0.08) 0%,
            transparent 55%
          ),
          radial-gradient(
            ellipse 500px 300px at 75% 100%,
            rgba(110, 180, 100, 0.08) 0%,
            transparent 55%
          ),
          /* Rice paper / palm sugar base — sacred tones */
          linear-gradient(
              175deg,
              #faf6ee 0%,
              #f7f0e5 22%,
              #f3ecde 45%,
              #efe7d7 68%,
              #ece2d0 85%,
              #e8ddc8 100%
            );
        color: #111827;
        overflow: hidden;
      }

      /* Khmer Phum Ben ancestral artwork overlay */
      .login-page::before {
        content: '';
        position: absolute;
        inset: 0;
        background:
        /* ════════════════════════════════════════════ */
        /*  BAYON-STYLE FACES — protective spirits       */
        /* ════════════════════════════════════════════ */
        /* Central face — large, calm, serene */
          radial-gradient(
            ellipse 90px 110px at 50% 4%,
            rgba(190, 150, 85, 0.16) 0%,
            transparent 60%
          ),
          radial-gradient(
            ellipse 40px 45px at 47% 3%,
            rgba(190, 150, 85, 0.12) 0%,
            transparent 60%
          ),
          radial-gradient(
            ellipse 40px 45px at 53% 3%,
            rgba(190, 150, 85, 0.12) 0%,
            transparent 60%
          ),
          /* Crown / top ornament */
          radial-gradient(ellipse 40px 30px at 50% 1%, rgba(200, 160, 90, 0.14) 0%, transparent 60%),
          /* Side faces — left guardian */
          radial-gradient(ellipse 45px 55px at 40% 3%, rgba(180, 140, 75, 0.12) 0%, transparent 60%),
          radial-gradient(
            ellipse 45px 55px at 60% 3%,
            rgba(180, 140, 75, 0.12) 0%,
            transparent 60%
          ),
          /* ════════════════════════════════════════════ */
          /*  RICE OFFERING BOWLS (បាយបី/អំពិល)            */
          /* ════════════════════════════════════════════ */ /* Left — offering bowl with rice */
          radial-gradient(
              ellipse 35px 20px at 14% 22%,
              rgba(210, 175, 105, 0.2) 0%,
              transparent 60%
            ),
          radial-gradient(circle 10px at 14% 19%, rgba(220, 185, 115, 0.14) 0%, transparent 60%),
          radial-gradient(
            ellipse 22px 12px at 14% 25%,
            rgba(200, 160, 90, 0.14) 0%,
            transparent 60%
          ),
          /* Right — offering bowl */
          radial-gradient(
              ellipse 35px 20px at 86% 24%,
              rgba(210, 175, 105, 0.2) 0%,
              transparent 60%
            ),
          radial-gradient(circle 10px at 86% 21%, rgba(220, 185, 115, 0.14) 0%, transparent 60%),
          radial-gradient(
            ellipse 22px 12px at 86% 27%,
            rgba(200, 160, 90, 0.14) 0%,
            transparent 60%
          ),
          /* ════════════════════════════════════════════ */
          /*  ANCESTRAL SPIRIT CIRCLES (ព្រលឹងដូនតា)     */
          /* ════════════════════════════════════════════ */
          radial-gradient(circle 45px at 5% 40%, rgba(180, 140, 80, 0.1) 0%, transparent 55%),
          radial-gradient(circle 8px at 5% 38%, rgba(200, 160, 95, 0.12) 0%, transparent 60%),
          radial-gradient(circle 45px at 95% 42%, rgba(180, 140, 80, 0.1) 0%, transparent 55%),
          radial-gradient(circle 8px at 95% 40%, rgba(200, 160, 95, 0.12) 0%, transparent 60%),
          radial-gradient(circle 35px at 6% 65%, rgba(180, 140, 80, 0.08) 0%, transparent 55%),
          radial-gradient(circle 35px at 94% 67%, rgba(180, 140, 80, 0.08) 0%, transparent 55%),
          /* ════════════════════════════════════════════ */
          /*  LOTUS PETALS (ផ្កាឈូក) — left side          */
          /* ════════════════════════════════════════════ */
          radial-gradient(circle 25px at 9% 50%, rgba(210, 165, 100, 0.18) 0%, transparent 55%),
          radial-gradient(circle 14px at 9.5% 52%, rgba(210, 165, 100, 0.12) 0%, transparent 55%),
          radial-gradient(circle 7px at 8.5% 51.5%, rgba(210, 165, 100, 0.08) 0%, transparent 55%),
          radial-gradient(
            ellipse 16px 8px at 9% 48%,
            rgba(220, 175, 110, 0.12) 0%,
            transparent 60%
          ),
          /* Lotus stem */
          radial-gradient(ellipse 3px 35px at 8% 57%, rgba(100, 160, 90, 0.1) 0%, transparent 60%),
          /* ════════════════════════════════════════════ */
          /*  LOTUS PETALS — right side                   */
          /* ════════════════════════════════════════════ */
          radial-gradient(circle 25px at 91% 52%, rgba(210, 165, 100, 0.18) 0%, transparent 55%),
          radial-gradient(circle 14px at 90.5% 54%, rgba(210, 165, 100, 0.12) 0%, transparent 55%),
          radial-gradient(circle 7px at 91.5% 53.5%, rgba(210, 165, 100, 0.08) 0%, transparent 55%),
          radial-gradient(
            ellipse 16px 8px at 91% 50%,
            rgba(220, 175, 110, 0.12) 0%,
            transparent 60%
          ),
          /* Lotus stem */
          radial-gradient(ellipse 3px 35px at 92% 59%, rgba(100, 160, 90, 0.1) 0%, transparent 60%),
          /* ════════════════════════════════════════════ */
          /*  TRADITIONAL PUMBEN FLOWERS (ក្បាច់ផ្កា)     */
          /* ════════════════════════════════════════════ */ /* Left clustered flowers */
          radial-gradient(circle 10px at 16% 34%, rgba(200, 155, 95, 0.14) 0%, transparent 60%),
          radial-gradient(circle 7px at 17% 33%, rgba(210, 165, 100, 0.1) 0%, transparent 60%),
          radial-gradient(circle 5px at 15.5% 35%, rgba(190, 145, 85, 0.08) 0%, transparent 60%),
          /* Right clustered flowers */
          radial-gradient(circle 10px at 84% 36%, rgba(200, 155, 95, 0.14) 0%, transparent 60%),
          radial-gradient(circle 7px at 83% 35%, rgba(210, 165, 100, 0.1) 0%, transparent 60%),
          radial-gradient(circle 5px at 84.5% 37%, rgba(190, 145, 85, 0.08) 0%, transparent 60%),
          /* Small flower dots scattered */
          radial-gradient(circle 6px at 22% 44%, rgba(200, 155, 95, 0.1) 0%, transparent 60%),
          radial-gradient(circle 6px at 78% 46%, rgba(200, 155, 95, 0.1) 0%, transparent 60%),
          radial-gradient(circle 6px at 18% 72%, rgba(200, 155, 95, 0.08) 0%, transparent 60%),
          radial-gradient(circle 6px at 82% 74%, rgba(200, 155, 95, 0.08) 0%, transparent 60%),
          /* ════════════════════════════════════════════ */
          /*  CORNER ORNAMENTS (ក្បាច់បូរាណ)              */
          /* ════════════════════════════════════════════ */ /* Top-left */
          radial-gradient(circle 80px at 2% 4%, rgba(180, 140, 80, 0.14) 0%, transparent 55%),
          radial-gradient(circle 45px at 3% 6%, rgba(180, 140, 80, 0.08) 0%, transparent 55%),
          /* Top-right */
          radial-gradient(circle 80px at 98% 4%, rgba(180, 140, 80, 0.14) 0%, transparent 55%),
          radial-gradient(circle 45px at 97% 6%, rgba(180, 140, 80, 0.08) 0%, transparent 55%),
          /* Bottom corners */
          radial-gradient(circle 55px at 3% 94%, rgba(180, 140, 80, 0.1) 0%, transparent 55%),
          radial-gradient(circle 55px at 97% 94%, rgba(180, 140, 80, 0.1) 0%, transparent 55%),
          /* ════════════════════════════════════════════ */
          /*  SACRED THREAD PATTERNS — protective lines   */
          /* ════════════════════════════════════════════ */
          repeating-linear-gradient(
              90deg,
              transparent 0,
              transparent 12px,
              rgba(180, 140, 80, 0.06) 12px,
              rgba(180, 140, 80, 0.06) 14px,
              transparent 14px,
              transparent 26px,
              rgba(160, 125, 70, 0.04) 26px,
              rgba(160, 125, 70, 0.04) 27px,
              transparent 27px,
              transparent 40px,
              rgba(180, 140, 80, 0.05) 40px,
              rgba(180, 140, 80, 0.05) 41px,
              transparent 41px,
              transparent 60px
            ),
          repeating-linear-gradient(
            0deg,
            transparent 0,
            transparent 12px,
            rgba(180, 140, 80, 0.06) 12px,
            rgba(180, 140, 80, 0.06) 14px,
            transparent 14px,
            transparent 26px,
            rgba(160, 125, 70, 0.04) 26px,
            rgba(160, 125, 70, 0.04) 27px,
            transparent 27px,
            transparent 40px,
            rgba(180, 140, 80, 0.05) 40px,
            rgba(180, 140, 80, 0.05) 41px,
            transparent 41px,
            transparent 60px
          ),
          /* ── Monks' alms bowl rim patterns ── */
          repeating-linear-gradient(
              90deg,
              transparent 0,
              transparent 7px,
              rgba(190, 150, 85, 0.08) 7px,
              rgba(190, 150, 85, 0.08) 8px,
              transparent 8px,
              transparent 15px,
              rgba(160, 125, 70, 0.06) 15px,
              rgba(160, 125, 70, 0.06) 16px,
              transparent 16px,
              transparent 28px,
              rgba(190, 150, 85, 0.07) 28px,
              rgba(190, 150, 85, 0.07) 29px,
              transparent 29px,
              transparent 42px
            );
        pointer-events: none;
        z-index: 0;
      }

      /* Top decorative band — Khmer kbach border style */
      .login-page::after {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: repeating-linear-gradient(
          90deg,
          #c8a87c 0px,
          #c8a87c 2px,
          transparent 2px,
          transparent 5px,
          #b8956a 5px,
          #b8956a 7px,
          transparent 7px,
          transparent 10px,
          #c8a87c 10px,
          #c8a87c 12px,
          transparent 12px,
          transparent 14px,
          #b8956a 14px,
          #b8956a 16px,
          transparent 16px,
          transparent 18px,
          #c8a87c 18px,
          #c8a87c 20px,
          transparent 20px,
          transparent 22px,
          #b8956a 22px,
          #b8956a 24px,
          transparent 24px,
          transparent 28px,
          #c8a87c 28px,
          #c8a87c 30px,
          transparent 30px,
          transparent 32px
        );
        pointer-events: none;
        z-index: 1;
      }

      /* Bottom decorative band */
      .login-page .bottom-band {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: repeating-linear-gradient(
          90deg,
          #c8a87c 0px,
          #c8a87c 2px,
          transparent 2px,
          transparent 5px,
          #b8956a 5px,
          #b8956a 7px,
          transparent 7px,
          transparent 10px,
          #c8a87c 10px,
          #c8a87c 12px,
          transparent 12px,
          transparent 14px,
          #b8956a 14px,
          #b8956a 16px,
          transparent 16px,
          transparent 18px,
          #c8a87c 18px,
          #c8a87c 20px,
          transparent 20px,
          transparent 22px,
          #b8956a 22px,
          #b8956a 24px,
          transparent 24px,
          transparent 28px,
          #c8a87c 28px,
          #c8a87c 30px,
          transparent 30px,
          transparent 32px
        );
        pointer-events: none;
        z-index: 1;
      }

      .login-shell {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 2.5rem;
        position: relative;
        z-index: 2;
      }

      .login-shell {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 2.5rem;
      }

      .login-card {
        width: min(620px, 100%);
        min-height: min(680px, calc(100vh - 4rem));
        display: grid;
        grid-template-columns: 1fr;
        overflow: hidden;
        border-radius: 2rem;
        background: #fff;
        box-shadow: 0 32px 80px rgba(15, 23, 42, 0.18);
      }

      .form-panel {
        position: relative;
        display: grid;
        place-items: center;
        padding: 4.5rem;
        background: #ffffff;
      }

      .language-pill {
        position: absolute;
        top: 2rem;
        right: 2.5rem;
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        min-height: 3rem;
        border: 1px solid #d7dee8;
        border-radius: 0.65rem;
        background: #fff;
        color: #0f172a;
        padding: 0 1.1rem;
        font-size: 0.95rem;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(15, 23, 42, 0.04);
      }

      .form-inner {
        width: min(100%, 28rem);
      }

      .form-heading h2 {
        margin: 0;
        color: #111827;
        font-size: 2rem;
        line-height: 1.15;
        font-weight: 900;
        text-align: center;
      }

      .form-heading p {
        margin: 0.85rem 0 2.5rem;
        color: #5b6575;
        font-size: 1.1rem;
        line-height: 1.5;
        text-align: center;
      }

      .login-form {
        display: grid;
        gap: 1.3rem;
      }

      .login-field {
        display: grid;
        gap: 0.55rem;
      }

      .login-field label {
        color: #172033;
        font-size: 0.95rem;
        font-weight: 800;
      }

      .input-shell {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        min-height: 3.65rem;
        border: 1px solid #cfd8e3;
        border-radius: 0.65rem;
        background: #fff;
        color: #64748b;
        padding: 0 1rem;
        transition:
          border-color 0.12s,
          box-shadow 0.12s;
      }

      .input-shell:focus-within {
        border-color: #0aa66f;
        box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.12);
      }

      .input-shell input {
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: #111827;
        padding: 0 0.75rem;
        font: inherit;
        font-weight: 600;
      }

      .input-shell input::placeholder {
        color: #8a94a5;
        font-weight: 500;
      }

      .input-invalid {
        border-color: #ef4444;
        box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.12);
      }

      .icon-button,
      .text-link {
        border: 0;
        background: transparent;
        cursor: pointer;
      }

      .icon-button {
        display: grid;
        place-items: center;
        color: #4b5563;
        padding: 0.25rem;
      }

      .login-options {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        color: #64748b;
        font-size: 0.9rem;
      }

      .remember-row {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        cursor: pointer;
      }

      .remember-row input {
        width: 1rem;
        height: 1rem;
        accent-color: #0aa66f;
      }

      .text-link {
        color: #008957;
        font-weight: 700;
      }

      .login-field-error {
        margin: 0;
        color: #dc2626;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .login-alert-error {
        border: 1px solid #fecaca;
        background: #fef2f2;
        color: #b91c1c;
        border-radius: 0.6rem;
        padding: 0.8rem 0.9rem;
        font-size: 0.84rem;
        line-height: 1.45;
      }

      .sign-in-button {
        min-height: 3.75rem;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        border: 0;
        border-radius: 0.65rem;
        background: linear-gradient(90deg, #05a660, #029057);
        color: #fff;
        font-size: 1.1rem;
        font-weight: 900;
        cursor: pointer;
        box-shadow: 0 16px 35px rgba(5, 166, 96, 0.28);
      }

      .sign-in-button[disabled],
      .demo-button[disabled] {
        opacity: 0.7;
        cursor: progress;
      }

      .separator {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 1rem;
        color: #7b8494;
        font-weight: 700;
      }

      .separator::before,
      .separator::after {
        content: '';
        height: 1px;
        background: #e1e7ef;
      }

      .demo-button {
        min-height: 3.75rem;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        border: 1px solid #0aa66f;
        border-radius: 0.65rem;
        background: #fff;
        color: #007d52;
        font-size: 1.05rem;
        font-weight: 900;
        cursor: pointer;
      }

      .contact-admin {
        margin: 0;
        text-align: center;
        color: #7b8494;
        font-size: 0.9rem;
      }

      .contact-admin span {
        color: #008957;
        font-weight: 800;
      }

      @media (max-width: 720px) {
        .login-shell {
          padding: 1rem;
        }

        .login-card {
          border-radius: 1.25rem;
        }

        .form-panel {
          padding: 2.5rem 1.5rem;
        }

        .language-pill {
          top: 1rem;
          right: 1rem;
        }
      }
    `,
  ],
})
export class LoginPageComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private i18n = inject(I18nService);
  private settingsData = inject(SettingsDataService);

  loading = signal(false);
  showPassword = signal(false);
  rememberMe = signal(true);
  submitted = signal(false);
  authError = signal('');
  language = this.i18n.lang;
  showDemoAccount = signal(true);

  form = this.fb.group({
    email: ['owner@kaknnea.local', [Validators.required, Validators.email]],
    password: ['Password123!', Validators.required],
    terminalId: ['POS-1'],
  });

  emailControl = computed(() => this.form.controls.email);
  passwordControl = computed(() => this.form.controls.password);

  ngOnInit() {
    loadAuth();
    if (authSignal().token) {
      void this.router.navigateByUrl(this.safeReturnUrl());
    }
    this.settingsData.getPublicSettings().subscribe({
      next: res => this.showDemoAccount.set(res.showDemoAccount),
      error: () => this.showDemoAccount.set(true),
    });
  }

  togglePassword() {
    this.showPassword.set(!this.showPassword());
  }

  toggleLanguage() {
    void this.i18n.load(this.language() === 'en' ? 'km' : 'en');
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

  demoLogin() {
    this.form.patchValue({
      email: 'owner@kaknnea.local',
      password: 'Password123!',
      terminalId: 'POS-1',
    });
    this.submit();
  }

  submit() {
    this.submitted.set(true);
    this.authError.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.api.post<any>('/api/auth/login', this.form.getRawValue()).subscribe({
      next: res => {
        setAuth({ token: res.token, user: res.user });
        this.router.navigateByUrl(this.safeReturnUrl());
      },
      error: err => {
        this.authError.set(err?.error?.message || this.t('login.error_failed'));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  private safeReturnUrl(): string {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (!returnUrl || !returnUrl.startsWith('/') || returnUrl.startsWith('//')) {
      return '/dashboard';
    }
    if (returnUrl === '/login' || returnUrl.startsWith('/login?') || returnUrl === '/pos') {
      return '/dashboard';
    }
    return returnUrl;
  }
}
