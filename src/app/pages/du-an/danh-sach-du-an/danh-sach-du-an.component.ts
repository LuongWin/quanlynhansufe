import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { DuAnService } from '../../../core/services/du-an.service';
import { DuAn, TrangThaiDuAn } from '../../../models/du-an.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { TableToolbarComponent } from '../../../shared/components/table-toolbar/table-toolbar.component';
import { TableSkeletonComponent } from '../../../shared/components/table-skeleton/table-skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { XacThucStore } from '../../../store/xac-thuc.store';
import { PhanQuyenDuAnStore } from '../../../store/phan-quyen-du-an.store';
import { DanhMucPhongBan, PhongBanService } from '../../../core/services/phong-ban.service';
import { NhanVienDto, NhanVienService } from '../../../core/services/nhan-vien.service';
import { TepTinService } from '../../../core/services/tep-tin.service';
import { ChonTepDinhKemComponent } from '../../../shared/components/chon-tep-dinh-kem/chon-tep-dinh-kem.component';
import { VanBanThuanPipe } from '../../../core/pipes/van-ban-thuan.pipe';
import { QuillEditorComponent } from 'ngx-quill';
import { environment } from '../../../../environments/environment';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-danh-sach-du-an',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ReactiveFormsModule, QuillEditorComponent, ChonTepDinhKemComponent, VanBanThuanPipe, PageHeaderComponent, TableToolbarComponent, TableSkeletonComponent, EmptyStateComponent, ErrorStateComponent],
  templateUrl: './danh-sach-du-an.component.html'
})
export class DanhSachDuAnComponent implements OnInit {
  private duAnService = inject(DuAnService);
  private xacThucStore = inject(XacThucStore);
  private thongBaoService = inject(ThongBaoService);
  private phongBanService = inject(PhongBanService);
  private nhanVienService = inject(NhanVienService);
  private tepTinService = inject(TepTinService);
  readonly quyenDuAn = inject(PhanQuyenDuAnStore);

  isDrawerOpen = signal<boolean>(false);
  moRongPopupTao = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  tepDinhKemTao: File[] = [];
  private maYeuCauTao = '';
  private noiDungTao = '';

  danhSachPhongBan = signal<DanhMucPhongBan[]>([]);
  danhSachNhanVien = signal<NhanVienDto[]>([]);
  tuKhoaChonPm = signal<string>('');
  pmIdsChon = signal<string[]>([]);

