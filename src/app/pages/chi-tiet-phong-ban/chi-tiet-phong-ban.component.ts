import { Component, effect, OnInit, inject, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ChonTruongPhongComponent } from '../phong-ban/chon-truong-phong.component';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { PhongBanService, PhongBan } from '../../core/services/phong-ban.service';
import { QuanLyThongBaoService, LoaiDoiTuongNhan } from '../../core/services/quan-ly-thong-bao.service';
import { NhanVienDto } from '../../core/services/nhan-vien.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { BangThongBaoComponent } from '../../shared/components/bang-thong-bao/bang-thong-bao.component';
import { ThongBaoChungDto } from '../../shared/components/bang-thong-bao/thong-bao-chung.dto';

@Component({
  selector: 'app-chi-tiet-phong-ban',
  standalone: true,
  imports: [ChonTruongPhongComponent, CommonModule, RouterLink, FormsModule, ReactiveFormsModule, BangThongBaoComponent],
  templateUrl: './chi-tiet-phong-ban.component.html',
  styleUrl: './chi-tiet-phong-ban.component.css'
})
export class ChiTietPhongBanComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private phongBanService = inject(PhongBanService);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
  private thongBaoService = inject(ThongBaoService);
  readonly quyen = inject(PhanQuyenStore);
  private fb = inject(FormBuilder);
  private authStore = inject(XacThucStore);

  readonly serverUrl = environment.apiUrl.replace('/api', '');

  getAvatarUrl(path: string | undefined | null): string {
    if (!path) return 'assets/images/default-avatar.png';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
      return path;
    }
    return `${this.serverUrl}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  @ViewChild(BangThongBaoComponent) bangThongBaoCmp!: BangThongBaoComponent;

  phongBanId = signal<string | null>(null);
  phongBan = signal<PhongBan | null>(null);
  isLoadingPhongBan = signal<boolean>(true);

  activeTab = signal<'thong-tin' | 'nhan-su' | 'thong-bao'>('thong-tin');

  // Trạng thái nhân sự
  nhanSuList = signal<NhanVienDto[]>([]);
  isLoadingNhanSu = signal<boolean>(false);
  hasLoadedNhanSu = signal<boolean>(false);
  
  // Phân trang nhân sự
  currentPage = signal<number>(1);
  pageSize = signal<number>(10);
  totalItems = signal<number>(0);
  
  // Thông báo timeline
  thongBaoList = signal<ThongBaoChungDto[]>([]);
  isLoadingThongBao = signal<boolean>(false);
  hasLoadedThongBao = signal<boolean>(false);
  isSubmittingThongBao = signal<boolean>(false);

  // Edit Drawer
  isEditDrawerOpen = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);

  phongBanForm: FormGroup = this.fb.group({
    tenPhongBan: ['', [Validators.required, Validators.maxLength(100)]],
    moTa: [''],
    truongPhongId: ['']
  });

  Math = Math;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.phongBanId.set(id);
      this.loadPhongBan(id);
    } else {
      this.thongBaoService.error('Lỗi', 'Không tìm thấy ID phòng ban.');
      this.router.navigate(['/phong-ban']);
    }
  }

  /// Khi mất quyền, bỏ luôn dữ liệu nhạy cảm của tab đang mở.
  constructor() {
    effect(() => {
      if (!this.quyen.sua()) this.isEditDrawerOpen.set(false);
      if (!this.quyen.xemNhanSu(this.phongBanId())) {
        this.nhanSuList.set([]);
        this.hasLoadedNhanSu.set(false);
        if (this.activeTab() === 'nhan-su') this.activeTab.set('thong-tin');
      }
    }, { allowSignalWrites: true });
  }

  readonly moThongBao = !environment.chiNhanSu || environment.moThongBao;

  openEditDrawer() {
    const pb = this.phongBan();
    if (!pb || !this.quyen.sua()) return;
    this.phongBanForm.reset({
      tenPhongBan: pb.tenPhongBan,
      moTa: pb.moTa || '',
      truongPhongId: pb.truongPhongId || ''
    });
    this.isEditDrawerOpen.set(true);
  }

  closeEditDrawer() {
    this.isEditDrawerOpen.set(false);
  }

  onSubmitEdit() {
    if (!this.quyen.sua() || this.isSubmitting()) return;
    if (this.phongBanForm.invalid) {
      this.phongBanForm.markAllAsTouched();
      return;
    }
    const id = this.phongBanId();
    if (!id) return;

    this.isSubmitting.set(true);
    const formValue = this.phongBanForm.getRawValue();
    this.phongBanService.capNhatPhongBan(id, {
      tenPhongBan: formValue.tenPhongBan,
      moTa: formValue.moTa || null,
      ...(this.quyen.phanCong() && this.phongBanForm.get('truongPhongId')?.dirty
          ? { truongPhongId: formValue.truongPhongId || null } : {})
    }).subscribe({
      next: (res) => {
        this.thongBaoService.success('Thành công', 'Cập nhật phòng ban thành công');
        this.phongBan.set(res);
        this.closeEditDrawer();
        this.isSubmitting.set(false);
      },
      error: (err) => {
        console.error(err);
        const msg = err.message || err.error?.message || 'Có lỗi xảy ra khi cập nhật phòng ban.';
        this.thongBaoService.error('Lỗi', msg);
        this.isSubmitting.set(false);
      }
    });
  }

  loadPhongBan(id: string) {
    this.isLoadingPhongBan.set(true);
    this.phongBanService.layChiTietPhongBan(id).subscribe({
      next: (res) => {
        this.phongBan.set(res);
        this.isLoadingPhongBan.set(false);
        if (this.quyen.xemNhanSu(id) && !this.hasLoadedNhanSu()) {
          this.loadNhanSu();
        }
        if (this.moThongBao && !this.hasLoadedThongBao()) {
          this.loadThongBao();
        }
      },
      error: (err) => {
        console.error(err);
        if (err.status === 404) {
          this.thongBaoService.error('Không tìm thấy', 'Phòng ban không tồn tại hoặc đã bị xóa.');
        } else if (err.status === 403) {
          this.thongBaoService.error('Từ chối truy cập', 'Bạn không có quyền xem thông tin phòng ban này.');
        } else {
          this.thongBaoService.error('Lỗi', 'Không thể tải chi tiết phòng ban.');
        }
        this.isLoadingPhongBan.set(false);
        this.router.navigate(['/phong-ban']);
      }
    });
  }

  switchTab(tab: 'thong-tin' | 'nhan-su' | 'thong-bao') {
    if (tab === 'nhan-su' && !this.quyen.xemNhanSu(this.phongBanId())) return;
    if (tab === 'thong-bao' && !this.moThongBao) return;
    this.activeTab.set(tab);
    
    // Lazy load nhân sự khi bấm sang tab nhân sự
    if (tab === 'nhan-su' && !this.hasLoadedNhanSu()) {
      this.loadNhanSu();
    }

    if (tab === 'thong-bao' && !this.hasLoadedThongBao()) {
      this.loadThongBao();
    }
  }

  loadNhanSu(page: number = 1) {
    const id = this.phongBanId();
    if (!id || !this.quyen.xemNhanSu(id)) return;

    this.isLoadingNhanSu.set(true);
    this.currentPage.set(page);

    this.phongBanService.layDanhSachNhanVienCuaPhong(id, this.currentPage(), this.pageSize()).subscribe({
      next: (res) => {
        if (this.phongBanId() !== id || !this.quyen.xemNhanSu(id)) {
          this.isLoadingNhanSu.set(false);
          return;
        }
        this.nhanSuList.set(res.danhSach);
        this.totalItems.set(res.tongSoDong);
        this.hasLoadedNhanSu.set(true);
        this.isLoadingNhanSu.set(false);
      },
      error: (err) => {
        console.error(err);
        this.nhanSuList.set([]);
        this.hasLoadedNhanSu.set(false);
        this.thongBaoService.error('Lỗi', err.message || 'Không thể tải danh sách nhân sự.');
        this.isLoadingNhanSu.set(false);
      }
    });
  }

  loadThongBao() {
    const id = this.phongBanId();
    if (!id) return;

    this.isLoadingThongBao.set(true);
    this.quanLyThongBaoService.layDanhSachTheoBoLoc(undefined, id).subscribe({
      next: (res) => {
        const mappedList = (res.danhSach || []).map(tb => ({
          id: tb.id,
          thongBaoId: tb.thongBaoId,
          tieuDe: tb.tieuDe,
          noiDung: tb.noiDung,
          thoiGianTao: tb.ngayTao,
          tenNguoiGui: tb.tenNguoiGui || 'Hệ thống'
        } as ThongBaoChungDto));
        
        this.thongBaoList.set(mappedList);
        this.hasLoadedThongBao.set(true);
        this.isLoadingThongBao.set(false);
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', 'Không thể tải danh sách thông báo.');
        this.isLoadingThongBao.set(false);
      }
    });
  }

  handleGuiThongBao(event: {tieuDe: string, noiDung: string}) {
    const id = this.phongBanId();
    if (!id || !this.moThongBao || !this.isTruongPhongOrAdmin) return;

    this.isSubmittingThongBao.set(true);
    this.quanLyThongBaoService.guiThongBao({
      tieuDe: event.tieuDe,
      noiDung: event.noiDung,
      loaiDoiTuong: LoaiDoiTuongNhan.PhongBan,
      doiTuongIds: [id]
    }).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Đã gửi thông báo cho tất cả nhân viên trong phòng ban.');
        if (this.bangThongBaoCmp) {
          this.bangThongBaoCmp.resetForm();
        }
        this.isSubmittingThongBao.set(false);
        this.loadThongBao(); // Reload timeline
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể gửi thông báo.');
        this.isSubmittingThongBao.set(false);
      }
    });
  }

  onPageChange(newPage: number) {
    if (newPage >= 1 && newPage <= this.totalPages()) {
      this.loadNhanSu(newPage);
    }
  }

  totalPages(): number {
    return Math.ceil(this.totalItems() / this.pageSize());
  }

  get isTruongPhongOrAdmin(): boolean {
    const currentUser = this.authStore.currentUser();
    if (!currentUser) return false;
    
    const vaiTro = (currentUser.vaiTro || '').toLowerCase();
    if (vaiTro.includes('admin') || vaiTro.includes('director') || vaiTro.includes('giám đốc') || vaiTro.includes('hr') || vaiTro.includes('quản trị')) {
      return true;
    }
    
    // Nếu là trưởng phòng của phòng này (Kiểm tra nhanVienId == truongPhongId)
    const nhanVienId = currentUser.nhanVienId || currentUser.taiKhoanId; // Backup
    if (nhanVienId && this.phongBan()?.truongPhongId === nhanVienId) {
      return true;
    }

    return false;
  }
}
