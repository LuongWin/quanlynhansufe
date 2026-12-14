import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { XacThucStore } from '../../store/xac-thuc.store';
import { environment } from '../../../environments/environment';

export interface GuiThongBaoRequest {
  tieuDe: string;
  noiDung: string;
  loaiDoiTuong: LoaiDoiTuongNhan;
  doiTuongIds: string[];
}

export enum LoaiDoiTuongNhan {
  ToanCongTy = 1,
  PhongBan = 2,
  DuAn = 3,
  CaNhan = 4
}

export interface ThongBaoLichSuDto {
  id: string;
  tieuDe: string;
  noiDung: string;
  thoiGianGui: string;
  soNguoiNhan: number;
}

export interface ThongBaoCaNhanDto {
  id: string;
  thongBaoId: string;
  tieuDe: string;
  noiDung: string;
  ngayTao: string;
  daDoc: boolean;
  ngayDoc?: string;
  tenNguoiGui?: string;
  loaiThongBao?: number;
  duAnId?: string;
  phongBanId?: string;
}

export interface PhanTrangResponse<T> {
  danhSach: T[];
  tongSoDong: number;
  trangHienTai: number;
  soDongTrenTrang: number;
  tongSoTrang: number;
}

@Injectable({
  providedIn: 'root'
})
export class QuanLyThongBaoService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/thong-bao`;

  private xacThuc = inject(XacThucStore);
  private khoaDangGui = new Map<string, string>();

  /// <summary>Giữ khóa khi gửi thất bại; gửi thành công hoặc đổi nội dung tạo khóa mới.</summary>
  guiThongBao(request: GuiThongBaoRequest): Observable<any> {
    const dauVanTay = JSON.stringify({ nguoiGui: this.xacThuc.currentUser()?.nhanVienId,
      ...request, doiTuongIds: [...request.doiTuongIds].sort() });
    const khoa = this.khoaDangGui.get(dauVanTay) || crypto.randomUUID();
    this.khoaDangGui.set(dauVanTay, khoa);
    return this.http.post(`${this.apiUrl}/gui-tin`, request, { headers: { 'Idempotency-Key': khoa } }).pipe(tap(() => this.khoaDangGui.delete(dauVanTay)));
  }

  layDanhSachTheoBoLoc(duAnId?: string, phongBanId?: string, trang: number = 1, soLuong: number = 10): Observable<PhanTrangResponse<ThongBaoCaNhanDto>> {
    let params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());

    if (duAnId) {
      params = params.set('duAnId', duAnId);
    }
    if (phongBanId) {
      params = params.set('phongBanId', phongBanId);
    }

    return this.http.get<PhanTrangResponse<ThongBaoCaNhanDto>>(this.apiUrl, { params });
  }

  layLichSuGui(trang: number = 1, soLuong: number = 10): Observable<PhanTrangResponse<ThongBaoLichSuDto>> {
    const params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());
    
    return this.http.get<PhanTrangResponse<ThongBaoLichSuDto>>(`${this.apiUrl}/lich-su-gui`, { params });
  }

  layDanhSachCuaToi(trang: number = 1, soLuong: number = 10): Observable<PhanTrangResponse<ThongBaoCaNhanDto>> {
    const params = new HttpParams()
      .set('trang', trang.toString())
      .set('soLuong', soLuong.toString());

    return this.http.get<PhanTrangResponse<ThongBaoCaNhanDto>>(`${this.apiUrl}/cua-toi`, { params });
  }

  demSoLuongChuaDoc(): Observable<{ unreadCount: number }> {
    return this.http.get<{ unreadCount: number }>(`${this.apiUrl}/so-luong-chua-doc`);
  }

  danhDauDaDoc(id: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/da-doc`, {});
  }

  danhDauDaDocTatCa(): Observable<any> {
    return this.http.put(`${this.apiUrl}/da-doc-tat-ca`, {});
  }
}
