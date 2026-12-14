import { Injectable, signal, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { Subject } from 'rxjs';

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

  constructor() {
    if (!environment.chiNhanSu) this.initializeSignalR();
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

  // ✅ NEW: Initialize SignalR connection
  private initializeSignalR() {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      return;
    }

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        withCredentials: true  // ✅ Gửi cookies (AccessToken) tự động
      })
      .withAutomaticReconnect()
      .build();

    // Đăng ký sự kiện
    this.registerSignalREvents();

    // Bắt đầu kết nối
    this.hubConnection
      .start()
      .then(() => {
        console.log('✅ [ThongBaoService] Connected to SignalR hub: /thongbaohub');
      })
      .catch(err => {
        console.error('❌ [ThongBaoService] Error connecting to SignalR:', err);
      });
  }

  private registerSignalREvents() {
    if (!this.hubConnection) return;

    // ✅ CRITICAL: Lắng nghe sự kiện "NhanDonTuMoi" từ Backend
    this.hubConnection.on('NhanDonTuMoi', (data: DonTuMoiEvent) => {
      console.log('🔔 [ThongBaoService] Nhận sự kiện NhanDonTuMoi:', data);
      
      // Broadcast sự kiện để các component lắng nghe
      this.donTuMoiSource.next(data);
      
      // Hiển thị toast thông báo
      this.info(
        'Đơn từ mới',
        `${data.tenNhanVien} đã gửi đơn ${data.loaiDon.toLowerCase()}`
      );
    });

    // Xử lý khi mất kết nối
    this.hubConnection.onreconnecting((error) => {
      console.warn('⚠️ [ThongBaoService] Mất kết nối SignalR, đang thử kết nối lại...', error);
    });

    // Xử lý khi kết nối lại thành công
    this.hubConnection.onreconnected((connectionId) => {
      console.log('✅ [ThongBaoService] Đã kết nối lại SignalR thành công!', connectionId);
    });

    // Xử lý khi kết nối đóng hoàn toàn
    this.hubConnection.onclose((error) => {
      console.error('❌ [ThongBaoService] Kết nối SignalR đã đóng:', error);
    });
  }

  // ✅ Cleanup khi destroy
  public disconnect() {
    if (this.hubConnection) {
      this.hubConnection.stop();
      this.hubConnection = null;
    }
  }
}
