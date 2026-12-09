import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { XacThucStore } from '../../store/xac-thuc.store';

export const vaiTroGuard: CanActivateFn = (route, state) => {
  const authStore = inject(XacThucStore);
  const router = inject(Router);

  const user = authStore.currentUser();
  const role = user?.vaiTro?.toLowerCase() || '';

  const isAdminOrManager = role.includes('admin') || 
                           role.includes('quản trị') || 
                           role.includes('manager') || 
                           role.includes('quản lý') ||
                           role.includes('director') ||
                           role.includes('giám đốc');

  if (isAdminOrManager) {
    return true;
  }

  console.warn('Truy cập bị từ chối: Yêu cầu quyền Quản trị hoặc Quản lý.');
  router.navigate(['/tong-quan']);
  return false;
};
