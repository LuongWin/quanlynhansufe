import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DonTuService, TaoDonTuRequest } from './don-tu.service';
import { environment } from '../../../environments/environment';

describe('DonTuService: goi API don tu va header tin cay', () => {
  let service: DonTuService;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.apiUrl}/don-tu`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule]
    });
    service = TestBed.inject(DonTuService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('gui Idempotency-Key va withCredentials khi tao don co khoa retry', () => {
    const yeuCau: TaoDonTuRequest = {
      loaiDon: 0,
      tuNgay: '2026-12-21',
      denNgay: '2026-12-22',
      lyDo: 'Nghi phep thu'
    };

    service.taoDonTu(yeuCau, 'khoa-123').subscribe();

    const req = httpMock.expectOne(`${baseUrl}/tao-moi`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.get('Idempotency-Key')).toBe('khoa-123');
    expect(req.request.body).toEqual(yeuCau);
    req.flush({});
  });

  it('khong gan header Idempotency-Key khi khong truyen khoa', () => {
    const yeuCau: TaoDonTuRequest = {
      loaiDon: 1,
      tuNgay: '2026-12-21',
      denNgay: '2026-12-21',
      lyDo: 'Nghi om'
    };

    service.taoDonTu(yeuCau).subscribe();

    const req = httpMock.expectOne(`${baseUrl}/tao-moi`);
    expect(req.request.headers.has('Idempotency-Key')).toBeFalse();
    req.flush({});
  });

  it('truyen tham so phan trang cho danh sach cua toi va cho duyet', () => {
    service.layDanhSachCuaToi(2, 25).subscribe();
    const cuaToi = httpMock.expectOne(r => r.url === `${baseUrl}/cua-toi`);
    expect(cuaToi.request.method).toBe('GET');
    expect(cuaToi.request.withCredentials).toBeTrue();
    expect(cuaToi.request.params.get('trang')).toBe('2');
    expect(cuaToi.request.params.get('soLuong')).toBe('25');
    cuaToi.flush({ danhSach: [], trangHienTai: 2, soDongTrenTrang: 25 });

    service.layDanhSachChoDuyet(3, 15).subscribe();
    const choDuyet = httpMock.expectOne(r => r.url === `${baseUrl}/cho-duyet`);
    expect(choDuyet.request.method).toBe('GET');
    expect(choDuyet.request.withCredentials).toBeTrue();
    expect(choDuyet.request.params.get('trang')).toBe('3');
    expect(choDuyet.request.params.get('soLuong')).toBe('15');
    choDuyet.flush({ danhSach: [], trangHienTai: 3, soDongTrenTrang: 15 });
  });

  it('gui If-Match dang chuoi ETag khi duyet va huy don', () => {
    service.duyetDonTu('don-1', { trangThai: 1, ghiChu: 'Dong y' }, 'v1==').subscribe();
    const duyetReq = httpMock.expectOne(`${baseUrl}/don-1/duyet`);
    expect(duyetReq.request.method).toBe('PUT');
    expect(duyetReq.request.withCredentials).toBeTrue();
    expect(duyetReq.request.headers.get('If-Match')).toBe('"v1=="');
    duyetReq.flush({});

    service.huyDonTu('don-1', 'v2==').subscribe();
    const huyReq = httpMock.expectOne(`${baseUrl}/don-1/huy`);
    expect(huyReq.request.method).toBe('PUT');
    expect(huyReq.request.withCredentials).toBeTrue();
    expect(huyReq.request.headers.get('If-Match')).toBe('"v2=="');
    huyReq.flush({});
  });

  it('goi dung endpoint lich su, tien trinh thong bao va thu lai', () => {
    service.layLichSuDonTu('don-9').subscribe();
    const lichSuReq = httpMock.expectOne(`${baseUrl}/don-9/lich-su`);
    expect(lichSuReq.request.method).toBe('GET');
    expect(lichSuReq.request.withCredentials).toBeTrue();
    lichSuReq.flush([]);

    service.layTienTrinhThongBao('don-9').subscribe();
    const tienTrinhReq = httpMock.expectOne(`${baseUrl}/don-9/tien-trinh-thong-bao`);
    expect(tienTrinhReq.request.method).toBe('GET');
    tienTrinhReq.flush([]);

    service.thuLaiThongBao('don-9', 'sk-1').subscribe();
    const thuLaiReq = httpMock.expectOne(`${baseUrl}/don-9/tien-trinh-thong-bao/sk-1/thu-lai`);
    expect(thuLaiReq.request.method).toBe('POST');
    expect(thuLaiReq.request.withCredentials).toBeTrue();
    expect(thuLaiReq.request.body).toEqual({});
    thuLaiReq.flush({});
  });
});
