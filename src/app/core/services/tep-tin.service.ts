import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface TepTin {
  id: string;
  tenTep: string;
  contentType: string;
  dungLuong: number;
  ngayTaiLen: string;
  nguoiTaiLenId: string;
}

export interface QuyenTepDinhKem {
  coQuyenTaiLen: boolean;
  coQuyenXoa: boolean;
}

@Injectable({ providedIn: 'root' })
export class TepTinService {
  private http = inject(HttpClient);
  readonly dinhDangChoPhep = '.jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.docx,.xlsx,.pptx';

  layDanhSach(duongDan: string) {
    return this.http.get<TepTin[]>(duongDan);
  }

  layQuyen(duongDan: string) {
    return this.http.get<QuyenTepDinhKem>(duongDan);
  }

  taiLen(duongDan: string, tep: File) {
    const duLieu = new FormData();
    duLieu.append('file', tep);
    return this.http.post<TepTin>(duongDan, duLieu);
  }

  taiXuong(duongDan: string, tep: TepTin) {
    return this.http.get(`${duongDan}/${tep.id}`, { responseType: 'blob' });
  }

  xoa(duongDan: string, tep: TepTin) {
    return this.http.delete<void>(`${duongDan}/${tep.id}`);
  }

  kiemTra(tep: File): string | null {
    const duoi = '.' + tep.name.split('.').pop()?.toLowerCase();
    if (!this.dinhDangChoPhep.split(',').includes(duoi)) return 'Định dạng tệp chưa được hỗ trợ.';
    const laAnh = ['.jpg', '.jpeg', '.png', '.webp'].includes(duoi);
    if (!tep.size) return 'Vui lòng chọn tệp có nội dung.';
    if (tep.size > (laAnh ? 5 : 25) * 1024 * 1024) return laAnh ? 'Ảnh tối đa 5 MB.' : 'Tài liệu tối đa 25 MB.';
    return null;
  }
}
