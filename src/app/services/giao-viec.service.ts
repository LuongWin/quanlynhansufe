import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface GiaoViecRequest {
  nguoiNhanViecId: string;
  tieuDe: string;
  moTa: string;
  ngayBatDau: Date;
  ngayHanChot: Date;
  mucDoUuTien: number;
}

export interface DuyetVaDongTaskRequest {
  diemDanhGia: number;
  nhanXet?: string;
}

export interface CapNhatTrangThaiRequest {
  trangThaiMoi: string;
  baoCaoKetQua?: string;
}

export interface GiaoViecResponse {
  phienBan?: string;
  id: string;
  nguoiGiaoViecId: string;
  tenNguoiGiaoViec: string;
  nguoiNhanViecId: string;
  tenNguoiNhanViec: string;
  duAnId: string;
  tenDuAn: string;
  tieuDe: string;
  moTa: string;
  ngayBatDau: Date;
  ngayHanChot: Date;
  ngayHoanThanh?: Date;
  trangThaiViec: string;
  mucDoUuTien: string;
  diemDanhGia?: number;
  nhanXetPM?: string;
  baoCaoKetQua?: string;
  coBaoCao?: boolean;
  ngayTao: Date;
  ngayCapNhat?: Date;
}

@Injectable({
  providedIn: 'root'
})
export class GiaoViecService {
  private baseUrl = `${environment.apiUrl}/giaoviec`;

  constructor(private http: HttpClient) { }

  taoGiaoViec(duAnId: string, request: GiaoViecRequest, maYeuCau?: string): Observable<GiaoViecResponse> {
    return this.http.post<GiaoViecResponse>(`${this.baseUrl}/tao-giao-viec/${duAnId}`, request, { headers: maYeuCau ? { 'Idempotency-Key': maYeuCau } : {} });
  }

  layDanhSachCuaToi(trang: number = 1, soLuong: number = 10): Observable<GiaoViecResponse[]> {
    return this.http.get<GiaoViecResponse[]>(`${this.baseUrl}/danh-sach-cua-toi?trang=${trang}&soLuong=${soLuong}`);
  }

  layDanhSachDuAn(duAnId: string, trang: number = 1, soLuong: number = 10): Observable<GiaoViecResponse[]> {
    return this.http.get<GiaoViecResponse[]>(`${this.baseUrl}/danh-sach-du-an/${duAnId}?trang=${trang}&soLuong=${soLuong}`);
  }

  layChiTietTask(giaoViecId: string): Observable<GiaoViecResponse> {
    return this.http.get<GiaoViecResponse>(`${this.baseUrl}/${giaoViecId}/chi-tiet`);
  }

  capNhatTrangThai(giaoViecId: string, request: CapNhatTrangThaiRequest, phienBan?: string): Observable<GiaoViecResponse> {
    return this.http.put<GiaoViecResponse>(`${this.baseUrl}/cap-nhat-trang-thai/${giaoViecId}`, request, { headers: phienBan ? { 'If-Match': '"' + phienBan + '"' } : {} });
  }

  duyetVaDongTask(giaoViecId: string, request: DuyetVaDongTaskRequest, phienBan?: string): Observable<GiaoViecResponse> {
    return this.http.post<GiaoViecResponse>(`${this.baseUrl}/duyet-va-dong-task/${giaoViecId}`, request, { headers: phienBan ? { 'If-Match': '"' + phienBan + '"' } : {} });
  }
}