  taoDuAnForm = new FormGroup({
    tenDuAn: new FormControl('', Validators.required),
    moTa: new FormControl(''),
    ngayBatDau: new FormControl(new Date().toISOString().split('T')[0], Validators.required),
    ngayKetThucDuKien: new FormControl(''),
    loaiDuAn: new FormControl<number>(0), // 0: Private, 1: Public
    phongBanChuTriId: new FormControl<string | null>(null)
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
  phongBanFilter = signal<string>('');
  loaiDuAnFilter = signal<number | null>(null);
  cheDoXem = signal<'the' | 'bang'>('the');
  readonly phongThuGon = signal<string[]>([]);

  /// Nhóm đúng các dự án API cho phép xem, không suy ra quyền từ phòng ban.
  readonly nhomDuAn = computed(() => {
    const nhom = new Map<string, { id: string; ten: string; duAn: DuAn[] }>();
    for (const duAn of this.filteredDuAn()) {
      const id = duAn.phongBanChuTriId || '__TOAN_CONG_TY__';
      const ten = duAn.tenPhongBanChuTri || this.danhSachPhongBan().find(p => p.id === id)?.tenPhongBan ||
        (duAn.phongBanChuTriId ? 'Dự án được truy cập' : 'Toàn công ty');
      if (!nhom.has(id)) nhom.set(id, { id, ten, duAn: [] });
      nhom.get(id)!.duAn.push(duAn);
    }
    return [...nhom.values()];
  });

  /// Thu gọn nhóm trình bày mà không thay đổi bộ lọc hoặc dữ liệu dự án.
  doiThuGonPhong(id: string): void {
    this.phongThuGon.update(ds => ds.includes(id) ? ds.filter(x => x !== id) : [...ds, id]);
  }

  /// <summary>Quyền tạo dự án mới theo phân quyền động từ Backend.</summary>
  coQuyenTaoDuAn = computed(() => this.quyenDuAn.taoDuAn() || this.isAdmin());

  /// <summary>Quyền xóa dự án cấp hệ thống.</summary>
  coQuyenXoaDuAn = computed(() => this.quyenDuAn.xoaDuAn() || this.isAdmin());

  /// <summary>Tên đơn vị chủ trì đang được chọn ở cây bên trái.</summary>
  tenDonViDangChon = computed(() => {
    const pb = this.phongBanFilter();
    if (!pb) return 'Tất cả đơn vị';
    if (pb === '__TOAN_CONG_TY__') return 'Dự án toàn công ty';
    return this.danhSachPhongBan().find(x => x.id === pb)?.tenPhongBan || 'Phòng ban';
  });

  /// <summary>Danh sách dự án đã lọc theo đơn vị chủ trì (dùng để đếm số lượng trên các tab trạng thái).</summary>
  duAnTheoDonVi = computed(() => {
    const pb = this.phongBanFilter();
    const list = this.danhSachDuAn();
    if (pb === '__TOAN_CONG_TY__') return list.filter(p => !p.phongBanChuTriId);
    if (pb) return list.filter(p => p.phongBanChuTriId === pb);
    return list;
  });

  /// <summary>Thống kê số dự án theo từng trạng thái cho thanh tab ngang.</summary>
  thongKeTrangThai = computed(() => {
    const ds = this.duAnTheoDonVi();
    return {
      tatCa: ds.length,
      khoiTao: ds.filter(p => p.trangThaiDuAn === TrangThaiDuAn.KhoiTao).length,
      dangChay: ds.filter(p => p.trangThaiDuAn === TrangThaiDuAn.DangThucHien).length,
      tamDung: ds.filter(p => p.trangThaiDuAn === TrangThaiDuAn.TamDung).length,
      hoanThanh: ds.filter(p => p.trangThaiDuAn === TrangThaiDuAn.HoanThanh).length,
      daHuy: ds.filter(p => p.trangThaiDuAn === TrangThaiDuAn.Huy).length,
      quaHan: ds.filter(p => this.kiemTraHanDuAn(p).loai === 'qua_han').length
    };
  });

  /// <summary>Đếm số dự án thuộc toàn công ty hoặc một phòng ban cụ thể.</summary>
  demDuAnTheoDonVi(phongBanId: string | null): number {
    const ds = this.danhSachDuAn();
    if (phongBanId === null) return ds.filter(p => !p.phongBanChuTriId).length;
    return ds.filter(p => p.phongBanChuTriId === phongBanId).length;
  }

  isAdmin = computed(() => {
    const user = this.xacThucStore.currentUser();
    if (!user || !user.vaiTro) return false;
    const role = user.vaiTro.toLowerCase();
    return role.includes('admin') || role.includes('manager') || role.includes('director') || role.includes('giám đốc') || role.includes('quản trị') || role.includes('quản lý');
  });

  /// <summary>Danh sách ứng viên PM lọc theo từ khóa tìm nhanh.</summary>
  nhanVienLocPm = computed(() => {
    const kw = this.tuKhoaChonPm().trim().toLowerCase();
    const ds = this.danhSachNhanVien();
    if (!kw) return ds;
    return ds.filter(nv =>
      (nv.hoTen || '').toLowerCase().includes(kw) ||
      (nv.maNhanVien || '').toLowerCase().includes(kw)
    );
  });

  // Derived state for filtered list
  filteredDuAn = computed(() => {
    let list = this.duAnTheoDonVi();
    const term = this.searchTerm().toLowerCase().trim();
    const status = this.statusFilter();
    const loai = this.loaiDuAnFilter();

    if (term) {
      list = list.filter(p =>
        p.tenDuAn.toLowerCase().includes(term) ||
        (p.moTa || '').toLowerCase().includes(term)
      );
    }

    if (status !== null && status !== 0) {
      list = list.filter(p => p.trangThaiDuAn == status);
    }

    if (loai !== null) {
      list = list.filter(p => (p.loaiDuAn ?? 0) === loai);
    }

    return list;
  });

  TrangThaiDuAn = TrangThaiDuAn;

  ngOnInit(): void {
    this.loadData();
    this.taiDanhMucPhuTro();
  }

  /// <summary>Nạp danh mục phòng ban chủ trì và nhân viên để lọc và chọn danh sách PM.</summary>
  taiDanhMucPhuTro(): void {
    this.phongBanService.layDanhMuc().subscribe({
      next: ds => this.danhSachPhongBan.set(ds || []),
      error: () => {}
    });
    this.nhanVienService.layDanhSachNhanVienDeNhanTin().subscribe({
      next: ds => this.danhSachNhanVien.set(ds || []),
      error: () => {}
    });
  }

  /// <summary>Bật/tắt chọn một nhân viên làm Quản lý dự án (PM) tách biệt với người tạo.</summary>
  chuyenChonPm(nhanVienId: string): void {
    this.pmIdsChon.update(ds =>
      ds.includes(nhanVienId) ? ds.filter(id => id !== nhanVienId) : [...ds, nhanVienId]
    );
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
    this.tuKhoaChonPm.set('');
    this.pmIdsChon.set([]);
    this.tepDinhKemTao = [];
    this.moRongPopupTao.set(false);
    this.isDrawerOpen.set(true);
    const pbDangChon = this.phongBanFilter();
    const phongBanMacDinh = pbDangChon && pbDangChon !== '__TOAN_CONG_TY__'
      ? pbDangChon
      : this.quyenDuAn.phamViToanBo()
        ? null
        : (this.xacThucStore.currentUser()?.phongBanId || this.danhSachPhongBan()[0]?.id || null);
    this.taoDuAnForm.reset({
      tenDuAn: '',
      moTa: '',
      ngayBatDau: new Date().toISOString().split('T')[0],
      ngayKetThucDuKien: '',
      loaiDuAn: 0,
      phongBanChuTriId: phongBanMacDinh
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

    const formValue = this.taoDuAnForm.value;
    if (!this.quyenDuAn.phamViToanBo() && !formValue.phongBanChuTriId) {
      this.thongBaoService.warning('Thiếu phòng ban chủ trì', 'Vui lòng chọn phòng ban chủ trì cho dự án.');
      return;
    }

    this.isSubmitting.set(true);

    // Build request kèm phongBanChuTriId và pmIds tách biệt người tạo
    const req: any = {
      tenDuAn: formValue.tenDuAn,
      moTa: formValue.moTa,
      ngayBatDau: formValue.ngayBatDau,
      ngayKetThucDuKien: formValue.ngayKetThucDuKien || null,
      trangThaiDuAn: TrangThaiDuAn.KhoiTao,
      loaiDuAn: Number(formValue.loaiDuAn ?? 0),
      phongBanChuTriId: formValue.phongBanChuTriId || null,
      pmIds: this.pmIdsChon()
    };

    const noiDung = JSON.stringify(req);
    if (!this.maYeuCauTao || noiDung !== this.noiDungTao) {
      this.maYeuCauTao = crypto.randomUUID();
      this.noiDungTao = noiDung;
    }
    this.duAnService.taoDuAn(req, this.maYeuCauTao).subscribe({
      next: (duAnMoi) => {
        if (this.tepDinhKemTao.length > 0 && duAnMoi?.id) {
          const duongDanTep = `${environment.apiUrl}/du-an/${duAnMoi.id}/tep-dinh-kem`;
          let soLoi = 0;
          forkJoin(
            this.tepDinhKemTao.map(tep =>
              this.tepTinService.taiLen(duongDanTep, tep).pipe(
                catchError(() => {
                  soLoi++;
                  return of(null);
                })
              )
            )
          ).subscribe(() => {
            if (soLoi > 0) {
              this.thongBaoService.warning(
                'Đã tạo dự án',
                `Tạo dự án thành công, nhưng ${soLoi}/${this.tepDinhKemTao.length} tệp chưa thể tải lên.`
              );
            } else {
              this.thongBaoService.success('Thành công', 'Đã tạo dự án và tải tệp đính kèm thành công.');
            }
            this.closeDrawer();
            this.loadData();
            this.isSubmitting.set(false);
          });
          return;
        }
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

