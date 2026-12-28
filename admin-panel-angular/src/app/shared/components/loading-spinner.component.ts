import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  imports: [],
  template: `
    <div class="flex items-center gap-2">
      <div
        class="inline-block w-4 h-4 border-2 rounded-full border-current border-t-transparent animate-spin"
        [class.opacity-50]="!isLoading"
      ></div>
      @if (text) {
        <span class="text-sm">{{ text }}</span>
      }
    </div>
  `,
})
export class LoadingSpinnerComponent {
  @Input() text: string | null = null;
  @Input() isLoading = true;
}
