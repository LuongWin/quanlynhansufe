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

export interface TienTrinhThongBaoResponse {
  maSuKien: string;
  donTuId: string;
  hanhDong: string;
  trangThai: 'PENDING' | 'COMPLETED';
  soLanGui: number;
  ngayTao: string;
  lanGuiCuoi: string;
  thongBaoId?: string;
  ngayHoanTat?: string;
}

export interface LichSuDonTuResponse {
  id: string;
  nguoiThucHienId: string;
  hanhDong: string;
  trangThai: string;
  ghiChu?: string | null;
  thoiDiem: string;
}

@Injectable({
  providedIn: 'root'
})
export class DonTuService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/don-tu`;

  /** Tra cứu kết quả gửi thông báo; chưa có xác nhận thì tiếp tục chờ. */
  layTienTrinhThongBao(id: string): Observable<TienTrinhThongBaoResponse[]> {
    return this.http.get<TienTrinhThongBaoResponse[]>(`${this.baseUrl}/${id}/tien-trinh-thong-bao`, { withCredentials: true });
  }

  /** Thử lại bước gửi bằng mã cũ để không tạo trùng đơn hoặc hộp thư. */
  thuLaiThongBao(id: string, maSuKien: string): Observable<TienTrinhThongBaoResponse> {
    return this.http.post<TienTrinhThongBaoResponse>(`${this.baseUrl}/${id}/tien-trinh-thong-bao/${maSuKien}/thu-lai`, {}, { withCredentials: true });
  }

  /** Lấy lịch sử tạo, duyệt, từ chối hoặc hủy của một đơn từ. */
  layLichSuDonTu(id: string): Observable<LichSuDonTuResponse[]> {
    return this.http.get<LichSuDonTuResponse[]>(`${this.baseUrl}/${id}/lich-su`, { withCredentials: true });
  }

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
