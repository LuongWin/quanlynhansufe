import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TroChuyenComponent } from './tro-chuyen.component';
import { XacThucStore } from '../../store/xac-thuc.store';
import { HoiThoaiChat, TinNhanChat, DuocDanhDauDoc } from './mo-hinh-tro-chuyen';

describe('Trò chuyện: đồng bộ và trạng thái giao diện', () => {
  let manHinh: TroChuyenComponent, http: HttpTestingController;
  /// Tạo hội thoại giả chỉ dùng trong kiểm thử, không truy cập dữ liệu ứng dụng.
  const Nhom = (id = 'A', phienBan = 'v2'): HoiThoaiChat => ({ id, phienBan, tenCuocTroChuyen: id,
    loaiCuocTroChuyen: 1, thanhVien: [], vaiTroCuaToi: 2, daLuuTru: false, chiQuanTriNhanTin: false,
    soTinNhanChuaDoc: 3, daDocDen: 0 });
  /// Tạo tin có thứ tự xác định để phát hiện thiếu đoạn lịch sử.
  const Tin = (thuTu: number, idNhom = 'A'): TinNhanChat => ({ id: String(thuTu), thuTu, cuocTroChuyenId: idNhom,
    nguoiGuiId: 'nguoi-khac', tenNguoiGui: 'Đồng nghiệp', noiDung: 'Tin ' + thuTu,
    thoiGianGui: new Date().toISOString(), daThuHoi: false, daChinhSua: false });

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [
      { provide: XacThucStore, useValue: { currentUser: () => ({ taiKhoanId: 'toi' }) } }
    ] });
    manHinh = TestBed.runInInjectionContext(() => new TroChuyenComponent());
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { manHinh.ngOnDestroy(); http.verify(); });

  it('không đóng B khi yêu cầu cũ của A trả 403', fakeAsync(() => {
    void manHinh.ChonHoiThoaiAsync(Nhom('A'));
    const cu = http.expectOne(req => req.url.endsWith('/cuoc-tro-chuyen/A'));
    void manHinh.ChonHoiThoaiAsync(Nhom('B'));
    http.expectOne(req => req.url.endsWith('/cuoc-tro-chuyen/B')).flush(Nhom('B')); flushMicrotasks();
    http.expectOne(req => req.url.endsWith('/B/dong-bo')).flush({ duLieu: [Tin(1, 'B')], phienBan: 'v2', conTiep: false, conTinCu: false });
    flushMicrotasks(); cu.flush({}, { status: 403, statusText: 'Forbidden' }); flushMicrotasks(); tick();
    expect(manHinh.dangChon?.id).toBe('B'); expect(manHinh.tinNhan[0].cuocTroChuyenId).toBe('B'); expect(manHinh.loi).toBe('');
  }));

  it('chặn phản hồi cũ kể cả khi chọn A rồi B rồi quay lại A', fakeAsync(() => {
    void manHinh.ChonHoiThoaiAsync(Nhom('A'));
    const cu = http.expectOne(req => req.url.endsWith('/cuoc-tro-chuyen/A'));
    void manHinh.ChonHoiThoaiAsync(Nhom('B'));
    const giua = http.expectOne(req => req.url.endsWith('/cuoc-tro-chuyen/B'));
    void manHinh.ChonHoiThoaiAsync(Nhom('A'));
    http.expectOne(req => req.url.endsWith('/cuoc-tro-chuyen/A')).flush(Nhom('A')); flushMicrotasks();
    http.expectOne(req => req.url.endsWith('/A/dong-bo')).flush({ duLieu: [Tin(1)], phienBan: 'v2', conTiep: false, conTinCu: false });
    flushMicrotasks(); cu.flush({}, { status: 403, statusText: 'Forbidden' }); giua.flush(Nhom('B')); flushMicrotasks(); tick();
    expect(manHinh.dangChon?.id).toBe('A'); expect(manHinh.tinNhan.length).toBe(1);
  }));

  it('đọc đủ nhiều trang khi bỏ lỡ hơn 100 tin và chỉ thay dữ liệu khi hoàn tất', fakeAsync(() => {
    manHinh.dangChon = Nhom(); manHinh.tinNhan = Array.from({ length: 50 }, (_, i) => Tin(i + 1));
    void (manHinh as any).DongBoTinAsync(Nhom(), 0);
    const dau = http.expectOne(req => req.url.endsWith('/A/dong-bo'));
    expect(dau.request.params.get('tu')).toBe('1');
    dau.flush({ duLieu: Array.from({ length: 100 }, (_, i) => Tin(i + 1)), phienBan: 'v2', conTiep: true, sau: 100, conTinCu: false }); flushMicrotasks();
    expect(manHinh.tinNhan.length).toBe(50);
    const tiep = http.expectOne(req => req.url.endsWith('/A/dong-bo'));
    expect(tiep.request.params.get('sau')).toBe('100'); expect(tiep.request.params.get('phienBan')).toBe('v2');
    tiep.flush({ duLieu: Array.from({ length: 51 }, (_, i) => Tin(i + 101)), phienBan: 'v2', conTiep: false, sau: 151, conTinCu: false }); flushMicrotasks();
    expect(manHinh.tinNhan.map(tin => tin.thuTu)).toEqual(Array.from({ length: 151 }, (_, i) => i + 1));
  }));

  it('bỏ trang đồng bộ dở khi phiên bản thay đổi', fakeAsync(() => {
    manHinh.dangChon = Nhom(); manHinh.tinNhan = [Tin(1)]; let biLoi = false;
    void (manHinh as any).DongBoTinAsync(Nhom(), 0).catch(() => biLoi = true);
    http.expectOne(req => req.url.endsWith('/A/dong-bo')).flush({ duLieu: [Tin(2)], phienBan: 'v2', conTiep: true, sau: 2 }); flushMicrotasks();
    http.expectOne(req => req.url.endsWith('/A/dong-bo')).flush({}, { status: 409, statusText: 'Conflict' }); flushMicrotasks();
    expect(biLoi).toBeTrue(); expect(manHinh.tinNhan.map(tin => tin.id)).toEqual(['1']);
  }));

  it('cập nhật thu hồi và trích dẫn của tin cũ ngoài trang mới nhất', fakeAsync(() => {
    manHinh.dangChon = Nhom(); manHinh.tinNhan = Array.from({ length: 80 }, (_, i) => Tin(i + 1));
    manHinh.banNhap = { noiDung: 'Nội dung đang sửa', dangSua: manHinh.tinNhan[0] };
    void (manHinh as any).DongBoTinAsync(Nhom(), 0);
    const moi = manHinh.tinNhan.map(tin => tin.id === '1' ? { ...tin, daThuHoi: true, noiDung: 'Tin nhắn đã thu hồi' } : tin.id === '2' ? { ...tin, traLoiId: '1', trichDan: 'Tin nhắn đã thu hồi' } : tin);
    http.expectOne(req => req.url.endsWith('/A/dong-bo')).flush({ duLieu: moi, phienBan: 'v2', conTiep: false, conTinCu: false }); flushMicrotasks();
    expect(manHinh.tinNhan[0].daThuHoi).toBeTrue(); expect(manHinh.tinNhan[1].trichDan).toBe('Tin nhắn đã thu hồi');
    expect(manHinh.banNhap.noiDung).toBe(''); expect(manHinh.banNhap.dangSua).toBeUndefined();
  }));

  it('không đánh dấu tin mới đã đọc khi đang đọc lịch sử hoặc tab không hoạt động', fakeAsync(() => {
    manHinh.dangChon = Nhom(); manHinh.tinNhan = [Tin(3)];
    manHinh.danhSachTin = { nativeElement: { scrollHeight: 2000, scrollTop: 0, clientHeight: 400 } } as any;
    void (manHinh as any).DanhDauDocAsync(); flushMicrotasks();
    http.expectNone(req => req.method === 'POST');
    expect(DuocDanhDauDoc(false, true, 0)).toBeFalse(); expect(DuocDanhDauDoc(true, false, 0)).toBeFalse();
  }));

  it('gửi đúng mốc tin đã hiển thị khi thực sự đọc cuối hội thoại', fakeAsync(() => {
    spyOnProperty(document, 'hidden', 'get').and.returnValue(false); spyOn(document, 'hasFocus').and.returnValue(true);
    manHinh.dangChon = Nhom(); manHinh.tinNhan = [Tin(3)];
    manHinh.danhSachTin = { nativeElement: { scrollHeight: 1000, scrollTop: 600, clientHeight: 400 } } as any;
    void (manHinh as any).DanhDauDocAsync();
    const doc = http.expectOne(req => req.url.endsWith('/danh-dau-da-doc'));
    expect(doc.request.params.get('den')).toBe('3'); doc.flush(null); flushMicrotasks();
    expect(manHinh.dangChon.daDocDen).toBe(3);
  }));

  it('giữ riêng bản nháp khi chuyển giữa các hội thoại', fakeAsync(() => {
    manHinh.dangChon = Nhom('A'); manHinh.banNhap.noiDung = 'Bản nháp A';
    spyOn<any>(manHinh, 'TaiHoiThoaiAsync').and.resolveTo();
    void manHinh.ChonHoiThoaiAsync(Nhom('B')); flushMicrotasks(); manHinh.banNhap.noiDung = 'Bản nháp B';
    void manHinh.ChonHoiThoaiAsync(Nhom('A')); flushMicrotasks(); expect(manHinh.banNhap.noiDung).toBe('Bản nháp A');
    void manHinh.ChonHoiThoaiAsync(Nhom('B')); flushMicrotasks(); expect(manHinh.banNhap.noiDung).toBe('Bản nháp B');
  }));

  it('thử lại giữ nguyên khóa chống gửi trùng và nội dung', fakeAsync(() => {
    spyOn(manHinh, 'LamMoiAsync').and.resolveTo(); manHinh.dangChon = Nhom(); manHinh.banNhap.noiDung = 'Không được gửi trùng';
    void manHinh.GuiAsync(); const dau = http.expectOne(req => req.url.endsWith('/tin-nhan'));
    const khoa = dau.request.headers.get('Idempotency-Key'); dau.error(new ProgressEvent('error')); flushMicrotasks(); tick();
    expect(manHinh.hangDoi.length).toBe(1); expect(manHinh.hangDoi[0].trangThai).toBe('loi');
    void manHinh.GuiLaiAsync(manHinh.hangDoi[0]); const tiep = http.expectOne(req => req.url.endsWith('/tin-nhan'));
    expect(tiep.request.headers.get('Idempotency-Key')).toBe(khoa); expect(tiep.request.body.noiDung).toBe('Không được gửi trùng');
    tiep.flush(Tin(10)); flushMicrotasks(); tick(); expect(manHinh.hangDoi.length).toBe(0);
  }));

  it('đối chiếu tin đã nhận khi phản hồi gửi bị mất, không để bản gửi lỗi trùng', fakeAsync(() => {
    manHinh.dangChon = Nhom(); manHinh.hangDoi = [{ khoa: 'khoa-1', trangThai: 'loi', yeuCau: { cuocTroChuyenId: 'A', noiDung: 'Tin', loaiNoiDung: 'text' } }];
    void (manHinh as any).DongBoTinAsync(Nhom(), 0);
    http.expectOne(req => req.url.endsWith('/A/dong-bo')).flush({ duLieu: [{ ...Tin(1), nguoiGuiId: 'toi', maYeuCau: 'khoa-1' }], phienBan: 'v2', conTiep: false }); flushMicrotasks(); tick();
    expect(manHinh.hangDoi.length).toBe(0); expect(manHinh.tinNhan.length).toBe(1);
  }));

  it('kết quả tìm liên hệ cũ không ghi đè truy vấn mới', fakeAsync(() => {
    manHinh.cheDo = 'truc-tiep'; manHinh.tuKhoaLienHe = 'An'; void manHinh.TimLienHeAsync();
    const cu = http.expectOne(req => req.params.get('q') === 'An');
    manHinh.tuKhoaLienHe = 'Bình'; void manHinh.TimLienHeAsync();
    http.expectOne(req => req.params.get('q') === 'Bình').flush([{ taiKhoanId: 'b', hoTen: 'Bình' }]); flushMicrotasks();
    cu.flush([{ taiKhoanId: 'a', hoTen: 'An' }]); flushMicrotasks(); expect(manHinh.lienHe[0].hoTen).toBe('Bình');
  }));

  it('dựng giao diện thật, menu tin của đồng nghiệp vẫn có trả lời và không có sửa/thu hồi', () => {
    spyOn(TroChuyenComponent.prototype, 'ngOnInit').and.resolveTo();
    const giaoDien = TestBed.createComponent(TroChuyenComponent), chat = giaoDien.componentInstance;
    spyOn(chat, 'LamMoiAsync').and.resolveTo(); chat.dangChon = Nhom(); chat.tinNhan = [Tin(1)]; chat.menuTin = '1';
    giaoDien.detectChanges();
    const nut = Array.from((giaoDien.nativeElement as HTMLElement).querySelectorAll('.menu-noi button')).map(phanTu => phanTu.textContent?.trim());
    expect(nut).toContain('replyTrả lời'); expect(nut.some(ten => ten?.includes('Chỉnh sửa'))).toBeFalse();
    expect(nut.some(ten => ten?.includes('Thu hồi'))).toBeFalse();
    const oNhap = (giaoDien.nativeElement as HTMLElement).querySelector('textarea[name="noiDung"]');
    expect(oNhap?.getAttribute('maxlength')).toBe('4000');
    giaoDien.destroy();
  });

  it('giữ menu thành viên đang mở khi nhận danh sách object mới từ polling', () => {
    spyOn(TroChuyenComponent.prototype, 'ngOnInit').and.resolveTo();
    const giaoDien = TestBed.createComponent(TroChuyenComponent), chat = giaoDien.componentInstance;
    spyOn(chat, 'LamMoiAsync').and.resolveTo(); chat.dangChon = Nhom(); chat.moThongTin = true;
    chat.dangChon.thanhVien = [{taiKhoanId:'khac', hoTen:'Đồng nghiệp', vaiTro:0, xemLichSuCu:true}];
    giaoDien.detectChanges();
    const menu = (giaoDien.nativeElement as HTMLElement).querySelector('details')!; menu.open = true;
    chat.dangChon = {...chat.dangChon, thanhVien:chat.dangChon.thanhVien.map(tv=>({...tv}))}; giaoDien.detectChanges();
    expect((giaoDien.nativeElement as HTMLElement).querySelector('details')).toBe(menu); expect(menu.open).toBeTrue(); giaoDien.destroy();
  });

  it('cảnh báo người cuối rời sẽ giải tán, không tự gửi yêu cầu trước khi xác nhận', fakeAsync(() => {
    manHinh.dangChon = {...Nhom(), thanhVien:[{taiKhoanId:'toi',hoTen:'Tôi',vaiTro:2,xemLichSuCu:true}]};
    void manHinh.ThaoTacNhomAsync('roi'); flushMicrotasks();
    expect(manHinh.xacNhan?.tieuDe).toContain('giải tán'); expect(manHinh.xacNhan?.noiDung).toContain('không thể hoàn tác');
    http.expectNone(req=>req.method==='POST');
  }));
});
