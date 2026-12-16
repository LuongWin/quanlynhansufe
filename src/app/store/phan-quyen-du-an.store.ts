import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subject, catchError, finalize, map, of, shareReplay, takeUntil, tap, timeout } from 'rxjs';
import { PhanQuyenDuAnService } from '../core/services/phan-quyen-du-an.service';
import {
  MA_CHUC_NANG_DU_AN,
  MucTrinhDonDuAn,
  PhamViDuAn,
  QuyenDuAnCuaToiResponse
} from '../models/phan-quyen-du-an.model';

@Injectable({ providedIn: 'root' })
export class PhanQuyenDuAnStore {
  private dichVu = inject(PhanQuyenDuAnService);
  private duLieu = signal<QuyenDuAnCuaToiResponse | null>(null);
  private taiKhoanId = '';
  private huy = new Subject<void>();
  private dangTai?: Observable<boolean>;

  readonly loi = signal(false);

  /// <summary>Kiểm tra phiên hiện tại có được hiển thị menu Dự án hay không.</summary>
  readonly coMenuDuAn = computed(() => {
    const dl = this.duLieu();
    if (!dl) return false;
    if (typeof dl.trinhDonDuAn === 'boolean') return dl.trinhDonDuAn;
    if (dl.trinhDonDuAn && typeof dl.trinhDonDuAn === 'object') return true;
    return this.coQuyen('xemDuAn') || this.coQuyen('DU_AN');
  });

  /// <summary>Danh sách các mục con hợp lệ bên trong menu Quản lý công việc.</summary>
  readonly danhSachConCongViec = computed<MucTrinhDonDuAn[]>(() => {
    const nhom = this.duLieu()?.trinhDonCongViec;
    if (!nhom || !Array.isArray(nhom.con)) return [];
    return nhom.con
      .map(muc => this.chuanHoaMucCon(muc))
      .filter((muc): muc is MucTrinhDonDuAn => !!muc);
  });

  /// <summary>Kiểm tra có hiển thị menu cha Quản lý công việc hay không.</summary>
  readonly coMenuCongViec = computed(() => this.danhSachConCongViec().length > 0);

  /// <summary>Kiểm tra quyền truy cập màn Quản lý & Giao việc (/cong-viec/quan-ly).</summary>
  readonly coCongViecQuanLy = computed(() =>
    this.danhSachConCongViec().some(m => m.maChucNang === MA_CHUC_NANG_DU_AN.CONG_VIEC_QUAN_LY) ||
    this.coQuyen('quanLyCongViec') ||
    this.coQuyen('giaoViec')
  );

  /// <summary>Kiểm tra quyền truy cập màn Công việc cá nhân (/cong-viec/ca-nhan).</summary>
  readonly coCongViecCaNhan = computed(() =>
    this.danhSachConCongViec().some(m => m.maChucNang === MA_CHUC_NANG_DU_AN.CONG_VIEC_CA_NHAN) ||
    this.coQuyen('congViecCaNhan')
  );

  /// <summary>Quyền tạo mới dự án cấp hệ thống.</summary>
  readonly taoDuAn = computed(() => this.coQuyen('taoDuAn') || this.coQuyen('ThemDuAn'));

  /// <summary>Quyền sửa dự án cấp hệ thống.</summary>
  readonly suaDuAn = computed(() => this.coQuyen('suaDuAn') || this.coQuyen('SuaDuAn'));

  /// <summary>Quyền xóa dự án cấp hệ thống.</summary>
  readonly xoaDuAn = computed(() => this.coQuyen('xoaDuAn') || this.coQuyen('XoaDuAn'));

  /// <summary>Quyền quản trị cấu hình phân quyền Dự án/Vai trò nội bộ.</summary>
  readonly quanTriDuAn = computed(() =>
    this.duLieu()?.laQuanTriPhanQuyen === true || this.coQuyen('quanTriPhanQuyenDuAn')
  );

  /// <summary>Phạm vi dữ liệu dự án được cấp (ToanBo / PhongPhuTrach / DuAnThamGiaHoacCongKhai).</summary>
  readonly phamVi = computed<PhamViDuAn>(() => {
    const raw = this.duLieu()?.phamViDuAn ?? this.duLieu()?.phamVi;
    if (raw === 'ToanBo' || raw === 1) return 'ToanBo';
    if (raw === 'PhongPhuTrach' || raw === 2) return 'PhongPhuTrach';
    return 'DuAnThamGiaHoacCongKhai';
  });

