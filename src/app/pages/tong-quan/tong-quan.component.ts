import { Component, inject, Signal, computed, signal, OnInit, OnDestroy, ElementRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { XacThucService } from '../../core/services/xac-thuc.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { ThemeService } from '../../core/services/theme.service';
import { HeThongService, ThongTinServer } from '../../core/services/he-thong.service';
import { QuanLyThongBaoService, ThongBaoCaNhanDto } from '../../core/services/quan-ly-thong-bao.service';
import { NhanVienService, NhanVienDto } from '../../core/services/nhan-vien.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { ThongKeService, ThongKeTongQuan, LichBieuSuKienResponse, CongViecLichDto, DuAnLichDto, NhanVienNghiPhepDto, SinhNhatKyNiemDto, SuKienCongTyDto, GhiChuCaNhanDto } from '../../core/services/thong-ke.service';
import { filter } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-tong-quan',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './tong-quan.component.html',
  styleUrl: './tong-quan.component.css'
})
export class TongQuanComponent implements OnInit, OnDestroy {
  readonly chiNhanSu = environment.chiNhanSu;
  readonly moNghiPhep = environment.moNghiPhep;
  readonly moDuAn = environment.moDuAn;
  readonly moThongBao = environment.moThongBao;
  private http = inject(HttpClient);
  private authService = inject(XacThucService);
  private authStore = inject(XacThucStore);
  public themeService = inject(ThemeService);
  private heThongService = inject(HeThongService);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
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
  avatarUrl = computed(() => this.authStore.currentUser()?.anhDaiDien);

  displayRoles = computed(() => {
    const roles = this.hoSoData()?.vaiTros;
    if (roles && roles.length > 0) {
      const unique = Array.from(new Set(roles.map(r => r.trim()).filter(r => r.length > 0)));
      return unique.join(' • ');
    }
    return this.vaiTro() || 'Nhân viên';
  });
  
  isSidebarCollapsed = signal(false);
  showSettingsModal = signal(false);
  activeTab = signal<'theme' | 'server'>('theme');
  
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

  constructor() {
    this.thongBaoService.thongBaoMoi$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.loadUnreadCount();
      if (this.showNotificationDropdown()) this.loadNotifications();
    });
  }

  ngOnInit() {
    if (this.moThongBao) this.loadUnreadCount();
    if (this.chiNhanSu) {
      if (this.router.url === '/tong-quan' || this.router.url === '/') {
        this.router.navigate(['/nhan-vien']);
      }
      return;
    }
    this.loadUnreadCount();
    this.loadThongKeTongQuan();
    this.loadLichBieu();
    this.loadGhiChu();
    this.loadThoiTiet();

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

  isDashboardRoute = computed(() => {
    const url = this.currentUrl()?.url;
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
    this.showSettingsModal.set(true);
    if (this.activeTab() === 'server' && !this.thongTinServer()) {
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
