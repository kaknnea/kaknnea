import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { LoadingService } from '../../../core/services/loading.service';

@Component({
  selector: 'app-loading-overlay',
  imports: [],
  template: `
    @if (loadingService.isLoading()) {
      <div
        class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
        role="status"
        aria-live="polite"
      >
        <div class="bg-white rounded-lg p-6 shadow-xl max-w-sm w-full mx-4">
          <div class="flex items-center space-x-4">
            <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <div class="flex-1">
              <p class="text-gray-900 font-medium">{{ loadingService.loadingMessage() }}</p>
              @if (loadingService.activeLoadings().length > 1) {
                <div class="mt-2 space-y-1">
                  @for (loading of loadingService.activeLoadings(); track loading) {
                    <div class="text-sm text-gray-600 flex items-center space-x-2">
                      <div class="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                      <span>{{ loading.message }}</span>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .animate-spin {
        animation: spin 1s linear infinite;
      }

      @keyframes spin {
        from {
          transform: rotate(0deg);
        }
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadingOverlayComponent {
  loadingService = inject(LoadingService);
}
