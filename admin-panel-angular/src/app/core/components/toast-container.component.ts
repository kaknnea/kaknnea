import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { ToastService } from '../services/toast.service';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-toast-container',
  imports: [NgClass],
  template: `
    <div
      class="fixed top-4 right-4 z-[9999] space-y-2 pointer-events-none"
      role="alert"
      aria-live="assertive"
    >
      @for (toast of toastService.toasts(); track trackById($index, toast)) {
        <div
          class="animate-slideInRight pointer-events-auto rounded-lg shadow-lg px-4 py-3 min-w-[280px] max-w-md transition-opacity duration-300"
          [ngClass]="{
            'bg-green-50 border-l-4 border-green-500 text-green-900': toast.type === 'success',
            'bg-red-50 border-l-4 border-red-500 text-red-900': toast.type === 'error',
            'bg-yellow-50 border-l-4 border-yellow-500 text-yellow-900': toast.type === 'warning',
            'bg-blue-50 border-l-4 border-blue-500 text-blue-900': toast.type === 'info',
            'opacity-0 animate-fadeOut': toast.fading,
          }"
          (animationend)="onAnimationEnd(toast)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-2">
              <span class="text-lg">
                {{ getIcon(toast.type) }}
              </span>
              <div class="text-sm font-medium">{{ toast.message }}</div>
            </div>
            <button
              class="text-current opacity-50 hover:opacity-100 transition-opacity"
              (click)="fadeOut(toast)"
              [attr.aria-label]="i18n.t('common.dismiss')"
            >
              ✕
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
      .animate-slideInRight {
        animation: slideInRight 0.3s ease-out;
      }
      @keyframes fadeOut {
        to {
          opacity: 0;
          transform: translateX(100%);
        }
      }
      .animate-fadeOut {
        animation: fadeOut 0.3s forwards;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastContainerComponent {
  toastService = inject(ToastService);
  i18n = inject(I18nService);

  trackById(index: number, toast: any): string {
    return toast.id;
  }

  fadeOut(toast: any) {
    toast.fading = true;
  }

  onAnimationEnd(toast: any) {
    if (toast.fading) {
      this.toastService.dismiss(toast.id);
    }
  }

  getIcon(type: string): string {
    switch (type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      case 'info':
        return 'ℹ';
      default:
        return 'ℹ';
    }
  }
}
