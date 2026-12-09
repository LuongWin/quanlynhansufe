import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import * as signalR from '@microsoft/signalr';
import { CuocGoiResponse, TaoCuocGoiRequest, ThanhVienPhong, WebRtcConfigResponse } from '../../models/cuoc-goi.model';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class CuocGoiService {
  private http = inject(HttpClient);
  
  private baseUrl = `${environment.apiUrl}/cuoc-goi`;
  private hubUrl = environment.apiUrl.replace('/api', '/callhub');
  
  private hubConnection: signalR.HubConnection | null = null;

  public userJoined$ = new Subject<ThanhVienPhong>();
  public userLeft$ = new Subject<string>();
  public receiveOffer$ = new Subject<{ fromConnectionId: string; offer: string }>();
  public receiveAnswer$ = new Subject<{ fromConnectionId: string; answer: string }>();
  public receiveIceCandidate$ = new Subject<{ fromConnectionId: string; candidate: string }>();
  public deviceStateChanged$ = new Subject<{ connectionId: string; isMicOn: boolean; isCamOn: boolean }>();
  public phongDaDong$ = new Subject<string>();

  // WebRTC State
  public localStream: MediaStream | null = null;
  public peerConnections = new Map<string, RTCPeerConnection>();
  public remoteStream$ = new Subject<{ connectionId: string; stream: MediaStream }>();

  // Cấu hình STUN/TURN Server mặc định (Dự phòng)
  private rtcConfig: RTCConfiguration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      {
        urls: [
          'turn:openrelay.metered.ca:80',
          'turn:openrelay.metered.ca:443',
          'turn:openrelay.metered.ca:443?transport=tcp'
        ],
        username: 'openrelayproject',
        credential: 'openrelayproject'
      }
    ],
    iceCandidatePoolSize: 10
  };

  // 1. REST API
  layDanhSachIceServers(): Observable<WebRtcConfigResponse> {
    return this.http.get<WebRtcConfigResponse>(`${this.baseUrl}/ice-servers`);
  }

  /// Nạp cấu hình STUN/TURN ICE Servers từ máy chủ Backend
  async napCauHinhIceServersAsync(): Promise<RTCConfiguration> {
    try {
      const res = await firstValueFrom(this.layDanhSachIceServers());
      if (res && res.iceServers && res.iceServers.length > 0) {
        this.rtcConfig = {
          iceServers: res.iceServers.map(server => ({
            urls: server.urls,
            username: server.username,
            credential: server.credential
          })),
          iceCandidatePoolSize: 10
        };
        console.log('[WebRTC] Đã nạp thành công cấu hình ICE Servers từ Backend:', this.rtcConfig.iceServers);
      }
    } catch (err) {
      console.warn('[WebRTC] Không thể nạp ICE Servers từ Backend, sử dụng cấu hình STUN dự phòng:', err);
    }
    return this.rtcConfig;
  }

  taoPhongHop(request: TaoCuocGoiRequest): Observable<CuocGoiResponse> {
    return this.http.post<CuocGoiResponse>(`${this.baseUrl}/tao-phong`, request);
  }

  layThongTinPhong(maPhong: string): Observable<CuocGoiResponse> {
    return this.http.get<CuocGoiResponse>(`${this.baseUrl}/thong-tin/${maPhong}`);
  }

  ketThucPhong(maPhong: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/ket-thuc-phong/${maPhong}`, {});
  }

  // 2. SignalR Connection
  public async startConnection(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      return;
    }

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        withCredentials: true
      })
      .withAutomaticReconnect()
      .build();

    this.registerSignalREvents();

    try {
      await this.hubConnection.start();
      console.log('CallHub SignalR Connected');
    } catch (err) {
      console.error('Error starting CallHub connection:', err);
    }
  }

  public async thamGiaPhong(maPhong: string, taiKhoanId: string, hoTen: string): Promise<ThanhVienPhong[]> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      return await this.hubConnection.invoke('ThamGiaPhongAsync', maPhong, taiKhoanId, hoTen);
    }
    return [];
  }

  public async roiPhong(maPhong: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('RoiPhongAsync', maPhong);
    }
  }

  public async guiOffer(targetConnectionId: string, offer: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('GuiOfferAsync', targetConnectionId, offer);
    }
  }

  public async guiAnswer(targetConnectionId: string, answer: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('GuiAnswerAsync', targetConnectionId, answer);
    }
  }

  public async guiIceCandidate(targetConnectionId: string, candidate: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('GuiIceCandidateAsync', targetConnectionId, candidate);
    }
  }

  public async capNhatTrangThaiThietBi(isMicOn: boolean, isCamOn: boolean): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('CapNhatTrangThaiThietBiAsync', isMicOn, isCamOn);
    }
  }

  // WebRTC P2P
  public createPeerConnection(targetConnectionId: string): RTCPeerConnection {
    const pc = new RTCPeerConnection(this.rtcConfig);
    this.peerConnections.set(targetConnectionId, pc);

    // Lắng nghe trạng thái kết nối ICE (Connected, Failed, Disconnected)
    pc.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] Trạng thái ICE với (${targetConnectionId}): ${pc.iceConnectionState}`);
      if (pc.iceConnectionState === 'failed') {
        console.warn(`[WebRTC] ICE Connection thất bại với (${targetConnectionId}), tự động kích hoạt restartIce()`);
        try {
          pc.restartIce();
        } catch (err) {
          console.error('[WebRTC] Lỗi khi restartIce():', err);
        }
      }
    };

    // Lắng nghe lỗi ứng viên ICE nếu có tường lửa chặn
    pc.onicecandidateerror = (event: any) => {
      console.warn(`[WebRTC] ICE Candidate Error với (${targetConnectionId}):`, event.errorText, event.url);
    };

    // Gửi ICE Candidate cho đối phương
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.guiIceCandidate(targetConnectionId, JSON.stringify(event.candidate));
      }
    };

    // Nhận stream từ đối phương
    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        this.remoteStream$.next({ connectionId: targetConnectionId, stream: event.streams[0] });
      }
    };

    // Add local tracks vào connection
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream!);
      });
    }

    return pc;
  }

  public cleanupPeerConnection(connectionId: string) {
    const pc = this.peerConnections.get(connectionId);
    if (pc) {
      pc.close();
      this.peerConnections.delete(connectionId);
    }
  }

  public stopConnection() {
    if (this.hubConnection) {
      this.hubConnection.stop();
      this.hubConnection = null;
    }
    // Cleanup local stream & peers
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop());
      this.localStream = null;
    }
    this.peerConnections.forEach(pc => pc.close());
    this.peerConnections.clear();
  }

  private registerSignalREvents() {
    if (!this.hubConnection) return;

    this.hubConnection.on('UserJoined', (data: ThanhVienPhong) => {
      this.userJoined$.next(data);
    });

    this.hubConnection.on('UserLeft', (connectionId: string) => {
      this.userLeft$.next(connectionId);
    });

    this.hubConnection.on('ReceiveOffer', (fromConnectionId: string, offer: string) => {
      this.receiveOffer$.next({ fromConnectionId, offer });
    });

    this.hubConnection.on('ReceiveAnswer', (fromConnectionId: string, answer: string) => {
      this.receiveAnswer$.next({ fromConnectionId, answer });
    });

    this.hubConnection.on('ReceiveIceCandidate', (fromConnectionId: string, candidate: string) => {
      this.receiveIceCandidate$.next({ fromConnectionId, candidate });
    });

    this.hubConnection.on('DeviceStateChanged', (connectionId: string, isMicOn: boolean, isCamOn: boolean) => {
      this.deviceStateChanged$.next({ connectionId, isMicOn, isCamOn });
    });

    this.hubConnection.on('PhongDaDong', (msg: string) => {
      this.phongDaDong$.next(msg);
    });
  }

  public async dongPhongHop(maPhong: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('DongPhongHopAsync', maPhong);
    }
  }
}
