import { Component, computed, inject, OnInit, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ChucVuService, ChucVu, TaoChucVuRequest } from '../../core/services/chuc-vu.service';
import { VaiTroService, VaiTro } from '../../core/services/vai-tro.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { TableToolbarComponent } from '../../shared/components/table-toolbar/table-toolbar.component';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { TableSkeletonComponent } from '../../shared/components/table-skeleton/table-skeleton.component';

@Component({
  selector: 'app-chuc-vu',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, FormsModule, PageHeaderComponent, TableToolbarComponent, BreadcrumbComponent, EmptyStateComponent, ErrorStateComponent, TableSkeletonComponent],
  templateUrl: './chuc-vu.component.html',
  styleUrl: './chuc-vu.component.css'
})
export class ChucVuComponent implements OnInit {
  private chucVuService = inject(ChucVuService);
  private vaiTroService = inject(VaiTroService);
  
  danhSachChucVu = signal<ChucVu[]>([]);
  danhSachVaiTro = signal<VaiTro[]>([]);
  tuKhoaTimKiem = signal<string>('');

  /// <summary>Lọc danh sách chức vụ theo mã, tên chức vụ hoặc vai trò.</summary>
  danhSachChucVuHienThi = computed(() => {
    const kw = this.tuKhoaTimKiem().trim().toLowerCase();
    const list = this.danhSachChucVu();
    if (!kw) return list;
    return list.filter(cv =>
      (cv.maChucVu || '').toLowerCase().includes(kw) ||
      (cv.tenChucVu || '').toLowerCase().includes(kw) ||
      (cv.tenVaiTro || '').toLowerCase().includes(kw)
    );
  });
  
  isLoading = signal<boolean>(true);
  showSkeleton = signal<boolean>(false);
  hasError = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  breadcrumbs = [
    { label: 'Tổng quan', url: '/tong-quan' },
    { label: 'Chức vụ' }
  ];

  isDrawerOpen = signal(false);
  isDeleteDialogOpen = signal(false);
  openMenuId = signal<string | null>(null);
  selectedChucVu = signal<ChucVu | null>(null);
  editMode = signal(false);

  // Form data
  isSubmitting = signal(false);
  chucVuForm = {
    id: '',
    maChucVu: '',
    tenChucVu: '',
    moTa: '',
    vaiTroId: ''
  };

  @HostListener('document:click')
  onDocumentClick() {
    this.closeMenu();
  }

  ngOnInit(): void {
    this.loadData();
    this.loadVaiTros();
  }

  loadData() {
    this.isLoading.set(true);
    this.showSkeleton.set(false);
    this.hasError.set(false);
    this.errorMessage.set(null);
    
    const skeletonTimer = setTimeout(() => {
      if (this.isLoading()) {
        this.showSkeleton.set(true);
      }
    }, 300);

    this.chucVuService.layDanhSachChucVu(1, 100).subscribe({
      next: (res) => {
        clearTimeout(skeletonTimer);
        this.danhSachChucVu.set(res.danhSach);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      },
      error: (err) => {
        clearTimeout(skeletonTimer);
        console.error('Lỗi lấy chức vụ:', err);
        this.errorMessage.set('Không thể tải danh sách chức vụ. Vui lòng thử lại.');
        this.hasError.set(true);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      }
    });
  }

  loadVaiTros() {
    this.vaiTroService.layDanhSachVaiTro().subscribe({
      next: (res) => this.danhSachVaiTro.set(res),
      error: (err) => console.error('Lỗi tải danh sách vai trò:', err)
    });
  }

  toggleDrawer(open: boolean) {
    if (open && !this.editMode()) {
      this.chucVuForm = { id: '', maChucVu: '', tenChucVu: '', moTa: '', vaiTroId: '' };
    }
    this.isDrawerOpen.set(open);
    if (!open) {
      this.editMode.set(false);
      this.selectedChucVu.set(null);
    }
  }

  openMenu(event: Event, id: string) {
    event.stopPropagation();
    this.openMenuId.set(this.openMenuId() === id ? null : id);
  }

  closeMenu() {
    this.openMenuId.set(null);
  }

  editChucVu(item: ChucVu) {
    this.editMode.set(true);
    this.selectedChucVu.set(item);
    this.chucVuForm = {
      id: item.id,
      maChucVu: item.maChucVu,
      tenChucVu: item.tenChucVu,
      moTa: item.moTa || '',
      vaiTroId: item.vaiTroId || ''
    };
    this.toggleDrawer(true);
    this.closeMenu();
  }

  saveChucVu() {
    if (!this.chucVuForm.maChucVu || !this.chucVuForm.tenChucVu) {
      alert('Vui lòng điền mã và tên chức vụ');
      return;
    }
    this.isSubmitting.set(true);
    
    if (this.editMode() && this.chucVuForm.id) {
      const updateRequest = {
        tenChucVu: this.chucVuForm.tenChucVu,
        moTa: this.chucVuForm.moTa,
        vaiTroId: this.chucVuForm.vaiTroId || null
      };
      
      this.chucVuService.capNhatChucVu(this.chucVuForm.id, updateRequest).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.toggleDrawer(false);
          this.loadData();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          console.error('Lỗi cập nhật chức vụ:', err);
          alert(err.error?.message || 'Có lỗi xảy ra khi cập nhật chức vụ.');
        }
      });
    } else {
      const request: TaoChucVuRequest = {
        maChucVu: this.chucVuForm.maChucVu,
        tenChucVu: this.chucVuForm.tenChucVu,
        moTa: this.chucVuForm.moTa,
        vaiTroId: this.chucVuForm.vaiTroId || null
      };

      this.chucVuService.taoChucVu(request).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.toggleDrawer(false);
          this.loadData();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          console.error('Lỗi tạo chức vụ:', err);
          alert(err.error?.message || 'Có lỗi xảy ra khi tạo chức vụ.');
        }
      });
    }
  }

  openDeleteDialog(item?: ChucVu) {
    if (item) {
      this.selectedChucVu.set(item);
      this.closeMenu();
    }
    this.isDeleteDialogOpen.set(true);
  }

  closeDeleteDialog() {
    this.isDeleteDialogOpen.set(false);
    this.selectedChucVu.set(null);
  }

  confirmDelete() {
    const chucVu = this.selectedChucVu();
    if (!chucVu) return;

    this.isSubmitting.set(true);
    this.chucVuService.xoaChucVu(chucVu.id).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.closeDeleteDialog();
        this.loadData();
      },
      error: (err: any) => {
        this.isSubmitting.set(false);
        console.error('Lỗi xóa chức vụ:', err);
        alert(err.error?.message || err.message || 'Có lỗi xảy ra khi xóa chức vụ.');
      }
    });
  }
}
