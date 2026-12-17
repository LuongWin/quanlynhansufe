import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, Subscription, catchError, debounceTime, distinctUntilChanged, from, map, mergeMap, of, switchMap, toArray } from 'rxjs';
import { NhanVienDto, NhanVienService } from '../../core/services/nhan-vien.service';
import { DuAnService } from '../../core/services/du-an.service';

@Component({
  selector: 'app-quyen-truy-cap-nhan-su', standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './quyen-truy-cap-nhan-su.component.html'
})
export class QuyenTruyCapNhanSuComponent {
  private readonly nhanSu = inject(NhanVienService);
  private readonly duAn = inject(DuAnService);
  private readonly vongDoi = inject(DestroyRef);
  private readonly timKiem = new Subject<string>();
  private readonly chonNguoi = new Subject<NhanVienDto>();
  private lanDocDanhSach?: Subscription;
  readonly danhSach = signal<NhanVienDto[]>([]);
  readonly tong = signal(0);
  readonly trang = signal(1);
  readonly dangTai = signal(false);
  readonly loi = signal('');
  readonly nhanVien = signal<NhanVienDto | null>(null);
  readonly dangTaiDuAn = signal(false);
  readonly loiDuAn = signal('');
  readonly vaiTroDuAn = signal<Array<{ id: string; ten: string; vaiTro: string }>>([]);
  tuKhoa = '';

  /// Hủy truy vấn cũ khi đổi người hoặc tìm kiếm để không gắn nhầm hồ sơ.
  constructor() {
    this.timKiem.pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.vongDoi)).subscribe(() => this.taiDanhSach(1));
    this.chonNguoi.pipe(switchMap(nv => this.duAn.layDanhSachDuAn().pipe(
      switchMap(ds => from(ds).pipe(mergeMap(da => this.duAn.layDanhSachThanhVien(da.id).pipe(
        map(tv => ({ da, tv, loi: false })), catchError(() => of({ da, tv: [], loi: true }))
      ), 4), toArray())),
      map(ds => ({ nv, ds })), catchError(() => of({ nv, ds: null }))
    )), takeUntilDestroyed(this.vongDoi)).subscribe(({ nv, ds }) => {
      if (this.nhanVien()?.id !== nv.id) return;
      this.dangTaiDuAn.set(false);
      this.loiDuAn.set(ds === null || ds.some(x => x.loi) ? 'Một số dữ liệu dự án chưa đọc được theo quyền hiện tại. Danh sách dưới đây có thể chưa đầy đủ.' : '');
      this.vaiTroDuAn.set((ds || []).flatMap(x => x.tv.filter(tv => tv.nhanVienId === nv.id).map(tv => ({
        id: x.da.id, ten: x.da.tenDuAn, vaiTro: this.tenVaiTro(tv.vaiTro ?? tv.vaiTroDuAn)
      }))));
    });
    this.taiDanhSach(1);
  }

  /// Tìm người bằng API danh sách hiện có, giữ phân trang và kiểm quyền server.
  timNguoi(): void { this.timKiem.next(this.tuKhoa); }

  /// Nạp trang nhân sự theo quyền quản trị hiện tại.
  taiDanhSach(trang: number): void {
    this.lanDocDanhSach?.unsubscribe();
    this.dangTai.set(true); this.loi.set('');
    this.lanDocDanhSach = this.nhanSu.layDanhSachNhanVien(trang, 10, this.tuKhoa).pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: ds => { this.danhSach.set(ds.danhSach); this.tong.set(ds.tongSoDong); this.trang.set(trang); this.dangTai.set(false); },
      error: () => { this.loi.set('Không tải được danh sách nhân sự.'); this.dangTai.set(false); }
    });
  }

  /// Chỉ tổng hợp vai trò từ những dự án và thành viên API cho phép đọc.
  moQuyen(nv: NhanVienDto): void {
    this.nhanVien.set(nv); this.vaiTroDuAn.set([]); this.loiDuAn.set(''); this.dangTaiDuAn.set(true); this.chonNguoi.next(nv);
  }

  /// Giữ tên năm vai trò nội bộ đang được backend hỗ trợ.
  private tenVaiTro(giaTri: string | number | undefined): string {
    return ['Member', 'PM', 'TeamLead', 'QA', 'BA'][Number(giaTri)] || String(giaTri || 'Chưa xác định');
  }
}
