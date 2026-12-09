import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface PhanTrangResponse<T> {
  tongSoDong: number;
  tongToanBo?: number;
  trangHienTai: number;
  soDongTrenTrang: number;
  tongSoTrang: number;
  danhSach: T[];
  soLuongHoatDong?: number;
  soLuongDaKhoa?: number;
  soLuongQuanTriVien?: number;
}

export interface NhanVienDto {
  id: string;
  taiKhoanId: string;
  maNhanVien: string;
  tenDangNhap?: string;
  hoTen: string;
  email: string;
  anhDaiDien?: string;
  vaiTros: string[];
  trangThai: boolean;
  ngayTao: string;
  ngaySinh?: string;
  gioiTinh?: string;
  soDienThoai?: string;
  diaChi?: string;
  queQuan?: string;
  trinhDoHocVan?: string;
  cccd?: string;
  danToc?: string;
  phongBanId?: string;
  tenPhongBan?: string;
  laTruongPhong?: boolean;
  chucVuId?: string;
  tenChucVu?: string;
}

@Injectable({
  providedIn: 'root'
})
export class NhanVienService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/nhan-vien`;

  layDanhSachNhanVien(
    trang: number = 1,
    soLuong: number = 10,
    tuKhoa?: string,
    phongBanId?: string,
    chucVuId?: string,
    trangThai?: boolean,
    chiLayQuanTriVien?: boolean
  ): Observable<PhanTrangResponse<NhanVienDto>> {
    let params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());

    if (tuKhoa && tuKhoa.trim() !== '') {
      params = params.set('tuKhoa', tuKhoa.trim());
    }
    if (phongBanId && phongBanId !== '') {
      params = params.set('phongBanId', phongBanId);
    }
    if (chucVuId && chucVuId !== '') {
      params = params.set('chucVuId', chucVuId);
    }
    if (trangThai !== undefined && trangThai !== null) {
      params = params.set('trangThai', trangThai.toString());
    }
    if (chiLayQuanTriVien !== undefined && chiLayQuanTriVien !== null) {
      params = params.set('chiLayQuanTriVien', chiLayQuanTriVien.toString());
    }

    return this.http.get<PhanTrangResponse<NhanVienDto>>(`${this.apiUrl}/danh-sach-tai-khoan`, { params });
  }

  /// Lấy danh sách nhân viên để bắt đầu chat (mở cho tất cả người dùng đã đăng nhập)
  layDanhSachNhanVienDeNhanTin(phongBanId?: string, searchQuery?: string): Observable<NhanVienDto[]> {
    let params = new HttpParams();
    if (phongBanId) params = params.set('phongBanId', phongBanId);
    if (searchQuery) params = params.set('searchQuery', searchQuery);
    return this.http.get<NhanVienDto[]>(`${this.apiUrl}/danh-sach-de-nhan-tin`, { params });
  }

  layChiTietNhanVien(id: string): Observable<NhanVienDto> {
    return this.http.get<NhanVienDto>(`${this.apiUrl}/${id}`);
  }

  layHoSoCuaToi(): Observable<NhanVienDto> {
    return this.http.get<NhanVienDto>(`${this.apiUrl}/ho-so-cua-toi`);
  }

  capNhatHoSoCuaToi(request: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/ho-so-cua-toi`, request);
  }

  capNhatHoSo(id: string, request: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/ho-so`, request);
  }

  taoNhanVien(request: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/tao-moi`, request);
  }

  capNhatNhanVien(id: string, request: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, request);
  }

  uploadAnhDaiDien(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post(`${environment.apiUrl}/file/upload-anh-dai-dien`, formData);
  }

  capNhatAnhDaiDien(id: string, duongDanAnh: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/anh-dai-dien`, { duongDanAnh });
  }

  layDanhSachQuanLyByPhongBan(phongBanId: string): Observable<{ danhSach: NhanVienDto[] }> {
    return this.http.get<{ danhSach: NhanVienDto[] }>(`${this.apiUrl}/phong-ban/${phongBanId}/quan-ly`);
  }

  xuatExcel(params?: any): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/xuat-excel`, {
      params,
      responseType: 'blob'
    });
  }

  taiFileMauExcel(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/mau-nhap-excel`, {
      responseType: 'blob'
    });
  }

  nhapExcel(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post(`${this.apiUrl}/nhap-excel`, formData);
  }
}
