import { Pipe, PipeTransform } from '@angular/core';
import { AbstractControl, ValidationErrors } from '@angular/forms';

/// <summary>Chuyển nội dung HTML từ trình soạn thảo thành văn bản thuần gọn sạch để hiển thị xem trước hoặc kiểm tra rỗng.</summary>
export function LayVanBanThuan(giaTri: string | null | undefined): string {
  if (!giaTri) return '';
  return giaTri
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/// <summary>Trình kiểm tra biểu mẫu đảm bảo nội dung trình soạn thảo không rỗng (kể cả khi chỉ có thẻ HTML trống hoặc chứa hình ảnh).</summary>
export function KiemTraNoiDungRichText(control: AbstractControl): ValidationErrors | null {
  const giaTri = (control.value || '') as string;
  if (!giaTri) return { required: true };
  const coHinhAnh = /<img\s/i.test(giaTri);
  if (coHinhAnh) return null;
  return LayVanBanThuan(giaTri).length > 0 ? null : { required: true };
}

/// <summary>Pipe lọc bỏ thẻ HTML để hiển thị bản xem trước ngắn gọn trong danh sách thông báo.</summary>
@Pipe({
  name: 'vanBanThuan',
  standalone: true
})
export class VanBanThuanPipe implements PipeTransform {
  /// <summary>Chuyển chuỗi HTML sang văn bản thuần.</summary>
  transform(giaTri: string | null | undefined): string {
    return LayVanBanThuan(giaTri);
  }
}
