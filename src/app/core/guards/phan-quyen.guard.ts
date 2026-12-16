import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { XacThucStore } from '../../store/xac-thuc.store';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { PhanQuyenDuAnStore } from '../../store/phan-quyen-du-an.store';
import { MA_CHUC_NANG_DU_AN } from '../../models/phan-quyen-du-an.model';

/// Chỉ vào khung ứng dụng sau khi khôi phục được thông tin phiên.
export const phienDangNhapGuard: CanActivateFn = () =>
  inject(XacThucStore).currentUser()?.taiKhoanId ? true : inject(Router).parseUrl('/dang-nhap');

/// Đợi quyền mới từ máy chủ trước khi mở đường dẫn trực tiếp.
export const phanQuyenGuard: CanActivateFn = (route, trang) => {
  const quyen = inject(PhanQuyenStore);
  const router = inject(Router);
  return quyen.tai(true).pipe(map(dat => {
    const duocPhep = route.data['quanTri'] ? quyen.quanTri() : !!quyen.phongBan();
    return dat && duocPhep ? true :
      router.createUrlTree(['/khong-co-quyen'], { queryParams: { trang: trang.url } });
  }));
};

/// <summary>Kiểm tra quyền Dự án / Công việc từ máy chủ trước khi mở các đường dẫn Dự án và Công việc.</summary>
export const phanQuyenDuAnGuard: CanActivateFn = (route, trang) => {
  const quyenDuAn = inject(PhanQuyenDuAnStore);
  const router = inject(Router);
  const maChucNang = (route.data['maChucNang'] as string) || MA_CHUC_NANG_DU_AN.DU_AN;
  return quyenDuAn.tai(true).pipe(map(dat => {
    const duocPhep = quyenDuAn.coTruyCapChucNang(maChucNang);
    return dat && duocPhep ? true :
      router.createUrlTree(['/khong-co-quyen'], { queryParams: { trang: trang.url } });
  }));
};
