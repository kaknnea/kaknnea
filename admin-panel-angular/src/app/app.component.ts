import { Component, OnInit } from '@angular/core';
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
