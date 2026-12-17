import { Component, inject, Signal, computed, signal, OnInit, OnDestroy, ElementRef, HostListener, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { XacThucService } from '../../core/services/xac-thuc.service';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { PhanQuyenDuAnStore } from '../../store/phan-quyen-du-an.store';
import { XacThucStore } from '../../store/xac-thuc.store';
import { ThemeService } from '../../core/services/theme.service';
import { HeThongService, ThongTinServer } from '../../core/services/he-thong.service';
import { QuanLyThongBaoService, ThongBaoCaNhanDto } from '../../core/services/quan-ly-thong-bao.service';
import { DuAnService } from '../../core/services/du-an.service';
import { DuAn } from '../../models/du-an.model';
import { NhanVienService, NhanVienDto } from '../../core/services/nhan-vien.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { ThongKeService, ThongKeTongQuan, LichBieuSuKienResponse, CongViecLichDto, DuAnLichDto, NhanVienNghiPhepDto, SinhNhatKyNiemDto, SuKienCongTyDto, GhiChuCaNhanDto } from '../../core/services/thong-ke.service';
import { filter } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '../../../environments/environment';
import { DuongDanAnhPipe } from '../../core/pipes/duong-dan-anh.pipe';
import { VanBanThuanPipe } from '../../core/pipes/van-ban-thuan.pipe';
import { TepDinhKemComponent } from '../../shared/components/tep-dinh-kem/tep-dinh-kem.component';

@Component({
  selector: 'app-tong-quan',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, DuongDanAnhPipe, VanBanThuanPipe, TepDinhKemComponent],
  templateUrl: './tong-quan.component.html',
  styleUrl: './tong-quan.component.css'
})
export class TongQuanComponent implements OnInit, OnDestroy {
  readonly apiUrl = environment.apiUrl;
  readonly chiNhanSu = environment.chiNhanSu;
  readonly moNghiPhep = environment.moNghiPhep;
  readonly moDuAn = environment.moDuAn;
  readonly moThongBao = environment.moThongBao;
  private http = inject(HttpClient);
  private authService = inject(XacThucService);
  private authStore = inject(XacThucStore);
  readonly quyen = inject(PhanQuyenStore);
  readonly quyenDuAn = inject(PhanQuyenDuAnStore);
  public themeService = inject(ThemeService);
  private heThongService = inject(HeThongService);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
  private duAnService = inject(DuAnService);
  private nhanVienService = inject(NhanVienService);
  private thongBaoService = inject(ThongBaoService);
  private thongKeService = inject(ThongKeService);
  private router = inject(Router);
  private elementRef = inject(ElementRef);

  // Thống kê Dashboard Signals
  thongKeData = signal<ThongKeTongQuan | null>(null);
  loadingThongKe = signal(false);

  // Lịch biểu & Sự kiện sắp tới Signals
  lichBieuData = signal<LichBieuSuKienResponse | null>(null);
  loadingLichBieu = signal(false);
  calendarDate = signal<Date>(new Date());
  selectedDate = signal<Date>(new Date());
  ghiChuList = signal<GhiChuCaNhanDto[]>([]);
  newNoteText = signal<string>('');
  activeLichTab = signal<'all' | 'tasks' | 'projects' | 'leave' | 'celebration' | 'notes'>('all');

  // Đồng hồ & Thời tiết Signals
  currentTime = signal<Date>(new Date());
  private clockInterval: any = null;
  thoiTiet = signal<{ nhietDo: number; tocDoGio: number; bieuTuong: string; moTa: string; diaDiem: string } | null>(null);
  loadingThoiTiet = signal(false);

  ngayThangTiengViet = computed(() => {
    const d = this.currentTime();
    const thuArray = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const thu = thuArray[d.getDay()];
    const ngay = d.getDate().toString().padStart(2, '0');
    const thang = (d.getMonth() + 1).toString().padStart(2, '0');
    const nam = d.getFullYear();
    return `${thu}, ${ngay}/${thang}/${nam}`;
  });

