import { ChangeDetectionStrategy, Component, Injector, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationToastsComponent } from './shared/components/notification-toasts.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NotificationToastsComponent],
  template: `
    <router-outlet></router-outlet>
    <app-notification-toasts></app-notification-toasts>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnInit {
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    // Auth state is loaded from localStorage via auth interceptor
    this.initializeApp();
    this.startLiteralI18nWhenIdle();
  }

  private initializeApp(): void {
    // Initialize app-wide settings
    if (typeof window !== 'undefined') {
      // Prevent FOUC (Flash of Unstyled Content)
      document.body.style.visibility = 'visible';
    }
  }

  private startLiteralI18nWhenIdle(): void {
    if (typeof window === 'undefined') {
      return;
    }
    if (this.shouldSkipLiteralI18nForCurrentClient()) {
      return;
    }

    const start = () => {
      if (this.shouldSkipLiteralI18nForCurrentClient()) {
        return;
      }
      void import('./core/services/literal-i18n.service').then((module) => {
        this.injector.get(module.LiteralI18nService);
      });
    };

    const requestIdle = (window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
    }).requestIdleCallback;

    if (typeof requestIdle === 'function') {
      requestIdle(start, { timeout: 6000 });
      return;
    }

    window.setTimeout(start, 3000);
  }

  private shouldSkipLiteralI18nForCurrentClient(): boolean {
    const userAgent = window.navigator?.userAgent || '';
    const isWindows = /Windows/i.test(userAgent);
    const lang = window.localStorage?.getItem('kaknnea_lang') || '';
    return isWindows && lang !== 'en';
  }
}
