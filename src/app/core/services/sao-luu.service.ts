import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ThongTinBanSaoLuuDto {
  tenFile: string;
  duongDan: string;
  dungLuongBytes: number;
  dungLuongHienThi: string;
  ngayTao: string;
  loaiSaoLuu: 'ThuCong' | 'TuDongHangTuan' | string;
  moTa: string;
}

export interface KetQuaTaoSaoLuuResponse {
  thanhCong: boolean;
  thongDiep: string;
  thongTinSaoLuu?: ThongTinBanSaoLuuDto;
}

@Injectable({
  providedIn: 'root'
})
export class SaoLuuService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/sao-luu`;

  layDanhSach(): Observable<ThongTinBanSaoLuuDto[]> {
    return this.http.get<ThongTinBanSaoLuuDto[]>(`${this.apiUrl}/danh-sach`);
  }

  taoBanSaoLuu(ghiChu?: string): Observable<KetQuaTaoSaoLuuResponse> {
    const params: any = {};
    if (ghiChu) params.ghiChu = ghiChu;
    return this.http.post<KetQuaTaoSaoLuuResponse>(`${this.apiUrl}/tao-ban-sao-luu`, null, { params });
  }

  taiVe(tenFile: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/tai-ve/${encodeURIComponent(tenFile)}`, {
      responseType: 'blob'
    });
  }

  xoa(tenFile: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${encodeURIComponent(tenFile)}`);
  }
}
