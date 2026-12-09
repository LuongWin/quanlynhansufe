import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ThongTinServer {
  tenHeDieuHanh: string;
  kienTrucHeThong: string;
  soLoiCpu: number;
  tongDungLuongRamGB: number;
  ramDaSuDungGB: number;
  phanTramRamSuDung: number;
  tongDungLuongOcungGB: number;
  ocungTrongGB: number;
  phanTramOcungSuDung: number;
  thoiGianHoatDong: string;
  phienBanDotNet: string;
}

export interface LoiLogicToChucDto {
  nhanVienId: string;
  taiKhoanId: string;
  hoTen: string;
  tenChucVu: string;
  tenPhongBan: string;
  vaiTroHienTai: string;
  vaiTroDeXuat: string;
  moTaLoi: string;
}

@Injectable({
  providedIn: 'root'
})
export class HeThongService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/he-thong`;

  layThongTinServer(): Observable<ThongTinServer> {
    return this.http.get<ThongTinServer>(`${this.baseUrl}/thong-tin-server`);
  }

  dongBoToChuc(): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/dong-bo-to-chuc`, {});
  }

  phanTichLogicVaiTro(): Observable<LoiLogicToChucDto[]> {
    return this.http.get<LoiLogicToChucDto[]>(`${this.baseUrl}/phan-tich-logic`);
  }

  dongBoVaiTro(nhanVienIds: string[]): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/dong-bo-vai-tro`, nhanVienIds);
  }
}
