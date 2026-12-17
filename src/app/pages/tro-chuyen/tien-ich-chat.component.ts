import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BinhChonChat, HoiThoaiChat, MauTinChat, NhanChat, NhacHenChat, TepDinhKemChat, TinNhanChat } from './mo-hinh-tro-chuyen';

@Component({ selector: 'app-tien-ich-chat', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './tien-ich-chat.component.html', styleUrl: './tien-ich-chat.component.css' })
export class TienIchChatComponent implements OnInit {
  @Input({required:true}) nhom!: HoiThoaiChat;
  @Input() cacHoiThoai: HoiThoaiChat[] = [];
  @Input() taiKhoanId = '';
  @Input() duocGui = false;
  @Input() tab = 'tim-kiem';
  @Input() tin?: TinNhanChat;
  @Input() cacTin: TinNhanChat[] = [];
  @Output() dong = new EventEmitter<void>();
  @Output() capNhat = new EventEmitter<void>();
  @Output() diDen = new EventEmitter<string>();
  @Output() chenMau = new EventEmitter<string>();
  @Output() moTep = new EventEmitter<TinNhanChat>();
  @Output() chuaDoc = new EventEmitter<void>();
  private http = inject(HttpClient);
  private router = inject(Router);
  private diaChi = environment.apiUrl + '/chat';
  private phienTim = 0;
  private khoaChuyen = crypto.randomUUID();
  private khoaBinhChon = crypto.randomUUID();
  private khoaNhac = crypto.randomUUID();
  dangXuLy = false; dangTim = false; loi = ''; thongBao = '';
  tuKhoa = ''; loaiTep = 'tep'; ketQua: TinNhanChat[] = []; conTiep = false; sau?: number;
  dichIds: string[] = []; tinIds: string[] = []; timDich = ''; cacDich: HoiThoaiChat[] = []; boQuaDich = 0; conDich = true; dangTaiDich = false;
  nhan: NhanChat[] = []; nhanIds: string[] = []; tenNhan = ''; mauNhan = '#059669'; suaNhanId?: string;
  mau: MauTinChat[] = []; tenMau = ''; noiDungMau = ''; suaMauId?: string;
  nhac: NhacHenChat[] = []; noiDungNhac = ''; gioNhac = '';
  binhChon: BinhChonChat[] = []; tieuDe = ''; luaChon = ['', '']; nhieuLuaChon = false; choThemLuaChon = true; hanChot = '';
  chonPhieu: Record<string,string[]> = {}; luaChonMoi: Record<string,string> = {};
  viec: {id:string;tieuDe:string;trangThai:string}[] = []; viecId = ''; viecChiTiet?: {id:string;tieuDe:string;trangThaiViec:string};
  readonly cacTab = [{ma:'tim-kiem',ten:'Tìm tin'}, {ma:'thu-vien',ten:'Ảnh, tệp & liên kết'}, {ma:'ghim',ten:'Tin ghim'},
    {ma:'binh-chon',ten:'Bình chọn'}, {ma:'nhac-hen',ten:'Nhắc hẹn'}, {ma:'nhan',ten:'Nhãn'}, {ma:'mau-tin',ten:'Trả lời nhanh'}];

