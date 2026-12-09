import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileUploadService } from '../../../core/services/file-upload.service';

/**
 * File message component - displays files in chat
 */
@Component({
  selector: 'app-file-message',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Main File Message Container (Clickable for preview) -->
    <div class="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl max-w-sm cursor-pointer transition-all shadow-sm"
         [ngClass]="isMine ? 'bg-[#0b57d0] text-white rounded-br-sm hover:bg-[#0947ac]' : 'bg-surface-container-high text-on-surface rounded-bl-sm hover:bg-surface-container-highest'"
         (click)="openPreview()">
      <!-- File Icon -->
      <div class="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center" 
           [style.background-color]="isMine ? 'rgba(255, 255, 255, 0.2)' : fileService.getFileColor(fileName) + '20'">
        <span class="material-symbols-outlined text-[22px]" 
              [style.color]="isMine ? '#ffffff' : fileService.getFileColor(fileName)">
          {{ fileService.getFileIcon(fileName) }}
        </span>
      </div>

      <!-- File Info -->
      <div class="flex-1 min-w-0">
        <p class="text-sm font-semibold truncate"
           [ngClass]="isMine ? 'text-white' : 'text-on-surface'">{{ fileName }}</p>
        <p class="text-xs"
           [ngClass]="isMine ? 'text-white/80' : 'text-on-surface-variant'">{{ formatBytes(fileSize) }}</p>
      </div>

      <!-- Download Button (stops propagation to prevent opening preview) -->
      <a [href]="downloadUrl" 
         [download]="fileName"
         (click)="$event.stopPropagation()"
         class="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition-colors"
         [ngClass]="isMine ? 'hover:bg-white/20 text-white/90 hover:text-white' : 'hover:bg-surface-container text-on-surface-variant hover:text-primary'">
        <span class="material-symbols-outlined text-[18px]">download</span>
      </a>
    </div>

    <!-- Image Preview Modal -->
    <div *ngIf="isPreviewModalOpen" 
         class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-8"
         (click)="closePreview()">
      
      <button class="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              (click)="closePreview(); $event.stopPropagation()">
        <span class="material-symbols-outlined">close</span>
      </button>

      <img [src]="downloadUrl" [alt]="fileName" 
           class="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
           (click)="$event.stopPropagation()">
           
      <div class="absolute bottom-4 left-0 right-0 flex justify-center" (click)="$event.stopPropagation()">
        <a [href]="downloadUrl" [download]="fileName"
           class="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-full flex items-center gap-2 backdrop-blur-md transition-colors">
          <span class="material-symbols-outlined text-[18px]">download</span>
          <span class="text-sm font-medium">Tải xuống</span>
        </a>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
})
export class FileMessageComponent {
  @Input() fileName!: string;
  @Input() fileSize!: number;
  @Input() downloadUrl!: string;
  @Input() isMine: boolean = false;

  fileService = inject(FileUploadService);
  isPreviewModalOpen = false;

  formatBytes(bytes: number): string {
    return this.fileService.formatFileSize(bytes);
  }

  isImageFile(filename: string): boolean {
    if (!filename) return false;
    const ext = filename.split('.').pop()?.toLowerCase();
    return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext || '');
  }

  isPdfFile(filename: string): boolean {
    if (!filename) return false;
    return filename.toLowerCase().endsWith('.pdf');
  }

  openPreview() {
    if (this.isImageFile(this.fileName)) {
      this.isPreviewModalOpen = true;
    } else if (this.isPdfFile(this.fileName)) {
      window.open(this.downloadUrl, '_blank');
    } else {
      // For other files, trigger download
      const link = document.createElement('a');
      link.href = this.downloadUrl;
      link.download = this.fileName || 'download';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  closePreview() {
    this.isPreviewModalOpen = false;
  }
}
