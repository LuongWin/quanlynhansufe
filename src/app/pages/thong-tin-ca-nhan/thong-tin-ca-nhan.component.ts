import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NhanVienDto, NhanVienService } from '../../core/services/nhan-vien.service';
import { XacThucService } from '../../core/services/xac-thuc.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { DuongDanAnhPipe } from '../../core/pipes/duong-dan-anh.pipe';

@Component({
  selector: 'app-thong-tin-ca-nhan',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, DuongDanAnhPipe],
  templateUrl: './thong-tin-ca-nhan.component.html'
})
export class ThongTinCaNhanComponent implements OnInit {
  private nhanVienService = inject(NhanVienService);
  private xacThucService = inject(XacThucService);
  private thongBaoService = inject(ThongBaoService);
  private xacThucStore = inject(XacThucStore);
  private route = inject(ActivatedRoute);

  tabDangChon = signal<'thong-tin' | 'tai-khoan' | 'cong-viec'>('thong-tin');
  dangTaiHoSo = signal(false);
  dangLuuHoSo = signal(false);
  dangTaiAnh = signal(false);
  dangDoiMatKhau = signal(false);
  hoSo = signal<NhanVienDto | null>(null);
  duongDanAnhDaiDien = signal<string>('');
  anhLoi = signal<boolean>(false);

  hoTen = computed(() => this.hoSo()?.hoTen || this.xacThucStore.currentUser()?.hoTen || 'Người dùng');
  anhDaiDien = computed(() => this.duongDanAnhDaiDien() || this.hoSo()?.anhDaiDien || this.xacThucStore.currentUser()?.anhDaiDien || '');
  vaiTroHienThi = computed(() => {
    const bangTen: Record<string, string> = {
      admin: 'Quản trị viên',
      administrator: 'Quản trị viên',
      director: 'Giám đốc',
      manager: 'Quản lý',
      hr: 'Nhân sự',
      user: 'Nhân viên',
      employee: 'Nhân viên'
    };
    const nguon = this.hoSo()?.vaiTros?.length
      ? this.hoSo()!.vaiTros!
      : (this.xacThucStore.currentUser()?.vaiTro || '').split(',');
    const daCo = new Set<string>();
    const ketQua: string[] = [];
    for (const raw of nguon) {
      const clean = raw.trim();
      if (!clean) continue;
      const mapped = bangTen[clean.toLowerCase()] || clean;
      const key = mapped.toLowerCase();
      if (!daCo.has(key)) {
        daCo.add(key);
        ketQua.push(mapped);
      }
    }
    return ketQua.join(' · ') || 'Nhân viên';
  });

  bieuMauHoSo = {
    hoTen: '',
    ngaySinh: '',
    gioiTinh: 'Nam',
    soDienThoai: '',
    email: '',
    diaChi: '',
    queQuan: '',
    trinhDoHocVan: 'Đại học',
    cccd: '',
    danToc: 'Kinh',
    anhDaiDien: ''
  };

  bieuMauDoiMatKhau = {
    matKhauCu: '',
    matKhauMoi: '',
    xacNhanMatKhau: ''
  };

  hienMatKhauCu = false;
  hienMatKhauMoi = false;
  hienXacNhanMatKhau = false;

