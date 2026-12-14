import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { 
  DuAn, 
  ThanhVienDuAn, 
  TaoDuAnRequest, 
  CapNhatDuAnRequest, 
  ThemThanhVienRequest,
  GuiThongBaoDuAnRequest,
  ThongBaoDuAnDto,
  NhanVienCoTheThem,
  PhanTrangResponse
} from '../../models/du-an.model';

@Injectable({
  providedIn: 'root'
})
export class DuAnService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/du-an`;

  layDanhSachDuAn(): Observable<DuAn[]> {
    return this.http.get<DuAn[]>(this.apiUrl);
  }

  layChiTietDuAn(id: string): Observable<DuAn> {
    return this.http.get<DuAn>(`${this.apiUrl}/${id}`);
  }

  taoDuAn(request: TaoDuAnRequest, maYeuCau?: string): Observable<DuAn> {
    return this.http.post<DuAn>(this.apiUrl, request, { headers: maYeuCau ? { 'Idempotency-Key': maYeuCau } : {} });
  }

  capNhatDuAn(id: string, request: CapNhatDuAnRequest, phienBan?: string): Observable<DuAn> {
    return this.http.put<DuAn>(`${this.apiUrl}/${id}`, request, { headers: phienBan ? { 'If-Match': '"' + phienBan + '"' } : {} });
  }

  xoaDuAn(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  layDanhSachThanhVien(id: string): Observable<ThanhVienDuAn[]> {
    return this.http.get<ThanhVienDuAn[]>(`${this.apiUrl}/${id}/thanh-vien`);
  }

  themThanhVien(id: string, request: ThemThanhVienRequest): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/thanh-vien`, request);
  }

  xoaThanhVien(id: string, nhanVienId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/thanh-vien/${nhanVienId}`);
  }

  capNhatVaiTroThanhVien(id: string, nhanVienId: string, vaiTroDuAn: number): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/thanh-vien/${nhanVienId}/vai-tro`, { vaiTroDuAn });
  }

  layDanhSachNhanVienCoTheThem(id: string, search: string = '', page: number = 1, pageSize: number = 20): Observable<PhanTrangResponse<NhanVienCoTheThem>> {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    params.set('page', page.toString());
    params.set('pageSize', pageSize.toString());
    
    return this.http.get<PhanTrangResponse<NhanVienCoTheThem>>(`${this.apiUrl}/${id}/nhan-vien-co-the-them?${params.toString()}`);
  }
}
