import { Component, inject, signal, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CuocGoiService } from '../../core/services/cuoc-goi.service';
import { ChatService } from '../../core/services/chat.service';
import { Subscription } from 'rxjs';
import { XacThucStore } from '../../store/xac-thuc.store';
import { ThanhVienPhong } from '../../models/cuoc-goi.model';

export interface RemoteUser extends ThanhVienPhong {
  stream?: MediaStream;
}

@Component({
  selector: 'app-cuoc-goi',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cuoc-goi.component.html',
  styleUrl: './cuoc-goi.component.css'
})
export class CuocGoiComponent implements OnInit, OnDestroy {
  public cuocGoiService = inject(CuocGoiService);
  private chatService = inject(ChatService);
  private xacThucStore = inject(XacThucStore);
  private route = inject(ActivatedRoute);
  public router = inject(Router);

  @ViewChild('localVideo') localVideoRef!: ElementRef<HTMLVideoElement>;

  tenPhong = signal<string>('');
  maPhongNhap = signal<string>('');
  maPhongHienTai = signal<string | null>(null);
  trangThaiKetNoi = signal<string>('Chưa kết nối');
  isDaVaoPhong = signal<boolean>(false);
  isHost = signal<boolean>(false);
  loaiCuocGoi = signal<'audio' | 'video'>('video');
  thongBao = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  remoteUsers = signal<RemoteUser[]>([]);

  isMicOn = signal<boolean>(true);
  isCamOn = signal<boolean>(true);

  private subscriptions = new Subscription();

