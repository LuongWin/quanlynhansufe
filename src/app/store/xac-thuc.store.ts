import { Injectable, signal } from '@angular/core';
import { UserInfo } from '../models/xac-thuc.model';

@Injectable({
  providedIn: 'root'
})
export class XacThucStore {
  // Sử dụng Angular 17+ Signals thay vì BehaviorSubject để quản lý state hiện đại và hiệu năng cao hơn
  readonly currentUser = signal<UserInfo | null>(null);
  readonly isAuthenticated = signal<boolean>(false);

  setAuth(user: UserInfo) {
    this.currentUser.set(user);
    this.isAuthenticated.set(true);
    
    // Lưu user info vào cookie thay vì localStorage
    document.cookie = `user_info=${encodeURIComponent(JSON.stringify(user))}; path=/; max-age=604800`; // 7 ngày
  }

  clearAuth() {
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
    const decodedCookie = decodeURIComponent(document.cookie);
    const ca = decodedCookie.split(';');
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
        const user: UserInfo = JSON.parse(userInfo);
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
      } catch (error) {
        console.error('Lỗi parse user info từ cookie:', error);
        this.clearAuth();
      }
    }
  }
}
