import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import * as signalR from '@microsoft/signalr';
import { CuocTroChuyenDto, GuiTinNhanRequest, TinNhanMoiEvent, TinNhanResponse } from '../../models/chat.model';
import { XacThucStore } from '../../store/xac-thuc.store';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private http = inject(HttpClient);
  private store = inject(XacThucStore);
  
  private baseUrl = `${environment.apiUrl}/chat`;
  private hubUrl = environment.apiUrl.replace('/api', '/chathub');
  
  private hubConnection: signalR.HubConnection | null = null;

  // Observables for components to subscribe
  private tinNhanMoiSource = new Subject<TinNhanMoiEvent>();
  public tinNhanMoi$ = this.tinNhanMoiSource.asObservable();

  private messageEditedSource = new Subject<any>();
  public messageEdited$ = this.messageEditedSource.asObservable();

  private messageRecalledSource = new Subject<any>();
  public messageRecalled$ = this.messageRecalledSource.asObservable();

  // 1. REST API
  getDanhSachCuocTroChuyen(): Observable<CuocTroChuyenDto[]> {
    return this.http.get<CuocTroChuyenDto[]>(`${this.baseUrl}/cuoc-tro-chuyen`);
  }

  getLichSuTinNhan(cuocTroChuyenId: string, skip: number = 0, take: number = 50): Observable<TinNhanResponse[]> {
    return this.http.get<TinNhanResponse[]>(`${this.baseUrl}/cuoc-tro-chuyen/${cuocTroChuyenId}/tin-nhan?skip=${skip}&take=${take}`);
  }

  guiTinNhan(request: GuiTinNhanRequest): Observable<TinNhanResponse> {
    return this.http.post<TinNhanResponse>(`${this.baseUrl}/tin-nhan`, request);
  }

  danhDauDaDoc(cuocTroChuyenId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/cuoc-tro-chuyen/${cuocTroChuyenId}/danh-dau-da-doc`, {});
  }

  taoHoacLayCuocTroChuyenTrucTiep(receiverId: string, receiverName: string = 'Chat 1-1'): Observable<CuocTroChuyenDto> {
    return this.http.post<CuocTroChuyenDto>(`${this.baseUrl}/cuoc-tro-chuyen/truc-tiep`, { receiverId, receiverName });
  }

  taoCuocTroChuyenNhom(request: import('../../models/chat.model').TaoCuocTroChuyenNhomRequest): Observable<CuocTroChuyenDto> {
    return this.http.post<CuocTroChuyenDto>(`${this.baseUrl}/cuoc-tro-chuyen/nhom`, request);
  }

  themThanhVienVaoNhom(cuocTroChuyenId: string, thanhVienIds: string[]): Observable<CuocTroChuyenDto> {
    return this.http.post<CuocTroChuyenDto>(`${this.baseUrl}/cuoc-tro-chuyen/${cuocTroChuyenId}/thanh-vien`, { thanhVienIds });
  }

  xoaThanhVienKhoiNhom(cuocTroChuyenId: string, memberId: string): Observable<CuocTroChuyenDto> {
    return this.http.delete<CuocTroChuyenDto>(`${this.baseUrl}/cuoc-tro-chuyen/${cuocTroChuyenId}/thanh-vien/${memberId}`);
  }

  chinhSuaTinNhan(id: string, noiDung: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/tin-nhan/${id}`, { noiDung });
  }

  thuHoiTinNhan(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/tin-nhan/${id}`);
  }

  public currentConversationId: string | null = null;

  // 2. SignalR Connection
  public async startConnection(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      return;
    }

    if (this.hubConnection?.state === signalR.HubConnectionState.Connecting) {
      return;
    }

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        withCredentials: true
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .build();

    // 1. Sự kiện đang kết nối lại (mạng chập chờn / rớt tạm thời)
    this.hubConnection.onreconnecting((error) => {
      console.warn('⚠️ Mất kết nối SignalR ChatHub, đang thử kết nối lại...', error);
    });

    // 2. Sự kiện kết nối lại thành công -> Tự động Join lại phòng chat hiện tại
    this.hubConnection.onreconnected(async (connectionId) => {
      console.log('✅ Đã kết nối lại SignalR ChatHub thành công! ConnectionId mới:', connectionId);
      if (this.currentConversationId) {
        await this.joinChat(this.currentConversationId);
      }
    });

    // 3. Sự kiện kết nối đóng hoàn toàn (thất bại sau các lần thử lại)
    this.hubConnection.onclose((error) => {
      console.error('❌ Kết nối SignalR ChatHub đã đóng:', error);
    });

    try {
      await this.hubConnection.start();
      console.log('✅ SignalR ChatHub Connected');
      this.registerSignalREvents();
      if (this.currentConversationId) {
        await this.joinChat(this.currentConversationId);
      }
    } catch (err) {
      console.error('❌ Error while starting SignalR ChatHub connection:', err);
    }
  }

  public stopConnection() {
    if (this.hubConnection) {
      this.hubConnection.stop();
      this.hubConnection = null;
    }
  }

  private registerSignalREvents() {
    if (!this.hubConnection) return;

    this.hubConnection.off('NhanTinNhanMoi');
    this.hubConnection.off('MessageEdited');
    this.hubConnection.off('MessageRecalled');

    this.hubConnection.on('NhanTinNhanMoi', (data: TinNhanMoiEvent) => {
      console.log('📩 [SignalR] Nhận tin nhắn mới:', data);
      this.tinNhanMoiSource.next(data);
    });

    this.hubConnection.on('MessageEdited', (data: any) => {
      this.messageEditedSource.next(data);
    });

    this.hubConnection.on('MessageRecalled', (data: any) => {
      this.messageRecalledSource.next(data);
    });
  }

  public async joinChat(cuocTroChuyenId: string): Promise<void> {
    if (!cuocTroChuyenId) return;
    this.currentConversationId = cuocTroChuyenId;

    if (!this.hubConnection || this.hubConnection.state === signalR.HubConnectionState.Disconnected) {
      await this.startConnection();
    }

    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.hubConnection.invoke('JoinChat', cuocTroChuyenId);
        console.log(`✅ [SignalR] Đã tham gia phòng chat: ${cuocTroChuyenId}`);
      } catch (err) {
        console.warn('⚠️ SignalR JoinChat warning:', err);
      }
    }
  }

  public async leaveChat(cuocTroChuyenId: string): Promise<void> {
    if (this.currentConversationId === cuocTroChuyenId) {
      this.currentConversationId = null;
    }
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.hubConnection.invoke('LeaveChat', cuocTroChuyenId);
      } catch (err) {
        console.warn('⚠️ SignalR LeaveChat warning:', err);
      }
    }
  }
}
