import { environment } from '../../../../environments/environment';
import { Component, DestroyRef, OnInit, inject, signal, computed, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DuAnService } from '../../../core/services/du-an.service';
import { QuanLyThongBaoService, LoaiDoiTuongNhan } from '../../../core/services/quan-ly-thong-bao.service';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { DuAn, ThongBaoDuAnDto, ThanhVienDuAn, NhanVienCoTheThem } from '../../../models/du-an.model';
import { BangThongBaoComponent } from '../../../shared/components/bang-thong-bao/bang-thong-bao.component';
import { ThongBaoChungDto } from '../../../shared/components/bang-thong-bao/thong-bao-chung.dto';
import { GiaoViecComponent } from '../../giao-viec/giao-viec.component';
import { GiaoViecService } from '../../../services/giao-viec.service';
import { CongViecService } from '../../../core/services/cong-viec.service';
import { CongViecDto } from '../../../models/cong-viec.model';
import { DanhMucPhongBan, PhongBanService } from '../../../core/services/phong-ban.service';
import { NhanVienDto, NhanVienService } from '../../../core/services/nhan-vien.service';
import { XacThucStore } from '../../../store/xac-thuc.store';
import { PhanQuyenDuAnStore } from '../../../store/phan-quyen-du-an.store';
import { TabGiaiDoanComponent } from './tab-giai-doan.component';
import { QuillEditorComponent } from 'ngx-quill';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-chi-tiet-du-an',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ReactiveFormsModule, QuillEditorComponent, BangThongBaoComponent, GiaoViecComponent, TabGiaiDoanComponent],
  templateUrl: './chi-tiet-du-an.component.html',
  styleUrl: './chi-tiet-du-an.component.css'
})
export class ChiTietDuAnComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private duAnService = inject(DuAnService);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
  private thongBaoService = inject(ThongBaoService);
  private giaoViecService = inject(GiaoViecService);
  private congViecService = inject(CongViecService);
  private phongBanService = inject(PhongBanService);
  private nhanVienService = inject(NhanVienService);
  private xacThucStore = inject(XacThucStore);
  readonly quyenDuAn = inject(PhanQuyenDuAnStore);

  @ViewChild(BangThongBaoComponent) bangThongBaoCmp!: BangThongBaoComponent;

  readonly moThongBao = environment.moThongBao || !environment.chiNhanSu;
  duAnId = signal<string | null>(null);
  duAn = signal<DuAn | null>(null);
  isLoading = signal<boolean>(true);

  activeTab = signal<'tong-quan' | 'giai-doan' | 'thanh-vien' | 'thong-bao'>('giai-doan');

  // Danh mục phòng ban & nhân viên phục vụ form sửa Dự án (phongBanChuTriId, pmIds)
  danhSachPhongBan = signal<DanhMucPhongBan[]>([]);
  danhSachNhanVienPm = signal<NhanVienDto[]>([]);
  tuKhoaChonPm = signal<string>('');
  pmIdsSua = signal<string[]>([]);

  /// <summary>Danh sách ứng viên PM lọc theo từ khóa trong form sửa dự án.</summary>
  nhanVienLocPmSua = computed(() => {
    const kw = this.tuKhoaChonPm().trim().toLowerCase();
    const ds = this.danhSachNhanVienPm();
    if (!kw) return ds;
    return ds.filter(nv =>
      (nv.hoTen || '').toLowerCase().includes(kw) ||
      (nv.maNhanVien || '').toLowerCase().includes(kw)
    );
  });

  // Quản lý Task tổng quan & On-Demand Lazy Load
  danhSachTask = signal<CongViecDto[]>([]);
  isLoadingTask = signal<boolean>(false);
  selectedTaskDetail = signal<CongViecDto | null>(null);
  isLoadingTaskDetail = signal<boolean>(false);
  isTaskDetailModalOpen = signal<boolean>(false);

  // Computed phân quyền hiển thị Task
  tasksHienThi = computed(() => {
    const allTasks = this.danhSachTask();
    if (this.isProjectManager) {
      return allTasks;
    }
    // Đối với nhân viên (Member): Chỉ xem task được giao cho mình
    const user = this.xacThucStore.currentUser();
    const currentEmpId = user?.nhanVienId || user?.taiKhoanId;
    return allTasks.filter(t => t.nguoiNhanViecId === currentEmpId || t.nguoiGiaoViecId === currentEmpId);
  });

  // Computed thống kê tiến độ
  thongKeTask = computed(() => {
    const tasks = this.tasksHienThi();
    const tong = tasks.length;
    const hoanThanh = tasks.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length;
    const dangLam = tasks.filter(t => t.trangThaiViec === 'DangLam').length;
    const choDuyet = tasks.filter(t => t.trangThaiViec === 'DanhGia').length;
    const canLam = tasks.filter(t => t.trangThaiViec === 'ChuaNhan').length;
    const phanTram = tong > 0 ? Math.round((hoanThanh / tong) * 100) : 0;

    return { tong, hoanThanh, dangLam, choDuyet, canLam, phanTram };
  });

  // Thông báo timeline
  thongBaoList = signal<ThongBaoChungDto[]>([]);
  isLoadingThongBao = signal<boolean>(false);
  hasLoadedThongBao = signal<boolean>(false);
  isSubmittingThongBao = signal<boolean>(false);

  // Modal Thêm Thành Viên
  isAddMemberModalOpen = signal<boolean>(false);
  availableEmployees = signal<NhanVienCoTheThem[]>([]);
  isLoadingAvailableEmployees = signal<boolean>(false);
  searchKeyword = signal<string>('');
  
  addMemberForm = new FormGroup({
    nhanVienIds: new FormControl<string[]>([], [Validators.required, Validators.minLength(1)]),
    vaiTroDuAn: new FormControl<number>(0, [Validators.required]) // 0: Member, 1: PM, 2: TeamLead, 3: QA, 4: BA
  });

  isSubmittingMember = signal<boolean>(false);

  // Modal Chỉnh Sửa Dự Án
  isEditModalOpen = signal<boolean>(false);

  /// <summary>
  /// Kiểm tra hạn dự án, mặc định cảnh báo trước 1 ngày (hoặc đã quá hạn)
  /// </summary>
  kiemTraHanDuAn(duAn: any): { loai: 'qua_han' | 'sap_het_han' | 'binh_thuong'; moTa: string } {
    if (!duAn?.ngayKetThucDuKien || duAn.trangThaiDuAn === 4 || duAn.trangThaiDuAn === 5) {
      return { loai: 'binh_thuong', moTa: '' };
    }

    const now = new Date();
    const hanChot = new Date(duAn.ngayKetThucDuKien);
    const diffTime = hanChot.getTime() - now.getTime();
    const diffDays = diffTime / (1000 * 3600 * 24);

    if (diffTime < 0) {
      return { loai: 'qua_han', moTa: 'Dự án đã quá hạn chót' };
    } else if (diffDays <= 1) { // Mặc định báo trước 1 ngày (24 giờ)
      const diffHours = Math.max(1, Math.round(diffTime / (1000 * 3600)));
      return { loai: 'sap_het_han', moTa: `Dự án sắp hết hạn (còn ~${diffHours}h)` };
    }

    return { loai: 'binh_thuong', moTa: '' };
  }
  isSubmittingEdit = signal<boolean>(false);

  editDuAnForm = new FormGroup({
    tenDuAn: new FormControl('', Validators.required),
    moTa: new FormControl(''),
    ngayBatDau: new FormControl('', Validators.required),
    ngayKetThucDuKien: new FormControl(''),
    ngayKetThucThucTe: new FormControl(''),
    trangThaiDuAn: new FormControl<number>(1, Validators.required),
    loaiDuAn: new FormControl<number>(0), // 0: Private, 1: Public
    phongBanChuTriId: new FormControl<string | null>(null)
  });
  
  // Pagination
  currentPage = signal<number>(1);
  pageSize = signal<number>(20);
  totalEmployees = signal<number>(0);
  
  private searchSubject = new Subject<string>();

  Math = Math;

  constructor() {
    this.searchSubject.pipe(
      takeUntilDestroyed(),
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(keyword => {
        this.isLoadingAvailableEmployees.set(true);
        this.currentPage.set(1);
        this.searchKeyword.set(keyword);
        return this.duAnService.layDanhSachNhanVienCoTheThem(this.duAnId()!, keyword, 1, this.pageSize());
      })
    ).subscribe({
      next: (res) => {
        this.availableEmployees.set(res.danhSach);
        this.totalEmployees.set(res.tongSoDong);
        this.isLoadingAvailableEmployees.set(false);
      },
      error: (err) => {
        console.error(err);
        this.isLoadingAvailableEmployees.set(false);
        this.thongBaoService.error('Lỗi', 'Không thể tải danh sách nhân viên.');
      }
    });
  }

  ngOnInit(): void {
    this.phongBanService.layDanhMuc().subscribe({ next: ds => this.danhSachPhongBan.set(ds || []), error: () => {} });
    this.nhanVienService.layDanhSachNhanVienDeNhanTin().subscribe({ next: ds => this.danhSachNhanVienPm.set(ds || []), error: () => {} });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.duAnId.set(id);
        this.activeTab.set('giai-doan');
        this.hasLoadedThongBao.set(false);
        this.thongBaoList.set([]);
        this.danhSachTask.set([]);
        this.loadDuAn(id);
      } else {
        this.thongBaoService.error('Lỗi', 'Không tìm thấy ID dự án.');
        this.router.navigate(['/du-an']);
      }
    });
  }

  loadDuAn(id: string) {
    this.isLoading.set(true);
    this.duAnService.layChiTietDuAn(id).subscribe({
      next: (res) => {
        this.duAn.set(res);
        this.isLoading.set(false);
        this.loadDanhSachTask();
        // Nạp danh sách thành viên thật để hiển thị tab Thành viên và dropdown Người thực hiện.
        this.duAnService.layDanhSachThanhVien(id).subscribe({
          next: tv => this.duAn.update(cur => cur ? { ...cur, danhSachThanhVien: Array.isArray(tv) ? tv : [] } : cur),
          error: () => {}
        });
      },
      error: (err) => {
        console.error(err);
        if (err.status === 404) {
          this.thongBaoService.error('Không tìm thấy', 'Dự án không tồn tại hoặc đã bị xóa.');
        } else if (err.status === 403) {
          this.thongBaoService.error('Từ chối truy cập', 'Bạn không có quyền xem thông tin dự án này.');
        } else {
          this.thongBaoService.error('Lỗi', 'Không thể tải chi tiết dự án.');
        }
        this.isLoading.set(false);
        this.router.navigate(['/du-an']);
      }
    });
  }

  loadDanhSachTask() {
    const id = this.duAnId();
    if (!id) return;
    this.isLoadingTask.set(true);
    // Dùng API danh sách theo dự án (chỉ yêu cầu DU_AN.Xem) để cả Member và Viewer không bị 403.
    this.giaoViecService
      .layDanhSachDuAn(id, 1, 200)
      .subscribe({
        next: (res: any) => {
          const ds = Array.isArray(res) ? res : (res?.danhSach || res?.items || []);
          this.danhSachTask.set(ds);
          this.isLoadingTask.set(false);
        },
        error: (err) => {
          console.error('Lỗi tải danh sách task:', err);
          this.isLoadingTask.set(false);
        }
      });
  }

  xemChiTietTask(task: CongViecDto) {
    this.selectedTaskDetail.set(task);
    this.isTaskDetailModalOpen.set(true);
    this.isLoadingTaskDetail.set(true);

    // On-Demand Lazy Load: Gọi API mới /api/cong-viec/{id} (fallback sang API cũ nếu cần)
    this.congViecService
      .layChiTiet(task.id)
      .pipe(catchError(() => this.giaoViecService.layChiTietTask(task.id) as any))
      .subscribe({
        next: (detail: any) => {
          this.selectedTaskDetail.set(detail);
          this.isLoadingTaskDetail.set(false);
        },
        error: (err) => {
          console.error('Lỗi khi tải chi tiết task:', err);
          this.isLoadingTaskDetail.set(false);
        }
      });
  }

  dongModalChiTietTask() {
    this.isTaskDetailModalOpen.set(false);
    this.selectedTaskDetail.set(null);
  }

  switchTab(tab: 'tong-quan' | 'giai-doan' | 'thanh-vien' | 'thong-bao') {
    this.activeTab.set(tab);
    
    // Lazy load thông báo timeline
    if (tab === 'thong-bao' && this.moThongBao && !this.hasLoadedThongBao()) {
      this.loadThongBao();
    }
  }

  loadThongBao() {
    const id = this.duAnId();
    if (!id) return;

    this.isLoadingThongBao.set(true);
    this.quanLyThongBaoService.layDanhSachTheoBoLoc(id).subscribe({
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
    const id = this.duAnId();
    if (!id) return;

    this.isSubmittingThongBao.set(true);
    this.quanLyThongBaoService.guiThongBao({
      tieuDe: event.tieuDe,
      noiDung: event.noiDung,
      loaiDoiTuong: LoaiDoiTuongNhan.DuAn,
      doiTuongIds: [id]
    }).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Đã gửi thông báo cho tất cả thành viên.');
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

  get isProjectManager(): boolean {
    const projectRole = (this.duAn()?.currentUserRole || '').toLowerCase();
    
    // PM, ProjectManager, TeamLead trong dự án
    if (projectRole === 'pm' || projectRole === 'projectmanager' || projectRole === 'teamlead') {
      return true;
    }

    // Chỉ Quản trị viên tối cao (Admin) hoặc Giám đốc (Director) mới có quyền duyệt toàn bộ dự án
    const user = this.xacThucStore.currentUser();
    const systemRole = (user?.vaiTro || '').toLowerCase();
    const isSystemAdmin = systemRole === 'admin' || 
                          systemRole === 'quản trị viên' || 
                          systemRole === 'quantrivien' ||
                          systemRole.includes('admin') ||
                          systemRole === 'director' ||
                          systemRole === 'giám đốc' ||
                          systemRole.includes('director');

    return isSystemAdmin;
  }

  /// <summary>Kiểm tra chế độ Viewer theo quyenThaoTac.laViewer từ Backend.</summary>
  get isViewer(): boolean {
    if (this.duAn()?.quyenThaoTac?.laViewer !== undefined) {
      return this.duAn()!.quyenThaoTac!.laViewer === true;
    }
    const projectRole = (this.duAn()?.currentUserRole || '').toLowerCase();
    return projectRole === 'viewer';
  }

  /// <summary>Quyền chỉnh sửa dự án theo quyenThaoTac từ GET /api/du-an/{id}.</summary>
  get coQuyenSuaDuAn(): boolean {
    if (this.isViewer) return false;
    if (this.duAn()?.quyenThaoTac?.suaDuAn !== undefined) return this.duAn()!.quyenThaoTac!.suaDuAn === true;
    return this.isProjectManager;
  }

  /// <summary>Quyền xóa dự án theo quyenThaoTac từ GET /api/du-an/{id}.</summary>
  get coQuyenXoaDuAn(): boolean {
    if (this.isViewer) return false;
    if (this.duAn()?.quyenThaoTac?.xoaDuAn !== undefined) return this.duAn()!.quyenThaoTac!.xoaDuAn === true;
    return this.isProjectManager;
  }

  /// <summary>Quyền quản lý thành viên theo quyenThaoTac từ GET /api/du-an/{id}.</summary>
  get coQuyenQuanLyThanhVien(): boolean {
    if (this.isViewer) return false;
    if (this.duAn()?.quyenThaoTac?.quanLyThanhVien !== undefined) return this.duAn()!.quyenThaoTac!.quanLyThanhVien === true;
    return this.isProjectManager;
  }

  /// <summary>Bật/tắt chọn PM trong form chỉnh sửa dự án.</summary>
  chuyenChonPmSua(nhanVienId: string): void {
    this.pmIdsSua.update(ds =>
      ds.includes(nhanVienId) ? ds.filter(id => id !== nhanVienId) : [...ds, nhanVienId]
    );
  }

  get isProjectMember(): boolean {
    if (this.isViewer) return false;
    const projectRole = (this.duAn()?.currentUserRole || '').toLowerCase();
    return projectRole !== 'viewer' && projectRole !== '';
  }

  openAddMemberModal() {
    this.isAddMemberModalOpen.set(true);
    this.addMemberForm.reset({
      nhanVienIds: [],
      vaiTroDuAn: 0
    });
    this.searchKeyword.set('');
    this.currentPage.set(1);
    this.isLoadingAvailableEmployees.set(true);
    this.duAnService.layDanhSachNhanVienCoTheThem(this.duAnId()!, '', 1, this.pageSize()).subscribe({
      next: res => { this.availableEmployees.set(res.danhSach); this.totalEmployees.set(res.tongSoDong); this.isLoadingAvailableEmployees.set(false); },
      error: err => { this.isLoadingAvailableEmployees.set(false); this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể tải nhân viên.'); }
    });
  }

  openEditModal() {
    const da = this.duAn();
    if (!da) return;

    const pmHienTai = da.pmIds && da.pmIds.length > 0
      ? [...da.pmIds]
      : (da.danhSachThanhVien || [])
          .filter(tv => this.getVaiTroValue(tv.vaiTro ?? tv.vaiTroDuAn) === 1)
          .map(tv => tv.nhanVienId);
    this.pmIdsSua.set(pmHienTai);
    this.tuKhoaChonPm.set('');

    this.editDuAnForm.patchValue({
      tenDuAn: da.tenDuAn,
      moTa: da.moTa || '',
      ngayBatDau: da.ngayBatDau ? new Date(da.ngayBatDau).toISOString().split('T')[0] : '',
      ngayKetThucDuKien: da.ngayKetThucDuKien ? new Date(da.ngayKetThucDuKien).toISOString().split('T')[0] : '',
      ngayKetThucThucTe: da.ngayKetThucThucTe ? new Date(da.ngayKetThucThucTe).toISOString().split('T')[0] : '',
      trangThaiDuAn: da.trangThaiDuAn,
      loaiDuAn: da.loaiDuAn ?? 0,
      phongBanChuTriId: da.phongBanChuTriId ?? null
    });
    this.isEditModalOpen.set(true);
  }

  closeEditModal() {
    this.isEditModalOpen.set(false);
  }

  submitEditProject() {
    if (this.editDuAnForm.invalid) {
      this.editDuAnForm.markAllAsTouched();
      return;
    }

    const id = this.duAnId();
    if (!id) return;

    this.isSubmittingEdit.set(true);
    const formVal = this.editDuAnForm.value;

    const req = {
      tenDuAn: formVal.tenDuAn!,
      moTa: formVal.moTa || '',
      ngayBatDau: formVal.ngayBatDau!,
      ngayKetThucDuKien: formVal.ngayKetThucDuKien || undefined,
      ngayKetThucThucTe: formVal.ngayKetThucThucTe || undefined,
      trangThaiDuAn: Number(formVal.trangThaiDuAn),
      loaiDuAn: Number(formVal.loaiDuAn ?? 0),
      phongBanChuTriId: formVal.phongBanChuTriId || null,
      pmIds: this.pmIdsSua()
    };

    this.duAnService.capNhatDuAn(id, req, this.duAn()?.phienBan).subscribe({
      next: (res) => {
        this.thongBaoService.success('Thành công', 'Đã cập nhật thông tin dự án!');
        this.duAn.set(res);
        this.isSubmittingEdit.set(false);
        this.closeEditModal();
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể cập nhật dự án.');
        this.isSubmittingEdit.set(false);
      }
    });
  }

  closeAddMemberModal() {
    this.isAddMemberModalOpen.set(false);
    this.searchKeyword.set('');
    this.availableEmployees.set([]);
  }

  onSearchInput(keyword: string) {
    this.searchSubject.next(keyword);
  }

  onScroll(event: Event) {
    const target = event.target as HTMLElement;
    if (target.scrollHeight - target.scrollTop <= target.clientHeight + 10) {
      this.loadMoreEmployees();
    }
  }

  loadMoreEmployees() {
    if (this.isLoadingAvailableEmployees() || this.availableEmployees().length >= this.totalEmployees()) {
      return;
    }
    
    this.isLoadingAvailableEmployees.set(true);
    const nextPage = this.currentPage() + 1;
    this.currentPage.set(nextPage);
    
    this.duAnService.layDanhSachNhanVienCoTheThem(this.duAnId()!, this.searchKeyword(), nextPage, this.pageSize())
      .subscribe({
        next: (res) => {
          this.availableEmployees.update(prev => [...prev, ...res.danhSach]);
          this.isLoadingAvailableEmployees.set(false);
        },
        error: (err) => {
          console.error(err);
          this.isLoadingAvailableEmployees.set(false);
        }
      });
  }

  toggleEmployeeSelection(id: string, checked: boolean) {
    const currentIds = this.addMemberForm.get('nhanVienIds')?.value || [];
    let newIds = [...currentIds];
    if (checked) {
      if (!newIds.includes(id)) newIds.push(id);
    } else {
      newIds = newIds.filter(x => x !== id);
    }
    this.addMemberForm.patchValue({ nhanVienIds: newIds });
    this.addMemberForm.get('nhanVienIds')?.markAsTouched();
  }

  submitAddMember() {
    if (this.addMemberForm.invalid) {
      this.thongBaoService.warning('Chưa đầy đủ', 'Vui lòng chọn ít nhất 1 nhân viên.');
      return;
    }

    const id = this.duAnId();
    if (!id) return;

    this.isSubmittingMember.set(true);
    this.duAnService.themThanhVien(id, {
      nhanVienIds: this.addMemberForm.value.nhanVienIds!,
      vaiTroDuAn: this.addMemberForm.value.vaiTroDuAn!
    }).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Đã thêm thành viên vào dự án.');
        this.isSubmittingMember.set(false);
        this.closeAddMemberModal();
        this.loadDuAn(id); // Reload project details to get updated members
      },
      error: (err) => {
        console.error(err);
        const errorMsg = err.error?.message || err.error?.title || 'Đã xảy ra lỗi khi thêm thành viên.';
        this.thongBaoService.error('Lỗi', errorMsg);
        this.isSubmittingMember.set(false);
      }
    });
  }

  xoaThanhVien(nhanVienId: string, tenNhanVien: string) {
    if (!confirm(`Bạn có chắc chắn muốn gỡ nhân viên ${tenNhanVien} khỏi dự án này?`)) {
      return;
    }

    const id = this.duAnId();
    if (!id) return;

    this.duAnService.xoaThanhVien(id, nhanVienId).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Đã gỡ thành viên khỏi dự án.');
        this.loadDuAn(id); // Reload members
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể gỡ thành viên.');
      }
    });
  }

  xoaDuAn() {
    const duAn = this.duAn();
    const id = this.duAnId();
    if (!duAn || !id) return;

    if (!confirm(`Bạn có chắc chắn muốn xóa dự án "${duAn.tenDuAn}" không? Hành động này sẽ xóa toàn bộ phân công công việc và dữ liệu liên quan.`)) {
      return;
    }

    this.duAnService.xoaDuAn(id).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', `Đã xóa dự án "${duAn.tenDuAn}" thành công.`);
        this.router.navigate(['/du-an']);
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể xóa dự án này.');
      }
    });
  }

  doiVaiTro(tv: ThanhVienDuAn, event: Event) {
    const target = event.target as HTMLSelectElement;
    const newRole = Number(target.value);
    this.doiVaiTroDirect(tv, newRole);
  }

  doiVaiTroDirect(tv: ThanhVienDuAn, newRole: number) {
    const id = this.duAnId();
    if (!id || !tv.nhanVienId) return;

    const roleNumber = Number(newRole);
    const ten = tv.hoTen || tv.tenNhanVien || 'thành viên';

    this.duAnService.capNhatVaiTroThanhVien(id, tv.nhanVienId, roleNumber).subscribe({
      next: () => {
        tv.vaiTro = roleNumber;
        tv.vaiTroDuAn = roleNumber;
        this.thongBaoService.success('Thành công', `Đã đổi vai trò cho ${ten} thành ${this.getVaiTroLabel(roleNumber)}.`);
        this.loadDuAn(id);
      },
      error: (err) => {
        console.error(err);
        this.thongBaoService.error('Lỗi', err.error?.message || 'Không thể thay đổi vai trò.');
        this.loadDuAn(id);
      }
    });
  }

  getVaiTroValue(vaiTro: any): number {
    if (vaiTro === undefined || vaiTro === null || vaiTro === '') return 0;
    if (typeof vaiTro === 'number') return vaiTro;
    const str = String(vaiTro).toLowerCase().trim();
    if (str === 'pm' || str === 'projectmanager' || str === '1') return 1;
    if (str === 'teamlead' || str === '2') return 2;
    if (str === 'qa' || str === 'tester' || str === '3') return 3;
    if (str === 'ba' || str === '4') return 4;
    return 0;
  }

  getVaiTroLabel(vaiTro: any): string {
    const val = this.getVaiTroValue(vaiTro);
    switch (val) {
      case 1: return 'Project Manager (PM)';
      case 2: return 'Team Lead';
      case 3: return 'QA / Tester';
      case 4: return 'BA';
      default: return 'Member';
    }
  }
}
