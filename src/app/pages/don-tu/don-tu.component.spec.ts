import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DonTuComponent } from './don-tu.component';
import { DonTuResponse, DonTuService, TienTrinhThongBaoResponse } from '../../core/services/don-tu.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { XacThucStore } from '../../store/xac-thuc.store';

describe('DonTuComponent: validate, Idempotency-Key va tien trinh thong bao', () => {
  let manHinh: DonTuComponent;
  let donTuServiceSpy: jasmine.SpyObj<DonTuService>;
  let thongBaoSpy: jasmine.SpyObj<ThongBaoService> & { donTuMoi$: Subject<any> };
  let donTuMoi$: Subject<any>;

  /// Tạo bản ghi đơn mẫu phục vụ kiểm thử đơn vị.
  const taoDonMau = (id = 'don-1', phienBan = 'v1', laQuanLy = false): DonTuResponse => ({
    id,
    nhanVienId: 'nv-1',
    tenNhanVien: 'Nguyen Van A',
    maNhanVien: 'NV001',
    tenPhongBan: 'Phong Ky Thuat',
    laQuanLy,
    loaiDon: 'NghiPhep',
    tuNgay: '2026-12-21',
    denNgay: '2026-12-22',
    soNgayNghi: 2,
    lyDo: 'Nghi phep nam',
    trangThaiDon: 'ChoXetDuyet',
    ngayTao: '2026-12-19T10:00:00Z',
    phienBan
  });

  beforeEach(() => {
    donTuMoi$ = new Subject<any>();
    donTuServiceSpy = jasmine.createSpyObj<DonTuService>('DonTuService', [
      'layDanhSachCuaToi',
      'layDanhSachChoDuyet',
      'taoDonTu',
      'duyetDonTu',
      'huyDonTu',
      'layTienTrinhThongBao',
      'thuLaiThongBao',
      'layLichSuDonTu'
    ]);
    donTuServiceSpy.layDanhSachCuaToi.and.returnValue(of({ danhSach: [taoDonMau()], trangHienTai: 1, soDongTrenTrang: 100 }));
    donTuServiceSpy.layDanhSachChoDuyet.and.returnValue(of({
      danhSach: [taoDonMau('don-nv', 'v1', false), taoDonMau('don-ql', 'v2', true)],
      trangHienTai: 1,
      soDongTrenTrang: 100
    }));

    thongBaoSpy = Object.assign(
      jasmine.createSpyObj<ThongBaoService>('ThongBaoService', ['success', 'error']),
      { donTuMoi$ }
    );

    TestBed.configureTestingModule({
      providers: [
        { provide: DonTuService, useValue: donTuServiceSpy },
        { provide: ThongBaoService, useValue: thongBaoSpy },
        { provide: XacThucStore, useValue: { currentUser: () => ({ vaiTro: 'MANAGER', nhanVienId: 'nv-ql' }) } }
      ]
    });

    manHinh = TestBed.runInInjectionContext(() => new DonTuComponent());
  });

  afterEach(() => {
    manHinh.ngOnDestroy();
  });

  it('chan gui khi khoang ngay nguoc hoac ly do chi co khoang trang', () => {
    manHinh.donTuForm.setValue({
      loaiDon: 0,
      tuNgay: '2026-12-25',
      denNgay: '2026-12-20',
      lyDo: 'Ly do hop le'
    });
    manHinh.onSubmit();
    expect(manHinh.donTuForm.errors?.['khoangNgayKhongHopLe']).toBeTrue();
    expect(donTuServiceSpy.taoDonTu).not.toHaveBeenCalled();

    manHinh.donTuForm.setValue({
      loaiDon: 0,
      tuNgay: '2026-12-20',
      denNgay: '2026-12-22',
      lyDo: '   '
    });
    manHinh.onSubmit();
    expect(manHinh.donTuForm.get('lyDo')?.errors?.['lyDoRong']).toBeTrue();
    expect(donTuServiceSpy.taoDonTu).not.toHaveBeenCalled();
  });

  it('giu nguyen Idempotency-Key khi gui lai va doi khoa khi sua noi dung', () => {
    donTuServiceSpy.taoDonTu.and.returnValue(throwError(() => ({ error: { message: 'Loi mang' } })));
    manHinh.openAddDrawer();
    manHinh.donTuForm.setValue({
      loaiDon: 0,
      tuNgay: '2026-12-21',
      denNgay: '2026-12-22',
      lyDo: '  Nghi phep thu  '
    });

    manHinh.onSubmit();
    manHinh.onSubmit();
    expect(donTuServiceSpy.taoDonTu).toHaveBeenCalledTimes(2);
    const khoaLanMot = donTuServiceSpy.taoDonTu.calls.argsFor(0)[1];
    const khoaLanHai = donTuServiceSpy.taoDonTu.calls.argsFor(1)[1];
    expect(donTuServiceSpy.taoDonTu.calls.argsFor(0)[0].lyDo).toBe('Nghi phep thu');
    expect(khoaLanMot).toBeTruthy();
    expect(khoaLanHai).toBe(khoaLanMot);

    donTuServiceSpy.taoDonTu.and.returnValue(of(taoDonMau()));
    manHinh.donTuForm.patchValue({ lyDo: 'Noi dung da sua' });
    manHinh.onSubmit();
    const khoaLanBa = donTuServiceSpy.taoDonTu.calls.argsFor(2)[1];
    expect(khoaLanBa).not.toBe(khoaLanMot);
  });

  it('gui phienBan If-Match khi duyet don va huy don', () => {
    const donChoDuyet = taoDonMau('don-99', 'etag-abc', false);
    donTuServiceSpy.duyetDonTu.and.returnValue(of(donChoDuyet));
    manHinh.openDuyetDrawer(donChoDuyet);
    manHinh.duyetForm.setValue({ trangThai: 1, ghiChu: 'Dong y' });
    manHinh.onSubmitDuyet();
    expect(donTuServiceSpy.duyetDonTu).toHaveBeenCalledWith('don-99', { trangThai: 1, ghiChu: 'Dong y' }, 'etag-abc');

    spyOn(window, 'confirm').and.returnValue(true);
    manHinh.danhSachCuaToi.set([donChoDuyet]);
    donTuServiceSpy.huyDonTu.and.returnValue(of({ message: 'OK' }));
    manHinh.huyDon('don-99');
    expect(donTuServiceSpy.huyDonTu).toHaveBeenCalledWith('don-99', 'etag-abc');
  });

  it('loc don cho duyet theo cap nhan vien va quan ly', () => {
    manHinh.switchTab('cho-duyet');
    expect(manHinh.soLuongDonNhanVien()).toBe(1);
    expect(manHinh.soLuongDonQuanLy()).toBe(1);
    expect(manHinh.danhSachChoDuyetHienThi().length).toBe(2);

    manHinh.chonBoLocChucVu('nhan-vien');
    expect(manHinh.danhSachChoDuyetHienThi().map(d => d.id)).toEqual(['don-nv']);

    manHinh.chonBoLocChucVu('quan-ly');
    expect(manHinh.danhSachChoDuyetHienThi().map(d => d.id)).toEqual(['don-ql']);
  });

  it('mo tien trinh thong bao va thu lai khong gui trung khi dang xu ly', () => {
    const buocPending: TienTrinhThongBaoResponse = {
      maSuKien: 'sk-1',
      donTuId: 'don-1',
      hanhDong: 'Tao',
      trangThai: 'PENDING',
      soLanGui: 1,
      ngayTao: '2026-12-19T10:00:00Z',
      lanGuiCuoi: '2026-12-19T10:00:00Z'
    };
    donTuServiceSpy.layTienTrinhThongBao.and.returnValue(of([buocPending]));
    donTuServiceSpy.thuLaiThongBao.and.returnValue(of({ ...buocPending, trangThai: 'COMPLETED', soLanGui: 2 }));

    manHinh.moTienTrinh(taoDonMau('don-1'));
    expect(manHinh.tienTrinhThongBao().length).toBe(1);

    manHinh.thuLaiTienTrinh(buocPending);
    expect(donTuServiceSpy.thuLaiThongBao).toHaveBeenCalledWith('don-1', 'sk-1');
    expect(manHinh.dangThuLai()).toBeFalse();
  });

  it('tai lich su don va xu ly loi hoac dong hop thoai an toan', () => {
    donTuServiceSpy.layLichSuDonTu.and.returnValue(of([
      {
        id: 'ls-1',
        nguoiThucHienId: 'nv-1',
        hanhDong: 'Tao',
        trangThai: 'ChoXetDuyet',
        ghiChu: null,
        thoiDiem: '2026-12-20T09:00:00Z'
      }
    ]));

    manHinh.moLichSu(taoDonMau('don-10'));
    expect(donTuServiceSpy.layLichSuDonTu).toHaveBeenCalledWith('don-10');
    expect(manHinh.lichSuDon().length).toBe(1);
    expect(manHinh.loiLichSu()).toBe('');

    donTuServiceSpy.layLichSuDonTu.and.returnValue(throwError(() => ({ error: { message: 'Khong co quyen' } })));
    manHinh.taiLichSu();
    expect(manHinh.loiLichSu()).toBe('Khong co quyen');
    expect(manHinh.dangTaiLichSu()).toBeFalse();

    manHinh.dongLichSu();
    expect(manHinh.donXemLichSu()).toBeNull();
    expect(manHinh.lichSuDon()).toEqual([]);
    expect(manHinh.loiLichSu()).toBe('');
  });
});
