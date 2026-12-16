import { Pipe, PipeTransform } from '@angular/core';
import { environment } from '../../../environments/environment';

/// Pipe chuyển đổi đường dẫn ảnh tương đối thành URL tuyệt đối trỏ về Backend API
@Pipe({
  name: 'duongDanAnh',
  standalone: true
})
export class DuongDanAnhPipe implements PipeTransform {

  /// Gốc URL của Backend (loại bỏ /api ở cuối để lấy host thuần)
  private readonly baseUrl = environment.apiUrl.replace('/api', '');

  transform(duongDan: string | null | undefined): string | null {
    if (!duongDan) return null;

    // Nếu đã là URL đầy đủ (http://, https://, data:, blob:) thì trả về nguyên bản
    if (duongDan.startsWith('http://') || duongDan.startsWith('https://') || duongDan.startsWith('data:') || duongDan.startsWith('blob:')) {
      return duongDan;
    }

    // Chuẩn hóa: đảm bảo có / ở đầu
    const normalized = duongDan.startsWith('/') ? duongDan : `/${duongDan}`;
    return `${this.baseUrl}${normalized}`;
  }
}
