import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CapNhatMauQuyenVaiTroDuAnRequest,
  CapNhatQuyenDuAnVaiTroRequest,
  ChuanHoaIfMatch,
  DanhMucPhanQuyenDuAnResponse,
  DongBoPhanQuyenVaiTroResponse,
  MauQuyenVaiTroDuAnResponse,
  QuyenDuAnCuaToiResponse,
  QuyenDuAnVaiTroResponse
} from '../../models/phan-quyen-du-an.model';

@Injectable({ providedIn: 'root' })
export class PhanQuyenDuAnService {
  private http = inject(HttpClient);
  private diaChiPhanQuyen = `${environment.apiUrl}/phan-quyen/du-an`;
  private diaChiVaiTroDuAn = `${environment.apiUrl}/du-an/phan-quyen-vai-tro`;

  /// <summary>Lấy menu động 2 cấp và cờ quyền Dự án/Công việc của phiên đăng nhập hiện tại.</summary>
  layCuaToi(): Observable<QuyenDuAnCuaToiResponse> {
    return this.http.get<QuyenDuAnCuaToiResponse>(`${this.diaChiPhanQuyen}/cua-toi`);
  }

  /// <summary>Lấy danh mục vai trò hệ thống, phạm vi và danh sách quyền Dự án/Công việc.</summary>
  layDanhMuc(): Observable<DanhMucPhanQuyenDuAnResponse> {
    return this.http.get<DanhMucPhanQuyenDuAnResponse>(`${this.diaChiPhanQuyen}/danh-muc`);
  }

  /// <summary>Đọc ma trận quyền Dự án của một vai trò hệ thống kèm ETag.</summary>
  docTheoVaiTro(vaiTroId: string): Observable<HttpResponse<QuyenDuAnVaiTroResponse>> {
    return this.http.get<QuyenDuAnVaiTroResponse>(`${this.diaChiPhanQuyen}/vai-tro/${vaiTroId}`, {
      observe: 'response'
    });
  }

  /// <summary>Cập nhật quyền Dự án của một vai trò hệ thống kèm header If-Match chống ghi đè.</summary>
  luuTheoVaiTro(
    vaiTroId: string,
    request: CapNhatQuyenDuAnVaiTroRequest,
    phienBan: string
  ): Observable<HttpResponse<QuyenDuAnVaiTroResponse>> {
    const ifMatch = ChuanHoaIfMatch(phienBan);
    return this.http.put<QuyenDuAnVaiTroResponse>(`${this.diaChiPhanQuyen}/vai-tro/${vaiTroId}`, request, {
      observe: 'response',
      headers: ifMatch ? { 'If-Match': ifMatch } : {}
    });
  }

  /// <summary>Lấy danh sách mẫu quyền các vai trò nội bộ Dự án (PM, TeamLead, Member, QA, BA).</summary>
  layDanhSachMauVaiTroDuAn(): Observable<MauQuyenVaiTroDuAnResponse[]> {
    return this.http.get<MauQuyenVaiTroDuAnResponse[]>(this.diaChiVaiTroDuAn);
  }

  /// <summary>Đọc chi tiết mẫu quyền một vai trò nội bộ Dự án kèm ETag.</summary>
  docMauVaiTroDuAn(vaiTro: string | number): Observable<HttpResponse<MauQuyenVaiTroDuAnResponse>> {
    return this.http.get<MauQuyenVaiTroDuAnResponse>(`${this.diaChiVaiTroDuAn}/${encodeURIComponent(String(vaiTro))}`, {
      observe: 'response'
    });
  }

  /// <summary>Lưu cấu hình mẫu quyền một vai trò nội bộ Dự án kèm header If-Match.</summary>
  luuMauVaiTroDuAn(
    vaiTro: string | number,
    request: CapNhatMauQuyenVaiTroDuAnRequest,
    phienBan: string
  ): Observable<HttpResponse<MauQuyenVaiTroDuAnResponse>> {
    const ifMatch = ChuanHoaIfMatch(phienBan);
    return this.http.put<MauQuyenVaiTroDuAnResponse>(
      `${this.diaChiVaiTroDuAn}/${encodeURIComponent(String(vaiTro))}`,
      request,
      {
        observe: 'response',
        headers: ifMatch ? { 'If-Match': ifMatch } : {}
      }
    );
  }

  /// <summary>Đồng bộ mẫu quyền vai trò nội bộ sang toàn bộ dự án đang vận hành.</summary>
  dongBoMauVaiTroDuAn(): Observable<DongBoPhanQuyenVaiTroResponse> {
    return this.http.post<DongBoPhanQuyenVaiTroResponse>(`${this.diaChiVaiTroDuAn}/dong-bo`, {});
  }
}
