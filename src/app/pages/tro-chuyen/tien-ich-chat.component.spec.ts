import { TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { TienIchChatComponent } from './tien-ich-chat.component';
import { HoiThoaiChat, TinNhanChat } from './mo-hinh-tro-chuyen';

describe('Tiện ích trò chuyện: phạm vi và thao tác mạng',()=>{
  let man:TienIchChatComponent,http:HttpTestingController;
  const nhom:HoiThoaiChat={id:'A',tenCuocTroChuyen:'Nhóm A',loaiCuocTroChuyen:1,thanhVien:[],vaiTroCuaToi:2,daLuuTru:false,chiQuanTriNhanTin:false,soTinNhanChuaDoc:0,daDocDen:0,phienBan:'v1'};
  const tin:TinNhanChat={id:'1',cuocTroChuyenId:'A',nguoiGuiId:'nguoi',tenNguoiGui:'Người',noiDung:'Trao đổi',thoiGianGui:new Date().toISOString(),daThuHoi:false,daChinhSua:false,thuTu:1};
  beforeEach(()=>{TestBed.configureTestingModule({imports:[HttpClientTestingModule,RouterTestingModule]});man=TestBed.runInInjectionContext(()=>new TienIchChatComponent());man.nhom={...nhom};http=TestBed.inject(HttpTestingController);});
  afterEach(()=>http.verify());

  it('bỏ kết quả tìm cũ khi đổi tiện ích',fakeAsync(()=>{
    man.tab='tim-kiem';man.tuKhoa='cũ';void man.TimAsync();const cu=http.expectOne(r=>r.url.endsWith('/tim-kiem'));
    void man.DoiTabAsync('ghim');http.expectOne(r=>r.url.endsWith('/tin-ghim')).flush([{...tin,noiDung:'Tin ghim'}]);flushMicrotasks();
    cu.flush({duLieu:[tin],conTiep:false,sau:1});flushMicrotasks();expect(man.ketQua[0].noiDung).toBe('Tin ghim');
  }));
  it('giữ mốc tìm tiếp của máy chủ, không tăng skip theo số kết quả',fakeAsync(()=>{
    man.tab='tim-kiem';void man.TimAsync();http.expectOne(r=>r.url.endsWith('/tim-kiem')).flush({duLieu:[],conTiep:true,sau:123});flushMicrotasks();
    void man.TimAsync(true);const tiep=http.expectOne(r=>r.url.endsWith('/tim-kiem'));expect(tiep.request.params.get('sau')).toBe('123');tiep.flush({duLieu:[tin],conTiep:false,sau:100});flushMicrotasks();expect(man.ketQua.length).toBe(1);
  }));
  it('chuyển tiếp thử lại cùng khóa sau kết quả thành công một phần',fakeAsync(()=>{
    man.tinIds=['1'];man.dichIds=['B','C'];void man.ChuyenTiepAsync();const dau=http.expectOne(r=>r.url.endsWith('/chuyen-tiep'));const khoa=dau.request.body.khoa;
    dau.flush([{loi:null},{loi:'Không còn là thành viên'}]);flushMicrotasks();expect(man.loi).toContain('1/2');
    void man.ChuyenTiepAsync();const tiep=http.expectOne(r=>r.url.endsWith('/chuyen-tiep'));expect(tiep.request.body.khoa).toBe(khoa);tiep.flush([{loi:null},{loi:null}]);flushMicrotasks();expect(man.dichIds).toEqual([]);
  }));
  it('bấm mẫu trả lời chỉ chèn vào bản nháp, không tự gửi tin',()=>{
    spyOn(TienIchChatComponent.prototype,'ngOnInit').and.resolveTo();const gd=TestBed.createComponent(TienIchChatComponent);const chat=gd.componentInstance;
    chat.nhom=nhom;chat.tab='mau-tin';chat.duocGui=true;chat.mau=[{id:'m',ten:'Mẫu',noiDung:'Nội dung riêng'}];const chen=spyOn(chat.chenMau,'emit');gd.detectChanges();
    const nut=Array.from((gd.nativeElement as HTMLElement).querySelectorAll('button')).find(n=>n.textContent?.includes('Chèn vào ô soạn'))!;nut.click();
    expect(chen).toHaveBeenCalledWith('Nội dung riêng');http.expectNone(r=>r.method==='POST');gd.destroy();
  });
  it('đánh dấu chưa đọc rời hội thoại sau khi lưu thành công',fakeAsync(()=>{
    const roi=spyOn(man.chuaDoc,'emit');void man.DoiTuyChonAsync({chuaDoc:true});expect(roi).not.toHaveBeenCalled();
    http.expectOne(r=>r.url.endsWith('/tuy-chon')).flush({...nhom,chuaDocThuCong:true});flushMicrotasks();expect(roi).toHaveBeenCalled();
  }));
  it('giữ mã nhắc hẹn và thời gian UTC khi thử lại sau mất phản hồi',fakeAsync(()=>{
    man.noiDungNhac='Nhắc tôi';man.gioNhac='2026-12-20T10:00';void man.TaoNhacAsync();const dau=http.expectOne(r=>r.url.endsWith('/nhac-hen'));const duLieu=dau.request.body;
    expect(duLieu.gioNhac).toBe(new Date(man.gioNhac).toISOString());dau.error(new ProgressEvent('error'));flushMicrotasks();
    void man.TaoNhacAsync();const lap=http.expectOne(r=>r.method==='POST');expect(lap.request.body.id).toBe(duLieu.id);lap.error(new ProgressEvent('error'));flushMicrotasks();
  }));
  it('dựng giao diện thư viện và không tạo URL nội dung nguy hiểm',()=>{
    spyOn(TienIchChatComponent.prototype,'ngOnInit').and.resolveTo();
    const gd=TestBed.createComponent(TienIchChatComponent);gd.componentInstance.nhom=nhom;gd.componentInstance.tab='thu-vien';gd.componentInstance.ketQua=[{...tin,noiDung:'https://example.com/a javascript:alert(1)'}];gd.detectChanges();
    const lienKet=(gd.nativeElement as HTMLElement).querySelectorAll('a.lien-ket');expect(lienKet.length).toBe(1);expect(lienKet[0].getAttribute('rel')).toContain('noopener');gd.destroy();
  });
});
