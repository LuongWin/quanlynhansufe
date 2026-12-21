import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subject, catchError, finalize, map, of, shareReplay, takeUntil, tap, timeout } from 'rxjs';
import { PhanQuyenService } from '../core/services/phan-quyen.service';
import { HoatDong, PHONG_BAN, QuyenCuaToiResponse } from '../models/phan-quyen.model';

@Injectable({ providedIn: 'root' })
export class PhanQuyenStore {
  private dichVu = inject(PhanQuyenService);
  private duLieu = signal<QuyenCuaToiResponse | null>(null);
  private taiKhoanId = '';
  private huy = new Subject<void>();
  private dangTai?: Observable<boolean>;
  readonly loi = signal(false);
  readonly quanTri = computed(() => this.duLieu()?.laQuanTriPhanQuyen === true);
  readonly phongBan = computed(() => this.co(HoatDong.Xem)
    ? this.duLieu()?.trinhDon.find(m => m.maChucNang === PHONG_BAN) : undefined);
  readonly them = computed(() => this.co(HoatDong.Them));
  readonly sua = computed(() => this.co(HoatDong.Sua));
  readonly xoa = computed(() => this.co(HoatDong.Xoa));
  readonly phanCong = computed(() => this.co(HoatDong.PhanCongTruongPhong));
  readonly phamViNhanSu = computed(() => this.duLieu()?.phamViNhanSu ?? null);

  /// Hủy yêu cầu đang chờ và bỏ dữ liệu của phiên trước.
  doiPhien(id = '') {
    this.huy.next();
    this.taiKhoanId = id;
    this.duLieu.set(null);
    this.loi.set(false);
  }

  /// Gộp các lần tải đồng thời. Không dùng lại quyền cũ khi API lỗi.
  tai(lamMoi = false): Observable<boolean> {
    if (!this.taiKhoanId) return of(false);
    if (this.dangTai) return this.dangTai;
    if (this.duLieu() && !lamMoi) return of(true);
    this.dangTai = this.dichVu.cuaToi().pipe(
      timeout(15000),
      takeUntil(this.huy),
      map(kq => kq.taiKhoanId === this.taiKhoanId && Array.isArray(kq.quyen) &&
        Array.isArray(kq.trinhDon) ? kq : null),
      catchError(() => of(null)),
      tap(kq => {
        this.duLieu.set(kq);
        this.loi.set(!kq);
      }),
      map(kq => !!kq),
      finalize(() => this.dangTai = undefined),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    return this.dangTai;
  }

  /// Kiểm tra từng thao tác theo mã chức năng do backend cấp.
  co(hoatDong: HoatDong, maChucNang = PHONG_BAN): boolean {
    return this.duLieu()?.quyen.some(q => q.maChucNang === maChucNang && q.hoatDong === hoatDong) ?? false;
  }

  /// Tab nhân sự còn phụ thuộc phòng được phân công.
  xemNhanSu(id: string | null): boolean {
    const phamVi = this.duLieu()?.phamViNhanSu;
    return !!id && this.co(HoatDong.XemNhanSu) && !!phamVi &&
      (phamVi.toanBo || phamVi.phongBanIds.includes(id.toLowerCase()));
  }
}
