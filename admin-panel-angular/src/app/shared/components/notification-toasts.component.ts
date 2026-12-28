import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';

import { ErrorHandlerService, ErrorMessage } from '../../core/services/error-handler.service';
import { IconComponent } from './icon/icon.component';

@Component({
  selector: 'app-notification-toasts',
  imports: [IconComponent],
  template: `
    <div class="fixed top-4 right-4 z-50 space-y-2 w-96 max-w-screen pointer-events-none">
      @for (notification of errorHandler.errors(); track notification) {
        <div
          class="pointer-events-auto animate-in slide-in-from-top fade-in duration-300"
          [class]="getToastClasses(notification.type)"
        >
          <div class="rounded-lg shadow-lg p-4 flex items-start gap-3">
            <!-- Icon -->
            <div class="flex-shrink-0 text-xl mt-0.5">
              <app-icon
                [name]="getIcon(notification.type)"
                size="1.5rem"
                ariaHidden="true"
              ></app-icon>
            </div>
            <!-- Content -->
            <div class="flex-1">
              <h3 class="font-semibold text-sm">{{ notification.message }}</h3>
              @if (notification.details) {
                <p class="text-xs mt-1 opacity-75">
                  {{ notification.details }}
                </p>
              }
            </div>
            <!-- Close Button -->
            @if (notification.dismissible) {
              <button
                (click)="errorHandler.removeError(notification.id)"
                class="flex-shrink-0 text-lg hover:opacity-75 transition"
              >
                ✕
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    @keyframes slideInFromTop {
      from {
        opacity: 0;
        transform: translateY(-1rem);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .animate-in {
      animation: slideInFromTop 0.3s ease-out;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationToastsComponent implements OnInit {
  constructor(public errorHandler: ErrorHandlerService) {}

  ngOnInit() {
    // Component is always watching the signals
  }

  getToastClasses(type: string): string {
    const baseClasses = 'rounded-lg shadow-lg p-4 text-sm font-medium';

    switch (type) {
      case 'error':
        return `${baseClasses} bg-red-50 text-red-800 border border-red-200`;
      case 'warning':
        return `${baseClasses} bg-yellow-50 text-yellow-800 border border-yellow-200`;
      case 'success':
        return `${baseClasses} bg-green-50 text-green-800 border border-green-200`;
      case 'info':
        return `${baseClasses} bg-blue-50 text-blue-800 border border-blue-200`;
      default:
        return baseClasses;
    }
  }

  getIcon(type: string): string {
    switch (type) {
      case 'error':
        return 'error';
      case 'warning':
        return 'warning';
      case 'success':
        return 'check_circle';
      case 'info':
        return 'info';
      default:
        return 'notifications';
    }
  }
}