  /// <summary>Cho phép bỏ trống phòng ban chủ trì khi tạo dự án toàn công ty.</summary>
  readonly phamViToanBo = computed(() => this.phamVi() === 'ToanBo');

  /// <summary>Hủy request cũ và xóa quyền khi đổi tài khoản hoặc đăng xuất.</summary>
  doiPhien(id = ''): void {
    this.huy.next();
    this.taiKhoanId = id;
    this.duLieu.set(null);
    this.loi.set(false);
  }

  /// <summary>Tải quyền Dự án & Công việc từ GET /api/phan-quyen/du-an/cua-toi (gộp các lệnh gọi đồng thời).</summary>
  tai(lamMoi = false): Observable<boolean> {
    if (!this.taiKhoanId) return of(false);
    if (this.dangTai) return this.dangTai;
    if (this.duLieu() && !lamMoi) return of(true);

    this.dangTai = this.dichVu.layCuaToi().pipe(
      timeout(15000),
      takeUntil(this.huy),
      map(kq => {
        if (!kq) return null;
        if (kq.taiKhoanId && kq.taiKhoanId !== this.taiKhoanId) return null;
        return kq;
      }),
      catchError(() => of(null)),
      tap(kq => {
        this.duLieu.set(kq);
        this.loi.set(!kq);
      }),
      map(kq => !!kq),
      finalize(() => (this.dangTai = undefined)),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    return this.dangTai;
  }

  /// <summary>Kiểm tra một cờ quyền cụ thể trong phản hồi của API (hỗ trợ cả object boolean lẫn mảng).</summary>
  coQuyen(maQuyen: string): boolean {
    const q = this.duLieu()?.quyen;
    if (!q) return false;
    if (Array.isArray(q)) {
      const mucTieu = maQuyen.toLowerCase();
      return q.some(item => {
        if (typeof item === 'string') return item.toLowerCase() === mucTieu;
        const ma = String(item.maQuyen || item.maChucNang || item.hoatDong || '').toLowerCase();
        return ma === mucTieu;
      });
    }
    if (q[maQuyen] === true) return true;
    const timKiem = Object.keys(q).find(k => k.toLowerCase() === maQuyen.toLowerCase());
    return timKiem ? q[timKiem] === true : false;
  }

  /// <summary>Kiểm tra quyền vào một route theo mã chức năng (DU_AN, CONG_VIEC_QUAN_LY, CONG_VIEC_CA_NHAN).</summary>
  coTruyCapChucNang(maChucNang: string): boolean {
    switch (maChucNang) {
      case MA_CHUC_NANG_DU_AN.DU_AN:
        return this.coMenuDuAn();
      case MA_CHUC_NANG_DU_AN.CONG_VIEC_QUAN_LY:
        return this.coCongViecQuanLy();
      case MA_CHUC_NANG_DU_AN.CONG_VIEC_CA_NHAN:
        return this.coCongViecCaNhan();
      default:
        return false;
    }
  }

  /// <summary>Chuẩn hóa từng phần tử con của trinhDonCongViec (chấp nhận cả chuỗi mã hoặc object).</summary>
  private chuanHoaMucCon(muc: string | MucTrinhDonDuAn): MucTrinhDonDuAn | null {
    const ma = typeof muc === 'string' ? muc : muc?.maChucNang;
    if (!ma) return null;
    if (ma === MA_CHUC_NANG_DU_AN.CONG_VIEC_QUAN_LY) {
      return {
        maChucNang: ma,
        tenChucNang: (typeof muc === 'object' && (muc.tenChucNang || muc.ten)) || 'Quản lý & Giao việc',
        duongDan: (typeof muc === 'object' && muc.duongDan) || '/cong-viec/quan-ly',
        bieuTuong: (typeof muc === 'object' && muc.bieuTuong) || 'assignment_ind'
      };
    }
    if (ma === MA_CHUC_NANG_DU_AN.CONG_VIEC_CA_NHAN) {
      return {
        maChucNang: ma,
        tenChucNang: (typeof muc === 'object' && (muc.tenChucNang || muc.ten)) || 'Công việc cá nhân',
        duongDan: (typeof muc === 'object' && muc.duongDan) || '/cong-viec/ca-nhan',
        bieuTuong: (typeof muc === 'object' && muc.bieuTuong) || 'task_alt'
      };
    }
    return typeof muc === 'object' ? muc : { maChucNang: ma, tenChucNang: ma, duongDan: '/cong-viec/ca-nhan' };
  }
}
