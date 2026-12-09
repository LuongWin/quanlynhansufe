import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpRequest } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface KetQuaKiemTraTep {
  hopLe: boolean;
  thongBaoLoi?: string;
}

@Injectable({
  providedIn: 'root'
})
export class TepTinService {
  private apiUrl = ${environment.apiUrl}/tai-len-tep;
  private cache = new Map<string, Blob>();

  constructor(private http: HttpClient) {}

  /**
   * Kiểm tra định dạng và dung lượng tệp ảnh trước khi tải lên
   */
  kiemTraAnh(file: File, maxSizeBytes: number = 5 * 1024 * 1024): KetQuaKiemTraTep {
    if (!file) {
      return { hopLe: false, thongBaoLoi: 'Vui lòng chọn tệp.' };
    }
    if (file.size > maxSizeBytes) {
      return { hopLe: false, thongBaoLoi: Kích thước tệp vượt quá MB. };
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return { hopLe: false, thongBaoLoi: 'Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WebP.' };
    }
    return { hopLe: true };
  }

  /**
   * Nén ảnh phía client trước khi upload
   */
  async nenAnh(file: File, maxWidth: number = 1920, quality: number = 0.8): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            blob => resolve(blob || file),
            file.type || 'image/jpeg',
            quality
          );
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Tải tệp lên server kèm theo dõi tiến trình (Progress)
   */
  taiLenTep(file: File | Blob, customFileName?: string): Observable<HttpEvent<any>> {
    const formData = new FormData();
    formData.append('file', file, customFileName || (file instanceof File ? file.name : 'upload.bin'));

    const req = new HttpRequest('POST', this.apiUrl, formData, {
      reportProgress: true
    });
    return this.http.request(req);
  }

  /**
   * Lưu Blob vào bộ nhớ Cache
   */
  luuCache(url: string, blob: Blob): void {
    this.cache.set(url, blob);
  }

  /**
   * Lấy Blob từ bộ nhớ Cache
   */
  layCache(url: string): Blob | undefined {
    return this.cache.get(url);
  }

  /**
   * Xóa toàn bộ bộ nhớ Cache
   */
  xoaCache(): void {
    this.cache.clear();
  }
}
