import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { XacThucService } from './xac-thuc.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { environment } from '../../../environments/environment';

describe('XacThucService: dang nhap, giai ma JWT va dang xuat', () => {
  let service: XacThucService;
  let httpMock: HttpTestingController;
  let storeSpy: jasmine.SpyObj<XacThucStore>;
  const baseUrl = `${environment.apiUrl}/xac-thuc`;

  /// Tạo JWT giả chỉ có phần payload mã hóa base64url để kiểm tra đọc claim PhongBanId.
  const taoJwtGia = (payload: Record<string, unknown>): string => {
    const base64Url = btoa(JSON.stringify(payload))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    return `header.${base64Url}.signature`;
  };

  beforeEach(() => {
    storeSpy = jasmine.createSpyObj<XacThucStore>('XacThucStore', ['setAuth', 'clearAuth']);
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: XacThucStore, useValue: storeSpy }]
    });
    service = TestBed.inject(XacThucService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('gui withCredentials va trich xuat PhongBanId tu JWT khi dang nhap', () => {
    const token = taoJwtGia({ PhongBanId: 'pb-cntt' });
    service.dangNhap({ tenDangNhap: 'quan', matKhau: 'MatKhau1!', ghiNhoDangNhap: true }).subscribe();

    const req = httpMock.expectOne(`${baseUrl}/dang-nhap`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({
      accessToken: token,
      refreshToken: 'rf-1',
      taiKhoanId: 'tk-1',
      nhanVienId: 'nv-1',
      hoTen: 'Le Quan',
      vaiTro: 'USER',
      thoiGianHetHan: '2026-12-21T00:00:00Z'
    });

    expect(storeSpy.setAuth).toHaveBeenCalledWith({
      taiKhoanId: 'tk-1',
      nhanVienId: 'nv-1',
      hoTen: 'Le Quan',
      vaiTro: 'USER',
      phongBanId: 'pb-cntt'
    });
  });

  it('xoa phien dang nhap ke ca khi API dang xuat bi loi mang', () => {
    let loiNhan = false;
    service.dangXuat().subscribe({ error: () => { loiNhan = true; } });

    const req = httpMock.expectOne(`${baseUrl}/dang-xuat`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ message: 'Mat ket noi' }, { status: 503, statusText: 'Service Unavailable' });

    expect(loiNhan).toBeTrue();
    expect(storeSpy.clearAuth).toHaveBeenCalledTimes(1);
  });

  it('gui withCredentials khi goi lam moi token', () => {
    service.lamMoiToken().subscribe();

    const req = httpMock.expectOne(`${baseUrl}/lam-moi-token`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ accessToken: 'moi' });
  });
});
