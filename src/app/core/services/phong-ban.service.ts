import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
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
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/phong-ban`;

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
