import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationToastsComponent } from './shared/components/notification-toasts.component';
import { LoadingSpinnerComponent } from './shared/components/loading-spinner.component';
import { SyncStatusComponent } from './core/components/sync-status/sync-status.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NotificationToastsComponent, SyncStatusComponent],
  template: `
    <app-sync-status></app-sync-status>
    <router-outlet></router-outlet>
    <app-notification-toasts></app-notification-toasts>
  `,
})
export class AppComponent implements OnInit {
  ngOnInit(): void {
    // Auth state is loaded from localStorage via auth interceptor
    this.initializeApp();
  }

  private initializeApp(): void {
    // Initialize app-wide settings
    if (typeof window !== 'undefined') {
      // Prevent FOUC (Flash of Unstyled Content)
      document.body.style.visibility = 'visible';
    }
  }
}