  /// <summary>Khởi tạo trang, đọc tab từ query param và tải hồ sơ người dùng hiện tại.</summary>
  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const tab = params.get('tab');
      if (tab === 'tai-khoan' || tab === 'cong-viec' || tab === 'thong-tin') {
        this.tabDangChon.set(tab);
      }
    });
    this.taiHoSo();
  }

  /// <summary>Chuyển đổi tab hiển thị trên trang Thông tin cá nhân.</summary>
  chonTab(tab: 'thong-tin' | 'tai-khoan' | 'cong-viec'): void {
    this.tabDangChon.set(tab);
  }

  /// <summary>Tải thông tin hồ sơ cá nhân từ API hiện có.</summary>
  taiHoSo(): void {
    this.dangTaiHoSo.set(true);
    this.nhanVienService.layHoSoCuaToi().subscribe({
      next: (data) => {
        this.hoSo.set(data);
        let ngaySinh = '';
        if (data.ngaySinh) {
          const d = new Date(data.ngaySinh);
          if (!isNaN(d.getTime()) && d.getFullYear() > 1900) {
            ngaySinh = d.toISOString().substring(0, 10);
          }
        }
        this.bieuMauHoSo = {
          hoTen: data.hoTen || this.xacThucStore.currentUser()?.hoTen || '',
          ngaySinh,
          gioiTinh: data.gioiTinh || 'Nam',
          soDienThoai: data.soDienThoai || '',
          email: data.email || '',
          diaChi: data.diaChi || '',
          queQuan: data.queQuan || '',
          trinhDoHocVan: data.trinhDoHocVan || 'Đại học',
          cccd: data.cccd || '',
          danToc: data.danToc || 'Kinh',
          anhDaiDien: data.anhDaiDien || ''
        };
        this.duongDanAnhDaiDien.set(data.anhDaiDien || '');
        this.anhLoi.set(false);
        this.dangTaiHoSo.set(false);
      },
      error: () => {
        this.dangTaiHoSo.set(false);
        this.thongBaoService.error('Lỗi', 'Không thể tải thông tin hồ sơ cá nhân.');
      }
    });
  }

  /// <summary>Tải lên ảnh đại diện mới cho hồ sơ cá nhân.</summary>
  chonAnhDaiDien(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    this.dangTaiAnh.set(true);
    this.nhanVienService.uploadAnhDaiDien(file).subscribe({
      next: (res) => {
        const duongDanMoi = res?.filePath || '';
        this.bieuMauHoSo.anhDaiDien = duongDanMoi;
        this.duongDanAnhDaiDien.set(duongDanMoi);
        this.anhLoi.set(false);
        this.dangTaiAnh.set(false);
        this.thongBaoService.success('Đã tải ảnh lên', 'Nhấn Lưu thay đổi để cập nhật ảnh đại diện mới.');
      },
      error: () => {
        this.dangTaiAnh.set(false);
        this.thongBaoService.error('Lỗi', 'Không thể tải ảnh đại diện lên.');
      }
    });
  }

  /// <summary>Lưu thông tin hồ sơ cá nhân đã chỉnh sửa lên máy chủ.</summary>
  luuHoSo(): void {
    if (!this.bieuMauHoSo.hoTen.trim()) {
      this.thongBaoService.warning('Chưa hợp lệ', 'Vui lòng nhập họ và tên.');
      return;
    }

    this.dangLuuHoSo.set(true);
    const request = {
      hoTen: this.bieuMauHoSo.hoTen.trim(),
      ngaySinh: this.bieuMauHoSo.ngaySinh || undefined,
      gioiTinh: this.bieuMauHoSo.gioiTinh,
      soDienThoai: this.bieuMauHoSo.soDienThoai?.trim() || undefined,
      email: this.bieuMauHoSo.email?.trim() || undefined,
      diaChi: this.bieuMauHoSo.diaChi?.trim() || undefined,
      queQuan: this.bieuMauHoSo.queQuan?.trim() || undefined,
      trinhDoHocVan: this.bieuMauHoSo.trinhDoHocVan || undefined,
      cccd: this.bieuMauHoSo.cccd?.trim() || undefined,
      danToc: this.bieuMauHoSo.danToc?.trim() || undefined,
      anhDaiDien: this.bieuMauHoSo.anhDaiDien || undefined
    };

    this.nhanVienService.capNhatHoSoCuaToi(request).subscribe({
      next: (res) => {
        this.dangLuuHoSo.set(false);
        this.thongBaoService.success('Thành công', 'Đã cập nhật thông tin cá nhân.');
        this.xacThucStore.updateUserProfile({
          hoTen: res.hoTen || this.bieuMauHoSo.hoTen,
          email: res.email || this.bieuMauHoSo.email,
          anhDaiDien: res.anhDaiDien || this.bieuMauHoSo.anhDaiDien
        });
        if (this.hoSo()) {
          this.hoSo.update(prev => prev ? { ...prev, ...res } : prev);
        }
      },
      error: (err) => {
        this.dangLuuHoSo.set(false);
        this.thongBaoService.error('Lỗi', err.error?.detail || err.error?.message || 'Không thể cập nhật hồ sơ.');
      }
    });
  }

  /// <summary>Gửi yêu cầu đổi mật khẩu tài khoản hiện tại.</summary>
  doiMatKhau(): void {
    if (!this.bieuMauDoiMatKhau.matKhauCu) {
      this.thongBaoService.warning('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (!this.bieuMauDoiMatKhau.matKhauMoi || this.bieuMauDoiMatKhau.matKhauMoi.length < 6) {
      this.thongBaoService.warning('Chưa hợp lệ', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (this.bieuMauDoiMatKhau.matKhauMoi !== this.bieuMauDoiMatKhau.xacNhanMatKhau) {
      this.thongBaoService.warning('Chưa khớp', 'Xác nhận mật khẩu mới không trùng khớp.');
      return;
    }

    this.dangDoiMatKhau.set(true);
    this.xacThucService.doiMatKhau(this.bieuMauDoiMatKhau).subscribe({
      next: () => {
        this.dangDoiMatKhau.set(false);
        this.thongBaoService.success('Thành công', 'Đổi mật khẩu tài khoản thành công.');
        this.bieuMauDoiMatKhau = { matKhauCu: '', matKhauMoi: '', xacNhanMatKhau: '' };
      },
      error: (err) => {
        this.dangDoiMatKhau.set(false);
        this.thongBaoService.error('Lỗi', err.error?.message || err.error?.detail || 'Không thể đổi mật khẩu.');
      }
    });
  }
}
