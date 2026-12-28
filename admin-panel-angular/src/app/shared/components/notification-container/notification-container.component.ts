import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService, Notification } from '../../../core/services/notification.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-notification-container',
  imports: [CommonModule, IconComponent],
  template: `
    <div class="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
      @for (notification of notificationService.notifications(); track notification) {
        <div
          class="notification-item"
          [ngClass]="getNotificationClasses(notification.type)"
          role="alert"
          aria-live="assertive"
        >
          <div class="flex items-start space-x-3">
            <div class="flex-shrink-0">
              <div [ngClass]="getIconClasses(notification.type)">
                <app-icon
                  [name]="getIcon(notification.type)"
                  size="1rem"
                  ariaHidden="true"
                ></app-icon>
              </div>
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium">{{ notification.title }}</p>
              @if (notification.message) {
                <p class="text-sm opacity-90 mt-1">
                  {{ notification.message }}
                </p>
              }
              @if (notification.action) {
                <button
                  (click)="handleAction(notification)"
                  class="text-sm font-medium underline hover:no-underline mt-2 block"
                >
                  {{ notification.action.label }}
                </button>
              }
            </div>
            @if (notification.dismissible) {
              <button
                (click)="dismiss(notification.id)"
                class="flex-shrink-0 text-current opacity-60 hover:opacity-100 transition-opacity"
                aria-label="Dismiss notification"
              >
                ×
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .notification-item {
        @apply p-4 rounded-lg shadow-lg border-l-4 transform transition-all duration-300 ease-in-out;
        animation: slideIn 0.3s ease-out;
      }

      .notification-item.success {
        @apply bg-green-50 border-green-500 text-green-800;
      }

      .notification-item.error {
        @apply bg-red-50 border-red-500 text-red-800;
      }

      .notification-item.warning {
        @apply bg-yellow-50 border-yellow-500 text-yellow-800;
      }

      .notification-item.info {
        @apply bg-blue-50 border-blue-500 text-blue-800;
      }

      @keyframes slideIn {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationContainerComponent {
  notificationService = inject(NotificationService);

  getNotificationClasses(type: string): string {
    return `notification-item ${type}`;
  }

  getIconClasses(type: string): string {
    const baseClasses = 'w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold';
    switch (type) {
      case 'success':
        return `${baseClasses} bg-green-100 text-green-600`;
      case 'error':
        return `${baseClasses} bg-red-100 text-red-600`;
      case 'warning':
        return `${baseClasses} bg-yellow-100 text-yellow-600`;
      case 'info':
        return `${baseClasses} bg-blue-100 text-blue-600`;
      default:
        return `${baseClasses} bg-gray-100 text-gray-600`;
    }
  }

  getIcon(type: string): string {
    switch (type) {
      case 'success':
        return 'check_circle';
      case 'error':
        return 'error';
      case 'warning':
        return 'warning';
      case 'info':
        return 'info';
      default:
        return 'notifications';
    }
  }

  dismiss(id: string): void {
    this.notificationService.removeNotification(id);
  }

  handleAction(notification: Notification): void {
    if (notification.action?.callback) {
      notification.action.callback();
    }
    this.dismiss(notification.id);
  }
}
