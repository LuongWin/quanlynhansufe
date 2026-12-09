import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { PhongBanService, PhongBan } from '../../core/services/phong-ban.service';
import { NhanVienService, NhanVienDto } from '../../core/services/nhan-vien.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { TableToolbarComponent } from '../../shared/components/table-toolbar/table-toolbar.component';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { TableSkeletonComponent } from '../../shared/components/table-skeleton/table-skeleton.component';

@Component({
  selector: 'app-phong-ban',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, FormsModule, ReactiveFormsModule, PageHeaderComponent, TableToolbarComponent, BreadcrumbComponent, EmptyStateComponent, ErrorStateComponent, TableSkeletonComponent],
  templateUrl: './phong-ban.component.html',
  styleUrl: './phong-ban.component.css'
})
export class PhongBanComponent implements OnInit {
  private phongBanService = inject(PhongBanService);
  private thongBaoService = inject(ThongBaoService);
  private fb = inject(FormBuilder);
  private nhanVienService = inject(NhanVienService);
  private authStore = inject(XacThucStore);
  
  danhSachNhanVien = signal<NhanVienDto[]>([]);
  danhSachPhongBan = signal<PhongBan[]>([]);
  searchTerm = signal<string>('');
  isLoading = signal<boolean>(true);
  showSkeleton = signal<boolean>(false);
  hasError = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);

  isAdmin = computed(() => {
    const user = this.authStore.currentUser();
    if (!user) return false;
    const role = user.vaiTro || '';
    return role.includes('Admin') || role.includes('ADMIN') || role.includes('DIRECTOR') || role.includes('HR') || role.includes('Quản trị viên') || role.includes('Giám đốc');
  });

  filteredPhongBan = computed(() => {
    const term = this.searchTerm().toLowerCase().trim();
    const list = this.danhSachPhongBan();
    if (!term) return list;
    return list.filter(pb => 
      pb.tenPhongBan.toLowerCase().includes(term) || 
      pb.maPhongBan.toLowerCase().includes(term)
    );
  });

  openDrawer() {
    this.openAddDrawer();
  }
  
  breadcrumbs = [
    { label: 'Tổng quan', url: '/tong-quan' },
    { label: 'Phòng ban' }
  ];
  
  isDrawerOpen = signal(false);
  isDeleteDialogOpen = signal(false);

  isEditMode = signal(false);
  editingId = signal<string | null>(null);
  deletingId = signal<string | null>(null);
  deletingPhongBan = signal<PhongBan | null>(null);

  phongBanForm: FormGroup = this.fb.group({
    maPhongBan: ['', [Validators.required, Validators.maxLength(50)]],
    tenPhongBan: ['', [Validators.required, Validators.maxLength(100)]],
    moTa: [''],
    truongPhongId: ['']
  });

  ngOnInit(): void {
    this.loadData();
    this.nhanVienService.layDanhSachNhanVien().subscribe({
      next: (res: any) => this.danhSachNhanVien.set(res.danhSach || res),
      error: (err: any) => console.error('Lỗi lấy danh sách nhân viên', err)
    });
  }

  loadData() {
    this.isLoading.set(true);
    this.showSkeleton.set(false);
    this.hasError.set(false);
    
    const skeletonTimer = setTimeout(() => {
      if (this.isLoading()) {
        this.showSkeleton.set(true);
      }
    }, 300);

    this.phongBanService.layDanhSachPhongBan(1, 100).subscribe({
      next: (res) => {
        clearTimeout(skeletonTimer);
        this.danhSachPhongBan.set(res.danhSach);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      },
      error: (err) => {
        clearTimeout(skeletonTimer);
        console.error('Lỗi lấy phòng ban:', err);
        this.thongBaoService.error('Lỗi', 'Không thể tải danh sách phòng ban. Vui lòng thử lại.');
        this.hasError.set(true);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      }
    });
  }

  openAddDrawer() {
    this.isEditMode.set(false);
    this.editingId.set(null);
    this.phongBanForm.reset({
      maPhongBan: '',
      tenPhongBan: '',
      moTa: '',
      truongPhongId: ''
    });
    this.phongBanForm.get('maPhongBan')?.enable();
    this.isDrawerOpen.set(true);
  }

  openEditDrawer(phongBan: PhongBan, event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    this.isEditMode.set(true);
    this.editingId.set(phongBan.id);
    
    this.phongBanForm.patchValue({
      maPhongBan: phongBan.maPhongBan,
      tenPhongBan: phongBan.tenPhongBan,
      moTa: phongBan.moTa || '',
      truongPhongId: phongBan.truongPhongId || ''
    });
    
    // Không cho phép sửa mã phòng ban khi update
    this.phongBanForm.get('maPhongBan')?.disable();
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
    this.phongBanForm.reset();
  }

  onSubmit() {
    if (this.phongBanForm.invalid) {
      this.phongBanForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.phongBanForm.getRawValue();

    if (this.isEditMode() && this.editingId()) {
      // Gọi API Cập nhật
      this.phongBanService.capNhatPhongBan(this.editingId()!, {
        tenPhongBan: formValue.tenPhongBan,
        moTa: formValue.moTa || null,
        truongPhongId: formValue.truongPhongId || null
      }).subscribe({
        next: () => {
          this.thongBaoService.success('Thành công', 'Cập nhật phòng ban thành công');
          this.closeDrawer();
          this.loadData();
          this.isSubmitting.set(false);
        },
        error: (err) => {
          console.error(err);
          const msg = err.error?.message || 'Có lỗi xảy ra khi cập nhật phòng ban.';
          this.thongBaoService.error('Lỗi', msg);
          this.isSubmitting.set(false);
        }
      });
    } else {
      // Gọi API Tạo mới
      this.phongBanService.taoPhongBan({
        maPhongBan: formValue.maPhongBan,
        tenPhongBan: formValue.tenPhongBan,
        moTa: formValue.moTa || null,
        truongPhongId: formValue.truongPhongId || null
      }).subscribe({
        next: () => {
          this.thongBaoService.success('Thành công', 'Thêm mới phòng ban thành công');
          this.closeDrawer();
          this.loadData();
          this.isSubmitting.set(false);
        },
        error: (err) => {
          console.error(err);
          const msg = err.error?.message || 'Có lỗi xảy ra khi tạo mới phòng ban.';
          this.thongBaoService.error('Lỗi', msg);
          this.isSubmitting.set(false);
        }
      });
    }
  }

  openDeleteDialog(item: PhongBan, event?: Event) {
    if (event) {
      event.stopPropagation();
    }

    this.deletingPhongBan.set(item);
    this.deletingId.set(item.id);
    this.isDeleteDialogOpen.set(true);
  }

  closeDeleteDialog() {
    this.deletingId.set(null);
    this.deletingPhongBan.set(null);
    this.isDeleteDialogOpen.set(false);
  }

  confirmDelete() {
    const id = this.deletingId();
    if (!id) return;

    const pb = this.deletingPhongBan();
    if (pb && pb.soLuongNhanVien > 0) {
      this.thongBaoService.warning(
        'Không thể xóa', 
        `Phòng ban "${pb.tenPhongBan}" đang có ${pb.soLuongNhanVien} nhân viên. Vui lòng chuyển nhân viên sang phòng ban khác trước khi xóa.`
      );
      return;
    }

    this.isSubmitting.set(true);
    this.phongBanService.xoaPhongBan(id).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Xóa phòng ban thành công');
        this.closeDeleteDialog();
        this.loadData();
        this.isSubmitting.set(false);
      },
      error: (err) => {
        console.error(err);
        const msg = err.error?.message || 'Có lỗi xảy ra khi xóa phòng ban.';
        this.thongBaoService.error('Lỗi xóa phòng ban', msg);
        this.isSubmitting.set(false);
      }
    });
  }
}
