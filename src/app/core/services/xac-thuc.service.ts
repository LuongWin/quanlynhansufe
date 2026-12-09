import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError } from 'rxjs';
import { DangNhapRequest, DangNhapResponse, TaoTaiKhoanRequest } from '../../models/xac-thuc.model';
import { environment } from '../../../environments/environment';
import { XacThucStore } from '../../store/xac-thuc.store';

@Injectable({
  providedIn: 'root'
})
export class XacThucService {
  private http = inject(HttpClient);
  private store = inject(XacThucStore);
  private baseUrl = `${environment.apiUrl}/xac-thuc`;
  private taiKhoanUrl = `${environment.apiUrl}/tai-khoan`;

  constructor() {
    // Restore auth state từ localStorage khi service khởi tạo
    this.store.restoreFromStorage();
  }

  private decodeJWT(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Lỗi decode JWT:', error);
      return null;
    }
  }

  // ✅ Trích xuất token từ cookie hoặc HTTP header
  private extractTokenFromResponse(response: DangNhapResponse): string | null {
    // Token được lưu trong accessToken hoặc trong cookie httpOnly
    if (response.accessToken) {
      return response.accessToken;
    }
    
    // Nếu token ở trong cookie, gọi lamMoiToken để lấy hoặc để ngầm trong interceptor
    return null;
  }

  dangNhap(request: DangNhapRequest): Observable<DangNhapResponse> {
    return this.http.post<DangNhapResponse>(`${this.baseUrl}/dang-nhap`, request, {
      withCredentials: true 
    }).pipe(
      tap(response => {
        // Extract phongBanId from JWT if present
        const token = this.extractTokenFromResponse(response);
        let phongBanId: string | undefined;
        
        if (token) {
          const decoded = this.decodeJWT(token);
          phongBanId = decoded?.['PhongBanId'];
        }

        this.store.setAuth({
          taiKhoanId: response.taiKhoanId,
          nhanVienId: response.nhanVienId,
          hoTen: response.hoTen,
          vaiTro: response.vaiTro,
          phongBanId: phongBanId
        });
      })
    );
  }

  dangNhapGoogle(idToken: string, ghiNhoDangNhap: boolean = false): Observable<DangNhapResponse> {
    return this.http.post<DangNhapResponse>(`${this.baseUrl}/dang-nhap-google`, { idToken, ghiNhoDangNhap }, {
      withCredentials: true 
    }).pipe(
      tap(response => {
        // Extract phongBanId from JWT if present
        const token = this.extractTokenFromResponse(response);
        let phongBanId: string | undefined;
        
        if (token) {
          const decoded = this.decodeJWT(token);
          phongBanId = decoded?.['PhongBanId'];
        }

        this.store.setAuth({
          taiKhoanId: response.taiKhoanId,
          nhanVienId: response.nhanVienId,
          hoTen: response.hoTen,
          vaiTro: response.vaiTro,
          phongBanId: phongBanId
        });
      })
    );
  }

  dangKy(request: TaoTaiKhoanRequest): Observable<any> {
    return this.http.post(`${this.taiKhoanUrl}/tao-moi`, request);
  }

  suaTaiKhoan(taiKhoanId: string, request: any): Observable<any> {
    return this.http.put(`${this.taiKhoanUrl}/${taiKhoanId}`, request);
  }

  resetMatKhau(taiKhoanId: string, matKhau: string): Observable<any> {
    return this.http.post(`${this.taiKhoanUrl}/${taiKhoanId}/reset-mat-khau`, JSON.stringify(matKhau), {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  xoaTaiKhoan(taiKhoanId: string): Observable<any> {
    return this.http.delete(`${this.taiKhoanUrl}/${taiKhoanId}`);
  }

  dangXuat(): Observable<any> {
    return this.http.post(`${this.baseUrl}/dang-xuat`, {}, {
      withCredentials: true
    }).pipe(
      tap(() => {
        this.store.clearAuth();
      })
    );
  }

  lamMoiToken(): Observable<any> {
    return this.http.post(`${this.baseUrl}/lam-moi-token`, {}, {
      withCredentials: true
    }).pipe(
      catchError((err: any) => {
        console.error('Lỗi làm mới token:', err);
        throw err;
      })
    );
  }

  quenMatKhau(request: { email: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/quen-mat-khau`, request);
  }

  datLaiMatKhau(request: { email: string, otp: string, matKhauMoi: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/dat-lai-mat-khau`, request);
  }

  doiMatKhau(request: { matKhauCu: string, matKhauMoi: string, xacNhanMatKhau: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/doi-mat-khau`, request);
  }
}
