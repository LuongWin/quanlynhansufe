import { Component, OnInit, OnDestroy, ViewChild, ElementRef, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { TienIchChatComponent } from './tien-ich-chat.component';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { XacThucStore } from '../../store/xac-thuc.store';
import { BanNhapChat, DuocDanhDauDoc, HoiThoaiChat, HopNhatTin, LienHeChat, ThanhVienChat,
  TinChoGuiChat, TinNhanChat, TrangDongBoChat, TrangHoiThoaiChat, TepChoTaiChat, TepDinhKemChat, NhanChat } from './mo-hinh-tro-chuyen';

@Component({
  selector: 'app-tro-chuyen', standalone: true, imports: [CommonModule, FormsModule, TienIchChatComponent],
  templateUrl: './tro-chuyen.component.html', styleUrl: './tro-chuyen.component.css'
})
export class TroChuyenComponent implements OnInit, OnDestroy {
  @ViewChild('danhSachTin') danhSachTin?: ElementRef<HTMLDivElement>;
  @ViewChild('oSoanTin') oSoanTin?: ElementRef<HTMLTextAreaElement>;
  private http = inject(HttpClient);
  private xacThuc = inject(XacThucStore);
  private tuyen = inject(ActivatedRoute);
  private thongBao = inject(ThongBaoService);
  private boHienDien?: ReturnType<typeof setInterval>;
  private lanNhap = 0;
  private dangDocHienDien = false;
  private mocNguCanh?: number;
  private diaChi = environment.apiUrl + '/chat';
  private ketNoi?: signalR.HubConnection;
  private boHen?: ReturnType<typeof setInterval>;
  private henTim?: ReturnType<typeof setTimeout>;
  private daDung = false;
  private phienChon = 0;
  private phienTim = 0;
  private phienDanhSach = 0;
  private phienBanDaTai = '';
  private luotLamMoi?: Promise<void>;
  private canLamMoi = false;
  private dangDoiCuon = false;
  private khoaDaDoc = new Set<string>();
  private suKienDaNhan = new Set<string>();
  private banNhapTheoNhom = new Map<string, BanNhapChat>();
  hoiThoai: HoiThoaiChat[] = [];
  dangChon?: HoiThoaiChat;
  tinNhan: TinNhanChat[] = [];
  banNhap: BanNhapChat = { noiDung: '' };
  hangDoi: TinChoGuiChat[] = [];
  loi = ''; dangThaoTac = false; daKetNoi = false; dangTaiTin = false; dangTaiDanhSach = false;
  conTinCu = false; conHoiThoai = false; soTrangDaTai = 30; soTinMoi = 0;
  tuKhoaHoiThoai = ''; chiChuaDoc = false; moThongTin = false; tabThongTin = 'thanh-vien';
  mocChuaDoc = 0; coTinChuaDoc = false; menuTin = '';
  cheDo: '' | 'truc-tiep' | 'tao-nhom' | 'them-nguoi' = '';
  lienHe: LienHeChat[] = []; daChon = new Map<string, LienHeChat>(); dangTim = false;
  tuKhoaLienHe = ''; tenNhomMoi = ''; moTaNhomMoi = ''; choXemLichSu = false;
  tenNhom = ''; moTaNhom = ''; nguoiKeNhiem = '';
  anhXem?: { id: string; url: string; ten: string };
  dangMoTep = '';
  tienIch = ''; tinTienIch?: TinNhanChat; tinNoiBat = ''; conTinMoi = false;
  viTriMenu = {trai:80,tren:90};
  trucTuyen: string[] = []; dangNhap: string[] = []; locNhan = '';
  nhanCuaToi: NhanChat[] = [];
  /// Tổng hợp nhãn riêng đang có trong các hội thoại đã tải.
  get cacNhan() { return this.nhanCuaToi; }
  /// Chuyển danh tính đang nhập thành tên thành viên trong hội thoại hiện tại.
  get tenDangNhap() { return this.dangChon?.thanhVien.filter(n=>this.dangNhap.includes(n.taiKhoanId)).map(n=>n.hoTen).join(', ') || ''; }
  /// Chặn gửi cả nhóm tệp cho tới khi mọi tệp đều tải thành công hoặc được bỏ.
  get coTepChuaXong() { return !!this.banNhap.cacTep?.some(t=>t.trangThai!=='xong'); }
  xacNhan?: { tieuDe: string; noiDung: string; nut: string; nguyHiem: boolean; thucHien: () => Promise<void> };

  get taiKhoanId() { return this.xacThuc.currentUser()?.taiKhoanId; }
  get duocGui() { return !!this.dangChon && !this.dangChon.daLuuTru && (!this.dangChon.chiQuanTriNhanTin || this.dangChon.vaiTroCuaToi > 0); }
  get hoiThoaiHienThi() { return this.hoiThoai.filter(nhom => (!this.chiChuaDoc || nhom.soTinNhanChuaDoc > 0) && (!this.locNhan || nhom.nhan?.some(n=>n.id===this.locNhan))); }
  get tinChoGui() { return this.hangDoi.filter(tin => tin.yeuCau.cuocTroChuyenId === this.dangChon?.id); }
  get tepTrongHoiThoai() { return this.tinNhan.filter(tin => tin.tepId && !tin.daThuHoi).slice().reverse(); }

  /// Khởi tạo kết nối và đọc bù qua API khi mất tín hiệu thời gian thực.
  async ngOnInit() {
    await this.LamMoiAsync();
    void this.TaiNhanRiengAsync();
    if (this.daDung) return;
    this.ketNoi = new signalR.HubConnectionBuilder()
      .withUrl(environment.apiUrl.replace(/\/api\/?$/, '') + '/chathub', { withCredentials: true })
      .withAutomaticReconnect([0, 2000, 5000, 10000]).build();
    this.ketNoi.on('ChatCapNhat', (suKien: { maSuKien: string; cuocTroChuyenId: string; hanhDong: string }) => {
      if (this.suKienDaNhan.has(suKien.maSuKien)) return;
      if (this.suKienDaNhan.size > 200) this.suKienDaNhan.clear();
      this.suKienDaNhan.add(suKien.maSuKien); void this.NhanCapNhatAsync(suKien);
    });
    this.ketNoi.onreconnecting(() => this.daKetNoi = false);
    this.ketNoi.onclose(() => this.daKetNoi = false);
    this.ketNoi.onreconnected(() => { this.daKetNoi = true; void this.LamMoiAsync(); });
    await this.KetNoiAsync();
    if (this.daDung) { void this.ketNoi.stop(); return; }
    this.boHen = setInterval(() => { void this.LamMoiAsync(); void this.KetNoiAsync(); }, 15000);
    this.boHienDien = setInterval(()=>void this.TaiHienDienAsync(),5000);
    const id=this.tuyen.snapshot.queryParamMap.get('hoiThoai');
    if(id){try{const nhom=await firstValueFrom(this.http.get<HoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/${id}`));await this.ChonHoiThoaiAsync(nhom);}catch(loi){this.BaoLoi(loi);}}
  }

  /// Chỉ báo tin mới sau khi xác nhận lại thành viên và tùy chọn tắt thông báo của người nhận.
  async NhanCapNhatAsync(suKien:{cuocTroChuyenId:string;hanhDong:string}){
    await this.LamMoiAsync();if(this.daDung||!['TinMoi','TaoBinhChon'].includes(suKien.hanhDong))return;
    const nhom=this.hoiThoai.find(n=>n.id===suKien.cuocTroChuyenId);
    if(!nhom||nhom.tatThongBao||!nhom.soTinNhanChuaDoc||nhom.tinNhanMoiNhat?.nguoiGuiId===this.taiKhoanId)return;
    if(this.dangChon?.id===nhom.id&&!document.hidden&&document.hasFocus())return;
    this.thongBao.info('Tin nhắn mới',`Có trao đổi mới trong ${nhom.tenCuocTroChuyen}.`);
  }

  /// Giải phóng kết nối, bộ hẹn giờ và ảnh tạm khi rời màn hình.
  ngOnDestroy() {
    this.daDung = true; this.phienChon++;
    if (this.boHen) clearInterval(this.boHen);
    if (this.boHienDien) clearInterval(this.boHienDien);
    if (this.henTim) clearTimeout(this.henTim);
    void this.ketNoi?.stop(); this.DongAnh();
  }

  /// Kết nối lại sau khi SignalR đã kết thúc chuỗi tự thử.
  private async KetNoiAsync() {
    if (this.daDung || this.ketNoi?.state !== signalR.HubConnectionState.Disconnected) return;
    try { await this.ketNoi.start(); this.daKetNoi = true; await this.LamMoiAsync(); }
    catch { this.daKetNoi = false; }
  }

  /// Gộp yêu cầu làm mới nhưng không bỏ mất sự kiện đến giữa một lượt đọc.
  async LamMoiAsync() {
    if (this.daDung) return;
    this.canLamMoi = true;
    if (this.luotLamMoi) return this.luotLamMoi;
    this.luotLamMoi = (async () => {
      do {
        this.canLamMoi = false;
        try {
          await this.TaiDanhSachAsync();
          const nhom = this.dangChon, phien = this.phienChon;
          if (nhom) await this.TaiHoiThoaiAsync(nhom.id, phien);
        } catch (loi) { if (!this.daDung) this.BaoLoi(loi); }
      } while (this.canLamMoi && !this.daDung);
    })();
    try { await this.luotLamMoi; } finally { this.luotLamMoi = undefined; }
  }

  /// Nạp lại số trang đã mở; loại bản trả về cũ khi đổi từ khóa tìm kiếm.
  async TaiDanhSachAsync() {
    const phien = ++this.phienDanhSach, tuKhoa = this.tuKhoaHoiThoai;
    const ketQua: HoiThoaiChat[] = [];
    let boQua = 0, conTiep = true;
    this.dangTaiDanhSach = true;
    try {
      while (conTiep && boQua < this.soTrangDaTai) {
        const params:Record<string,string|number>={boQua,soLuong:30,q:tuKhoa};if(this.locNhan)params['nhanId']=this.locNhan;
        const trang = await firstValueFrom(this.http.get<TrangHoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/phan-trang`,{params}));
        if (this.daDung || phien !== this.phienDanhSach) return;
        ketQua.push(...trang.duLieu); conTiep = trang.conTiep;
        if (trang.boQuaTiep <= boQua) break;
        boQua = trang.boQuaTiep;
      }
      this.hoiThoai = [...new Map(ketQua.map(nhom => [nhom.id, nhom])).values()]; this.conHoiThoai = conTiep;
    } finally { if (phien === this.phienDanhSach) this.dangTaiDanhSach = false; }
  }

  /// Đợi người dùng ngừng gõ rồi tìm trên toàn bộ hội thoại của họ.
  TimHoiThoai() {
    this.phienDanhSach++; this.soTrangDaTai = 30;
    if (this.henTim) clearTimeout(this.henTim);
    this.henTim = setTimeout(() => void this.LamMoiAsync(), 250);
  }

  /// Mở thêm một trang danh sách mà không bỏ các hội thoại đã tải.
  async ThemHoiThoaiAsync() { this.soTrangDaTai += 30; await this.LamMoiAsync(); }

  /// Lưu bản nháp riêng từng hội thoại và chặn phản hồi từ lượt chọn cũ.
  async ChonHoiThoaiAsync(nhom: HoiThoaiChat) {
    if (this.dangChon?.id === nhom.id) return;
    if (this.dangChon) this.banNhapTheoNhom.set(this.dangChon.id, this.banNhap);
    const phien = ++this.phienChon;
    this.DongAnh(); this.dangChon = nhom; this.tinNhan = []; this.phienBanDaTai = '';
    this.tienIch='';this.tinTienIch=undefined;this.trucTuyen=[];this.dangNhap=[];this.mocNguCanh=undefined;this.conTinMoi=false;this.tinNoiBat='';
    this.banNhap = this.banNhapTheoNhom.get(nhom.id) || { noiDung: '' };
    this.moThongTin = false; this.tabThongTin = 'thanh-vien'; this.menuTin = ''; this.soTinMoi = 0; this.conTinCu = false; this.dangDoiCuon = false;
    this.tenNhom = nhom.tenCuocTroChuyen; this.moTaNhom = nhom.mieuTa || ''; this.nguoiKeNhiem = ''; this.loi = '';
    this.mocChuaDoc = nhom.daDocDen; this.coTinChuaDoc = nhom.soTinNhanChuaDoc > 0;
    this.dangTaiTin = false; await this.TaiHoiThoaiAsync(nhom.id, phien);
    void this.TaiHienDienAsync();
  }

  /// Kiểm tra cả ID và lượt chọn để bảo vệ tình huống A → B → A.
  private ConDangXem(id: string, phien: number) { return !this.daDung && this.dangChon?.id === id && this.phienChon === phien; }

  /// Lỗi của hội thoại cũ không được đóng hội thoại mới đang xem.
  private async TaiHoiThoaiAsync(id: string, phien: number) {
    try {
      for (let lan = 0; lan < 3; lan++) {
        const nhom = await firstValueFrom(this.http.get<HoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/${id}`));
        if (!this.ConDangXem(id, phien)) return;
        this.dangChon = nhom;
        try { await this.DongBoTinAsync(nhom, phien); return; }
        catch (loi: any) { if (loi?.status !== 409 || lan === 2) throw loi; }
      }
    } catch (loi: any) {
      if (!this.ConDangXem(id, phien)) return;
      if ([403, 404].includes(loi?.status)) { this.QuayLaiDanhSach(); this.loi = 'Bạn không còn quyền truy cập hội thoại này.'; }
      else this.BaoLoi(loi);
    }
  }

  /// Giữ phần lịch sử đã tải, cập nhật trang mới nhất sau chỉnh sửa/thu hồi.
  /// Chỉ thay cửa sổ lịch sử sau khi nhận đủ các trang cùng phiên bản để không thiếu đoạn giữa.
  private async DongBoTinAsync(nhom: HoiThoaiChat, phien: number) {
    if (this.dangTaiTin || this.phienBanDaTai === nhom.phienBan) return;
    this.dangTaiTin = true;
    const tu = this.tinNhan[0]?.thuTu, cuoiCu = this.tinNhan.at(-1)?.thuTu || 0;
    const cuonXuong = !this.tinNhan.length || this.GanCuoi();
    let sau: number | undefined, trang: TrangDongBoChat;
    const danhSach: TinNhanChat[] = [];
    try {
      do {
        const thamSo: Record<string, string | number> = { soLuong: 100, phienBan: nhom.phienBan };
        if (tu !== undefined) thamSo['tu'] = tu;
        if (sau !== undefined) thamSo['sau'] = sau;
        if (this.mocNguCanh !== undefined) thamSo['den'] = this.mocNguCanh;
        trang = await firstValueFrom(this.http.get<TrangDongBoChat>(`${this.diaChi}/cuoc-tro-chuyen/${nhom.id}/dong-bo`, { params: thamSo }));
        if (!this.ConDangXem(nhom.id, phien)) return;
        if (trang.phienBan !== nhom.phienBan) throw { status: 409 };
        danhSach.push(...trang.duLieu);
        if (trang.conTiep && (trang.sau == null || sau !== undefined && trang.sau <= sau)) throw new Error('Mốc đồng bộ không tiến lên.');
        sau = trang.sau;
      } while (trang.conTiep);
      if (!this.ConDangXem(nhom.id, phien)) return;
      this.tinNhan = HopNhatTin([], danhSach); this.conTinCu = trang.conTinCu; this.phienBanDaTai = trang.phienBan;
      // Đối chiếu khóa gửi khi máy chủ đã nhận nhưng phản hồi POST bị mất.
      const khoaDaNhan = new Set(danhSach.filter(tin => this.CuaToi(tin)).map(tin => tin.maYeuCau));
      this.hangDoi = this.hangDoi.filter(tin => tin.yeuCau.cuocTroChuyenId !== nhom.id || !khoaDaNhan.has(tin.khoa));
      if (this.anhXem && !this.tinNhan.some(tin => tin.id === this.anhXem?.id && !tin.daThuHoi)) this.DongAnh();
      this.KiemTraBanNhap();
      if (cuonXuong) this.CuonCuoi();
      else this.soTinMoi += danhSach.filter(tin => tin.thuTu > cuoiCu && !this.CuaToi(tin)).length;
    } finally { if (this.ConDangXem(nhom.id, phien)) this.dangTaiTin = false; }
  }

  /// Nạp lịch sử trước tin đầu và giữ nguyên vị trí đang đọc.
  async TaiTinCuAsync() {
    if (!this.dangChon || !this.tinNhan.length || this.dangTaiTin) return;
    const id = this.dangChon.id, phien = this.phienChon; this.dangTaiTin = true;
    try {
      const danhSach = await firstValueFrom(this.http.get<TinNhanChat[]>(`${this.diaChi}/cuoc-tro-chuyen/${id}/tin-nhan`,
        { params: { take: 50, truoc: this.tinNhan[0].thuTu } }));
      if (!this.ConDangXem(id, phien)) return;
      const nut = this.danhSachTin?.nativeElement, caoCu = nut?.scrollHeight || 0;
      this.tinNhan = HopNhatTin(danhSach, this.tinNhan); this.conTinCu = danhSach.length === 50; this.phienBanDaTai = '';
      setTimeout(() => { if (nut && this.ConDangXem(id, phien)) nut.scrollTop += nut.scrollHeight - caoCu; });
    } catch (loi) { if (this.ConDangXem(id, phien)) this.BaoLoi(loi); }
    finally { if (this.ConDangXem(id, phien)) this.dangTaiTin = false; }
  }

  /// Tính vị trí đọc trong vùng chat, độc lập với cuộn trang bên ngoài.
  private GanCuoi() { const nut = this.danhSachTin?.nativeElement; return !!nut && nut.scrollHeight - nut.scrollTop - nut.clientHeight < 80; }

  /// Cuộn sau khi Angular dựng tin mới, kiểm tra lại hội thoại trước khi đánh dấu đọc.
  CuonCuoi() {
    const id = this.dangChon?.id, phien = this.phienChon; this.dangDoiCuon = true;
    setTimeout(() => {
      if (!id || !this.ConDangXem(id, phien)) return;
      const nut = this.danhSachTin?.nativeElement; if (nut) nut.scrollTop = nut.scrollHeight;
      this.soTinMoi = 0; this.dangDoiCuon = false; void this.DanhDauDocAsync();
    });
  }

  /// Cập nhật mốc đọc khi người dùng thực sự cuộn tới cuối.
  KhiCuon() { this.menuTin=''; if (this.GanCuoi()) { this.soTinMoi = 0; void this.DanhDauDocAsync(); } }

  /// Tab ẩn không được tự xóa số chưa đọc; đọc lại khi quay về cửa sổ.
  @HostListener('window:focus') @HostListener('document:visibilitychange')
  KhiQuayLai() { if (!document.hidden) { void this.LamMoiAsync(); void this.DanhDauDocAsync(); } }

  /// Chỉ xác nhận mốc đã hiển thị, không ghi nhận các tin đến sau yêu cầu.
  private async DanhDauDocAsync() {
    const nhom = this.dangChon, nut = this.danhSachTin?.nativeElement, cuoi = this.tinNhan.at(-1)?.thuTu;
    if (!nhom || !nut || !cuoi || this.dangDoiCuon || this.dangTaiTin || (cuoi <= nhom.daDocDen && !nhom.chuaDocThuCong) ||
      !DuocDanhDauDoc(!document.hidden, document.hasFocus(), nut.scrollHeight - nut.scrollTop - nut.clientHeight)) return;
    const khoa = `${nhom.id}:${cuoi}`, phien = this.phienChon;
    if (this.khoaDaDoc.has(khoa)) return;
    this.khoaDaDoc.add(khoa);
    try {
      await firstValueFrom(this.http.post(`${this.diaChi}/cuoc-tro-chuyen/${nhom.id}/danh-dau-da-doc`, {}, { params: { den: cuoi } }));
      if (!this.ConDangXem(nhom.id, phien)) return;
      this.dangChon!.daDocDen = Math.max(this.dangChon!.daDocDen, cuoi);
      this.dangChon!.chuaDocThuCong=false;
      if ((this.dangChon!.tinNhanMoiNhat?.thuTu || 0) <= cuoi) {
        this.dangChon!.soTinNhanChuaDoc = 0;
        const trongDanhSach = this.hoiThoai.find(nhomCu => nhomCu.id === nhom.id);
        if (trongDanhSach) trongDanhSach.soTinNhanChuaDoc = 0;
      }
    } catch { /* Giữ mốc cũ để thử lại khi có lần đọc tiếp theo. */ }
    finally { this.khoaDaDoc.delete(khoa); }
  }

  /// Đưa bản gửi vào hàng đợi, giữ nội dung lỗi để thử lại với cùng khóa.
  async GuiAsync() {
    const nhom = this.dangChon, banNhap = this.banNhap;
    if (!nhom || !this.duocGui || (!banNhap.noiDung.trim() && !banNhap.cacTep?.length) || this.dangThaoTac || this.coTepChuaXong) return;
    if (banNhap.dangSua) {
      await this.ThaoTacAsync(async () => {
        await firstValueFrom(this.http.put(`${this.diaChi}/tin-nhan/${banNhap.dangSua!.id}`, { noiDung: banNhap.noiDung }));
        if (this.banNhap === banNhap) this.HuySoan();
      }); return;
    }
    const tin: TinChoGuiChat = { khoa: crypto.randomUUID(), trangThai: 'dang-gui', yeuCau: {
      cuocTroChuyenId: nhom.id, noiDung: banNhap.noiDung.trim() || 'Đã gửi tệp đính kèm', loaiNoiDung: banNhap.tep || banNhap.cacTep?.length ? 'file' : 'text',
      traLoiId: banNhap.traLoi?.id, tepId: banNhap.tep?.tepId, tepIds: banNhap.cacTep?.length ? banNhap.cacTep.map(t=>t.ketQua!.tepId) : undefined } };
    this.hangDoi.push(tin); this.banNhap = { noiDung: '' }; this.banNhapTheoNhom.set(nhom.id, this.banNhap);
    this.CuonCuoi(); await this.GuiLaiAsync(tin);
  }

  /// Dùng lại Idempotency-Key khi phản hồi mạng bị mất để không nhân đôi tin.
  async GuiLaiAsync(tin: TinChoGuiChat) {
    if (tin.dangGui) return;
    tin.dangGui = true; tin.trangThai = 'dang-gui'; tin.loi = '';
    try {
      const daGui = await firstValueFrom(this.http.post<TinNhanChat>(`${this.diaChi}/tin-nhan`, tin.yeuCau, { headers: { 'Idempotency-Key': tin.khoa } }));
      this.hangDoi = this.hangDoi.filter(cho => cho !== tin);
      if (this.dangChon?.id === daGui.cuocTroChuyenId) {
        const ganCuoi = this.GanCuoi(); this.tinNhan = HopNhatTin(this.tinNhan, [daGui]); this.phienBanDaTai = '';
        if (ganCuoi) this.CuonCuoi();
      }
      await this.LamMoiAsync();
    } catch (loi) { tin.trangThai = 'loi'; tin.loi = this.NoiDungLoi(loi); }
    finally { tin.dangGui = false; }
  }

  /// Bỏ bản lỗi theo lựa chọn người dùng, không xóa tin trên máy chủ.
  BoTinLoi(tin: TinChoGuiChat) { this.hangDoi = this.hangDoi.filter(cho => cho !== tin); }
  /// Chọn tin để trả lời và đưa tiêu điểm về ô nhập.
  TraLoi(tin: TinNhanChat) { this.banNhap.traLoi = tin; this.banNhap.dangSua = undefined; this.menuTin = ''; this.oSoanTin?.nativeElement.focus(); }
  /// Đưa nội dung tin đủ điều kiện vào form chỉnh sửa.
  SuaTin(tin: TinNhanChat) { this.banNhap = { noiDung: tin.noiDung, dangSua: tin }; this.menuTin = ''; this.oSoanTin?.nativeElement.focus(); }
  /// Hủy nội dung đang soạn cho đúng hội thoại hiện tại.
  HuySoan() { this.banNhap = { noiDung: '' }; if (this.dangChon) this.banNhapTheoNhom.set(this.dangChon.id, this.banNhap); }

  /// Bỏ liên kết soạn khi tin gốc đã bị thu hồi trong lúc đang nhập.
  private KiemTraBanNhap() {
    for (const truong of ['traLoi', 'dangSua'] as const) {
      const id = this.banNhap[truong]?.id, moi = this.tinNhan.find(tin => tin.id === id);
      if (moi?.daThuHoi) {
        // Không biến nội dung đang sửa thành một tin mới sau khi tin gốc đã bị thu hồi.
        if (truong === 'dangSua') this.HuySoan(); else this.banNhap.traLoi = undefined;
        this.loi = 'Tin đang được trả lời hoặc chỉnh sửa đã bị thu hồi.';
      }
      else if (moi) this.banNhap[truong] = moi;
    }
  }

  /// Xác nhận trước khi thu hồi tin của chính người dùng.
  ThuHoi(tin: TinNhanChat) {
    this.menuTin = ''; this.xacNhan = { tieuDe: 'Thu hồi tin nhắn?', noiDung: 'Nội dung và tệp của tin này sẽ không còn được hiển thị cho thành viên.',
      nut: 'Thu hồi', nguyHiem: true, thucHien: () => this.ThaoTacAsync(() => firstValueFrom(this.http.delete(`${this.diaChi}/tin-nhan/${tin.id}`))) };
  }

  /// Kiểm tra đúng giới hạn ảnh và tài liệu trước khi tải lên hội thoại đã chọn.
  async TaiTepAsync(suKien: Event) {
    const oNhap=suKien.target as HTMLInputElement,nhom=this.dangChon,ds=Array.from(oNhap.files||[]);oNhap.value='';
    if(!ds.length||!nhom||!this.duocGui||this.dangThaoTac)return;
    const banNhap=this.banNhap;banNhap.cacTep ||= [];
    if(banNhap.cacTep.length+ds.length>10){this.loi='Mỗi tin tối đa 10 tệp.';return;}
    const choTai:TepChoTaiChat[]=ds.map(tep=>({tep,trangThai:'dang-tai'}));
    banNhap.cacTep.push(...choTai);banNhap.dangSua=undefined;banNhap.tep=undefined;
    for(const muc of choTai)await this.TaiLaiTepAsync(muc,nhom.id);
  }

  /// Tải lại từng tệp lỗi; mỗi tệp giữ trạng thái riêng và không khóa toàn bộ màn chat.
  async TaiLaiTepAsync(muc:TepChoTaiChat,id=this.dangChon?.id){
    if(!id)return;muc.trangThai='dang-tai';muc.loi='';
    try{const anh=/\.(jpe?g|png|webp)$/i.test(muc.tep.name);
      if(muc.tep.size>(anh?5:25)*1048576)throw new Error(anh?'Ảnh tối đa 5 MB.':'Tài liệu tối đa 25 MB.');
      const duLieu=new FormData();duLieu.append('file',muc.tep);duLieu.append('conversationId',id);
      muc.ketQua=await firstValueFrom(this.http.post<TepDinhKemChat>(`${this.diaChi}/upload`,duLieu));muc.trangThai='xong';
    }catch(loi:any){muc.trangThai='loi';muc.loi=loi?.error?.message||loi?.message||'Tải tệp chưa thành công.';}
  }

  /// Hiển thị danh sách nhiều tệp, dự phòng định dạng một tệp của dữ liệu cũ.
  TepCuaTin(tin:TinNhanChat):TepDinhKemChat[]{return tin.tepDinhKem?.length?tin.tepDinhKem:tin.tepId?[{tepId:tin.tepId,fileName:tin.fileName||'Tệp',fileSize:tin.fileSize}]:[];}
  /// Mở tệp cụ thể trong cùng tin, kiểm tra quyền lại qua endpoint tải.
  async MoTepConAsync(tin:TinNhanChat,tep:TepDinhKemChat,xem=false){await this.MoTepAsync({...tin,...tep},xem);}
  /// Mở vùng tiện ích mà vẫn giữ nguyên bản nháp và vị trí lịch sử.
  MoTienIch(tab:string,tin?:TinNhanChat){this.tienIch=tab;this.tinTienIch=tin;this.menuTin='';}
  /// Đặt menu trong vùng nhìn thấy, tránh menu của tin mình bị tràn sang thanh điều hướng.
  MoMenuTin(tin:TinNhanChat,suKien:Event){
    const nut=(suKien.currentTarget as HTMLElement).getBoundingClientRect(),leTrai=this.danhSachTin?.nativeElement.getBoundingClientRect().left||64;
    this.viTriMenu={trai:Math.max(leTrai+8,Math.min(window.innerWidth-264,nut.left-220)),tren:Math.max(84,Math.min(window.innerHeight-380,nut.top-340))};
    this.menuTin=this.menuTin===tin.id?'':tin.id;
  }
  /// Chèn mẫu trả lời để người dùng xem và sửa trước khi gửi.
  ChenMau(noiDung:string){this.banNhap.noiDung=noiDung;this.tienIch='';this.oSoanTin?.nativeElement.focus();}
  /// Tải toàn bộ nhãn riêng, gồm nhãn của hội thoại chưa nằm trong trang danh sách hiện tại.
  async TaiNhanRiengAsync(){try{this.nhanCuaToi=await firstValueFrom(this.http.get<NhanChat[]>(`${this.diaChi}/nhan`));}catch{/* Giữ danh sách cũ khi tạm mất mạng. */}}
  /// Cập nhật hội thoại và nhãn sau thao tác trong tiện ích.
  async CapNhatTienIchAsync(){await this.TaiNhanRiengAsync();await this.LamMoiAsync();}
  /// Đưa ảnh lên trên vùng tiện ích, tài liệu tải xuống vẫn giữ vị trí thư viện.
  async MoTepTienIchAsync(tin:TinNhanChat){await this.MoTepAsync(tin,true);if(this.anhXem)this.tienIch='';}
  /// Gửi biểu cảm cho tin đang được xem và đồng bộ lại dữ liệu máy chủ.
  async BieuCamAsync(tin:TinNhanChat,ma:string){await this.ThaoTacAsync(()=>firstValueFrom(this.http.put(`${this.diaChi}/tin-nhan/${tin.id}/bieu-cam`,{ma})));}
  /// Thêm hoặc bỏ ghim tin theo quyền quản trị nhóm hiện có.
  async GhimTinAsync(tin:TinNhanChat){this.menuTin='';await this.ThaoTacAsync(()=>firstValueFrom(this.http.put(`${this.diaChi}/tin-nhan/${tin.id}/ghim`,{ghim:!tin.daGhim})));}
  /// Mở cửa sổ quanh kết quả tìm kiếm, có mốc trên để không tải nhầm khoảng giữa.
  async DiDenTinAsync(id:string){
    const nhom=this.dangChon,phien=this.phienChon;if(!nhom)return;
    try{const ket=await firstValueFrom(this.http.get<{duLieu:TinNhanChat[];conTinCu:boolean;conTinMoi:boolean;hoiThoaiId:string}>(`${this.diaChi}/tin-nhan/${id}/ngu-canh`));
      if(!this.ConDangXem(nhom.id,phien)||ket.hoiThoaiId!==nhom.id)return;
      const phienNguCanh=++this.phienChon;this.dangTaiTin=false;this.dangDoiCuon=false;
      this.tienIch='';this.tinNhan=ket.duLieu;this.conTinCu=ket.conTinCu;this.conTinMoi=ket.conTinMoi;this.mocNguCanh=ket.conTinMoi?ket.duLieu.at(-1)?.thuTu:undefined;
      this.phienBanDaTai='';this.tinNoiBat=id;
      setTimeout(()=>{if(this.ConDangXem(nhom.id,phienNguCanh))this.danhSachTin?.nativeElement.querySelector<HTMLElement>(`[data-tin-id="${id}"]`)?.scrollIntoView({block:'center',behavior:'smooth'});});
    }catch(loi){this.BaoLoi(loi);}
  }
  /// Trở lại trang mới nhất sau khi xem ngữ cảnh tin cũ.
  async VeTinMoiAsync(){this.mocNguCanh=undefined;this.conTinMoi=false;this.tinNoiBat='';this.tinNhan=[];this.phienBanDaTai='';await this.LamMoiAsync();}
  /// Hiển thị những người có mốc đọc vượt tin này, chỉ dùng thành viên còn hoạt động.
  NguoiDaDoc(tin:TinNhanChat){return this.dangChon?.thanhVien.filter(n=>n.taiKhoanId!==this.taiKhoanId&&(n.daDocDen||0)>=tin.thuTu).map(n=>n.hoTen).join(', ')||'';}
  /// Lấy trạng thái kết nối trong hội thoại chung, bỏ phản hồi khi đã đổi hội thoại.
  async TaiHienDienAsync(){
    const nhom=this.dangChon,phien=this.phienChon;if(!nhom||document.hidden||this.dangDocHienDien)return;this.dangDocHienDien=true;
    try{const ds=await firstValueFrom(this.http.get<{trucTuyen:string[];dangNhap:string[]}>(`${this.diaChi}/cuoc-tro-chuyen/${nhom.id}/hien-dien`));if(this.ConDangXem(nhom.id,phien)){this.trucTuyen=ds.trucTuyen;this.dangNhap=ds.dangNhap;}}
    catch{this.trucTuyen=[];this.dangNhap=[];}finally{this.dangDocHienDien=false;}
  }
  /// Phát nhịp đang nhập tối đa ba giây một lần, không gửi nội dung gõ lên máy chủ.
  KhiNhap(){if(!this.dangChon||!this.duocGui||Date.now()-this.lanNhap<3000)return;this.lanNhap=Date.now();
    void firstValueFrom(this.http.put(`${this.diaChi}/cuoc-tro-chuyen/${this.dangChon.id}/hien-dien`,{dangNhap:!!this.banNhap.noiDung.trim()})).catch(()=>{});
  }

  /// Xem ảnh hoặc tải tệp qua endpoint xác thực, không dùng URL tệp công khai.
  async MoTepAsync(tin: TinNhanChat, xemAnh = false) {
    if (!tin.tepId || tin.daThuHoi || this.dangMoTep) return;
    this.dangMoTep = tin.id; const phien = this.phienChon;
    try {
      const tep = await firstValueFrom(this.http.get(`${this.diaChi}/cuoc-tro-chuyen/${tin.cuocTroChuyenId}/tep/${tin.tepId}`, { responseType: 'blob' }));
      if (!this.ConDangXem(tin.cuocTroChuyenId, phien) || this.tinNhan.find(moi => moi.id === tin.id)?.daThuHoi) return;
      const duongDan = URL.createObjectURL(tep);
      if (xemAnh && ['image/jpeg', 'image/png', 'image/webp'].includes(tep.type)) { this.DongAnh(); this.anhXem = { id: tin.id, url: duongDan, ten: tin.fileName || 'Ảnh' }; }
      else { const lienKet = document.createElement('a'); lienKet.href = duongDan; lienKet.download = tin.fileName || 'tep'; lienKet.click(); setTimeout(() => URL.revokeObjectURL(duongDan), 1000); }
    } catch (loi) { if (this.phienChon === phien) this.BaoLoi(loi); }
    finally { this.dangMoTep = ''; }
  }

  /// Thu hồi URL ảnh tạm sau khi đóng hoặc mất quyền xem.
  DongAnh() { if (this.anhXem) URL.revokeObjectURL(this.anhXem.url); this.anhXem = undefined; }

  /// Tách dữ liệu tạo nhóm khỏi form sửa nhóm đang mở, giữ nguyên các trường hiện tại.
  async MoDanhBaAsync(cheDo: 'truc-tiep' | 'tao-nhom' | 'them-nguoi') {
    this.cheDo = cheDo; this.daChon.clear(); this.tuKhoaLienHe = ''; this.choXemLichSu = false;
    if (cheDo === 'tao-nhom') { this.tenNhomMoi = ''; this.moTaNhomMoi = ''; }
    await this.TimLienHeAsync();
  }

  /// Chặn kết quả tìm cũ ghi đè và loại người đã có trong nhóm khi thêm.
  async TimLienHeAsync() {
    const phien = ++this.phienTim; this.dangTim = true;
    try {
      const danhSach = await firstValueFrom(this.http.get<LienHeChat[]>(`${this.diaChi}/danh-ba`, { params: { q: this.tuKhoaLienHe } }));
      if (phien !== this.phienTim || !this.cheDo) return;
      this.lienHe = danhSach.filter(nguoi => nguoi.taiKhoanId !== this.taiKhoanId &&
        (this.cheDo !== 'them-nguoi' || !this.dangChon?.thanhVien.some(tv => tv.taiKhoanId === nguoi.taiKhoanId)));
    } catch (loi) { if (phien === this.phienTim) this.BaoLoi(loi); }
    finally { if (phien === this.phienTim) this.dangTim = false; }
  }

  /// Chọn hoặc bỏ chọn đồng nghiệp trong form nhóm.
  ChonLienHe(nguoi: LienHeChat) { this.daChon.has(nguoi.taiKhoanId) ? this.daChon.delete(nguoi.taiKhoanId) : this.daChon.set(nguoi.taiKhoanId, nguoi); }

  /// Mở hội thoại riêng duy nhất do máy chủ quản lý.
  async MoChatRiengAsync(nguoi: LienHeChat) {
    await this.ThaoTacAsync(async () => {
      const nhom = await firstValueFrom(this.http.post<HoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/truc-tiep`, { receiverId: nguoi.taiKhoanId }));
      this.cheDo = ''; await this.ChonHoiThoaiAsync(nhom);
    });
  }

  /// Giữ payload tạo nhóm, thêm thành viên và tùy chọn xem lịch sử cũ.
  async LuuNguoiChonAsync() {
    if (!this.daChon.size) return;
    const cheDo = this.cheDo, id = this.dangChon?.id;
    if (cheDo !== 'tao-nhom' && (cheDo !== 'them-nguoi' || !id)) return;
    await this.ThaoTacAsync(async () => {
      const thanhVienIds = [...this.daChon.keys()];
      const nhom = cheDo === 'tao-nhom'
        ? await firstValueFrom(this.http.post<HoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/nhom`, { tenNhom: this.tenNhomMoi, mieuTa: this.moTaNhomMoi, thanhVienIds }))
        : await firstValueFrom(this.http.post<HoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/${id}/thanh-vien`, { thanhVienIds, xemLichSuCu: this.choXemLichSu }));
      this.cheDo = ''; if (cheDo === 'tao-nhom') await this.ChonHoiThoaiAsync(nhom);
    });
  }

  /// Xác nhận thao tác nhạy cảm; giữ nguyên vai trò và endpoint nghiệp vụ.
  async ThaoTacNhomAsync(hanhDong: string, nguoi?: ThanhVienChat, vaiTro?: number, daXacNhan = false) {
    const nhom = this.dangChon; if (!nhom) return;
    const nguoiNhan = nhom.thanhVien.find(tv => tv.taiKhoanId === this.nguoiKeNhiem);
    const noiDungRoi = nhom.thanhVien.length === 1
      ? 'Bạn là thành viên cuối cùng. Rời nhóm sẽ giải tán nhóm và không thể hoàn tác trong giao diện.'
      : nhom.vaiTroCuaToi === 2
        ? (nguoiNhan ? `Quyền trưởng nhóm sẽ chuyển cho ${nguoiNhan.hoTen}. Bạn sẽ mất quyền truy cập nhóm.`
          : 'Quyền trưởng nhóm sẽ tự chuyển cho phó nhóm hoặc thành viên hợp lệ theo quy tắc hiện tại. Bạn sẽ mất quyền truy cập nhóm.')
        : 'Bạn sẽ mất quyền đọc và gửi trong nhóm này. Người quản trị nhóm có thể mời bạn tham gia lại.';
    const moTa: Record<string, [string, string]> = {
      'xoa': ['Xóa thành viên?', `${nguoi?.hoTen} sẽ mất quyền đọc và gửi trong nhóm này.`],
      'roi': [nhom.thanhVien.length === 1 ? 'Rời và giải tán nhóm?' : 'Rời nhóm?', noiDungRoi],
      'giai-tan': ['Giải tán nhóm?', 'Mọi thành viên sẽ mất quyền truy cập hội thoại này.'],
      'chuyen': ['Chuyển trưởng nhóm?', `${nguoi?.hoTen} sẽ trở thành trưởng nhóm. Bạn sẽ trở thành thành viên.`]
    };
    const canHoi = moTa[hanhDong === 'vai-tro' && vaiTro === 2 ? 'chuyen' : hanhDong];
    if (canHoi && !daXacNhan) {
      this.xacNhan = { tieuDe: canHoi[0], noiDung: canHoi[1], nut: 'Xác nhận', nguyHiem: hanhDong !== 'vai-tro',
        thucHien: async () => { if (this.dangChon?.id === nhom.id) await this.ThaoTacNhomAsync(hanhDong, nguoi, vaiTro, true); } }; return;
    }
    const goc = `${this.diaChi}/cuoc-tro-chuyen/${nhom.id}`, phien = this.phienChon;
    await this.ThaoTacAsync(async () => {
      if (hanhDong === 'xoa') await firstValueFrom(this.http.delete(`${goc}/thanh-vien/${nguoi!.taiKhoanId}`));
      if (hanhDong === 'vai-tro') await firstValueFrom(this.http.put(`${goc}/thanh-vien/${nguoi!.taiKhoanId}/vai-tro`, { vaiTro }));
      if (hanhDong === 'ten') await firstValueFrom(this.http.put(goc, { tenNhom: this.tenNhom, mieuTa: this.moTaNhom }));
      if (hanhDong === 'luu-tru') await firstValueFrom(this.http.put(goc + '/luu-tru', { bat: !nhom.daLuuTru }));
      if (hanhDong === 'che-do') await firstValueFrom(this.http.put(goc + '/chi-quan-tri-nhan-tin', { bat: !nhom.chiQuanTriNhanTin }));
      if (hanhDong === 'roi') await firstValueFrom(this.http.post(goc + '/roi-nhom', { nguoiKeNhiemId: this.nguoiKeNhiem || null }));
      if (hanhDong === 'giai-tan') await firstValueFrom(this.http.delete(goc));
      if (['roi', 'giai-tan'].includes(hanhDong) && this.ConDangXem(nhom.id, phien)) this.QuayLaiDanhSach();
    });
  }

  /// Đóng hộp thoại trước khi chạy để chống bấm xác nhận nhiều lần.
  async XacNhanAsync() { const luaChon = this.xacNhan; this.xacNhan = undefined; if (luaChon) await luaChon.thucHien(); }

  /// Bao thao tác ghi và đọc lại dữ liệu từ máy chủ sau thành công.
  private async ThaoTacAsync(thucHien: () => Promise<unknown>, taiLai = true) {
    if (this.dangThaoTac) return;
    this.dangThaoTac = true; this.loi = '';
    try { await thucHien(); if (taiLai) await this.LamMoiAsync(); }
    catch (loi) { this.BaoLoi(loi); }
    finally { this.dangThaoTac = false; }
  }

  /// Trở về danh sách trên màn hình nhỏ và vô hiệu các phản hồi đang chờ.
  QuayLaiDanhSach() {
    if (this.dangChon) this.banNhapTheoNhom.set(this.dangChon.id, this.banNhap);
    this.phienChon++; this.dangChon = undefined; this.tinNhan = []; this.dangTaiTin = false;
    this.dangDoiCuon = false; this.moThongTin = false; this.xacNhan = undefined; this.DongAnh();
    this.tienIch='';this.tinTienIch=undefined;this.trucTuyen=[];this.dangNhap=[];
  }

  /// Đóng lớp nổi bằng Escape mà không mất bản nháp đang soạn.
  @HostListener('document:keydown.escape')
  DongLopNoi() { this.menuTin = ''; if (this.anhXem) this.DongAnh(); else if (this.tienIch) this.tienIch=''; else if (this.xacNhan) this.xacNhan = undefined; else if (this.cheDo) this.cheDo = ''; else this.moThongTin = false; }
  /// Đóng menu tin nhắn khi bấm ra ngoài vùng thao tác.
  @HostListener('document:click')
  DongMenuTin() { this.menuTin = ''; }
  /// Trả thông báo nghiệp vụ và dự phòng khi mất mạng.
  private NoiDungLoi(loi: any): string { return loi?.error?.message || loi?.error?.detail || 'Không thực hiện được thao tác. Vui lòng thử lại.'; }
  /// Hiển thị lỗi ở vùng thông báo chung.
  private BaoLoi(loi: unknown) { this.loi = this.NoiDungLoi(loi); }
  /// Xác định tin của người dùng hiện tại.
  CuaToi(tin: TinNhanChat) { return tin.nguoiGuiId.toLowerCase() === this.taiKhoanId?.toLowerCase(); }
  /// Giữ quy tắc sửa hoặc thu hồi tin của mình trong 15 phút.
  DuocSua(tin: TinNhanChat) { const tuoi = Date.now() - new Date(tin.thoiGianGui).getTime(); return this.duocGui && this.CuaToi(tin) && !tin.daThuHoi && tuoi >= 0 && tuoi <= 15 * 60000; }
  /// Hiển thị vai trò nhóm đang dùng.
  TenVaiTro(vaiTro: number) { return ['Thành viên', 'Phó nhóm', 'Trưởng nhóm'][vaiTro] || 'Thành viên'; }
  /// Tạo ký tự đại diện từ tối đa hai từ cuối tên.
  ChuDaiDien(ten: string) { return ten.trim().split(/\s+/).slice(-2).map(tu => tu[0]).join('').toUpperCase(); }
  /// Đánh dấu ranh giới ngày gửi theo múi giờ hiển thị.
  KhacNgay(viTri: number) { return viTri === 0 || new Date(this.tinNhan[viTri].thoiGianGui).toDateString() !== new Date(this.tinNhan[viTri - 1].thoiGianGui).toDateString(); }
  /// Gom các tin gần nhau cùng người gửi để tránh lặp tên và đại diện.
  LienTiep(viTri: number) { return viTri > 0 && !this.KhacNgay(viTri) && this.tinNhan[viTri].nguoiGuiId === this.tinNhan[viTri - 1].nguoiGuiId && new Date(this.tinNhan[viTri].thoiGianGui).getTime() - new Date(this.tinNhan[viTri - 1].thoiGianGui).getTime() < 300000; }
  /// Đặt ranh giới trước tin đầu của người khác vượt mốc đọc cũ.
  LaMocChuaDoc(tin: TinNhanChat) { return this.coTinChuaDoc && this.tinNhan.find(moi => moi.thuTu > this.mocChuaDoc && !this.CuaToi(moi))?.id === tin.id; }
  /// Chỉ xem trước định dạng ảnh kho tệp hỗ trợ.
  LaAnh(tin: TinNhanChat) { return /\.(jpe?g|png|webp)$/i.test(tin.fileName || ''); }
  /// Đổi dung lượng tệp sang đơn vị dễ đọc.
  DungLuong(soByte?: number) { return !soByte ? 'Tệp đính kèm' : soByte >= 1048576 ? (soByte / 1048576).toFixed(1) + ' MB' : Math.ceil(soByte / 1024) + ' KB'; }
  /// Giữ phần tử ổn định khi nhận cập nhật.
  TheoId(_: number, phanTu: { id: string }) { return phanTu.id; }
  /// Giữ menu và phần tử thành viên khi polling trả về các object mới cùng tài khoản.
  TheoTaiKhoan(_: number, nguoi: ThanhVienChat) { return nguoi.taiKhoanId; }
}
