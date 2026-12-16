import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { EMPTY, Observable, map, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { NhanVienDto } from './nhan-vien.service';

export interface PhongBan {
  id: string;
  maPhongBan: string;
  tenPhongBan: string;
  moTa?: string;
  truongPhongId?: string;
  tenTruongPhong?: string;
  soLuongNhanVien: number;
  ngayTao?: string;
}

export type DanhMucPhongBan = Pick<PhongBan, 'id' | 'maPhongBan' | 'tenPhongBan'>;

export type UngVienTruongPhong = Pick<NhanVienDto, 'id' | 'maNhanVien' | 'hoTen'>;

export interface TaoPhongBanRequest {
  maPhongBan: string;
  tenPhongBan: string;
  moTa?: string | null;
  truongPhongId?: string | null;
}

export interface CapNhatPhongBanRequest {
  tenPhongBan: string;
  moTa?: string | null;
  truongPhongId?: string | null;
}

export interface PhanTrangResponse<T> {
  danhSach: T[];
  tongSoDong: number;
  trangHienTai: number;
  soDongTrenTrang: number;
}

@Injectable({
  providedIn: 'root'
})
export class PhongBanService {
  private quyen = inject(PhanQuyenStore);
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/phong-ban`;

  /// Lấy danh mục tối thiểu dùng chung cho các ô chọn phòng ban.
  layDanhMuc(): Observable<DanhMucPhongBan[]> {
    return this.http.get<DanhMucPhongBan[]>(`${this.baseUrl}/danh-muc`, { withCredentials: true });
  }

  /// Chỉ tải số lượng trên bộ lọc nếu tài khoản được xem thông tin quản trị phòng ban.
  laySoLuongTheoPhongBan(soPhong: number): Observable<Map<string, number>> {
    return this.quyen.tai().pipe(
      switchMap(dat => dat && this.quyen.phongBan()
        ? this.layDanhSachPhongBan(1, soPhong) : EMPTY),
      map(res => new Map(res.danhSach.map(pb => [pb.id, pb.soLuongNhanVien])))
    );
  }

  /// Chỉ yêu cầu thông tin tối thiểu khi mở biểu mẫu có quyền phân công.
  layUngVien(phongBanId?: string) {
    const params = phongBanId ? new HttpParams().set('phongBanId', phongBanId) : new HttpParams();
    return this.http.get<UngVienTruongPhong[]>(this.baseUrl + '/ung-vien-truong-phong', { params });
  }

  layDanhSachPhongBan(trang: number = 1, soLuong: number = 100): Observable<PhanTrangResponse<PhongBan>> {
    const params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());
    
    return this.http.get<PhanTrangResponse<PhongBan>>(this.baseUrl, { params, withCredentials: true });
  }

  taoPhongBan(request: TaoPhongBanRequest): Observable<PhongBan> {
    return this.http.post<PhongBan>(this.baseUrl, request, { withCredentials: true });
  }

  capNhatPhongBan(id: string, request: CapNhatPhongBanRequest): Observable<PhongBan> {
    return this.http.put<PhongBan>(`${this.baseUrl}/${id}`, request, { withCredentials: true });
  }

  xoaPhongBan(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`, { withCredentials: true });
  }

  layChiTietPhongBan(id: string): Observable<PhongBan> {
    return this.http.get<PhongBan>(`${this.baseUrl}/${id}`, { withCredentials: true });
  }

  layDanhSachNhanVienCuaPhong(id: string, trang: number = 1, soLuong: number = 10, tuKhoa?: string): Observable<PhanTrangResponse<NhanVienDto>> {
    let params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());
    
    if (tuKhoa) {
      params = params.set('tuKhoa', tuKhoa);
    }
    
    return this.http.get<PhanTrangResponse<NhanVienDto>>(`${this.baseUrl}/${id}/nhan-vien`, { params, withCredentials: true });
  }
}
