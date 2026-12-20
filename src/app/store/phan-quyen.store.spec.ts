import { TestBed } from '@angular/core/testing';
import { Subject, firstValueFrom } from 'rxjs';
import { PhanQuyenStore } from './phan-quyen.store';
import { PhanQuyenService } from '../core/services/phan-quyen.service';
import { HoatDong, PHONG_BAN, QuyenCuaToiResponse } from '../models/phan-quyen.model';

describe('PhanQuyenStore: gop yeu cau, doi phien va kiem tra pham vi', () => {
  let store: PhanQuyenStore;
  let subjects: Subject<QuyenCuaToiResponse>[];
  let soLanGoiApi: number;

  /// Tạo dữ liệu quyền mẫu theo tài khoản.
  const taoQuyenMau = (
    taiKhoanId: string,
    toanBo = false,
    phongBanIds: string[] = ['pb-1']
  ): QuyenCuaToiResponse => ({
    taiKhoanId,
    quyen: [
      { maChucNang: PHONG_BAN, hoatDong: HoatDong.Xem },
      { maChucNang: PHONG_BAN, hoatDong: HoatDong.Sua },
      { maChucNang: PHONG_BAN, hoatDong: HoatDong.XemNhanSu }
    ],
    trinhDon: [{ maChucNang: PHONG_BAN, tenChucNang: 'Phòng ban', duongDan: '/phong-ban', bieuTuong: 'corporate_fare' }],
    laQuanTriPhanQuyen: false,
    phamViNhanSu: { toanBo, phongBanIds }
  });

  beforeEach(() => {
    subjects = [];
    soLanGoiApi = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PhanQuyenService,
          useValue: {
            cuaToi: () => {
              soLanGoiApi++;
              const s = new Subject<QuyenCuaToiResponse>();
              subjects.push(s);
              return s.asObservable();
            }
          }
        }
      ]
    });
    store = TestBed.inject(PhanQuyenStore);
  });

  it('gop cac lan tai dong thoi va giu cache trong cung phien', async () => {
    store.doiPhien('tk-a');
    const p1 = firstValueFrom(store.tai());
    const p2 = firstValueFrom(store.tai(true));
    expect(soLanGoiApi).toBe(1);

    subjects[0].next(taoQuyenMau('tk-a'));
    subjects[0].complete();

    expect(await Promise.all([p1, p2])).toEqual([true, true]);
    expect(store.sua()).toBeTrue();
    expect(store.xemNhanSu('PB-1')).toBeTrue();
    expect(store.xemNhanSu('pb-2')).toBeFalse();

    expect(await firstValueFrom(store.tai())).toBeTrue();
    expect(soLanGoiApi).toBe(1);
  });

  it('huy phan hoi cu khi doi tai khoan va xoa quyen khi API loi', async () => {
    store.doiPhien('tk-a');
    const cu = firstValueFrom(store.tai(), { defaultValue: false });
    store.doiPhien('tk-b');

    subjects[0].next(taoQuyenMau('tk-a', true));
    subjects[0].complete();
    expect(await cu).toBeFalse();
    expect(store.sua()).toBeFalse();

    const loi = firstValueFrom(store.tai(true));
    subjects[1].error(new Error('503'));
    expect(await loi).toBeFalse();
    expect(store.loi()).toBeTrue();
    expect(store.co(HoatDong.Xem)).toBeFalse();
  });

  it('khong goi API khi chua co taiKhoanId', async () => {
    store.doiPhien('');
    expect(await firstValueFrom(store.tai())).toBeFalse();
    expect(soLanGoiApi).toBe(0);
  });
});
