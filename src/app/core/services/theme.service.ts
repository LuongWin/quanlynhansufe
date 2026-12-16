import { Injectable, signal } from '@angular/core';

/**
 * Dịch vụ quản lý giao diện hệ thống.
 * Hiện hệ thống áp dụng cố định Light Mode (theo ADR 0001).
 */
@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  readonly isDarkMode = signal<boolean>(false);

  constructor() {
    this.khoiTaoGiaoDienSang();
  }

  /// Đảm bảo ứng dụng luôn chạy ở chế độ sáng và gỡ bỏ trạng thái dark cũ trong trình duyệt.
  private khoiTaoGiaoDienSang() {
    this.isDarkMode.set(false);
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme_preference', 'light');
  }

  /// Giữ tương thích chữ ký cũ, luôn giữ Light Mode.
  setDarkMode(_isDark: boolean) {
    this.khoiTaoGiaoDienSang();
  }

  /// Giữ tương thích chữ ký cũ, luôn giữ Light Mode.
  toggleTheme() {
    this.khoiTaoGiaoDienSang();
  }
}
