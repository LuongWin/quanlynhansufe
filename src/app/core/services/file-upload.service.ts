import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpProgressEvent, HttpResponse } from '@angular/common/http';
import { Observable, Subject, throwError } from 'rxjs';
import { filter, map, catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

/**
 * File upload configuration
 */
export interface FileUploadConfig {
  maxFileSize: number;        // in bytes
  maxTotalSize: number;       // total for multiple files
  allowedExtensions: string[]; // e.g., ['.doc', '.docx', '.xls', '.xlsx', '.jpg', '.png', '.pdf']
  allowedMimeTypes: string[]; // e.g., ['application/msword', 'image/jpeg']
}

/**
 * File metadata
 */
export interface FileMetadata {
  id?: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadProgress?: number;
  uploadedAt?: Date;
  downloadUrl?: string;
}

/**
 * Upload result
 */
export interface UploadResult {
  success: boolean;
  fileMetadata?: FileMetadata;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class FileUploadService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  // Default configuration
  private config: FileUploadConfig = {
    maxFileSize: 50 * 1024 * 1024,           // 50 MB per file
    maxTotalSize: 200 * 1024 * 1024,         // 200 MB total
    allowedExtensions: [
      '.doc', '.docx',              // Word
      '.xls', '.xlsx', '.csv',      // Excel
      '.pdf',                        // PDF
      '.jpg', '.jpeg', '.png',      // Images
      '.gif', '.bmp'                // More images
    ],
    allowedMimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv',
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/bmp'
    ]
  };

  constructor() {}

  /**
   * Validate single file
   */
  validateFile(file: File): { valid: boolean; error?: string } {
    // Check file size
    if (file.size > this.config.maxFileSize) {
      return {
        valid: false,
        error: `File quá lớn! Tối đa ${this.formatFileSize(this.config.maxFileSize)}`
      };
    }

    // Check file extension
    const fileExtension = this.getFileExtension(file.name).toLowerCase();
    if (!this.config.allowedExtensions.includes(fileExtension)) {
      return {
        valid: false,
        error: `Định dạng file không được phép. Cho phép: ${this.config.allowedExtensions.join(', ')}`
      };
    }

    // Check MIME type
    if (file.type && !this.config.allowedMimeTypes.includes(file.type)) {
      console.warn(`MIME type check skipped for ${file.name}, but extension is valid`);
    }

    return { valid: true };
  }

  /**
   * Validate multiple files
   */
  validateFiles(files: File[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    let totalSize = 0;

    for (const file of files) {
      const validation = this.validateFile(file);
      if (!validation.valid && validation.error) {
        errors.push(`${file.name}: ${validation.error}`);
      }
      totalSize += file.size;
    }

    // Check total size
    if (totalSize > this.config.maxTotalSize) {
      errors.push(`Tổng dung lượng file vượt quá ${this.formatFileSize(this.config.maxTotalSize)}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Upload single file with progress tracking
   */
  uploadFile(file: File, conversationId: string): Observable<HttpProgressEvent | HttpResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('conversationId', conversationId);

    return this.http.post(`${this.apiUrl}/chat/upload`, formData, {
      reportProgress: true,
      observe: 'events',
      responseType: 'json'
    }) as Observable<HttpProgressEvent | HttpResponse<any>>;
  }

  /**
   * Upload multiple files
   */
  uploadFiles(files: File[], conversationId: string): Observable<UploadResult[]> {
    const uploads = files.map(file => 
      this.uploadFile(file, conversationId).pipe(
        filter(event => event instanceof HttpResponse),
        map((event: any) => ({
          success: true,
          fileMetadata: {
            fileName: files[files.indexOf(file)].name,
            fileSize: files[files.indexOf(file)].size,
            fileType: files[files.indexOf(file)].type,
            downloadUrl: event.body?.downloadUrl
          } as FileMetadata
        })),
        catchError((e: any) => throwError(() => ({
          success: false,
          error: `Lỗi tải file: ${e?.error?.message || e?.message || 'Unknown error'}`
        })))
      )
    );

    return new Observable(subscriber => {
      let completed = 0;
      const results: UploadResult[] = [];

      uploads.forEach((upload, index) => {
        upload.subscribe(
          (result) => {
            results[index] = result;
            completed++;
            if (completed === files.length) {
              subscriber.next(results);
              subscriber.complete();
            }
          },
          (error) => {
            results[index] = { success: false, error: error.error };
            completed++;
            if (completed === files.length) {
              subscriber.next(results);
              subscriber.complete();
            }
          }
        );
      });
    });
  }

  /**
   * Get file extension
   */
  private getFileExtension(fileName: string): string {
    const parts = fileName.split('.');
    return parts.length > 1 ? `.${parts[parts.length - 1]}` : '';
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get file icon based on type
   */
  getFileIcon(fileName: string): string {
    const extension = this.getFileExtension(fileName).toLowerCase();
    
    const iconMap: { [key: string]: string } = {
      '.doc': 'description', '.docx': 'description',
      '.xls': 'table_chart', '.xlsx': 'table_chart', '.csv': 'table_chart',
      '.pdf': 'picture_as_pdf',
      '.jpg': 'image', '.jpeg': 'image', '.png': 'image', '.gif': 'image', '.bmp': 'image',
      '.zip': 'archive',
      '.txt': 'description'
    };

    return iconMap[extension] || 'insert_drive_file';
  }

  /**
   * Get file color based on type
   */
  getFileColor(fileName: string): string {
    const extension = this.getFileExtension(fileName).toLowerCase();
    
    const colorMap: { [key: string]: string } = {
      '.doc': '#4472C4', '.docx': '#4472C4',       // Blue
      '.xls': '#70AD47', '.xlsx': '#70AD47',       // Green
      '.pdf': '#FF5555',                            // Red
      '.jpg': '#FFA500', '.jpeg': '#FFA500',       // Orange
      '.png': '#FFA500', '.gif': '#FFA500',
      '.zip': '#8B4513'                             // Brown
    };

    return colorMap[extension] || '#999999';       // Default gray
  }

  /**
   * Update service configuration
   */
  setConfig(config: Partial<FileUploadConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): FileUploadConfig {
    return { ...this.config };
  }
}
