import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { DanhMucQuyenResponse, Quyen, QuyenCuaToiResponse, QuyenVaiTroResponse } from '../../models/phan-quyen.model';

@Injectable({ providedIn: 'root' })
export class PhanQuyenService {
  private http = inject(HttpClient);
  private diaChi = `${environment.apiUrl}/phan-quyen`;

  /// Đọc quyền của phiên đăng nhập hiện tại.
  cuaToi() {
    return this.http.get<QuyenCuaToiResponse>(this.diaChi + '/cua-toi');
  }

  /// Chỉ lấy các chức năng đã được backend hỗ trợ.
  danhMuc() {
    return this.http.get<DanhMucQuyenResponse>(this.diaChi + '/danh-muc');
  }

  /// Lấy cả ETag để nhận biết cấu hình đã thay đổi khi lưu.
  doc(id: string) {
    return this.http.get<QuyenVaiTroResponse>(this.diaChi + '/vai-tro/' + id, { observe: 'response' });
  }

  /// Gửi đúng phiên bản quản trị viên đang chỉnh sửa.
  luu(id: string, quyen: Quyen[], phienBan: string) {
    return this.http.put<QuyenVaiTroResponse>(this.diaChi + '/vai-tro/' + id, { quyen },
      { observe: 'response', headers: { 'If-Match': phienBan } });
  }
}
