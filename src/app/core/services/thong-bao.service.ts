import { Injectable, signal, inject, effect } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { Subject } from 'rxjs';
import { XacThucStore } from '../../store/xac-thuc.store';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface DonTuMoiEvent {
  donTuId: string;
  nhanVienId: string;
  tenNhanVien: string;
  maNhanVien: string;
  nguoiDuyetId: string;
  loaiDon: string;
  lyDo: string;
  trangThai: string;
  ngayTao: Date;
}

@Injectable({
  providedIn: 'root'
})
export class ThongBaoService {
  toasts = signal<ToastMessage[]>([]);
  private counter = 0;

  // ✅ NEW: SignalR for notifications
  private hubUrl = environment.apiUrl.replace('/api', '/thongbaohub');
  private hubConnection: signalR.HubConnection | null = null;
  
  // ✅ Subject để broadcast sự kiện đơn từ mới
  private donTuMoiSource = new Subject<DonTuMoiEvent>();
  public donTuMoi$ = this.donTuMoiSource.asObservable();

  private xacThuc = inject(XacThucStore);
  private thongBaoMoiSource = new Subject<{ thongBaoId?: string }>();
  readonly thongBaoMoi$ = this.thongBaoMoiSource.asObservable();
  readonly daKetNoi = signal(false);
  private nguoiDangKetNoi = '';
  private hangChoKetNoi: Promise<void> = Promise.resolve();
  private thuLai: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const id = this.xacThuc.currentUser()?.nhanVienId || '';
      this.CapNhatKetNoi(id);
    }, { allowSignalWrites: true });
  }
  success(title: string, message: string) {
    this.show('success', title, message);
  }

  error(title: string, message: string) {
    this.show('error', title, message);
  }

  warning(title: string, message: string) {
    this.show('warning', title, message);
  }

  info(title: string, message: string) {
    this.show('info', title, message);
  }

  // Alias Tiếng Việt
  thanhCong(message: string, title: string = 'Thành công') {
    this.show('success', title, message);
  }

  thongTin(message: string, title: string = 'Thông báo') {
    this.show('info', title, message);
  }

  canhBao(message: string, title: string = 'Cảnh báo') {
    this.show('warning', title, message);
  }

  loi(message: string, title: string = 'Lỗi') {
    this.show('error', title, message);
  }

  private show(type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) {
    const id = this.counter++;
    this.toasts.update(t => [...t, { id, type, title, message }]);
    
    // Tự động ẩn sau 5 giây
    setTimeout(() => this.remove(id), 5000);
  }

  remove(id: number) {
    this.toasts.update(t => t.filter(toast => toast.id !== id));
  }

  /// <summary>Báo cho chuông và hộp thư đồng bộ sau thao tác đọc thành công.</summary>
  public ThongBaoTrangThaiDaDoc(): void {
    this.thongBaoMoiSource.next({});
  }

  /// <summary>Tuần tự đổi kết nối theo người đăng nhập, tránh giữ nhóm cá nhân của phiên cũ.</summary>
  private CapNhatKetNoi(id: string): void {
    this.hangChoKetNoi = this.hangChoKetNoi.catch(() => {}).then(async () => {
      if (id && id === this.nguoiDangKetNoi && this.hubConnection?.state !== signalR.HubConnectionState.Disconnected) return;
      if (this.thuLai) { clearTimeout(this.thuLai); this.thuLai = null; }
      const cu = this.hubConnection;
      this.hubConnection = null; this.nguoiDangKetNoi = ''; this.daKetNoi.set(false);
      if (cu) await cu.stop();
      if (!id || (!environment.moThongBao && environment.chiNhanSu)) return;
      const hub = new signalR.HubConnectionBuilder()
        .withUrl(this.hubUrl, { withCredentials: true })
        .withAutomaticReconnect([0, 2000, 10000, 30000]).build();
      this.hubConnection = hub; this.nguoiDangKetNoi = id;
      hub.on('ThongBaoMoi', (tin: { thongBaoId: string }) => {
        if (this.xacThuc.currentUser()?.nhanVienId === id) this.thongBaoMoiSource.next(tin);
      });
      hub.onreconnecting(() => this.daKetNoi.set(false));
      hub.onreconnected(() => {
        this.daKetNoi.set(true);
        this.thongBaoMoiSource.next({});
      });
      hub.onclose(() => {
        this.daKetNoi.set(false);
        if (this.hubConnection === hub && this.xacThuc.currentUser()?.nhanVienId === id) this.HenKetNoiLai(id);
      });
      try {
        await hub.start();
        this.daKetNoi.set(true);
        this.thongBaoMoiSource.next({});
      } catch {
        this.daKetNoi.set(false);
        this.HenKetNoiLai(id);
      }
    });
  }

  /// <summary>Kết nối lại sau lỗi khởi tạo; chỉ retry khi vẫn là cùng người dùng.</summary>
  private HenKetNoiLai(id: string): void {
    if (this.thuLai) clearTimeout(this.thuLai);
    this.thuLai = setTimeout(() => {
      if (this.xacThuc.currentUser()?.nhanVienId === id) this.CapNhatKetNoi(id);
    }, 5000);
  }

  /// <summary>Ngắt kết nối hiện tại khi rời phiên đăng nhập.</summary>
  public disconnect(): void {
    this.CapNhatKetNoi('');
  }
}
