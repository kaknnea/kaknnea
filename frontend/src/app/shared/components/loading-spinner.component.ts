import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex items-center gap-2">
      <div
        class="inline-block w-4 h-4 border-2 rounded-full border-current border-t-transparent animate-spin"
        [class.opacity-50]="!isLoading"
      ></div>
      <span *ngIf="text" class="text-sm">{{ text }}</span>
    </div>
  `,
})
export class LoadingSpinnerComponent {
  @Input() text: string | null = null;
  @Input() isLoading = true;
}