  /// Nạp dữ liệu của tiện ích vừa mở, không thay đổi bản nháp của hội thoại.
  async ngOnInit() {
    this.tinIds = this.tin ? [this.tin.id] : [];
    this.noiDungNhac = (this.tin?.noiDung || '').slice(0,1000);
    await this.DoiTabAsync(this.tab);
  }
  /// Đổi tiện ích và tải từ máy chủ trong đúng phạm vi thành viên hiện tại.
  async DoiTabAsync(tab: string) {
    this.phienTim++; this.tab=tab; this.loi='';this.thongBao='';this.ketQua=[];this.conTiep=false;this.sau=undefined;
    await this.ThucHienAsync(async()=>{
      if(tab==='thu-vien')await this.TimAsync();
      if(tab==='ghim')this.ketQua=await this.LayAsync<TinNhanChat[]>(`/cuoc-tro-chuyen/${this.nhom.id}/tin-ghim`);
      if(tab==='nhan'){this.nhan=await this.LayAsync<NhanChat[]>('/nhan');this.nhanIds=(this.nhom.nhan||[]).map(n=>n.id);}
      if(tab==='mau-tin')this.mau=await this.LayAsync<MauTinChat[]>('/mau-tin');
      if(tab==='nhac-hen')this.nhac=(await this.LayAsync<NhacHenChat[]>('/nhac-hen')).filter(n=>n.hoiThoaiId===this.nhom.id);
      if(tab==='binh-chon')await this.TaiBinhChonAsync();
      if(tab==='nhiem-vu'&&this.tin)this.viec=await this.LayAsync<typeof this.viec>(`/tin-nhan/${this.tin.id}/nhiem-vu`);
      if(tab==='chuyen-tiep')await this.TaiDichAsync(true);
    });
  }
  /// Tìm nội dung hoặc thư viện trên toàn lịch sử được phép, phân trang bằng mốc máy chủ.
  async TimAsync(tiep=false) {
    const phien=++this.phienTim,tab=this.tab;this.dangTim=true;this.loi='';
    if(!tiep){this.ketQua=[];this.sau=undefined;}
    try {
      const params: Record<string,string|number>={q:this.tuKhoa,loai:tab==='thu-vien'?this.loaiTep:'noi-dung',soLuong:20};
      if(tiep&&this.sau!=null)params['sau']=this.sau;
      const trang=await firstValueFrom(this.http.get<{duLieu:TinNhanChat[];conTiep:boolean;sau?:number}>(`${this.diaChi}/cuoc-tro-chuyen/${this.nhom.id}/tim-kiem`,{params}));
      if(phien!==this.phienTim)return;
      this.ketQua=tiep?[...this.ketQua,...trang.duLieu]:trang.duLieu;this.conTiep=trang.conTiep;this.sau=trang.sau;
    } catch(loi){if(phien===this.phienTim)this.BaoLoi(loi);}finally{if(phien===this.phienTim)this.dangTim=false;}
  }
  /// Đọc tệp cũ một tệp và tin mới nhiều tệp bằng cùng cách hiển thị.
  TepCuaTin(tin:TinNhanChat):TepDinhKemChat[]{return tin.tepDinhKem?.length?tin.tepDinhKem:tin.tepId?[{tepId:tin.tepId,fileName:tin.fileName||'Tệp',fileSize:tin.fileSize}]:[];}
  /// Chỉ tạo liên kết web HTTP/HTTPS, để Angular kiểm tra URL trước khi mở.
  LienKet(tin:TinNhanChat){return [...new Set(tin.noiDung.match(/https?:\/\/[^\s<>]+/gi)||[])];}
  /// Trả tệp cụ thể cho màn cha tải qua endpoint có xác thực.
  ChonTep(tin:TinNhanChat,tep:TepDinhKemChat){this.moTep.emit({...tin,...tep});}
  /// Cập nhật tùy chọn riêng mà không đổi quyền của thành viên khác.
  async DoiTuyChonAsync(duLieu:object) {
    await this.ThucHienAsync(async()=>{this.nhom=await firstValueFrom(this.http.put<HoiThoaiChat>(`${this.diaChi}/cuoc-tro-chuyen/${this.nhom.id}/tuy-chon`,duLieu));if((duLieu as {chuaDoc?:boolean}).chuaDoc)this.chuaDoc.emit();this.capNhat.emit();});
  }
  /// Nạp tiếp hội thoại đích qua API, không giới hạn ở các hội thoại đã tải ở màn cha.
  async TaiDichAsync(lamMoi=false){
    if(this.dangTaiDich)return;this.dangTaiDich=true;
    if(lamMoi){this.cacDich=[];this.boQuaDich=0;}
    try{const trang=await firstValueFrom(this.http.get<{duLieu:HoiThoaiChat[];conTiep:boolean;boQuaTiep:number}>(`${this.diaChi}/cuoc-tro-chuyen/phan-trang`,{params:{boQua:this.boQuaDich,soLuong:30,q:this.timDich}}));
      this.cacDich=[...this.cacDich,...trang.duLieu];this.boQuaDich=trang.boQuaTiep;this.conDich=trang.conTiep;
    }catch(loi){this.BaoLoi(loi);}finally{this.dangTaiDich=false;}
  }
  /// Chọn tối đa năm tin hoặc năm hội thoại đích cho một lượt chuyển tiếp.
  ChonTrongMang(ds:string[],id:string){const viTri=ds.indexOf(id);if(viTri>=0)ds.splice(viTri,1);else if(ds.length<5)ds.push(id);}
  /// Giữ khóa qua lần thử lại và báo riêng từng cặp gửi lỗi, tránh tạo bản sao trùng.
  async ChuyenTiepAsync(){
    await this.ThucHienAsync(async()=>{
      const ds=await firstValueFrom(this.http.post<{loi?:string}[]>(`${this.diaChi}/chuyen-tiep`,{dichIds:this.dichIds,tinNhanIds:this.tinIds,khoa:this.khoaChuyen}));
      const loi=ds.filter(x=>x.loi);this.capNhat.emit();
      if(loi.length)this.loi=`Đã gửi ${ds.length-loi.length}/${ds.length}. ${loi.map(x=>x.loi).join(' ')}`;
      else{this.thongBao=`Đã chuyển tiếp ${ds.length} tin nhắn.`;this.khoaChuyen=crypto.randomUUID();this.dichIds=[];}
    });
  }
  /// Chọn hoặc bỏ nhãn riêng của tài khoản trên hội thoại.
  ChonNhan(id:string){this.nhanIds=this.nhanIds.includes(id)?this.nhanIds.filter(x=>x!==id):[...this.nhanIds,id];}
  /// Lưu nhãn cá nhân, giữ bản sửa khi có lỗi máy chủ.
  async LuuNhanAsync(){await this.ThucHienAsync(async()=>{
    await this.GhiAsync('/nhan',this.suaNhanId,{ten:this.tenNhan,mau:this.mauNhan});this.tenNhan='';this.suaNhanId=undefined;
    this.nhan=await this.LayAsync<NhanChat[]>('/nhan');this.thongBao='Đã lưu nhãn.';
  });}
  /// Chuẩn bị chỉnh sửa nhãn, không tác động nhãn của tài khoản khác.
  SuaNhan(nhan:NhanChat){this.suaNhanId=nhan.id;this.tenNhan=nhan.ten;this.mauNhan=nhan.mau;}
  /// Xóa nhãn riêng, giữ nguyên hội thoại và nội dung tin.
  async XoaNhanAsync(id:string){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.delete(`${this.diaChi}/nhan/${id}`));this.nhan=this.nhan.filter(n=>n.id!==id);this.nhanIds=this.nhanIds.filter(x=>x!==id);this.capNhat.emit();});}
  /// Áp dụng bộ nhãn riêng đã chọn cho hội thoại hiện tại.
  async GanNhanAsync(){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.put(`${this.diaChi}/cuoc-tro-chuyen/${this.nhom.id}/nhan`,{nhanIds:this.nhanIds}));this.capNhat.emit();this.thongBao='Đã cập nhật nhãn hội thoại.';});}
  /// Lưu nội dung trả lời nhanh vào kho riêng được mã hóa của người dùng.
  async LuuMauAsync(){await this.ThucHienAsync(async()=>{await this.GhiAsync('/mau-tin',this.suaMauId,{ten:this.tenMau,noiDung:this.noiDungMau});this.suaMauId=undefined;this.tenMau='';this.noiDungMau='';this.mau=await this.LayAsync<MauTinChat[]>('/mau-tin');});}
  /// Mở mẫu hiện có để sửa mà không gửi tin ngay.
  SuaMau(mau:MauTinChat){this.suaMauId=mau.id;this.tenMau=mau.ten;this.noiDungMau=mau.noiDung;}
  /// Xóa mẫu riêng khỏi danh sách trả lời nhanh.
  async XoaMauAsync(id:string){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.delete(`${this.diaChi}/mau-tin/${id}`));this.mau=this.mau.filter(m=>m.id!==id);});}
  /// Tạo nhắc hẹn với giờ địa phương đổi sang UTC, dùng lại mã khi mất phản hồi.
  async TaoNhacAsync(){await this.ThucHienAsync(async()=>{
    if(!this.gioNhac)throw new Error('Chọn thời gian nhắc.');
    await firstValueFrom(this.http.post(`${this.diaChi}/nhac-hen`,{id:this.khoaNhac,hoiThoaiId:this.nhom.id,tinNhanId:this.tin?.id,noiDung:this.noiDungNhac,gioNhac:new Date(this.gioNhac).toISOString()}));
    this.khoaNhac=crypto.randomUUID();this.nhac=(await this.LayAsync<NhacHenChat[]>('/nhac-hen')).filter(n=>n.hoiThoaiId===this.nhom.id);this.thongBao='Đã đặt nhắc hẹn. Bạn sẽ nhận thông báo khi đến giờ.';
  });}
  /// Hủy nhắc chưa gửi, máy chủ kiểm tra quyền sở hữu và cuộc đua đến hạn.
  async HuyNhacAsync(id:string){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.delete(`${this.diaChi}/nhac-hen/${id}`));this.nhac=this.nhac.map(n=>n.id===id?{...n,daHuy:true}:n);});}
  /// Nạp kết quả và phiếu của chính mình, không thay đổi lựa chọn của người khác.
  async TaiBinhChonAsync(){this.binhChon=await this.LayAsync<BinhChonChat[]>(`/cuoc-tro-chuyen/${this.nhom.id}/binh-chon`);for(const bc of this.binhChon)this.chonPhieu[bc.id]=bc.luaChon.filter(l=>l.daChon).map(l=>l.id);}
  /// Tạo bình chọn thành một tin, cùng khóa khi người dùng thử lại.
  async TaoBinhChonAsync(){await this.ThucHienAsync(async()=>{
    await firstValueFrom(this.http.post(`${this.diaChi}/binh-chon`,{hoiThoaiId:this.nhom.id,tieuDe:this.tieuDe,luaChon:this.luaChon,nhieuLuaChon:this.nhieuLuaChon,choThemLuaChon:this.choThemLuaChon,hanChot:this.hanChot?new Date(this.hanChot).toISOString():null,khoa:this.khoaBinhChon}));
    this.khoaBinhChon=crypto.randomUUID();this.tieuDe='';this.luaChon=['',''];await this.TaiBinhChonAsync();this.capNhat.emit();
  });}
  /// Chọn một hoặc nhiều phương án theo quy tắc của bình chọn.
  ChonPhieu(bc:BinhChonChat,id:string){const cu=this.chonPhieu[bc.id]||[];this.chonPhieu[bc.id]=cu.includes(id)?cu.filter(x=>x!==id):bc.nhieuLuaChon?[...cu,id]:[id];}
  /// Gửi toàn bộ lựa chọn hiện tại; mảng rỗng là rút phiếu của mình.
  async BoPhieuAsync(bc:BinhChonChat){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.put(`${this.diaChi}/binh-chon/${bc.id}/bo-phieu`,{luaChonIds:this.chonPhieu[bc.id]||[]}));await this.TaiBinhChonAsync();this.capNhat.emit();});}
  /// Thêm phương án nếu còn mở và chính sách bình chọn cho phép.
  async ThemLuaChonAsync(bc:BinhChonChat){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.post(`${this.diaChi}/binh-chon/${bc.id}/lua-chon`,{noiDung:this.luaChonMoi[bc.id]}));this.luaChonMoi[bc.id]='';await this.TaiBinhChonAsync();});}
  /// Đóng bình chọn sau xác nhận tại nút thứ hai, tránh đóng nhầm.
  async DongBinhChonAsync(bc:BinhChonChat){await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.put(`${this.diaChi}/binh-chon/${bc.id}/dong`,{}));await this.TaiBinhChonAsync();this.capNhat.emit();});}
  /// Mở form công việc hiện có, chỉ chuyển ID nguồn qua URL.
  TaoNhiemVu(){if(this.tin){void this.router.navigate(['/cong-viec/ca-nhan'],{queryParams:{tuTinNhan:this.tin.id}});this.dong.emit();}}
  /// Liên kết nhiệm vụ đã tồn tại; service Dự án xác nhận quyền trước khi ghi.
  async GanViecAsync(){if(!this.tin)return;await this.ThucHienAsync(async()=>{await firstValueFrom(this.http.post(`${this.diaChi}/tin-nhan/${this.tin!.id}/nhiem-vu`,{congViecId:this.viecId}));this.viec=await this.LayAsync<typeof this.viec>(`/tin-nhan/${this.tin!.id}/nhiem-vu`);this.viecId='';this.capNhat.emit();});}
  /// Đọc lại chi tiết qua API Dự án tại thời điểm người dùng bấm xem.
  async XemViecAsync(id:string){await this.ThucHienAsync(async()=>{this.viecChiTiet=await firstValueFrom(this.http.get<any>(`${environment.apiUrl}/cong-viec/${id}`));});}
  /// Cố định phần tử lựa chọn khi sửa ô nhập để không làm mất tiêu điểm.
  TheoViTri(viTri:number){return viTri;}
  /// Đọc một tiện ích có kiểu dữ liệu cụ thể.
  private LayAsync<T>(duongDan:string){return firstValueFrom(this.http.get<T>(this.diaChi+duongDan));}
  /// Dùng POST khi tạo và PUT khi sửa tiện ích cá nhân.
  private GhiAsync(duongDan:string,id:string|undefined,duLieu:object){return firstValueFrom(id?this.http.put(this.diaChi+duongDan+'/'+id,duLieu):this.http.post(this.diaChi+duongDan,duLieu));}
  /// Khóa thao tác trùng trong cùng hộp thoại và giữ lỗi nghiệp vụ để người dùng thử lại.
  private async ThucHienAsync(xuLy:()=>Promise<unknown>){if(this.dangXuLy)return;this.dangXuLy=true;this.loi='';this.thongBao='';try{await xuLy();}catch(loi){this.BaoLoi(loi);}finally{this.dangXuLy=false;}}
  /// Hiển thị lỗi an toàn từ API hoặc kiểm tra dữ liệu trên giao diện.
  private BaoLoi(loi:any){this.loi=loi?.error?.message||loi?.error?.detail||loi?.message||'Chưa thực hiện được. Hãy thử lại.';}
}
