import { Injectable, inject, signal } from '@angular/core';
import { PhanQuyenStore } from './phan-quyen.store';
import { PhanQuyenDuAnStore } from './phan-quyen-du-an.store';
import { UserInfo } from '../models/xac-thuc.model';

@Injectable({
  providedIn: 'root'
})
export class XacThucStore {
  // Sử dụng Angular 17+ Signals thay vì BehaviorSubject để quản lý state hiện đại và hiệu năng cao hơn
  readonly currentUser = signal<UserInfo | null>(null);
  readonly isAuthenticated = signal<boolean>(false);

  private quyen = inject(PhanQuyenStore);
  private quyenDuAn = inject(PhanQuyenDuAnStore);

  /// Khôi phục trước khi guard đầu tiên kiểm tra URL trực tiếp.
  constructor() {
    this.restoreFromStorage();
  }

  setAuth(user: UserInfo) {
    if (this.currentUser()?.taiKhoanId !== user.taiKhoanId) {
      this.quyen.doiPhien(user.taiKhoanId);
      this.quyenDuAn.doiPhien(user.taiKhoanId);
    }
    this.currentUser.set(user);
    this.isAuthenticated.set(true);
    
    // Lưu user info vào cookie thay vì localStorage
    document.cookie = `user_info=${encodeURIComponent(JSON.stringify(user))}; path=/; max-age=604800`; // 7 ngày
  }

  /// Nhận biết việc đăng xuất hoặc đổi tài khoản ở cửa sổ khác.
  cungPhien(): boolean {
    const giaTri = document.cookie.split('; ').find(c => c.startsWith('user_info='))?.slice(10);
    try {
      return !!giaTri && JSON.parse(decodeURIComponent(giaTri)).taiKhoanId === this.currentUser()?.taiKhoanId;
    } catch {
      return false;
    }
  }

  clearAuth() {
    this.quyen.doiPhien();
    this.quyenDuAn.doiPhien();
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
    
    // Xóa user info khỏi cookie
    document.cookie = 'user_info=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  }

  updateUserProfile(updated: { hoTen?: string; anhDaiDien?: string; email?: string }) {
    const current = this.currentUser();
    if (current) {
      const newUser: UserInfo = {
        ...current,
        ...(updated.hoTen ? { hoTen: updated.hoTen } : {}),
        ...(updated.anhDaiDien ? { anhDaiDien: updated.anhDaiDien } : {}),
        ...(updated.email ? { email: updated.email } : {})
      };
      this.setAuth(newUser);
    }
  }

  // Restore state từ cookie (gọi khi app khởi động)
  restoreFromStorage() {
    const name = 'user_info=';
    const ca = document.cookie.split(';');
    let userInfo = null;
    
    for(let i = 0; i <ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) == ' ') {
        c = c.substring(1);
      }
      if (c.indexOf(name) == 0) {
        userInfo = c.substring(name.length, c.length);
        break;
      }
    }
    
    if (userInfo) {
      try {
        const user: UserInfo = JSON.parse(decodeURIComponent(userInfo));
        this.quyen.doiPhien(user.taiKhoanId);
        this.quyenDuAn.doiPhien(user.taiKhoanId);
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
      } catch (error) {
        console.error('Lỗi parse user info từ cookie:', error);
        this.clearAuth();
      }
    }
  }
}
