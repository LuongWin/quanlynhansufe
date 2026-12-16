import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError, Observable } from 'rxjs';
import { catchError, switchMap, finalize, shareReplay } from 'rxjs/operators';
import { Router } from '@angular/router';
import { XacThucStore } from '../../store/xac-thuc.store';
import { XacThucService } from '../services/xac-thuc.service';

import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { PhanQuyenDuAnStore } from '../../store/phan-quyen-du-an.store';

// Các yêu cầu đồng thời cùng nhận kết quả hoặc lỗi của một lần làm mới phiên.
let dangLamMoi: Observable<unknown> | undefined;
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const store = inject(XacThucStore);
  const authService = inject(XacThucService);

  const quyen = inject(PhanQuyenStore);
  const quyenDuAn = inject(PhanQuyenDuAnStore);
  const taiKhoan = store.currentUser()?.taiKhoanId;

  return next(req).pipe(
    catchError((loi: HttpErrorResponse) => {
      if (loi.status !== 401 || !taiKhoan || req.url.includes('/lam-moi-token') ||
          req.url.includes('/dang-nhap') || store.currentUser()?.taiKhoanId !== taiKhoan) {
        return throwError(() => loi);
      }
      dangLamMoi ??= authService.lamMoiToken().pipe(
        catchError(loiLamMoi => {
          if (store.currentUser()?.taiKhoanId === taiKhoan) {
            store.clearAuth();
            router.navigate(['/dang-nhap']);
          }
          return throwError(() => loiLamMoi);
        }),
        finalize(() => dangLamMoi = undefined),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      return dangLamMoi.pipe(switchMap(() => store.currentUser()?.taiKhoanId === taiKhoan
        ? next(req) : throwError(() => loi)));
    }),
    catchError((error: HttpErrorResponse) => {
      // Không gửi lại thao tác bị từ chối, kể cả khi vừa làm mới phiên.
      if (error.status === 403 && !req.url.endsWith('/phan-quyen/cua-toi') &&
          (req.url.includes('/phong-ban') || req.url.includes('/phan-quyen/'))) {
        quyen.tai(true).subscribe();
      }
      if (error.status === 403 && !req.url.endsWith('/phan-quyen/du-an/cua-toi') &&
          (req.url.includes('/du-an') || req.url.includes('/cong-viec') || req.url.includes('/phan-quyen/du-an'))) {
        quyenDuAn.tai(true).subscribe();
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
