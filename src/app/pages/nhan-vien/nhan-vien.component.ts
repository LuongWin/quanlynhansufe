import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, Observable, of } from 'rxjs';
import { XacThucService } from '../../core/services/xac-thuc.service';
import { ChucVuService, ChucVu } from '../../core/services/chuc-vu.service';
import { PhongBanService, DanhMucPhongBan } from '../../core/services/phong-ban.service';
import { VaiTroService, VaiTro } from '../../core/services/vai-tro.service';
import { NhanVienService, NhanVienDto } from '../../core/services/nhan-vien.service';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { XacThucStore } from '../../store/xac-thuc.store';
import { environment } from '../../../environments/environment';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { TableToolbarComponent } from '../../shared/components/table-toolbar/table-toolbar.component';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { TableSkeletonComponent } from '../../shared/components/table-skeleton/table-skeleton.component';
import { ImportExcelModalComponent, KetQuaNhapExcelDto } from '../../shared/components/import-excel-modal/import-excel-modal.component';

@Component({
  selector: 'app-nhan-vien',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, PageHeaderComponent, TableToolbarComponent, BreadcrumbComponent, EmptyStateComponent, ErrorStateComponent, TableSkeletonComponent, ImportExcelModalComponent],
  templateUrl: './nhan-vien.component.html',
  styleUrl: './nhan-vien.component.css'
})
export class NhanVienComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(XacThucService);
  private chucVuService = inject(ChucVuService);
  private phongBanService = inject(PhongBanService);
  private vaiTroService = inject(VaiTroService);
  private nhanVienService = inject(NhanVienService);
  public authStore = inject(XacThucStore);
  private router = inject(Router);

  danhSachNhanVien = signal<NhanVienDto[]>([]);
  kieuSapXep = signal<'mac-dinh' | 'stt-giam' | 'stt-tang' | 'ten-az' | 'ten-za'>('mac-dinh');

  danhSachNhanVienHienThi = computed(() => {
    const list = [...this.danhSachNhanVien()];
    const sortType = this.kieuSapXep();

    if (sortType === 'mac-dinh') {
      return list;
    }

    return list.sort((a, b) => {
      if (sortType === 'stt-giam') {
        const numA = this.parseMaNhanVienNumber(a.maNhanVien);
        const numB = this.parseMaNhanVienNumber(b.maNhanVien);
        if (numA !== numB) return numB - numA;
        return (b.maNhanVien || '').localeCompare(a.maNhanVien || '');
      }
      if (sortType === 'stt-tang') {
        const numA = this.parseMaNhanVienNumber(a.maNhanVien);
        const numB = this.parseMaNhanVienNumber(b.maNhanVien);
        if (numA !== numB) return numA - numB;
        return (a.maNhanVien || '').localeCompare(b.maNhanVien || '');
      }
      if (sortType === 'ten-az') {
        const tenA = this.getTenChinh(a.hoTen);
        const tenB = this.getTenChinh(b.hoTen);
        const comp = tenA.localeCompare(tenB, 'vi', { sensitivity: 'base' });
        if (comp !== 0) return comp;
        return (a.hoTen || '').localeCompare(b.hoTen || '', 'vi', { sensitivity: 'base' });
      }
      if (sortType === 'ten-za') {
        const tenA = this.getTenChinh(a.hoTen);
        const tenB = this.getTenChinh(b.hoTen);
        const comp = tenB.localeCompare(tenA, 'vi', { sensitivity: 'base' });
        if (comp !== 0) return comp;
        return (b.hoTen || '').localeCompare(a.hoTen || '', 'vi', { sensitivity: 'base' });
      }
      return 0;
    });
  });

  private parseMaNhanVienNumber(maNV: string | undefined): number {
    if (!maNV) return 0;
    const match = maNV.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  private getTenChinh(hoTen: string | undefined): string {
    if (!hoTen) return '';
    const words = hoTen.trim().split(/\s+/);
    return words[words.length - 1] || '';
  }

  sapXepTheoStt() {
    if (this.kieuSapXep() === 'stt-giam') {
      this.kieuSapXep.set('stt-tang');
    } else {
      this.kieuSapXep.set('stt-giam');
    }
  }

  sapXepTheoTen() {
    if (this.kieuSapXep() === 'ten-az') {
      this.kieuSapXep.set('ten-za');
    } else {
      this.kieuSapXep.set('ten-az');
    }
  }

  datLaiSapXep() {
    this.kieuSapXep.set('mac-dinh');
  }

  trangHienTai = signal<number>(1);
  soDongTrenTrang = signal<number>(10);
  tongSoDong = signal<number>(0);
  tongSoTrang = signal<number>(0);
  tuKhoaTimKiem = signal<string>('');
  boLocPhongBanId = signal<string | null>(null);
  boLocChucVuId = signal<string | null>(null);
  theDangChon = signal<'tat-ca' | 'hoat-dong' | 'da-khoa' | 'quan-tri-vien'>('tat-ca');
  boLocTrangThai = signal<boolean | null>(null);
  boLocQuanTriVien = signal<boolean | null>(null);

  tongToanBo = signal<number>(0);
  soLuongHoatDong = signal<number>(0);
  soLuongDaKhoa = signal<number>(0);
  soLuongQuanTriVien = signal<number>(0);

  tongTaiKhoan = computed(() => this.tongToanBo() || this.tongSoDong());
  dangHoatDong = computed(() => this.soLuongHoatDong());
  daKhoa = computed(() => this.soLuongDaKhoa());
  quanTriVien = computed(() => this.soLuongQuanTriVien());

  danhSachTrangHienThi = computed(() => {
    const current = this.trangHienTai();
    const total = this.tongSoTrang();
    const pages: number[] = [];

    if (total <= 5) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      let start = Math.max(1, current - 2);
      let end = Math.min(total, current + 2);

      if (current <= 3) {
        start = 1;
        end = 5;
      } else if (current >= total - 2) {
        start = total - 4;
        end = total;
      }

      for (let i = start; i <= end; i++) pages.push(i);
    }

    return pages;
  });

  isLoading = signal<boolean>(false);
  showSkeleton = signal<boolean>(false);
  hasError = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  hidePassword = signal<boolean>(true);

  breadcrumbs = [
    { label: 'Tổng quan', url: '/tong-quan' },
    { label: 'Nhân viên' }
  ];

  isDrawerOpen = signal<boolean>(false);
  isDeleteModalOpen = signal<boolean>(false);
  isViewModalOpen = signal<boolean>(false);
  openMenuId = signal<string | null>(null); // Track which menu is open
  selectedAccount = signal<NhanVienDto | null>(null); // Selected account for edit/delete
  editMode = signal<boolean>(false); // Is editing or creating

  uploadedAvatarUrl = signal<string | null>(null); // Temporary state for avatar upload
  isUploadingAvatar = signal<boolean>(false);

  serverUrl = environment.apiUrl.replace('/api', ''); // Get base URL (http://localhost:5214)

  danhSachChucVu = signal<ChucVu[]>([]);
  danhSachPhongBan = signal<DanhMucPhongBan[]>([]);
  readonly quyen = inject(PhanQuyenStore);
  soLuongTheoPhongBan = signal(new Map<string, number>());
  danhSachVaiTro = signal<VaiTro[]>([]);
  danhSachQuanLyPhongBan = signal<NhanVienDto[]>([]);  // Managers for selected department
  selectedPhongBanId = signal<string | null>(null);  // Currently selected department

  vaiTro = computed(() => this.authStore.currentUser()?.vaiTro);
  currentUserId = computed(() => this.authStore.currentUser()?.nhanVienId || this.authStore.currentUser()?.taiKhoanId);

  isAdmin = computed(() => {
    const role = this.vaiTro()?.toLowerCase() || '';
    return role.includes('admin') || role.includes('quản trị') || role.includes('director') || role.includes('giám đốc');
  });

  isManager = computed(() => {
    const role = this.vaiTro()?.toLowerCase() || '';
    return role.includes('manager') || role.includes('quản lý') || role.includes('trưởng phòng');
  });

  isHR = computed(() => {
    const role = this.vaiTro()?.toLowerCase() || '';
    return role.includes('hr') || role.includes('nhân sự');
  });

  isUser = computed(() => !this.isAdmin() && !this.isManager() && !this.isHR());

  // Tên phòng ban của Trưởng phòng
  tenPhongBanCuaManager = computed(() => {
    const pbId = this.authStore.currentUser()?.phongBanId;
    if (!pbId) return this.authStore.currentUser()?.tenPhongBan || 'Phòng ban của bạn';
    const pb = this.danhSachPhongBan().find(p => p.id === pbId);
    return pb ? pb.tenPhongBan : (this.authStore.currentUser()?.tenPhongBan || 'Phòng ban của bạn');
  });

  // Danh sách chức vụ khả dụng (Trưởng phòng chỉ được chọn chức vụ cấp dưới)
  danhSachChucVuKhaDung = computed(() => {
    const all = this.danhSachChucVu();
    if (this.isAdmin()) return all;
    if (this.isManager()) {
      const restrictedKeywords = ['giám đốc', 'director', 'admin', 'quản trị', 'trưởng phòng', 'phó phòng', 'quản lý', 'manager', 'chủ tịch'];
      return all.filter(cv => {
        const ten = (cv.tenChucVu || '').toLowerCase();
        const tenVT = (cv.tenVaiTro || '').toLowerCase();
        const isRestricted = restrictedKeywords.some(kw => ten.includes(kw)) || 
                             tenVT.includes('admin') || 
                             tenVT.includes('director') || 
                             tenVT.includes('manager') || 
                             tenVT.includes('quản lý') || 
                             tenVT.includes('giám đốc');
        return !isRestricted;
      });
    }
    return all;
  });

  // Computed signal to check if manager can manage this employee
  // Department managers can only manage employees in their department
  isTruongPhongCurrentUser = computed(() => this.authStore.currentUser()?.phongBanId ? true : false);
  
  canManageEmployee = computed(() => {
    if (this.isAdmin()) return true; // Admin can manage all employees
    
    if (this.isManager()) {
      const selected = this.selectedAccount();
      if (!selected) return false;
      
      const myDepartment = this.authStore.currentUser()?.phongBanId;
      return myDepartment ? selected.phongBanId === myDepartment : false; // Manager can only manage in their dept
    }
    
    return false;
  });

  coQuyenCapTaiKhoan(): boolean {
    // Manager can now create/edit accounts in their department
    return this.isAdmin() || this.isManager();
  }

  coQuyenResetMatKhau(): boolean {
    // Admin and HR can reset password
    return this.isAdmin() || this.isHR();
  }

  coQuyenSuaHoSo(nv: NhanVienDto): boolean {
    if (this.isAdmin() || this.isManager()) {
      return true;
    }
    const myId = this.currentUserId();
    const currentUserHoTen = this.authStore.currentUser()?.hoTen;
    return !!myId && (nv.id === myId || nv.taiKhoanId === myId || (!!currentUserHoTen && nv.hoTen === currentUserHoTen));
  }

  onPhongBanChange() {
    const phongBanId = this.registerForm.get('phongBanId')?.value;

    // Clear manager selection when department changes (deprecated as manager is derived from chucVu)

    if (!phongBanId) {
      this.danhSachQuanLyPhongBan.set([]);
      return;
    }

    // Manager list code was removed as we use LaTruongPhong checkbox now
  }

  registerForm = this.fb.group({
    tenDangNhap: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    matKhau: ['', [Validators.required, Validators.minLength(6)]],
    hoTen: ['', [Validators.required, Validators.minLength(2)]],
    ngaySinh: ['', [Validators.required]],
    gioiTinh: ['Nam', [Validators.required]],
    soDienThoai: [''],
    diaChi: [''],
    queQuan: [''],
    trinhDoHocVan: [''],
    cccd: ['', [Validators.pattern(/^\d{9,12}$/)]],
    danToc: [''],
    phongBanId: [''],
    chucVuId: [''],
    anhDaiDien: ['']
  });

  ngOnInit(): void {
    // Check if user is authenticated first
    const currentUser = this.authStore.currentUser();
    if (!currentUser?.taiKhoanId) {
      this.router.navigate(['/dang-nhap']);
      return;
    }

    if (this.isUser()) {
      this.tuKhoaTimKiem.set(currentUser.hoTen || '');
    }

    this.loadDanhSachNhanVien();

    this.chucVuService.layDanhSachChucVu(1, 100).subscribe({
      next: (res) => {
        this.danhSachChucVu.set(res.danhSach);
      },
      error: (err) => {
        console.error('Error loading chuc vu:', err);
        this.errorMessage.set('Không thể tải danh sách chức vụ');
      }
    });

    this.phongBanService.layDanhMuc().subscribe({
      next: (res) => {
        this.danhSachPhongBan.set(res);
        this.soLuongTheoPhongBan.set(new Map());
        if (!this.isUser() && res.length) {
          this.phongBanService.laySoLuongTheoPhongBan(res.length).subscribe({
            next: soLuong => this.soLuongTheoPhongBan.set(soLuong),
            error: () => this.soLuongTheoPhongBan.set(new Map())
          });
        }
      },
      error: (err) => {
        console.error('Error loading phong ban:', err);
        this.errorMessage.set('Không thể tải danh sách phòng ban');
      }
    });

    this.vaiTroService.layDanhSachVaiTro().subscribe({
      next: (res) => {
        if (this.isManager()) {
          this.danhSachVaiTro.set(res.filter(r => r.tenVaiTro === 'User' || r.tenVaiTro === 'Nhân viên'));
        } else {
          this.danhSachVaiTro.set(res);
        }
      },
      error: (err) => {
        console.error('Error loading vai tro:', err);
        this.errorMessage.set('Không thể tải danh sách vai trò');
      }
    });

    // Watch for phongBanId changes to load managers
    this.registerForm.get('phongBanId')?.valueChanges.subscribe(() => {
      this.onPhongBanChange();
    });
  }

  loadDanhSachNhanVien() {
    this.isLoading.set(true);
    this.showSkeleton.set(false);
    this.hasError.set(false);

    const skeletonTimer = setTimeout(() => {
      if (this.isLoading()) {
        this.showSkeleton.set(true);
      }
    }, 300);

    if (this.isUser()) {
      const myNhanVienId = this.authStore.currentUser()?.nhanVienId;
      if (myNhanVienId) {
        this.nhanVienService.layChiTietNhanVien(myNhanVienId).subscribe({
          next: (nv) => {
            clearTimeout(skeletonTimer);
            if (nv) {
              this.danhSachNhanVien.set([nv]);
              this.tongSoDong.set(1);
            } else {
              this.danhSachNhanVien.set([]);
              this.tongSoDong.set(0);
            }
            this.tongSoTrang.set(1);
            this.isLoading.set(false);
            this.showSkeleton.set(false);
          },
          error: (err) => {
            clearTimeout(skeletonTimer);
            console.error(err);
            this.hasError.set(true);
            this.isLoading.set(false);
            this.showSkeleton.set(false);
          }
        });
      } else {
        clearTimeout(skeletonTimer);
        const currentUser = this.authStore.currentUser();
        if (currentUser) {
           this.danhSachNhanVien.set([{
             id: currentUser.taiKhoanId || '',
             taiKhoanId: currentUser.taiKhoanId || '',
             maNhanVien: 'TEMP',
             hoTen: currentUser.hoTen || '',
             email: '',
             trangThai: true,
             vaiTros: [currentUser.vaiTro || 'User'],
             ngayTao: new Date().toISOString()
           }]);
           this.tongSoDong.set(1);
        } else {
           this.danhSachNhanVien.set([]);
           this.tongSoDong.set(0);
        }
        this.tongSoTrang.set(1);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      }
      return;
    }

    this.nhanVienService.layDanhSachNhanVien(
      this.trangHienTai(),
      this.soDongTrenTrang(),
      this.tuKhoaTimKiem(),
      this.boLocPhongBanId() || undefined,
      this.boLocChucVuId() || undefined,
      this.boLocTrangThai() !== null ? this.boLocTrangThai()! : undefined,
      this.boLocQuanTriVien() !== null ? this.boLocQuanTriVien()! : undefined
    ).subscribe({
      next: (res) => {
        clearTimeout(skeletonTimer);
        this.danhSachNhanVien.set(res.danhSach);
        this.tongSoDong.set(res.tongSoDong);
        this.tongToanBo.set(res.tongToanBo ?? res.tongSoDong);
        this.tongSoTrang.set(res.tongSoTrang);
        this.soLuongHoatDong.set(res.soLuongHoatDong ?? res.danhSach.filter(nv => nv.trangThai).length);
        this.soLuongDaKhoa.set(res.soLuongDaKhoa ?? res.danhSach.filter(nv => !nv.trangThai).length);
        this.soLuongQuanTriVien.set(res.soLuongQuanTriVien ?? res.danhSach.filter(nv => nv.vaiTros && nv.vaiTros.some(v => v.toLowerCase().includes('admin') || v.toLowerCase().includes('quản trị') || v.toLowerCase().includes('giám đốc'))).length);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      },
      error: (err) => {
        clearTimeout(skeletonTimer);
        console.error(err);
        this.hasError.set(true);
        this.isLoading.set(false);
        this.showSkeleton.set(false);
      }
    });
  }

  chonTheThongKe(loai: 'tat-ca' | 'hoat-dong' | 'da-khoa' | 'quan-tri-vien') {
    this.theDangChon.set(loai);
    this.trangHienTai.set(1);

    if (loai === 'tat-ca') {
      this.boLocTrangThai.set(null);
      this.boLocQuanTriVien.set(null);
    } else if (loai === 'hoat-dong') {
      this.boLocTrangThai.set(true);
      this.boLocQuanTriVien.set(null);
    } else if (loai === 'da-khoa') {
      this.boLocTrangThai.set(false);
      this.boLocQuanTriVien.set(null);
    } else if (loai === 'quan-tri-vien') {
      this.boLocTrangThai.set(null);
      this.boLocQuanTriVien.set(true);
    }

    this.loadDanhSachNhanVien();
  }

  chonNhanhPhongBan(phongBanId: string | null) {
    this.boLocPhongBanId.set(phongBanId);
    this.trangHienTai.set(1);
    this.loadDanhSachNhanVien();
  }

  chuyenTrang(trang: number) {
    if (trang >= 1 && trang <= this.tongSoTrang() && trang !== this.trangHienTai()) {
      this.trangHienTai.set(trang);
      this.loadDanhSachNhanVien();
    }
  }

  doiSoDongTrenTrang(event: any) {
    const value = Number(event.target.value);
    this.soDongTrenTrang.set(value);
    this.trangHienTai.set(1);
    this.loadDanhSachNhanVien();
  }

  onSearch(event: any) {
    const value = event.target.value;
    this.tuKhoaTimKiem.set(value);
    this.trangHienTai.set(1);
    this.loadDanhSachNhanVien();
  }

  togglePassword() {
    this.hidePassword.update(v => !v);
  }
  //Khi bấm nút, giá trị truyền vào là true  Signal isDrawerOpen chuyển thành true (và biến editMode vẫn là false để nhận diện là đang thêm mới).
  toggleDrawer(open: boolean) {
    this.isDrawerOpen.set(open);
    if (!open) {
      this.registerForm.reset();
      this.successMessage.set(null);
      this.errorMessage.set(null);
      this.editMode.set(false);
      this.selectedAccount.set(null);
      this.uploadedAvatarUrl.set(null);
    } else if (!this.editMode()) {
      const defaultPhongBan = this.isManager() ? (this.authStore.currentUser()?.phongBanId || '') : '';
      this.registerForm.reset({
        gioiTinh: 'Nam',
        phongBanId: defaultPhongBan,
        chucVuId: '',
        anhDaiDien: ''
      });
      this.registerForm.get('matKhau')?.setValidators([Validators.required, Validators.minLength(6)]);
      this.registerForm.get('matKhau')?.updateValueAndValidity();
    }
  }

  confirmDelete() {
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal() {
    this.isDeleteModalOpen.set(false);
  }

  openMenu(e: Event, accountId: string) {
    e.stopPropagation();
    this.openMenuId.set(this.openMenuId() === accountId ? null : accountId);
  }

  closeMenu() {
    this.openMenuId.set(null);
  }

  editAccount(account: NhanVienDto) {
    // Check if manager can edit this employee
    if (this.isManager() && !this.canManageEmployee()) {
      const managerDepartment = this.authStore.currentUser()?.phongBanId;
      if (account.phongBanId !== managerDepartment) {
        this.errorMessage.set('Bạn không có quyền chỉnh sửa nhân viên ngoài phòng ban của mình!');
        return;
      }
    }

    this.selectedAccount.set(account);
    this.editMode.set(true);
    this.openMenu({ stopPropagation: () => { } } as any, account.taiKhoanId);
    
    // Khi chỉnh sửa, mật khẩu là tùy chọn (chỉ validate nếu có nhập)
    this.registerForm.get('matKhau')?.setValidators([Validators.minLength(6)]);
    this.registerForm.get('matKhau')?.updateValueAndValidity();

    // Load account details and populate form
    let gioiTinhVal = account.gioiTinh || 'Nam';
    if (gioiTinhVal === 'Nữ') gioiTinhVal = 'Nu';
    if (gioiTinhVal === 'Khác') gioiTinhVal = 'Khac';

    this.registerForm.patchValue({
      tenDangNhap: account.tenDangNhap || account.email,
      email: account.email,
      matKhau: '',
      hoTen: account.hoTen,
      ngaySinh: account.ngaySinh,
      gioiTinh: gioiTinhVal,
      soDienThoai: account.soDienThoai,
      diaChi: account.diaChi,
      queQuan: account.queQuan,
      trinhDoHocVan: account.trinhDoHocVan,
      cccd: account.cccd,
      danToc: account.danToc,
      phongBanId: account.phongBanId || '',
      chucVuId: account.chucVuId || '',
      anhDaiDien: account.anhDaiDien || ''
    });
    this.uploadedAvatarUrl.set(account.anhDaiDien || null);
    this.isDrawerOpen.set(true); // Bật Modal Edit lên màn hình
    this.closeMenu();
  }

  viewAccountDetails(account: NhanVienDto) {
    this.selectedAccount.set(account);
    this.isViewModalOpen.set(true);
    this.closeMenu();
  }

  closeViewModal() {
    this.isViewModalOpen.set(false);
  }

  toggleAccountStatus(account: NhanVienDto) {
    this.isLoading.set(true);
    const newStatus = !account.trangThai;

    const roleIds = account.vaiTros
      ? account.vaiTros.map(name => this.danhSachVaiTro().find(r => r.tenVaiTro === name)?.id).filter(id => !!id)
      : [];

    // Call API to update status
    this.authService.suaTaiKhoan(account.taiKhoanId, {
      email: account.email,
      trangThai: newStatus,
      vaiTroIds: roleIds
    }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.successMessage.set(`${newStatus ? 'Kích hoạt' : 'Khóa'} tài khoản thành công!`);
        this.loadDanhSachNhanVien();
        this.closeMenu();
        setTimeout(() => this.successMessage.set(null), 2000);
      },
      error: (err) => {
        this.isLoading.set(false);
        const errorMsg = err.message || err.error?.message || 'Cập nhật trạng thái thất bại!';
        this.errorMessage.set(errorMsg);
        console.error('Error toggling account status:', err);
        this.closeMenu();
        setTimeout(() => this.errorMessage.set(null), 3000);
      }
    });
  }

  deleteAccount(account: NhanVienDto) {
    this.selectedAccount.set(account);
    this.isDeleteModalOpen.set(true);
    this.closeMenu();
  }

  confirmDeleteAccount() {
    if (!this.selectedAccount()) return;

    this.isLoading.set(true);
    this.authService.xoaTaiKhoan(this.selectedAccount()!.taiKhoanId).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.successMessage.set('Xóa tài khoản thành công!');
        this.isDeleteModalOpen.set(false);
        this.loadDanhSachNhanVien();
        setTimeout(() => this.successMessage.set(null), 2000);
      },
      error: (err) => {
        this.isLoading.set(false);
        const errorMsg = err.message || err.error?.message || 'Xóa tài khoản thất bại!';
        this.errorMessage.set(errorMsg);
        console.error('Error deleting account:', err);
        setTimeout(() => this.errorMessage.set(null), 3000);
      }
    });
  }

  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.errorMessage.set('Ảnh không được vượt quá 5MB.');
        setTimeout(() => this.errorMessage.set(null), 3000);
        return;
      }
      this.isUploadingAvatar.set(true);
      this.nhanVienService.uploadAnhDaiDien(file).subscribe({
        next: (res) => {
          this.isUploadingAvatar.set(false);
          if (res.success && res.filePath) {
            this.uploadedAvatarUrl.set(res.filePath);
            this.registerForm.patchValue({ anhDaiDien: res.filePath });
          }
        },
        error: (err) => {
          this.isUploadingAvatar.set(false);
          this.errorMessage.set(err.error?.message || err.error || 'Upload ảnh thất bại.');
          setTimeout(() => this.errorMessage.set(null), 3000);
        }
      });
    }
  }

  onTableAvatarChange(event: any, account: NhanVienDto) {
    const file: File = event.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.errorMessage.set('Ảnh không được vượt quá 5MB.');
        setTimeout(() => this.errorMessage.set(null), 3000);
        return;
      }
      // Khóa nút/hiển thị loading (tùy chọn)
      this.nhanVienService.uploadAnhDaiDien(file).subscribe({
        next: (res) => {
          if (res.success && res.filePath) {
            // Sau khi upload thành công, cập nhật CSDL
            this.nhanVienService.capNhatAnhDaiDien(account.id, res.filePath).subscribe({
              next: () => {
                this.successMessage.set('Cập nhật ảnh đại diện thành công!');
                this.loadDanhSachNhanVien();
                setTimeout(() => this.successMessage.set(null), 2000);
              },
              error: (err) => {
                this.errorMessage.set('Lưu ảnh đại diện thất bại.');
                setTimeout(() => this.errorMessage.set(null), 3000);
              }
            });
          }
        },
        error: (err) => {
          this.errorMessage.set(err.error?.message || err.error || 'Upload ảnh thất bại.');
          setTimeout(() => this.errorMessage.set(null), 3000);
        }
      });
    }
  }

  onSubmit() {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    // Add permission validation for department managers
    if (this.isManager()) {
      const selectedDepartment = this.registerForm.get('phongBanId')?.value;
      const currentUserDepartment = this.authStore.currentUser()?.phongBanId;
      
      // Manager can only assign to their own department
      if (selectedDepartment && selectedDepartment !== currentUserDepartment) {
        this.errorMessage.set('Quản lý chỉ được quản lý nhân viên trong phòng ban của mình!');
        this.isLoading.set(false);
        return;
      }
      
      // For existing employees: manager cannot change their department
      if (this.editMode() && this.selectedAccount()) {
        const originalDepartment = this.selectedAccount()!.phongBanId;
        if (selectedDepartment && selectedDepartment !== originalDepartment) {
          this.errorMessage.set('Bạn không thể thay đổi phòng ban của nhân viên!');
          this.isLoading.set(false);
          return;
        }
      }
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const matKhauVal = this.registerForm.value.matKhau?.trim();
    const phongBanIdVal = this.isManager()
      ? (this.authStore.currentUser()?.phongBanId || null)
      : (this.registerForm.value.phongBanId && this.registerForm.value.phongBanId !== '' ? this.registerForm.value.phongBanId : null);

    const request = {
      tenDangNhap: this.registerForm.value.tenDangNhap?.trim() || '',
      email: this.registerForm.value.email?.trim() || '',
      matKhau: matKhauVal ? matKhauVal : null,
      hoTen: this.registerForm.value.hoTen?.trim() || '',
      ngaySinh: this.registerForm.value.ngaySinh ? new Date(this.registerForm.value.ngaySinh).toISOString() : new Date().toISOString(),
      gioiTinh: this.registerForm.value.gioiTinh || 'Nam',
      soDienThoai: this.registerForm.value.soDienThoai?.trim() || null,
      diaChi: this.registerForm.value.diaChi?.trim() || null,
      queQuan: this.registerForm.value.queQuan?.trim() || null,
      trinhDoHocVan: this.registerForm.value.trinhDoHocVan || null,
      cccd: this.registerForm.value.cccd?.trim() || null,
      danToc: this.registerForm.value.danToc?.trim() || null,
      anhDaiDien: this.registerForm.value.anhDaiDien || null,
      phongBanId: phongBanIdVal,
      chucVuId: this.registerForm.value.chucVuId && this.registerForm.value.chucVuId !== '' ? this.registerForm.value.chucVuId : null,
      laTruongPhong: false // Will be updated below
    };

    if (request.chucVuId) {
       const selectedChucVu = this.danhSachChucVu().find(c => c.id === request.chucVuId);
       if (selectedChucVu && selectedChucVu.tenChucVu.toLowerCase().includes('trưởng phòng')) {
           request.laTruongPhong = true;
       }
    }

    let submitCall: Observable<any>;

    if (this.isUser()) {
      // Nhân viên thường tự cập nhật hồ sơ của chính mình
      submitCall = this.nhanVienService.capNhatHoSoCuaToi(request);
    } else if (this.editMode()) {
      // Check xem tài khoản đã có NhanVien record chưa
      const hasNhanVien = this.selectedAccount()!.maNhanVien !== 'TEMP';

      if (hasNhanVien) {
        // Đã có NhanVien → Update
        submitCall = this.nhanVienService.capNhatNhanVien(this.selectedAccount()!.id, request);
      } else {
        // Chưa có NhanVien → Tạo mới
        submitCall = this.nhanVienService.taoNhanVien(request);
      }
    } else {
      // Create mode: Tạo mới nhân viên kèm tài khoản
      submitCall = this.nhanVienService.taoNhanVien(request);
    }

    submitCall.subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.successMessage.set(this.editMode() || this.isUser() ? 'Cập nhật thông tin thành công!' : 'Cấp tài khoản thành công!');
        if (this.isUser()) {
          this.authStore.updateUserProfile({
            hoTen: request.hoTen,
            email: request.email,
            anhDaiDien: request.anhDaiDien
          });
        }
        this.loadDanhSachNhanVien();
        setTimeout(() => {
          this.toggleDrawer(false);
        }, 1500);
      },
      error: (err) => {
        this.isLoading.set(false);

        // Extract error message from various sources
        let errorMsg = 'Cấp tài khoản thất bại!';
        if (this.editMode()) {
          errorMsg = 'Cập nhật tài khoản thất bại!';
        }

        // Try to get detailed error message from interceptor or response
        if (err.message) {
          errorMsg = err.message;  // From interceptor
        } else if (err.error?.message) {
          errorMsg = err.error.message;  // Direct API response
        } else if (err.error?.title) {
          errorMsg = err.error.title;  // ASP.NET validation error
        }

        this.errorMessage.set(errorMsg);

        // Log for debugging
        console.error('[Create/Update Account Error]', {
          status: err.status,
          message: errorMsg,
          fullError: err.error
        });
      }
    });
  }

  // --- EXCEL EXPORT & IMPORT METHODS ---
  isImportModalOpen = signal<boolean>(false);
  isExportingExcel = signal<boolean>(false);
  isUploadingExcel = signal<boolean>(false);
  ketQuaNhapExcel = signal<KetQuaNhapExcelDto | null>(null);

  xuatExcel() {
    if (this.isExportingExcel()) return;

    this.isExportingExcel.set(true);

    const params: any = {};
    if (this.boLocPhongBanId()) params.phongBanId = this.boLocPhongBanId();
    if (this.boLocChucVuId()) params.chucVuId = this.boLocChucVuId();
    if (this.boLocTrangThai() !== null) params.trangThai = this.boLocTrangThai();
    if (this.tuKhoaTimKiem().trim()) params.tuKhoa = this.tuKhoaTimKiem().trim();

    this.nhanVienService.xuatExcel(params).subscribe({
      next: (blob) => {
        this.isExportingExcel.set(false);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const nowStr = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
        a.download = `Danh_Sach_Nhan_Vien_${nowStr}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        this.successMessage.set('Xuất file Excel thành công!');
        setTimeout(() => this.successMessage.set(null), 3000);
      },
      error: (err) => {
        this.isExportingExcel.set(false);
        console.error('Lỗi xuất Excel:', err);
        this.errorMessage.set('Không thể xuất danh sách nhân viên ra Excel.');
      }
    });
  }

  moModalImport() {
    this.ketQuaNhapExcel.set(null);
    this.isImportModalOpen.set(true);
  }

  dongModalImport() {
    this.isImportModalOpen.set(false);
    this.ketQuaNhapExcel.set(null);
  }

  taiFileMau() {
    this.nhanVienService.taiFileMauExcel().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Mau_Nhap_Nhan_Vien_HRM.xlsx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
        console.error('Lỗi tải file mẫu:', err);
        alert('Không thể tải file mẫu Excel.');
      }
    });
  }

  xacNhanNhapExcel(file: File) {
    if (this.isUploadingExcel()) return;

    this.isUploadingExcel.set(true);

    this.nhanVienService.nhapExcel(file).subscribe({
      next: (res: KetQuaNhapExcelDto) => {
        this.isUploadingExcel.set(false);
        this.ketQuaNhapExcel.set(res);

        if (res.thanhCong) {
          this.successMessage.set(res.thongDiepChung);
          this.loadDanhSachNhanVien();
        } else {
          this.errorMessage.set(res.thongDiepChung || 'Nhập Excel thất bại. Vui lòng kiểm tra danh sách lỗi.');
        }
      },
      error: (err) => {
        this.isUploadingExcel.set(false);
        console.error('Lỗi nhập Excel:', err);
        this.errorMessage.set(err?.error?.message || 'Có lỗi xảy ra khi nhập dữ liệu từ Excel.');
      }
    });
  }
}
