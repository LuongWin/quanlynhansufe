import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ChucVu {
  id: string;
  maChucVu: string;
  tenChucVu: string;
  moTa: string;
  soLuongNhanVien: number;
  chucVuQuanLyId?: string | null;
  tenChucVuQuanLy?: string | null;
  vaiTroId?: string | null;
  tenVaiTro?: string | null;
}

export interface CapNhatChucVuRequest {
  tenChucVu: string;
  moTa?: string;
  chucVuQuanLyId?: string | null;
  vaiTroId?: string | null;
}

export interface TaoChucVuRequest {
  maChucVu: string;
  tenChucVu: string;
  moTa?: string;
  chucVuQuanLyId?: string | null;
  vaiTroId?: string | null;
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
export class ChucVuService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/chuc-vu`;

  layDanhSachChucVu(trang: number = 1, soLuong: number = 100): Observable<PhanTrangResponse<ChucVu>> {
    const params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());
    
    return this.http.get<PhanTrangResponse<ChucVu>>(this.baseUrl, { params, withCredentials: true });
  }

  capNhatChucVu(id: string, request: CapNhatChucVuRequest): Observable<ChucVu> {
    return this.http.put<ChucVu>(`${this.baseUrl}/${id}`, request, { withCredentials: true });
  }

  taoChucVu(request: TaoChucVuRequest): Observable<ChucVu> {
    return this.http.post<ChucVu>(this.baseUrl, request, { withCredentials: true });
  }

  /// Xóa chức vụ theo ID
  xoaChucVu(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, { withCredentials: true });
  }
}
