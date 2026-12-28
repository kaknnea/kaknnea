import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from './icon/icon.component';

@Component({
  selector: 'app-image-upload-field',
  imports: [IconComponent],
  template: `
    <div class="image-upload-field">
      <div
        class="image-dropzone"
        [class.image-dropzone-active]="dragActive()"
        [class.image-dropzone-has-image]="!!value"
        (dragenter)="onDragEnter($event)"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave($event)"
        (drop)="onDrop($event)"
        (click)="fileInput.click()"
      >
        @if (value) {
          <img class="image-preview" [src]="value" alt="Uploaded preview" />
          <div class="image-dropzone-overlay">
            <app-icon name="upload" size="1rem" ariaHidden="true"></app-icon>
            <span>Replace image</span>
          </div>
        } @else {
          <div class="image-dropzone-empty">
            <div class="image-dropzone-icon">
              <app-icon name="add_photo_alternate" size="1.3rem" ariaHidden="true"></app-icon>
            </div>
            <div class="image-dropzone-title">{{ title }}</div>
            <div class="image-dropzone-copy">Drag and drop or click to upload</div>
          </div>
        }
      </div>

      <input
        #fileInput
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        class="hidden"
        (change)="onFileSelected($event)"
      />

      <div class="image-upload-meta">
        <div class="image-upload-hint">JPG, PNG, WEBP, or GIF up to 5MB</div>
        @if (value) {
          <button type="button" class="image-remove-btn" (click)="clear($event)">
            <app-icon name="delete" size="0.9rem" ariaHidden="true"></app-icon>
            Remove
          </button>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .image-upload-field {
        display: grid;
        gap: 0.65rem;
      }

      .image-dropzone {
        position: relative;
        min-height: 152px;
        border: 1px dashed rgba(39, 105, 92, 0.24);
        border-radius: 1rem;
        background: linear-gradient(180deg, #fbfcfb 0%, #f2f7f4 100%);
        overflow: hidden;
        cursor: pointer;
        transition:
          border-color 160ms ease,
          box-shadow 160ms ease,
          transform 160ms ease;
      }

      .image-dropzone:hover,
      .image-dropzone-active {
        border-color: rgba(39, 105, 92, 0.42);
        box-shadow: 0 14px 28px rgba(20, 46, 38, 0.08);
        transform: translateY(-1px);
      }

      .image-dropzone-has-image {
        border-style: solid;
        background: #ffffff;
      }

      .image-dropzone-empty {
        min-height: 152px;
        display: grid;
        place-items: center;
        text-align: center;
        gap: 0.5rem;
        padding: 1rem;
        color: #5d7269;
      }

      .image-dropzone-icon {
        width: 48px;
        height: 48px;
        border-radius: 0.95rem;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #e8f1ed;
        color: #1f6a57;
        margin: 0 auto;
      }

      .image-dropzone-title {
        font-size: 0.98rem;
        font-weight: 800;
        color: #173b31;
      }

      .image-dropzone-copy {
        font-size: 0.82rem;
        color: #70857c;
      }

      .image-preview {
        display: block;
        width: 100%;
        height: 152px;
        object-fit: cover;
        background: #ffffff;
      }

      .image-dropzone-overlay {
        position: absolute;
        right: 0.75rem;
        bottom: 0.75rem;
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.45rem 0.7rem;
        border-radius: 999px;
        background: rgba(17, 24, 39, 0.8);
        color: #ffffff;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .image-upload-meta {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        align-items: center;
      }

      .image-upload-hint {
        font-size: 0.76rem;
        color: #6f847b;
      }

      .image-remove-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.35rem 0.65rem;
        border-radius: 999px;
        border: 1px solid rgba(220, 38, 38, 0.14);
        background: #fff5f5;
        color: #c24141;
        font-size: 0.78rem;
        font-weight: 700;
      }
    `,
  ],
})
export class ImageUploadFieldComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  @Input() value = '';
  @Input() title = 'Upload image';
  @Output() valueChange = new EventEmitter<string>();

  dragActive = signal(false);

  onDragEnter(event: DragEvent) {
    event.preventDefault();
    this.dragActive.set(true);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.dragActive.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.dragActive.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragActive.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.upload(file);
    }
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.upload(file);
    }
    input.value = '';
  }

  clear(event: Event) {
    event.stopPropagation();
    this.valueChange.emit('');
  }

  private upload(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    this.api.postFormData<{ url: string }>('/api/media/upload', formData).subscribe({
      next: res => {
        this.valueChange.emit(res?.url || '');
        this.toast.success('Image uploaded');
      },
      error: () => {
        /* handled by global error interceptor */
      },
    });
  }
}