  loiChaoTheoBuoi = computed(() => {
    const gio = this.currentTime().getHours();
    if (gio >= 5 && gio < 12) return 'Chào buổi sáng';
    if (gio >= 12 && gio < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  });

  bieuTuongBuoi = computed(() => {
    const gio = this.currentTime().getHours();
    if (gio >= 5 && gio < 12) return 'wb_sunny';
    if (gio >= 12 && gio < 18) return 'sunny';
    return 'bedtime';
  });

  hoTen = computed(() => this.authStore.currentUser()?.hoTen);
  vaiTro = computed(() => this.authStore.currentUser()?.vaiTro);
  tenPhongBanNguoiDung = computed(() => this.hoSoData()?.tenPhongBan || this.authStore.currentUser()?.tenPhongBan || '');
  avatarUrl = computed(() => this.authStore.currentUser()?.anhDaiDien);
  anhTopbarLoi = signal(false);

  /// <summary>Chuẩn hóa danh sách vai trò, loại bỏ trùng lặp và tên tiếng Anh lặp lại.</summary>
  private chuanHoaVaiTro(danhSachTho: string[]): string {
    const bangTen: Record<string, string> = {
      admin: 'Quản trị viên',
      administrator: 'Quản trị viên',
      director: 'Giám đốc',
      manager: 'Quản lý',
      hr: 'Nhân sự',
      user: 'Nhân viên',
      employee: 'Nhân viên'
    };
    const daCo = new Set<string>();
    const ketQua: string[] = [];
    for (const raw of danhSachTho) {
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
  }

  displayRoles = computed(() => {
    const roles = this.hoSoData()?.vaiTros;
    if (roles && roles.length > 0) {
      return this.chuanHoaVaiTro(roles);
    }
    const raw = this.vaiTro() || '';
    return this.chuanHoaVaiTro(raw.split(','));
  });
  
  private manHinhNho = typeof window !== 'undefined' && window.innerWidth < 768;
  private thanhBenManRong = false;
  isSidebarCollapsed = signal(this.manHinhNho);

  /// Ưu tiên vùng làm việc trên điện thoại, khôi phục lựa chọn desktop khi trở lại màn rộng.
  @HostListener('window:resize')
  CapNhatThanhBenTheoManHinh() {
    const nho = window.innerWidth < 768;
    if (nho === this.manHinhNho) return;
    if (nho) { this.thanhBenManRong = this.isSidebarCollapsed(); this.isSidebarCollapsed.set(true); }
    else this.isSidebarCollapsed.set(this.thanhBenManRong);
    this.manHinhNho = nho;
  }
  moMenuCongViec = signal(true);
  moCayDuAn = signal(true);
  danhSachDuAnSidebar = signal<DuAn[]>([]);
  nhomDuAnMo = signal<Record<string, boolean>>({});

  cayDuAnTheoDonVi = computed(() => {
    const nhomMap = new Map<string, { khoa: string; ten: string; laToanCongTy: boolean; duAn: DuAn[] }>();
    for (const da of this.danhSachDuAnSidebar()) {
      const laToanCongTy = !da.phongBanChuTriId;
      const khoa = laToanCongTy ? '__TOAN_CONG_TY__' : da.phongBanChuTriId!;
      const ten = laToanCongTy ? 'Toàn công ty' : (da.tenPhongBanChuTri || 'Phòng ban khác');
      if (!nhomMap.has(khoa)) {
        nhomMap.set(khoa, { khoa, ten, laToanCongTy, duAn: [] });
      }
      nhomMap.get(khoa)!.duAn.push(da);
    }
    return Array.from(nhomMap.values()).sort((a, b) => {
      if (a.laToanCongTy !== b.laToanCongTy) return a.laToanCongTy ? -1 : 1;
      return a.ten.localeCompare(b.ten, 'vi');
    });
  });

  taiCayDuAnSidebar(): void {
    if (!this.quyenDuAn.coMenuDuAn() && !this.moDuAn) return;
    this.duAnService.layDanhSachDuAn().subscribe({
      next: ds => this.danhSachDuAnSidebar.set(Array.isArray(ds) ? ds : []),
      error: () => {}
    });
  }

  nhomDuAnDangMo(khoa: string): boolean {
    const map = this.nhomDuAnMo();
    return map[khoa] !== false;
  }

  chuyenMoNhomDuAn(khoa: string): void {
    this.nhomDuAnMo.update(m => ({ ...m, [khoa]: !(m[khoa] !== false) }));
  }
  showSettingsModal = signal(false);
  activeTab = signal<'theme' | 'server'>('server');
  
  thongTinServer = signal<ThongTinServer | null>(null);
  loadingServerInfo = signal(false);
  errorServerInfo = signal<string | null>(null);

  // Profile Modal Signals & State
  showHoSoModal = signal(false);
  hoSoTab = signal<'thong-tin' | 'tai-khoan' | 'cong-viec'>('thong-tin');
  loadingHoSo = signal(false);
  savingHoSo = signal(false);
  uploadingAvatar = signal(false);
  hoSoData = signal<NhanVienDto | null>(null);

  formHoSo = {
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

  formDoiMatKhau = {
    matKhauCu: '',
    matKhauMoi: '',
    xacNhanMatKhau: ''
  };
  savingDoiMatKhau = signal(false);
  showMatKhauCu = false;
  showMatKhauMoi = false;
  showXacNhanMatKhau = false;

  // Notification Inbox Signals
  unreadCount = signal(0);
  danhSachThongBao = signal<ThongBaoCaNhanDto[]>([]);
  showNotificationDropdown = signal(false);
  loadingNotifications = signal(false);
  thongBaoDangXem = signal<ThongBaoCaNhanDto | null>(null);
  moRongModalThongBao = signal(false);
  hienMenuNguoiDung = signal(false);

  constructor() {
    effect(() => {
      this.avatarUrl();
      this.anhTopbarLoi.set(false);
    }, { allowSignalWrites: true });
    effect(() => {
      if (this.authStore.isAuthenticated()) this.kiemTraTrang();
    });
    this.thongBaoService.thongBaoMoi$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.loadUnreadCount();
      if (this.showNotificationDropdown()) this.loadNotifications();
    });
  }

  /// Đồng bộ lại quyền khi quay về tab, kể cả khi quản trị đã thu hồi quyền ở nơi khác.
  @HostListener('window:focus')
  @HostListener('document:visibilitychange')
  lamMoiQuyen() {
    if (document.hidden || !this.authStore.isAuthenticated()) return;
    if (!this.authStore.cungPhien()) {
      this.quyen.doiPhien();
      this.quyenDuAn.doiPhien();
      location.reload();
      return;
    }
    this.quyen.tai(true).subscribe();
    this.quyenDuAn.tai(true).subscribe();
  }

  /// Không để dữ liệu trang cũ hiển thị sau khi mất quyền.
  private kiemTraTrang() {
    this.currentUrl();
    // Guard chịu trách nhiệm khi đang chuyển trang, tránh ghi đè đường dẫn thử lại.
    if (this.router.getCurrentNavigation()) return;
    const trang = this.router.url.split('?')[0];
    if ((/^\/phong-ban(\/|$)/.test(trang) && !this.quyen.phongBan()) ||
        (trang === '/phan-quyen' && !this.quyen.quanTri() && !this.quyenDuAn.quanTriDuAn()) ||
        (/^\/du-an(\/|$)/.test(trang) && !this.quyenDuAn.coMenuDuAn()) ||
        (trang === '/cong-viec/quan-ly' && !this.quyenDuAn.coCongViecQuanLy()) ||
        (trang === '/cong-viec/ca-nhan' && !this.quyenDuAn.coCongViecCaNhan())) {
      this.router.navigate(['/khong-co-quyen'], { queryParams: { trang }, replaceUrl: true });
    }
  }

  /// <summary>Đóng/mở nhóm trình đơn con Quản lý công việc trên Sidebar.</summary>
  chuyenMoMenuCongViec(): void {
    if (this.isSidebarCollapsed()) {
      const mucDau = this.quyenDuAn.danhSachConCongViec()[0];
      if (mucDau?.duongDan) {
        this.router.navigate([mucDau.duongDan]);
      }
      return;
    }
    this.moMenuCongViec.update(v => !v);
  }

  /// <summary>Kiểm tra đường dẫn hiện tại có thuộc nhóm Công việc hay không.</summary>
  dangOMenuCongViec = computed(() => {
    const url = (this.currentUrl()?.urlAfterRedirects || this.currentUrl()?.url || '').split('?')[0];
    return url.startsWith('/cong-viec');
  });

  ngOnInit() {
    if (!this.quyen.loi()) this.quyen.tai().subscribe();
    if (!this.quyenDuAn.loi()) {
      this.quyenDuAn.tai().subscribe({ next: () => this.taiCayDuAnSidebar(), error: () => {} });
    } else {
      this.taiCayDuAnSidebar();
    }
    if (this.moThongBao) this.loadUnreadCount();
    if (this.chiNhanSu) {
      return;
    }
    this.loadUnreadCount();
    this.loadThongKeTongQuan();
    this.loadLichBieu();
    this.loadGhiChu();

    // Cập nhật đồng hồ thời gian thực mỗi giây
    this.clockInterval = setInterval(() => {
      this.currentTime.set(new Date());
    }, 1000);
  }

  // --- SMART CALENDAR & PERSONAL NOTES LOGIC ---

  formatDateIso(d: Date): string {
    const year = d.getFullYear();
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  calendarMonthYearTitle = computed(() => {
    const d = this.calendarDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    return `Tháng ${month}, ${year}`;
  });

  selectedDateFormatted = computed(() => {
    const d = this.selectedDate();
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const thu = days[d.getDay()];
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${thu}, ${dd}/${mm}/${yyyy}`;
  });

  calendarGrid = computed(() => {
    const cur = this.calendarDate();
    const year = cur.getFullYear();
    const month = cur.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Chuyển thứ 2 làm ngày bắt đầu tuần (0: T2 ... 6: CN)
    let startDay = firstDayOfMonth.getDay() - 1;
    if (startDay === -1) startDay = 6;

    const todayStr = this.formatDateIso(new Date());
    const selStr = this.formatDateIso(this.selectedDate());
    const days: any[] = [];

    // Ngày tháng trước
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      const dStr = this.formatDateIso(d);
      days.push({
        date: d,
        dayNum: d.getDate(),
        dateStr: dStr,
        isCurrentMonth: false,
        isToday: dStr === todayStr,
        isSelected: dStr === selStr,
        events: this.laySuKienTrongNgay(d)
      });
    }

    // Ngày tháng hiện tại
    for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
      const d = new Date(year, month, i);
      const dStr = this.formatDateIso(d);
      days.push({
        date: d,
        dayNum: i,
        dateStr: dStr,
        isCurrentMonth: true,
        isToday: dStr === todayStr,
        isSelected: dStr === selStr,
        events: this.laySuKienTrongNgay(d)
      });
    }

    // Ngày tháng sau (đủ 42 ô - 6 hàng)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      const dStr = this.formatDateIso(d);
      days.push({
        date: d,
        dayNum: i,
        dateStr: dStr,
        isCurrentMonth: false,
        isToday: dStr === todayStr,
        isSelected: dStr === selStr,
        events: this.laySuKienTrongNgay(d)
      });
    }

    return days;
  });

  laySuKienTrongNgay(d: Date) {
    const dStr = this.formatDateIso(d);
    const day = d.getDate();
    const month = d.getMonth() + 1;

    const notes = this.ghiChuList().filter(n => n.ngay === dStr);

    const data = this.lichBieuData();
    if (!data) {
      return { 
        hasTask: false, 
        hasProject: false, 
        hasLeave: false, 
        hasCelebration: false, 
        hasEvent: false, 
        hasNote: notes.length > 0, 
        totalCount: notes.length,
        tasks: [],
        projects: [],
        leaves: [],
        celebrations: [],
        events: [],
        notes: notes
      };
    }

    // 1. Công việc (Tasks)
    const tasks = data.danhSachCongViecCuaToi?.filter(t => t.ngayHanChot && t.ngayHanChot.startsWith(dStr)) || [];
    // 2. Dự án (Projects deadline hoặc start)
    const projects = data.danhSachDuAnCuaToi?.filter(p => 
      (p.ngayKetThucDuKien && p.ngayKetThucDuKien.startsWith(dStr)) ||
      (p.ngayBatDau && p.ngayBatDau.startsWith(dStr))
    ) || [];
    // 3. Nghỉ phép (Leave)
    const leaves = data.danhSachNghiHomNay?.filter(l => {
      const tu = l.tuNgay ? this.formatDateIso(new Date(l.tuNgay)) : '';
      const den = l.denNgay ? this.formatDateIso(new Date(l.denNgay)) : '';
      return dStr >= tu && dStr <= den;
    }) || [];
    // 4. Sinh nhật & Kỷ niệm
    const celebrations = data.danhSachSinhNhatKyNiem?.filter(c => {
      if (!c.ngayDienRa) return false;
      const cDate = new Date(c.ngayDienRa);
      return cDate.getDate() === day && (cDate.getMonth() + 1) === month;
    }) || [];
    // 5. Sự kiện / Lịch họp
    const events = data.danhSachSuKien?.filter(e => e.thoiGianBatDau && e.thoiGianBatDau.startsWith(dStr)) || [];

    const totalCount = tasks.length + projects.length + leaves.length + celebrations.length + events.length + notes.length;

    return {
      hasTask: tasks.length > 0,
      hasProject: projects.length > 0,
      hasLeave: leaves.length > 0,
      hasCelebration: celebrations.length > 0,
      hasEvent: events.length > 0,
      hasNote: notes.length > 0,
      totalCount,
      tasks,
      projects,
      leaves,
      celebrations,
      events,
      notes
    };
  }

  selectedDateEvents = computed(() => {
    return this.laySuKienTrongNgay(this.selectedDate());
  });

  chuyenThang(delta: number) {
    const cur = this.calendarDate();
    const newDate = new Date(cur.getFullYear(), cur.getMonth() + delta, 1);
    this.calendarDate.set(newDate);
  }

  veHomNay() {
    const now = new Date();
    this.calendarDate.set(now);
    this.selectedDate.set(now);
  }

  chonNgay(d: Date) {
    this.selectedDate.set(d);
  }

  // --- GHI CHÚ CÁ NHÂN (PERSONAL NOTES) ---

  loadGhiChu() {
    const userId = this.authStore.currentUser()?.taiKhoanId || 'default';
    try {
      const saved = localStorage.getItem(`hrm_notes_${userId}`);
      if (saved) {
        this.ghiChuList.set(JSON.parse(saved));
      }
    } catch {
      this.ghiChuList.set([]);
    }
  }

  saveGhiChu(list: GhiChuCaNhanDto[]) {
    const userId = this.authStore.currentUser()?.taiKhoanId || 'default';
    this.ghiChuList.set(list);
    try {
      localStorage.setItem(`hrm_notes_${userId}`, JSON.stringify(list));
    } catch (e) {
      console.warn('Không thể lưu ghi chú vào localStorage:', e);
    }
  }

  themGhiChu() {
    const text = this.newNoteText().trim();
    if (!text) return;

    const dStr = this.formatDateIso(this.selectedDate());
    const newNote: GhiChuCaNhanDto = {
      id: Date.now().toString(),
      ngay: dStr,
      noiDung: text,
      ngayTao: new Date().toISOString(),
      hoanThanh: false
    };

    const updated = [newNote, ...this.ghiChuList()];
    this.saveGhiChu(updated);
    this.newNoteText.set('');
    this.thongBaoService.thanhCong('Đã lưu ghi chú cá nhân!');
  }

  xoaGhiChu(id: string) {
    const updated = this.ghiChuList().filter(n => n.id !== id);
    this.saveGhiChu(updated);
    this.thongBaoService.thongTin('Đã xóa ghi chú.');
  }

  toggleHoanThanhGhiChu(id: string) {
    const updated = this.ghiChuList().map(n => n.id === id ? { ...n, hoanThanh: !n.hoanThanh } : n);
    this.saveGhiChu(updated);
  }

  loadLichBieu() {
    this.loadingLichBieu.set(true);
    this.thongKeService.layLichBieuSuKien().subscribe({
      next: (res) => {
        this.lichBieuData.set(res);
        this.loadingLichBieu.set(false);
      },
      error: (err) => {
        console.warn('Lỗi khi nạp dữ liệu lịch biểu:', err);
        this.loadingLichBieu.set(false);
      }
    });
  }

  loadThongKeTongQuan() {
    this.loadingThongKe.set(true);
    this.thongKeService.layThongKeTongQuan().subscribe({
      next: (data) => {
        this.thongKeData.set(data);
        this.loadingThongKe.set(false);
      },
      error: (err) => {
        console.error('Lỗi khi tải dữ liệu thống kê tổng quan:', err);
        this.loadingThongKe.set(false);
      }
    });
  }

  ngOnDestroy() {
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
    }
  }

  loadThoiTiet() {
    this.loadingThoiTiet.set(true);

    const layThoiTietTheoToaDo = async (lat: number, lon: number, tenDiaDiem: string) => {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Weather API error');
        const res = await response.json();
        if (res?.current_weather) {
          const cw = res.current_weather;
          const { bieuTuong, moTa } = this.layThongTinMaThoiTiet(cw.weathercode, cw.is_day === 1);
          this.thoiTiet.set({
            nhietDo: Math.round(cw.temperature),
            tocDoGio: Math.round(cw.windspeed),
            bieuTuong,
            moTa,
            diaDiem: tenDiaDiem
          });
        }
      } catch (err) {
        console.warn('Không thể lấy dữ liệu thời tiết live, sử dụng mặc định:', err);
        this.thoiTiet.set({
          nhietDo: 29,
          tocDoGio: 10,
          bieuTuong: 'wb_sunny',
          moTa: 'Nắng nhẹ, trời đẹp',
          diaDiem: 'Việt Nam'
        });
      } finally {
        this.loadingThoiTiet.set(false);
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          layThoiTietTheoToaDo(pos.coords.latitude, pos.coords.longitude, 'Khu vực của bạn');
        },
        () => {
          layThoiTietTheoToaDo(21.0285, 105.8542, 'Hà Nội');
        },
        { timeout: 4000 }
      );
    } else {
      layThoiTietTheoToaDo(21.0285, 105.8542, 'Hà Nội');
    }
  }

  layThongTinMaThoiTiet(code: number, isDay: boolean): { bieuTuong: string; moTa: string } {
    switch (code) {
      case 0:
        return { bieuTuong: isDay ? 'wb_sunny' : 'bedtime', moTa: 'Trời quang đãng' };
      case 1:
      case 2:
      case 3:
        return { bieuTuong: isDay ? 'partly_cloudy_day' : 'nights_stay', moTa: 'Nhiều mây, dịu mát' };
      case 45:
      case 48:
        return { bieuTuong: 'foggy', moTa: 'Có sương mù' };
      case 51:
      case 53:
      case 55:
      case 61:
      case 63:
      case 65:
        return { bieuTuong: 'rainy', moTa: 'Có mưa rào nhẹ' };
      case 80:
      case 81:
      case 82:
        return { bieuTuong: 'shower', moTa: 'Mưa rào' };
      case 95:
      case 96:
      case 99:
        return { bieuTuong: 'thunderstorm', moTa: 'Dông bão, có sét' };
      default:
        return { bieuTuong: isDay ? 'wb_sunny' : 'bedtime', moTa: 'Thời tiết ổn định' };
    }
  }

  guiLoiChucSinhNhat(item: SinhNhatKyNiemDto) {
    this.router.navigate(['/tin-nhan']);
    this.thongBaoService.thanhCong(`Đang chuyển đến trang tin nhắn để chúc mừng ${item.hoTen}!`);
  }

  // Track current route
  currentUrl = toSignal(
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)),
    { initialValue: { url: this.router.url } as NavigationEnd }
  );

  /// Trả về tên phân khu hiện tại hiển thị trên thanh điều hướng trên cùng.
  tenPhanKhuHienTai = computed(() => {
    const url = (this.currentUrl()?.urlAfterRedirects || this.currentUrl()?.url || '').split('?')[0];
    if (url === '/' || url === '' || url === '/tong-quan') return 'Tổng quan';
    if (url.startsWith('/nhan-vien')) return this.isUser() ? 'Hồ sơ của tôi' : 'Nhân viên';
    if (url.startsWith('/thong-tin-ca-nhan')) return 'Thông tin cá nhân';
    if (url.startsWith('/phong-ban/')) return 'Phòng ban / Chi tiết';
    if (url.startsWith('/phong-ban')) return 'Phòng ban';
    if (url.startsWith('/chuc-vu')) return 'Chức vụ';
    if (url.startsWith('/phan-quyen')) return 'Phân quyền';
    if (url.startsWith('/don-tu')) return 'Đơn từ';
    if (url.startsWith('/du-an/')) return 'Dự án / Chi tiết';
    if (url.startsWith('/du-an')) return 'Dự án';
    if (url.startsWith('/cong-viec/quan-ly')) return 'Quản lý công việc / Quản lý & Giao việc';
    if (url.startsWith('/cong-viec/ca-nhan')) return 'Quản lý công việc / Công việc cá nhân';
    if (url.startsWith('/thong-bao')) return 'Thông báo';
    if (url.startsWith('/tin-nhan')) return 'Nhắn tin nội bộ';
    if (url.startsWith('/cuoc-goi')) return 'Cuộc gọi';
    if (url.startsWith('/sao-luu-du-lieu')) return 'Sao lưu dữ liệu';
    return 'HRM Core';
  });

  isDashboardRoute = computed(() => {
    const url = this.currentUrl()?.urlAfterRedirects || this.currentUrl()?.url;
    return url === '/tong-quan' || url === '/' || url === '' || (url ? url.startsWith('/tong-quan?') : false);
  });

  isOrgRoute = computed(() => {
    const url = this.currentUrl()?.url;
    return url?.includes('/phong-ban') || url?.includes('/chuc-vu');
  });

  isAdmin = computed(() => {
    const role = this.vaiTro()?.toLowerCase() || '';
    return role.includes('admin') || role.includes('quản trị') || role.includes('director') || role.includes('giám đốc');
  });

  isManager = computed(() => {
    const role = this.vaiTro()?.toLowerCase() || '';
    return role.includes('manager') || role.includes('trưởng phòng') || role.includes('quản lý');
  });

  isDirector = computed(() => {
    const role = this.vaiTro()?.toLowerCase() || '';
    return role.includes('director') || role.includes('giám đốc');
  });

  isUser = computed(() => !this.isAdmin() && !this.isManager());

  coQuyenCapTaiKhoan = computed(() => this.isAdmin() || this.isManager());

  coQuyenXemServerInfo = computed(() => this.isAdmin());

  toggleSidebar() {
    this.isSidebarCollapsed.update(collapsed => !collapsed);
  }

  openSettingsModal() {
    this.activeTab.set('server');
    this.showSettingsModal.set(true);
    if (!this.thongTinServer()) {
      this.loadServerInfo();
    }
  }

  closeSettingsModal() {
    this.showSettingsModal.set(false);
  }

  setActiveTab(tab: 'theme' | 'server') {
    this.activeTab.set(tab);
    if (tab === 'server' && !this.thongTinServer()) {
      this.loadServerInfo();
    }
  }

  loadServerInfo() {
    this.loadingServerInfo.set(true);
    this.errorServerInfo.set(null);
    this.heThongService.layThongTinServer().subscribe({
      next: (data) => {
        this.thongTinServer.set(data);
        this.loadingServerInfo.set(false);
      },
      error: (err) => {
        console.error('Lỗi lấy thông tin server:', err);
        this.errorServerInfo.set('Không thể tải thông tin hệ thống từ Server.');
        this.loadingServerInfo.set(false);
      }
    });
  }

  loadUnreadCount() {
    this.quanLyThongBaoService.demSoLuongChuaDoc().subscribe({
      next: (res) => {
        this.unreadCount.set(res.unreadCount || 0);
      },
      error: (err) => {
        console.error('Lỗi lấy số lượng thông báo chưa đọc:', err);
      }
    });
  }

  toggleNotificationDropdown(event?: MouseEvent) {
    if (event) {
      event.stopPropagation();
    }
    const nextState = !this.showNotificationDropdown();
    this.showNotificationDropdown.set(nextState);
    if (nextState) {
      this.loadNotifications();
    }
  }

  loadNotifications() {
    this.loadingNotifications.set(true);
    this.quanLyThongBaoService.layDanhSachCuaToi(1, 10).subscribe({
      next: (res) => {
        this.danhSachThongBao.set(res.danhSach || []);
        this.loadingNotifications.set(false);
      },
      error: (err) => {
        console.error('Lỗi tải thông báo:', err);
        this.loadingNotifications.set(false);
      }
    });
  }

  /// <summary>Mở hộp thoại xem đầy đủ nội dung thông báo và đánh dấu đã đọc nếu cần.</summary>
  moChiTietThongBao(item: ThongBaoCaNhanDto) {
    this.showNotificationDropdown.set(false);
    this.moRongModalThongBao.set(false);
    this.thongBaoDangXem.set(item);
    if (!item.daDoc) {
      this.danhDauDaDoc(item);
    }
  }

  /// <summary>Đóng hộp thoại chi tiết thông báo.</summary>
  dongChiTietThongBao() {
    this.thongBaoDangXem.set(null);
    this.moRongModalThongBao.set(false);
  }

  /// <summary>Chuyển đổi kích thước mở rộng / tiêu chuẩn của hộp thoại thông báo.</summary>
  toggleMoRongModalThongBao() {
    this.moRongModalThongBao.update(v => !v);
  }

  /// <summary>Bật/tắt menu thả xuống của tài khoản trên thanh tiêu đề.</summary>
  chuyenMenuNguoiDung(event?: MouseEvent) {
    event?.stopPropagation();
    this.showNotificationDropdown.set(false);
    this.hienMenuNguoiDung.update(v => !v);
  }

  /// <summary>Đóng menu tài khoản và điều hướng tới trang Thông tin cá nhân theo tab tương ứng.</summary>
  diToiThongTinCaNhan(tab: 'thong-tin' | 'tai-khoan' | 'cong-viec' = 'thong-tin') {
    this.hienMenuNguoiDung.set(false);
    this.router.navigate(['/thong-tin-ca-nhan'], { queryParams: tab === 'thong-tin' ? {} : { tab } });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    if (this.thongBaoDangXem()) {
      this.dongChiTietThongBao();
    }
    if (this.hienMenuNguoiDung()) {
      this.hienMenuNguoiDung.set(false);
    }
  }

  /// <summary>Chỉ đổi giao diện khi backend xác nhận đã đọc, tránh mất số đếm khi mạng lỗi.</summary>
  danhDauDaDoc(item: ThongBaoCaNhanDto) {
    if (item.daDoc) return;
    this.quanLyThongBaoService.danhDauDaDoc(item.id).subscribe({
      next: () => {
        this.danhSachThongBao.update(list => list.map(t => t.id === item.id ? { ...t, daDoc: true } : t));
        this.loadUnreadCount();
      },
      error: () => this.thongBaoService.error('Lỗi', 'Chưa đánh dấu được thông báo đã đọc.')
    });
  }

  /// <summary>Đọc tất cả rồi tải lại trạng thái từ server.</summary>
  danhDauDaDocTatCa(event?: MouseEvent) {
    event?.stopPropagation();
    this.quanLyThongBaoService.danhDauDaDocTatCa().subscribe({
      next: () => { this.loadNotifications(); this.loadUnreadCount(); },
      error: () => this.thongBaoService.error('Lỗi', 'Chưa đánh dấu được hộp thư đã đọc.')
    });
  }
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.showNotificationDropdown()) {
      const clickedInside = this.elementRef.nativeElement.querySelector('.notification-dropdown-container')?.contains(event.target);
      if (!clickedInside) {
        this.showNotificationDropdown.set(false);
      }
    }
    if (this.hienMenuNguoiDung()) {
      const clickedInsideUser = this.elementRef.nativeElement.querySelector('.user-menu-dropdown-container')?.contains(event.target);
      if (!clickedInsideUser) {
        this.hienMenuNguoiDung.set(false);
      }
    }
  }

  toggleDarkMode() {
    this.themeService.toggleTheme();
  }

  openHoSoModal() {
    this.showHoSoModal.set(true);
    this.hoSoTab.set('thong-tin');
    this.loadHoSo();
  }

  closeHoSoModal() {
    this.showHoSoModal.set(false);
  }

  setHoSoTab(tab: 'thong-tin' | 'tai-khoan' | 'cong-viec') {
    this.hoSoTab.set(tab);
  }

  loadHoSo() {
    this.loadingHoSo.set(true);
    this.nhanVienService.layHoSoCuaToi().subscribe({
      next: (data) => {
        this.hoSoData.set(data);
        
        let formattedNgaySinh = '';
        if (data.ngaySinh) {
          const d = new Date(data.ngaySinh);
          if (!isNaN(d.getTime()) && d.getFullYear() > 1900) {
            formattedNgaySinh = d.toISOString().substring(0, 10);
          }
        }

        this.formHoSo = {
          hoTen: data.hoTen || this.hoTen() || '',
          ngaySinh: formattedNgaySinh,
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
        this.loadingHoSo.set(false);
      },
      error: (err) => {
        console.error('Lỗi tải hồ sơ:', err);
        this.loadingHoSo.set(false);
        this.thongBaoService.error('Lỗi', 'Không thể tải thông tin hồ sơ của bạn.');
      }
    });
  }

  onAvatarSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.uploadingAvatar.set(true);
      this.nhanVienService.uploadAnhDaiDien(file).subscribe({
        next: (res) => {
          this.formHoSo.anhDaiDien = res.filePath;
          this.uploadingAvatar.set(false);
          this.thongBaoService.success('Đã tải ảnh lên', 'Ảnh đại diện đã được tải lên thành công.');
        },
        error: (err) => {
          console.error('Lỗi tải ảnh đại diện:', err);
          this.uploadingAvatar.set(false);
          this.thongBaoService.error('Lỗi', 'Không thể tải ảnh đại diện lên.');
        }
      });
    }
  }

  saveHoSo() {
    if (!this.formHoSo.hoTen.trim()) {
      this.thongBaoService.warning('Chưa hợp lệ', 'Vui lòng nhập họ và tên.');
      return;
    }

    this.savingHoSo.set(true);
    const request = {
      hoTen: this.formHoSo.hoTen.trim(),
      ngaySinh: this.formHoSo.ngaySinh || undefined,
      gioiTinh: this.formHoSo.gioiTinh,
      soDienThoai: this.formHoSo.soDienThoai?.trim() || undefined,
      email: this.formHoSo.email?.trim() || undefined,
      diaChi: this.formHoSo.diaChi?.trim() || undefined,
      queQuan: this.formHoSo.queQuan?.trim() || undefined,
      trinhDoHocVan: this.formHoSo.trinhDoHocVan || undefined,
      cccd: this.formHoSo.cccd?.trim() || undefined,
      danToc: this.formHoSo.danToc?.trim() || undefined,
      anhDaiDien: this.formHoSo.anhDaiDien || undefined
    };

    this.nhanVienService.capNhatHoSoCuaToi(request).subscribe({
      next: (res) => {
        this.savingHoSo.set(false);
        this.thongBaoService.success('Thành công', 'Cập nhật hồ sơ cá nhân thành công!');
        this.authStore.updateUserProfile({
          hoTen: res.hoTen || this.formHoSo.hoTen,
          email: res.email || this.formHoSo.email,
          anhDaiDien: res.anhDaiDien || this.formHoSo.anhDaiDien
        });
        if (this.hoSoData()) {
          this.hoSoData.update(prev => prev ? { ...prev, ...res } : prev);
        }
      },
      error: (err) => {
        console.error('Lỗi cập nhật hồ sơ:', err);
        this.savingHoSo.set(false);
        this.thongBaoService.error('Lỗi', err.error?.detail || err.error?.message || 'Không thể cập nhật hồ sơ.');
      }
    });
  }

  submitDoiMatKhau() {
    if (!this.formDoiMatKhau.matKhauCu) {
      this.thongBaoService.warning('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (!this.formDoiMatKhau.matKhauMoi || this.formDoiMatKhau.matKhauMoi.length < 6) {
      this.thongBaoService.warning('Chưa hợp lệ', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (this.formDoiMatKhau.matKhauMoi !== this.formDoiMatKhau.xacNhanMatKhau) {
      this.thongBaoService.warning('Chưa khớp', 'Xác nhận mật khẩu mới không trùng khớp.');
      return;
    }

    this.savingDoiMatKhau.set(true);
    this.authService.doiMatKhau(this.formDoiMatKhau).subscribe({
      next: () => {
        this.savingDoiMatKhau.set(false);
        this.thongBaoService.success('Thành công', 'Đổi mật khẩu tài khoản thành công!');
        this.formDoiMatKhau = { matKhauCu: '', matKhauMoi: '', xacNhanMatKhau: '' };
      },
      error: (err) => {
        console.error('Lỗi đổi mật khẩu:', err);
        this.savingDoiMatKhau.set(false);
        this.thongBaoService.error('Lỗi', err.error?.message || err.error?.detail || 'Không thể đổi mật khẩu.');
      }
    });
  }

  dangXuat() {
    this.authService.dangXuat().subscribe({
      next: () => {
        this.router.navigate(['/dang-nhap']);
      },
      error: () => {
        this.router.navigate(['/dang-nhap']);
      }
    });
  }
}
