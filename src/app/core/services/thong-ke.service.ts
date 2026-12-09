import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ThongKeTongQuan {
  tongNhanVien: number;
  nhanVienMoiTrongThang: number;
  donTuChoDuyet: number;
  duAnDangThucHien: number;
  duAnHoanThanh: number;
  duAnSapDenHan: number;
  tongPhongBan: number;
  tongChucVu: number;
}

export interface CongViecLichDto {
  id: string;
  tieuDe: string;
  ngayHanChot: string;
  trangThaiViec: number;
  mucDoUuTien: number;
  tenDuAn?: string;
  duAnId?: string;
  isNguoiThucHien: boolean;
}

export interface DuAnLichDto {
  id: string;
  tenDuAn: string;
  ngayBatDau: string;
  ngayKetThucDuKien?: string;
  trangThaiDuAn: number;
  vaiTroCuaToi: string;
}

export interface NhanVienNghiPhepDto {
  nhanVienId: string;
  hoTen: string;
  maNhanVien: string;
  anhDaiDien?: string;
  tenPhongBan?: string;
  tenChucVu?: string;
  loaiDon: number;
  tenLoaiDon: string;
  tuNgay: string;
  denNgay: string;
  lyDo: string;
}

export interface SinhNhatKyNiemDto {
  nhanVienId: string;
  taiKhoanId: string;
  hoTen: string;
  maNhanVien: string;
  anhDaiDien?: string;
  tenPhongBan?: string;
  loaiSuKien: string; // 'SinhNhat' | 'KyNiemThamNien'
  tieuDe: string;
  ngayDienRa: string;
  soNamThamNien?: number;
  isHomNay: boolean;
}

export interface SuKienCongTyDto {
  id?: string;
  tieuDe: string;
  thoiGianBatDau: string;
  thoiGianKetThuc?: string;
  diaDiem?: string;
  loaiSuKien: string; // 'LichHop' | 'NgayLe' | 'DaoTao'
  moTa?: string;
  isHomNay: boolean;
}

export interface LichBieuSuKienResponse {
  danhSachCongViecCuaToi: CongViecLichDto[];
  danhSachDuAnCuaToi: DuAnLichDto[];
  danhSachNghiHomNay: NhanVienNghiPhepDto[];
  danhSachSinhNhatKyNiem: SinhNhatKyNiemDto[];
  danhSachSuKien: SuKienCongTyDto[];
}

export interface GhiChuCaNhanDto {
  id: string;
  ngay: string; // YYYY-MM-DD
  noiDung: string;
  ngayTao: string;
  hoanThanh: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ThongKeService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/thong-ke`;

  layThongKeTongQuan(): Observable<ThongKeTongQuan> {
    return this.http.get<ThongKeTongQuan>(`${this.apiUrl}/tong-quan`, {
      withCredentials: true
    });
  }

  layLichBieuSuKien(): Observable<LichBieuSuKienResponse> {
    return this.http.get<LichBieuSuKienResponse>(`${this.apiUrl}/lich-bieu-su-kien`, {
      withCredentials: true
    });
  }
}
