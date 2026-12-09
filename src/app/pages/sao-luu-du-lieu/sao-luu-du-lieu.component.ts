import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { TableSkeletonComponent } from '../../shared/components/table-skeleton/table-skeleton.component';
import { SaoLuuService, ThongTinBanSaoLuuDto } from '../../core/services/sao-luu.service';
import { XacThucStore } from '../../store/xac-thuc.store';

@Component({
  selector: 'app-sao-luu-du-lieu',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeaderComponent,
    BreadcrumbComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    TableSkeletonComponent
  ],
  templateUrl: './sao-luu-du-lieu.component.html'
})
export class SaoLuuDuLieuComponent implements OnInit {
  private saoLuuService = inject(SaoLuuService);
  public authStore = inject(XacThucStore);

  breadcrumbs = [
    { label: 'Tổng quan', url: '/tong-quan' },
    { label: 'Hệ thống' },
    { label: 'Sao lưu & Phục hồi CSDL' }
  ];

  danhSachSaoLuu = signal<ThongTinBanSaoLuuDto[]>([]);
  isLoading = signal<boolean>(false);
  isBackingUp = signal<boolean>(false);
  isDownloading = signal<string | null>(null);
  hasError = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  isDeleteModalOpen = signal<boolean>(false);
  selectedBackup = signal<ThongTinBanSaoLuuDto | null>(null);
  isDeleting = signal<boolean>(false);
  ghiChuMoi = signal<string>('');

  tongSoBanSaoLuu = computed(() => this.danhSachSaoLuu().length);
  
  tongDungLuong = computed(() => {
    const totalBytes = this.danhSachSaoLuu().reduce((acc, item) => acc + item.dungLuongBytes, 0);
    if (totalBytes <= 0) return '0 MB';
    return (totalBytes / (1024 * 1024)).toFixed(2) + ' MB';
  });

  banSaoLuuMoiNhat = computed(() => {
    const list = this.danhSachSaoLuu();
    return list.length > 0 ? list[0] : null;
  });

  ngOnInit() {
    this.loadDanhSach();
  }

  loadDanhSach() {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.saoLuuService.layDanhSach().subscribe({
      next: (res) => {
        this.danhSachSaoLuu.set(res);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Lỗi lấy danh sách sao lưu:', err);
        this.hasError.set(true);
        this.errorMessage.set(err?.error?.message || 'Không thể tải danh sách bản sao lưu.');
        this.isLoading.set(false);
      }
    });
  }

  // ✅ Nút vật lý tạo bản sao lưu ngay
  taoBanSaoLuuNgay() {
    if (this.isBackingUp()) return;

    this.isBackingUp.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const ghiChu = this.ghiChuMoi().trim() || undefined;

    this.saoLuuService.taoBanSaoLuu(ghiChu).subscribe({
      next: (res) => {
        this.isBackingUp.set(false);
        this.successMessage.set(res.thongDiep || 'Tạo bản sao lưu CSDL thành công!');
        this.ghiChuMoi.set('');
        this.loadDanhSach();

        // Tự động tắt thông báo sau 4 giây
        setTimeout(() => this.successMessage.set(null), 4000);
      },
      error: (err) => {
        this.isBackingUp.set(false);
        console.error('Lỗi sao lưu CSDL:', err);
        this.errorMessage.set(err?.error?.message || 'Sao lưu thất bại. Vui lòng kiểm tra lại quyền và dung lượng ổ đĩa.');
      }
    });
  }

  // ✅ Tải file .bak về máy tính
  taiFile(item: ThongTinBanSaoLuuDto) {
    if (this.isDownloading()) return;

    this.isDownloading.set(item.tenFile);

    this.saoLuuService.taiVe(item.tenFile).subscribe({
      next: (blob) => {
        this.isDownloading.set(null);
        // Kích hoạt trình duyệt tải file xuống
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.tenFile;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.isDownloading.set(null);
        console.error('Lỗi tải file sao lưu:', err);
        alert('Không thể tải file sao lưu: ' + (err?.error?.message || 'Lỗi kết nối máy chủ.'));
      }
    });
  }

  moModalXoa(item: ThongTinBanSaoLuuDto) {
    this.selectedBackup.set(item);
    this.isDeleteModalOpen.set(true);
  }

  dongModalXoa() {
    this.selectedBackup.set(null);
    this.isDeleteModalOpen.set(false);
  }

  xacNhanXoa() {
    const item = this.selectedBackup();
    if (!item || this.isDeleting()) return;

    this.isDeleting.set(true);

    this.saoLuuService.xoa(item.tenFile).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.dongModalXoa();
        this.successMessage.set(`Đã xóa bản sao lưu ${item.tenFile}`);
        this.loadDanhSach();
        setTimeout(() => this.successMessage.set(null), 3000);
      },
      error: (err) => {
        this.isDeleting.set(false);
        console.error('Lỗi xóa bản sao lưu:', err);
        alert('Không thể xóa bản sao lưu: ' + (err?.error?.message || 'Lỗi server.'));
      }
    });
  }
}
