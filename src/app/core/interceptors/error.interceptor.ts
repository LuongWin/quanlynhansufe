import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError, BehaviorSubject } from 'rxjs';
import { catchError, switchMap, filter, take } from 'rxjs/operators';
import { Router } from '@angular/router';
import { XacThucStore } from '../../store/xac-thuc.store';
import { XacThucService } from '../services/xac-thuc.service';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<any>(null);
// BehaviorSubject : xử li bất đồng bộ RXjs và là 1 biến toàn cục 
// Quản lý trạng thái Refresh Token ngầm khi Token hết hạn để đồng bộ nhiều request cùng lúc.
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const store = inject(XacThucStore);
  const authService = inject(XacThucService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // 1. Xử lý lỗi 401 Unauthorized (Hết hạn Token)
      if (error.status === 401 && !req.url.includes('/lam-moi-token') && !req.url.includes('/dang-nhap')) {
        if (!isRefreshing) {
          isRefreshing = true;
          refreshTokenSubject.next(null);

          return authService.lamMoiToken().pipe(
            switchMap((response: any) => {
              isRefreshing = false;
              refreshTokenSubject.next(true);
              const clonedReq = req.clone({ withCredentials: true });
              return next(clonedReq);
            }),
            catchError((refreshErr) => {
              isRefreshing = false;
              refreshTokenSubject.next(null);
              // Refresh token thất bại → đăng xuất và về trang đăng nhập
              store.clearAuth();
              router.navigate(['/dang-nhap']);
              return throwError(() => refreshErr);
            })
          );
        } else {
          return refreshTokenSubject.pipe(
            filter(token => token != null),//Chỉ cho phép request đi tiếp khi Token mới đã được cấp xong (token != null).
            take(1), // Chỉ lấy giá trị hiện tại (token mới) và ngắt kết nối.
            switchMap(() => {
              const clonedReq = req.clone({ withCredentials: true });
              return next(clonedReq);
            }),
            catchError((err) => {
              // Nếu vẫn lỗi sau khi refresh → về đăng nhập
              store.clearAuth();
              router.navigate(['/dang-nhap']);
              return throwError(() => err);
            })
          );
        }
      }

      // 2. Xử lý các lỗi khác
      let errorMessage = 'Đã có lỗi xảy ra. Vui lòng thử lại sau.';

      if (error.error instanceof ErrorEvent) {
        errorMessage = `Lỗi: ${error.error.message}`;
      } else {
        if (error.status === 0) {
          errorMessage = 'Không thể kết nối đến máy chủ API. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau.';
        } else if (error.status === 403) {
          console.error('403 Forbidden:', error.error);
          errorMessage = 'Bạn không có quyền truy cập chức năng này. Vui lòng liên hệ quản trị viên nếu bạn cho rằng đây là lỗi.';
        } else if (error.status === 400 && error.error?.errors) {
          const errors = error.error.errors;
          const firstField = Object.keys(errors)[0];
          const firstError = errors[firstField]?.[0];
          errorMessage = firstError || error.error.message || 'Dữ liệu không hợp lệ.';
        } else if (error.error && typeof error.error === 'string') {
          errorMessage = error.error;
        } else if (error.error && error.error.title) {
          errorMessage = error.error.title;
        } else if (error.error && error.error.message) {
          errorMessage = error.error.message;
        }
      }

      console.error('API Error:', errorMessage, error.error);
      //throwError : Ném lỗi đã chuẩn hóa ra ngoài cho Component hiển thị thông báo.
      return throwError(() => ({
        message: errorMessage,
        status: error.status,
        error: error.error
      }));
    })
  );
};
