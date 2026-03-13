import { Injectable, signal } from '@angular/core';

export interface Notification {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message?: string;
  duration?: number;
  action?: {
    label: string;
    callback: () => void;
  };
  dismissible?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  notifications = signal<Notification[]>([]);
  private notificationId = 0;

  /**
   * Show a success notification
   */
  success(title: string, message?: string, duration = 4000): void {
    this.addNotification({
      id: this.generateId(),
      type: 'success',
      title,
      message,
      duration,
      dismissible: true
    });
  }

  /**
   * Show an info notification
   */
  info(title: string, message?: string, duration = 5000): void {
    this.addNotification({
      id: this.generateId(),
      type: 'info',
      title,
      message,
      duration,
      dismissible: true
    });
  }

  /**
   * Show a warning notification
   */
  warning(title: string, message?: string, duration = 6000): void {
    this.addNotification({
      id: this.generateId(),
      type: 'warning',
      title,
      message,
      duration,
      dismissible: true
    });
  }

  /**
   * Show an error notification
   */
  error(title: string, message?: string, duration = 8000): void {
    this.addNotification({
      id: this.generateId(),
      type: 'error',
      title,
      message,
      duration,
      dismissible: true
    });
  }

  /**
   * Show a notification with action
   */
  notifyWithAction(
    type: 'success' | 'info' | 'warning' | 'error',
    title: string,
    message: string,
    actionLabel: string,
    actionCallback: () => void,
    duration = 10000
  ): void {
    this.addNotification({
      id: this.generateId(),
      type,
      title,
      message,
      duration,
      action: {
        label: actionLabel,
        callback: actionCallback
      },
      dismissible: true
    });
  }

  /**
   * Remove a notification
   */
  removeNotification(id: string): void {
    this.notifications.update(notifications =>
      notifications.filter(n => n.id !== id)
    );
  }

  /**
   * Clear all notifications
   */
  clearAll(): void {
    this.notifications.set([]);
  }

  private addNotification(notification: Notification): void {
    this.notifications.update(notifications => [...notifications, notification]);

    // Auto-remove after duration
    if (notification.duration && notification.duration > 0) {
      setTimeout(() => {
        this.removeNotification(notification.id);
      }, notification.duration);
    }
  }

  private generateId(): string {
    return `notification_${++this.notificationId}_${Date.now()}`;
  }
}