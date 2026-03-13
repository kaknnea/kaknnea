import { Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

export interface ErrorMessage {
  id: string;
  type: 'error' | 'warning' | 'success' | 'info';
  message: string;
  details?: string;
  dismissible: boolean;
  timestamp: number;
  action?: {
    label: string;
    callback: () => void;
  };
}

@Injectable({
  providedIn: 'root',
})
export class ErrorHandlerService {
  errors = signal<ErrorMessage[]>([]);
  private messageId = 0;
  private recentMessages = new Map<string, number>();

  constructor() {}

  /**
   * Handle HTTP errors with user-friendly messages
   */
  handleHttpError(error: HttpErrorResponse, contextMsg?: string): string {
    let message = contextMsg || 'An error occurred';
    let details = '';

    // Handle different HTTP status codes
    switch (error.status) {
      case 0:
        message = 'Cannot reach the API from the browser.';
        details = 'The backend may be down, blocked by CORS, using the wrong URL, or the request was interrupted before a response was received.';
        break;

      case 400:
        message = error.error?.message || 'Invalid request. Please check your input.';
        details = error.error?.details || JSON.stringify(error.error?.errors || {});
        break;

      case 401:
        message = 'Session expired. Please log in again.';
        details = 'Your authentication token has expired.';
        break;

      case 403:
        message = error.error?.message || 'You do not have permission to perform this action.';
        details = error.error?.details || 'Contact your administrator if you believe this is an error.';
        break;

      case 404:
        message = 'Resource not found.';
        details = error.error?.message || 'The requested resource could not be found.';
        break;

      case 409:
        message = 'Conflict: ' + (error.error?.message || 'The resource you are trying to modify has changed.');
        details = 'Please refresh and try again.';
        break;

      case 422:
        message = 'Validation failed. Please check your input.';
        details = this.formatValidationErrors(error.error);
        break;

      case 429:
        message = 'Too many requests. Please wait before trying again.';
        details = 'Rate limit exceeded.';
        break;

      case 500:
        message = 'Server error. Our team has been notified.';
        details = error.error?.message || 'Please try again later.';
        break;

      case 503:
        message = 'Service temporarily unavailable.';
        details = 'The server is under maintenance. Please try again later.';
        break;

      default:
        message = error.error?.message || `Error ${error.status}: ${error.statusText}`;
        details = error.message;
    }

    this.addError(message, details);
    return message;
  }

  /**
   * Add a custom error message
   */
  addError(message: string, details?: string, dismissible = true) {
    if (this.isDuplicate('error', message, details)) {
      return;
    }
    const error: ErrorMessage = {
      id: `error-${++this.messageId}`,
      type: 'error',
      message,
      details,
      dismissible,
      timestamp: Date.now(),
    };
    this.errors.update((errors) => [...errors, error]);
    this.autoRemoveAfterDelay(error.id, 8000);
  }

  /**
   * Add a warning message
   */
  addWarning(message: string, details?: string, dismissible = true) {
    if (this.isDuplicate('warning', message, details)) {
      return;
    }
    const warning: ErrorMessage = {
      id: `warning-${++this.messageId}`,
      type: 'warning',
      message,
      details,
      dismissible,
      timestamp: Date.now(),
    };
    this.errors.update((errors) => [...errors, warning]);
    this.autoRemoveAfterDelay(warning.id, 6000);
  }

  /**
   * Add a success message
   */
  addSuccess(message: string, details?: string) {
    if (this.isDuplicate('success', message, details)) {
      return;
    }
    const success: ErrorMessage = {
      id: `success-${++this.messageId}`,
      type: 'success',
      message,
      details,
      dismissible: true,
      timestamp: Date.now(),
    };
    this.errors.update((errors) => [...errors, success]);
    this.autoRemoveAfterDelay(success.id, 4000);
  }

  /**
   * Add an info message
   */
  addInfo(message: string, details?: string) {
    if (this.isDuplicate('info', message, details)) {
      return;
    }
    const info: ErrorMessage = {
      id: `info-${++this.messageId}`,
      type: 'info',
      message,
      details,
      dismissible: true,
      timestamp: Date.now(),
    };
    this.errors.update((errors) => [...errors, info]);
    this.autoRemoveAfterDelay(info.id, 5000);
  }

  /**
   * Remove a specific error message
   */
  removeError(id: string) {
    this.errors.update((errors) => errors.filter((e) => e.id !== id));
  }

  /**
   * Clear all error messages
   */
  clearAll() {
    this.errors.set([]);
  }

  /**
   * Auto-remove message after delay
   */
  private autoRemoveAfterDelay(id: string, delay: number) {
    setTimeout(() => {
      const msg = this.errors().find((e) => e.id === id);
      if (msg?.dismissible) {
        this.removeError(id);
      }
    }, delay);
  }

  private isDuplicate(type: ErrorMessage['type'], message: string, details?: string) {
    const key = `${type}:${message}:${details || ''}`;
    const now = Date.now();
    const lastSeen = this.recentMessages.get(key) || 0;
    this.recentMessages.set(key, now);
    return now - lastSeen < 2000;
  }

  /**
   * Format validation error details
   */
  private formatValidationErrors(error: any): string {
    if (!error?.errors) return '';

    if (Array.isArray(error.errors)) {
      return error.errors.map((e: any) => `${e.field}: ${e.message}`).join('; ');
    }

    if (typeof error.errors === 'object') {
      return Object.entries(error.errors)
        .map(([field, msg]) => `${field}: ${msg}`)
        .join('; ');
    }

    return JSON.stringify(error.errors);
  }
}
