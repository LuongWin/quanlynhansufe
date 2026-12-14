import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface TaoDonTuRequest {
  loaiDon: number;
  tuNgay: string;
  denNgay: string;
  lyDo: string;
}

export interface DuyetDonTuRequest {
  trangThai: number;
  ghiChu?: string;
}

export interface DonTuResponse {
  id: string;
  nhanVienId: string;
  tenNhanVien: string;
  maNhanVien: string;
  tenPhongBan: string;
  tenChucVu?: string;
  laQuanLy?: boolean;
  vaiTroNguoiGui?: string;
  nguoiDuyetId?: string;
  tenNguoiDuyet?: string;
  loaiDon: string;
  tuNgay: string;
  denNgay: string;
  soNgayNghi: number;
  lyDo: string;
  trangThaiDon: string;
  ngayDuyet?: string;
  ghiChuCuaNguoiDuyet?: string;
  ngayTao: string;
  phienBan?: string;
}

export interface PhanTrangResponse<T> {
  danhSach: T[];
  trangHienTai: number;
  soDongTrenTrang: number;
}

@Injectable({
  providedIn: 'root'
})
export class DonTuService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/don-tu`;

  taoDonTu(request: TaoDonTuRequest, maYeuCau?: string): Observable<DonTuResponse> {
    const headers = new HttpHeaders(maYeuCau ? { 'Idempotency-Key': maYeuCau } : {});
    return this.http.post<DonTuResponse>(`${this.baseUrl}/tao-moi`, request, { withCredentials: true, headers });
  }

  layDanhSachCuaToi(trang: number = 1, soLuong: number = 10): Observable<PhanTrangResponse<DonTuResponse>> {
    const params = new HttpParams().set('trang', trang.toString()).set('soLuong', soLuong.toString());
    return this.http.get<PhanTrangResponse<DonTuResponse>>(`${this.baseUrl}/cua-toi`, { params, withCredentials: true });
  }

  layDanhSachChoDuyet(trang: number = 1, soLuong: number = 10): Observable<PhanTrangResponse<DonTuResponse>> {
    const params = new HttpParams().set('trang', trang.toString()).set('soLuong', soLuong.toString());
    return this.http.get<PhanTrangResponse<DonTuResponse>>(`${this.baseUrl}/cho-duyet`, { params, withCredentials: true });
  }

  duyetDonTu(id: string, request: DuyetDonTuRequest, phienBan?: string): Observable<DonTuResponse> {
    const headers = new HttpHeaders(phienBan ? { 'If-Match': `"${phienBan}"` } : {});
    return this.http.put<DonTuResponse>(`${this.baseUrl}/${id}/duyet`, request, { withCredentials: true, headers });
  }

  huyDonTu(id: string, phienBan?: string): Observable<any> {
    const headers = new HttpHeaders(phienBan ? { 'If-Match': `"${phienBan}"` } : {});
    return this.http.put(`${this.baseUrl}/${id}/huy`, {}, { withCredentials: true, headers });
  }
}
