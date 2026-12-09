import { Injectable } from '@angular/core';

/**
 * Compression result
 */
export interface CompressionResult {
  success: boolean;
  originalFile: File;
  compressedFile?: File;
  originalSize: number;
  compressedSize?: number;
  compressionRatio?: number; // percentage
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class FileCompressionService {

  constructor() {}

  /**
   * Compress image file (JPEG/PNG)
   * Uses Canvas to reduce quality and dimensions
   */
  async compressImage(file: File, quality: number = 0.8): Promise<CompressionResult> {
    try {
      const isImage = file.type.startsWith('image/');
      if (!isImage) {
        return {
          success: false,
          originalFile: file,
          originalSize: file.size,
          error: 'File không phải là ảnh'
        };
      }

      // Read file as data URL
      const dataUrl = await this.readFileAsDataURL(file);

      // Create image element
      const img = new Image();
      img.src = dataUrl;

      // Wait for image to load
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      // Create canvas and compress
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      // Resize if image is very large (max 2000px)
      const maxDimension = 2000;
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas context unavailable');
      }

      // Draw image on canvas
      ctx.drawImage(img, 0, 0, width, height);

      // Convert to blob with quality setting
      return new Promise((resolve) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve({
                success: false,
                originalFile: file,
                originalSize: file.size,
                error: 'Lỗi nén ảnh'
              });
              return;
            }

            const compressedFile = new File([blob], file.name, {
              type: file.type,
              lastModified: Date.now()
            });

            const compressionRatio = Math.round(
              ((file.size - blob.size) / file.size) * 100
            );

            resolve({
              success: true,
              originalFile: file,
              compressedFile,
              originalSize: file.size,
              compressedSize: blob.size,
              compressionRatio
            });
          },
          file.type,
          quality
        );
      });
    } catch (error) {
      return {
        success: false,
        originalFile: file,
        originalSize: file.size,
        error: `Lỗi nén ảnh: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Compress PDF (stub - real compression would use PDF.js or similar)
   * For now, just return original file
   */
  async compressPDF(file: File): Promise<CompressionResult> {
    console.warn('PDF compression not implemented. Returning original file.');
    return {
      success: true,
      originalFile: file,
      compressedFile: file,
      originalSize: file.size,
      compressedSize: file.size,
      compressionRatio: 0
    };
  }

  /**
   * Compress by file type
   */
  async compressFile(file: File, quality: number = 0.8): Promise<CompressionResult> {
    const fileType = file.type;

    if (fileType.startsWith('image/')) {
      return this.compressImage(file, quality);
    } else if (fileType === 'application/pdf') {
      return this.compressPDF(file);
    } else {
      // Non-compressible file types (Word, Excel, etc.)
      return {
        success: true,
        originalFile: file,
        compressedFile: file,
        originalSize: file.size,
        compressedSize: file.size,
        compressionRatio: 0
      };
    }
  }

  /**
   * Compress multiple files
   */
  async compressFiles(files: File[], quality: number = 0.8): Promise<CompressionResult[]> {
    const results: CompressionResult[] = [];

    for (const file of files) {
      const result = await this.compressFile(file, quality);
      results.push(result);
    }

    return results;
  }

  /**
   * Read file as data URL
   */
  private readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Read file as text (for logs, debugging)
   */
  readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  /**
   * Read file as array buffer (for binary operations)
   */
  readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Format bytes to human-readable size
   */
  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get compression stats for files
   */
  async getCompressionStats(
    results: CompressionResult[]
  ): Promise<{
    totalOriginalSize: number;
    totalCompressedSize: number;
    averageCompressionRatio: number;
  }> {
    const successfulResults = results.filter(r => r.success);

    const totalOriginalSize = successfulResults.reduce((sum, r) => sum + r.originalSize, 0);
    const totalCompressedSize = successfulResults.reduce((sum, r) => sum + (r.compressedSize || 0), 0);
    const averageCompressionRatio =
      totalOriginalSize > 0
        ? Math.round(((totalOriginalSize - totalCompressedSize) / totalOriginalSize) * 100)
        : 0;

    return {
      totalOriginalSize,
      totalCompressedSize,
      averageCompressionRatio
    };
  }
}