  async ngOnInit() {
    await this.cuocGoiService.napCauHinhIceServersAsync();
    await this.cuocGoiService.startConnection();
    this.trangThaiKetNoi.set('Đã kết nối SignalR CallHub');

    // Tự động kiểm tra URL queryParams để vào phòng trực tiếp từ tin nhắn chat
    this.subscriptions.add(
      this.route.queryParams.subscribe(params => {
        const maPhong = params['maPhong'];
        if (maPhong) {
          this.isHost.set(params['isHost'] === 'true');
          this.loaiCuocGoi.set(params['loai'] === 'audio' ? 'audio' : 'video');
          if (params['tenPhong']) {
            this.tenPhong.set(params['tenPhong']);
          }
          this.maPhongNhap.set(maPhong);
          this.maPhongHienTai.set(maPhong);

          // Tự động tham gia phòng họp
          setTimeout(() => {
            if (!this.isDaVaoPhong()) {
              this.thamGiaPhong(maPhong);
            }
          }, 600);
        }
      })
    );

    const iceCandidateQueue = new Map<string, any[]>();

    // Sự kiện người mới tham gia
    this.subscriptions.add(
      this.cuocGoiService.userJoined$.subscribe(async (user) => {
        this.thongBao.set(`Thành viên mới vào phòng: ${user.hoTen} (${user.connectionId})`);
        this.remoteUsers.update(list => [...list, { ...user }]);
        
        // SỬA LỖI: Không chủ động gửi Offer ở đây nữa. 
        // Người mới tham gia (Newcomer) sẽ quét những người đã ở trong phòng và gửi Offer tới họ.
        // Tránh tình trạng cả 2 bên cùng lúc gửi Offer cho nhau (Lỗi InvalidStateError: stable).
      })
    );

    // Sự kiện người khác rời phòng
    this.subscriptions.add(
      this.cuocGoiService.userLeft$.subscribe((connId) => {
        this.thongBao.set(`Thành viên đã rời phòng: (${connId})`);
        this.remoteUsers.update(users => users.filter(s => s.connectionId !== connId));
        this.cuocGoiService.cleanupPeerConnection(connId);
        iceCandidateQueue.delete(connId);
      })
    );

    // Sự kiện phòng họp bị đóng bởi chủ phòng
    this.subscriptions.add(
      this.cuocGoiService.phongDaDong$.subscribe((msg) => {
        this.errorMessage.set(null);
        this.thongBao.set(msg || 'Phòng họp đã được kết thúc bởi chủ phòng.');
        this.thoatPhong();
      })
    );

    // Xử lý nhận SDP Offer
    this.subscriptions.add(
      this.cuocGoiService.receiveOffer$.subscribe(async (data) => {
        let pc = this.cuocGoiService.peerConnections.get(data.fromConnectionId);
        if (!pc) {
          pc = this.cuocGoiService.createPeerConnection(data.fromConnectionId);
        }
        
        await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(data.offer)));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.cuocGoiService.guiAnswer(data.fromConnectionId, JSON.stringify(answer));

        // Xử lý hàng đợi ICE sau khi có RemoteDescription
        const queue = iceCandidateQueue.get(data.fromConnectionId);
        if (queue && queue.length > 0) {
          for (const candidate of queue) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          iceCandidateQueue.delete(data.fromConnectionId);
        }
      })
    );

    // Xử lý nhận SDP Answer
    this.subscriptions.add(
      this.cuocGoiService.receiveAnswer$.subscribe(async (data) => {
        const pc = this.cuocGoiService.peerConnections.get(data.fromConnectionId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(data.answer)));
          
          // Xử lý hàng đợi ICE sau khi có RemoteDescription
          const queue = iceCandidateQueue.get(data.fromConnectionId);
          if (queue && queue.length > 0) {
            for (const candidate of queue) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
            iceCandidateQueue.delete(data.fromConnectionId);
          }
        }
      })
    );

    // Xử lý nhận ICE Candidate
    this.subscriptions.add(
      this.cuocGoiService.receiveIceCandidate$.subscribe(async (data) => {
        const pc = this.cuocGoiService.peerConnections.get(data.fromConnectionId);
        const candidate = JSON.parse(data.candidate);
        
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.error('Error adding ICE candidate', e);
          }
        } else {
          // Xếp hàng nếu chưa có RemoteDescription
          const queue = iceCandidateQueue.get(data.fromConnectionId) || [];
          queue.push(candidate);
          iceCandidateQueue.set(data.fromConnectionId, queue);
        }
      })
    );

    // Xử lý nhận Remote Stream
    this.subscriptions.add(
      this.cuocGoiService.remoteStream$.subscribe((data) => {
        this.remoteUsers.update(users => {
          return users.map(u => {
            if (u.connectionId === data.connectionId) {
              return { ...u, stream: data.stream };
            }
            return u;
          });
        });
      })
    );

    // Xử lý thay đổi trạng thái thiết bị của người khác
    this.subscriptions.add(
      this.cuocGoiService.deviceStateChanged$.subscribe((data) => {
        this.remoteUsers.update(users => {
          return users.map(u => {
            if (u.connectionId === data.connectionId) {
              return { ...u, isMicOn: data.isMicOn, isCamOn: data.isCamOn };
            }
            return u;
          });
        });
      })
    );
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    this.cuocGoiService.stopConnection();
  }

  async batCameraMicro() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      this.cuocGoiService.localStream = stream;
      this.isCamOn.set(true);
      this.isMicOn.set(true);
    } catch (err: any) {
      console.warn('[WebRTC] Không thể truy cập cả Video và Audio thật, thử fallback:', err);
      // Nếu Camera đang bị chiếm bởi tab khác trên cùng 1 máy (NotReadableError: Device in use)
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
        const canvasStream = this.taoCanvasStreamGiaLap();
        const combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...audioStream.getAudioTracks()
        ]);
        this.cuocGoiService.localStream = combinedStream;
        this.isCamOn.set(true);
        this.isMicOn.set(true);
        this.thongBao.set('Camera vật lý đang mở ở tab khác. Đã bật camera mô phỏng để gọi thử nghiệm.');
      } catch (fallbackErr) {
        console.warn('[WebRTC] Fallback sang hoàn toàn Canvas Stream:', fallbackErr);
        const canvasStream = this.taoCanvasStreamGiaLap();
        this.cuocGoiService.localStream = canvasStream;
        this.isCamOn.set(true);
        this.isMicOn.set(false);
        this.thongBao.set('Đang sử dụng luồng hình ảnh mô phỏng cho thử nghiệm đa tab.');
      }
    }
  }

  /// Tạo luồng video giả lập từ HTML5 Canvas khi Camera phần cứng bị chiếm dụng trên cùng 1 máy
  private taoCanvasStreamGiaLap(): MediaStream {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    const user = this.xacThucStore.currentUser();
    const ten = user?.hoTen || 'Thành viên';
    let frame = 0;

    const draw = () => {
      if (!ctx) return;
      frame++;
      
      // Nền chuyển màu Gradient hiện đại
      const grad = ctx.createLinearGradient(0, 0, 640, 480);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 640, 480);

      // Vòng tròn Avatar có hiệu ứng đập nhẹ
      const radius = 70 + Math.sin(frame * 0.1) * 3;
      ctx.beginPath();
      ctx.arc(320, 190, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#6366f1';
      ctx.fill();

      // Chữ cái đầu tên
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ten.charAt(0).toUpperCase(), 320, 190);

      // Tên thành viên
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(ten, 320, 310);

      // Thông báo đang thử nghiệm
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#a5b4fc';
      ctx.fillText('📡 (Luồng thử nghiệm trên cùng 1 máy)', 320, 350);
    };

    draw();
    setInterval(draw, 100);

    return (canvas as any).captureStream(15);
  }

  toggleMic() {
    const stream = this.cuocGoiService.localStream;
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        this.isMicOn.set(audioTrack.enabled);
        this.cuocGoiService.capNhatTrangThaiThietBi(this.isMicOn(), this.isCamOn());
      }
    }
  }

  toggleCam() {
    const stream = this.cuocGoiService.localStream;
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        this.isCamOn.set(videoTrack.enabled);
        this.cuocGoiService.capNhatTrangThaiThietBi(this.isMicOn(), this.isCamOn());
      }
    }
  }

  taoPhongHopMoi() {
    const ten = this.tenPhong().trim() || 'Phòng Họp Trực Tuyến';
    this.errorMessage.set(null);

    this.cuocGoiService.taoPhongHop({ tenPhong: ten }).subscribe({
      next: (res) => {
        this.maPhongHienTai.set(res.maPhong);
        this.thamGiaPhong(res.maPhong);
      },
      error: (err) => {
        this.errorMessage.set('Không thể tạo phòng họp: ' + (err.error?.message || err.message));
      }
    });
  }

  thamGiaPhongBangMa() {
    const ma = this.maPhongNhap().trim().toUpperCase();
    if (!ma) return;

    this.errorMessage.set(null);

    this.cuocGoiService.layThongTinPhong(ma).subscribe({
      next: (res) => {
        this.maPhongHienTai.set(res.maPhong);
        this.thamGiaPhong(res.maPhong);
      },
      error: (err) => {
        this.errorMessage.set('Mã phòng không hợp lệ hoặc không tồn tại!');
      }
    });
  }

  private async thamGiaPhong(maPhong: string) {
    const user = this.xacThucStore.currentUser();
    const tenHienThi = user ? user.hoTen : 'Khách ' + Math.floor(Math.random() * 100);
    const taiKhoanId = (user && user.taiKhoanId) ? user.taiKhoanId : 'USER_' + Math.floor(Math.random() * 1000);
    
    // Khởi động Camera/Mic trước khi vào phòng để luồng có sẵn
    await this.batCameraMicro();

    try {
      const existingUsers = await this.cuocGoiService.thamGiaPhong(maPhong, taiKhoanId, tenHienThi);
      this.remoteUsers.set(existingUsers);
      
      // Chủ động tạo kết nối gửi Offer tới NHỮNG NGƯỜI ĐÃ Ở SẴN trong phòng
      for (const target of existingUsers) {
          const pc = this.cuocGoiService.createPeerConnection(target.connectionId);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          this.cuocGoiService.guiOffer(target.connectionId, JSON.stringify(offer));
      }

      this.isDaVaoPhong.set(true);
      this.thongBao.set(`Đã tham gia phòng họp thành công! Mã phòng: ${maPhong}`);
    } catch (err: any) {
      this.errorMessage.set('Lỗi vào phòng: ' + (err.message || 'Phòng đã đầy hoặc có lỗi hệ thống.'));
      // Dừng luồng camera/micro cục bộ since we failed to join
      if (this.cuocGoiService.localStream) {
        this.cuocGoiService.localStream.getTracks().forEach(t => t.stop());
        this.cuocGoiService.localStream = null;
      }
    }
  }

  thoatPhong() {
    const maPhong = this.maPhongHienTai();
    if (maPhong) {
      this.cuocGoiService.roiPhong(maPhong);
    }

    // Dọn dẹp trạng thái cục bộ
    this.remoteUsers.set([]);
    this.isDaVaoPhong.set(false);
    this.maPhongHienTai.set(null);
    this.thongBao.set('Đã rời khỏi phòng họp.');
    this.errorMessage.set(null);
    
    // Dừng luồng camera/micro cục bộ
    if (this.cuocGoiService.localStream) {
      this.cuocGoiService.localStream.getTracks().forEach(t => t.stop());
      this.cuocGoiService.localStream = null;
    }
    
    // Ngắt toàn bộ P2P session hiện tại (nhưng giữ WebSocket)
    this.cuocGoiService.peerConnections.forEach(pc => pc.close());
    this.cuocGoiService.peerConnections.clear();
  }

  quayLaiTinNhan() {
    this.thoatPhong();
    this.router.navigate(['/tin-nhan']);
  }

  /// Dành cho Chủ phòng: Kết thúc và đóng hoàn toàn phòng họp
  async ketThucVaXoaPhong() {
    const maPhong = this.maPhongHienTai();
    if (!maPhong) return;

    if (!confirm('Bạn có chắc chắn muốn kết thúc và đóng phòng họp này cho toàn bộ thành viên?')) {
      return;
    }

    try {
      await this.cuocGoiService.dongPhongHop(maPhong);
    } catch (e) {
      console.warn('Lỗi gọi signalr đóng phòng:', e);
    }

    const cuocTroChuyenId = this.route.snapshot.queryParams['cuocTroChuyenId'];
    if (cuocTroChuyenId) {
      const user = this.xacThucStore.currentUser();
      const nguoiGoi = user?.hoTen || user?.email || 'Chủ phòng';
      this.chatService.guiTinNhan({
        cuocTroChuyenId: cuocTroChuyenId,
        noiDung: `[CALL_ENDED]:${maPhong}:${this.loaiCuocGoi()}:${nguoiGoi}`,
        loaiNoiDung: 'text'
      }).subscribe();
    }

    this.cuocGoiService.ketThucPhong(maPhong).subscribe({
      next: () => {
        this.thoatPhong();
        this.thongBao.set('Đã kết thúc và đóng phòng họp thành công.');
      },
      error: () => {
        this.thoatPhong();
      }
    });
  }

  isDanhSachMo = signal<boolean>(false);
  daSaoChep = signal<boolean>(false);

  toggleDanhSach() {
    this.isDanhSachMo.set(!this.isDanhSachMo());
  }

  saoChepMaPhong() {
    const ma = this.maPhongHienTai();
    if (ma) {
      navigator.clipboard.writeText(ma);
      this.daSaoChep.set(true);
      this.thongBao.set('Đã sao chép mã phòng: ' + ma);
      setTimeout(() => this.daSaoChep.set(false), 2500);
    }
  }

  saoChepLinkPhong() {
    const ma = this.maPhongHienTai();
    if (ma) {
      const link = `${window.location.origin}/cuoc-goi?maPhong=${ma}&loai=${this.loaiCuocGoi()}`;
      navigator.clipboard.writeText(link);
      this.daSaoChep.set(true);
      this.thongBao.set('Đã sao chép đường link tham gia phòng họp!');
      setTimeout(() => this.daSaoChep.set(false), 2500);
    }
  }
}

