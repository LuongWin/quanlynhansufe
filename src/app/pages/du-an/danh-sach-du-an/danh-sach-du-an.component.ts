import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { DuAnService } from '../../../core/services/du-an.service';
import { DuAn, TrangThaiDuAn } from '../../../models/du-an.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { BreadcrumbComponent } from '../../../shared/components/breadcrumb/breadcrumb.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { XacThucStore } from '../../../store/xac-thuc.store';

@Component({
  selector: 'app-danh-sach-du-an',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ReactiveFormsModule, PageHeaderComponent, BreadcrumbComponent, EmptyStateComponent, ErrorStateComponent],
  templateUrl: './danh-sach-du-an.component.html'
})
export class DanhSachDuAnComponent implements OnInit {
  private duAnService = inject(DuAnService);
  private xacThucStore = inject(XacThucStore);
  private thongBaoService = inject(ThongBaoService);

  isDrawerOpen = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  private maYeuCauTao = '';
  private noiDungTao = '';

  taoDuAnForm = new FormGroup({
    tenDuAn: new FormControl('', Validators.required),
    moTa: new FormControl(''),
    ngayBatDau: new FormControl(new Date().toISOString().split('T')[0], Validators.required),
    ngayKetThucDuKien: new FormControl(''),
    loaiDuAn: new FormControl<number>(0) // 0: Private, 1: Public
  });

  breadcrumbs = [
    { label: 'Tổng quan', url: '/tong-quan' },
    { label: 'Dự án' }
  ];

  danhSachDuAn = signal<DuAn[]>([]);
  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);

  // Filters
  searchTerm = signal<string>('');
  statusFilter = signal<number | null>(null);

  isAdmin = computed(() => {
    const user = this.xacThucStore.currentUser();
    if (!user || !user.vaiTro) return false;
    const role = user.vaiTro.toLowerCase();
    return role.includes('admin') || role.includes('manager') || role.includes('director') || role.includes('giám đốc') || role.includes('quản trị') || role.includes('quản lý');
  });

  // Derived state for filtered list
  filteredDuAn = computed(() => {
    let list = this.danhSachDuAn();
    const term = this.searchTerm().toLowerCase().trim();
    const status = this.statusFilter();

    if (term) {
      list = list.filter(p => p.tenDuAn.toLowerCase().includes(term));
    }

    if (status !== null && status !== 0) {
      list = list.filter(p => p.trangThaiDuAn == status);
    }

    return list;
  });

  TrangThaiDuAn = TrangThaiDuAn;

  ngOnInit(): void {
    this.loadData();
  }

  loadData() {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.duAnService.layDanhSachDuAn().subscribe({
      next: (res) => {
        this.danhSachDuAn.set(res);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Lỗi tải dự án', err);
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
  }

  getTrangThaiClass(status: number): string {
    switch (status) {
      case TrangThaiDuAn.KhoiTao: return 'bg-gray-100 text-gray-700';
      case TrangThaiDuAn.DangThucHien: return 'bg-blue-100 text-blue-700';
      case TrangThaiDuAn.TamDung: return 'bg-orange-100 text-orange-700';
      case TrangThaiDuAn.HoanThanh: return 'bg-green-100 text-green-700';
      case TrangThaiDuAn.Huy: return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  }

  getTrangThaiLabel(status: number): string {
    switch (status) {
      case TrangThaiDuAn.KhoiTao: return 'Khởi tạo';
      case TrangThaiDuAn.DangThucHien: return 'Đang chạy';
      case TrangThaiDuAn.TamDung: return 'Tạm dừng';
      case TrangThaiDuAn.HoanThanh: return 'Hoàn thành';
      case TrangThaiDuAn.Huy: return 'Đã hủy';
      default: return 'Không xác định';
    }
  }

  /// <summary>
  /// Kiểm tra hạn dự án, mặc định cảnh báo trước 1 ngày (hoặc đã quá hạn)
  /// </summary>
  kiemTraHanDuAn(duAn: DuAn): { loai: 'qua_han' | 'sap_het_han' | 'binh_thuong'; moTa: string } {
    if (!duAn.ngayKetThucDuKien || duAn.trangThaiDuAn === TrangThaiDuAn.HoanThanh || duAn.trangThaiDuAn === TrangThaiDuAn.Huy) {
      return { loai: 'binh_thuong', moTa: '' };
    }

    const now = new Date();
    const hanChot = new Date(duAn.ngayKetThucDuKien);
    const diffTime = hanChot.getTime() - now.getTime();
    const diffDays = diffTime / (1000 * 3600 * 24);

    if (diffTime < 0) {
      return { loai: 'qua_han', moTa: 'Đã quá hạn' };
    } else if (diffDays <= 1) { // Mặc định báo trước 1 ngày (24 giờ)
      const diffHours = Math.max(1, Math.round(diffTime / (1000 * 3600)));
      return { loai: 'sap_het_han', moTa: `Sắp hết hạn (còn ~${diffHours}h)` };
    }

    return { loai: 'binh_thuong', moTa: '' };
  }

  openDrawer() {
    this.maYeuCauTao = '';
    this.noiDungTao = '';
    this.isDrawerOpen.set(true);
    this.taoDuAnForm.reset({
      tenDuAn: '',
      moTa: '',
      ngayBatDau: new Date().toISOString().split('T')[0],
      ngayKetThucDuKien: '',
      loaiDuAn: 0
    });
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
  }

  onSubmit() {
    if (this.taoDuAnForm.invalid) {
      this.taoDuAnForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.taoDuAnForm.value;
    
    // Build request
    const req: any = {
      tenDuAn: formValue.tenDuAn,
      moTa: formValue.moTa,
      ngayBatDau: formValue.ngayBatDau,
      ngayKetThucDuKien: formValue.ngayKetThucDuKien || null,
      trangThaiDuAn: TrangThaiDuAn.KhoiTao,
      loaiDuAn: Number(formValue.loaiDuAn ?? 0)
    };

    const noiDung = JSON.stringify(req);
    if (!this.maYeuCauTao || noiDung !== this.noiDungTao) {
      this.maYeuCauTao = crypto.randomUUID();
      this.noiDungTao = noiDung;
    }
    this.duAnService.taoDuAn(req, this.maYeuCauTao).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Tạo dự án thành công');
        this.closeDrawer();
        this.loadData();
        this.isSubmitting.set(false);
      },
      error: (err) => {
        this.thongBaoService.error('Lỗi', err.error?.message || 'Có lỗi xảy ra khi tạo dự án');
        this.isSubmitting.set(false);
      }
    });
  }

  xoaDuAn(duAn: DuAn, event: MouseEvent) {
    event.stopPropagation(); // Không mở trang chi tiết
    if (!confirm(`Bạn có chắc chắn muốn xóa dự án "${duAn.tenDuAn}" không? Hành động này sẽ xóa toàn bộ phân công và dữ liệu liên quan.`)) {
      return;
    }

    this.duAnService.xoaDuAn(duAn.id).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', `Đã xóa dự án "${duAn.tenDuAn}"`);
        this.loadData();
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể xóa dự án.');
      }
    });
  }
}

