import { QuyenTruyCapNhanSuComponent } from './quyen-truy-cap-nhan-su.component';
import { Component, DestroyRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { PhanQuyenService } from '../../core/services/phan-quyen.service';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { DanhMucQuyenResponse, HoatDong, PHONG_BAN, QuyenVaiTroResponse } from '../../models/phan-quyen.model';
import { PhanQuyenDuAnHeThongComponent } from './phan-quyen-du-an-he-thong.component';
import { PhanQuyenVaiTroDuAnComponent } from './phan-quyen-vai-tro-du-an.component';

@Component({
  standalone: true,
  imports: [QuyenTruyCapNhanSuComponent, CommonModule, PhanQuyenDuAnHeThongComponent, PhanQuyenVaiTroDuAnComponent],
  templateUrl: './phan-quyen.component.html'
})
export class PhanQuyenComponent implements OnInit {
  @ViewChild(PhanQuyenDuAnHeThongComponent) quyenHeThong?: PhanQuyenDuAnHeThongComponent;
  readonly nhomQuyenDangXem = signal<'phong-ban' | 'du-an'>('phong-ban');
  readonly manQuyen = signal<'nguoi-dung' | 'he-thong' | 'du-an'>('he-thong');
  readonly moChiTietQuyen = signal(false);
  readonly hienXacNhan = signal(false);
  readonly quyenThem = computed(() => this.daChon().filter(h => !this.banGoc().includes(h)).map(h => this.ten[h]));
  readonly quyenBo = computed(() => this.banGoc().filter(h => !this.daChon().includes(h)).map(h => this.ten[h]));
  readonly tabDangChon = signal<'phong-ban' | 'du-an-he-thong' | 'vai-tro-du-an'>('phong-ban');
  private dichVu = inject(PhanQuyenService);
  private quyen = inject(PhanQuyenStore);
  private vongDoi = inject(DestroyRef);
  private lanDoc?: Subscription;
  private phienBan = '';
  private banGoc = signal<HoatDong[]>([]);
  readonly danhMuc = signal<DanhMucQuyenResponse | null>(null);
  readonly id = signal('');
  readonly vaiTro = computed(() => this.danhMuc()?.vaiTro.find(v => v.id === this.id()));
  readonly phongBan = computed(() => this.danhMuc()?.chucNang.find(c => c.chucNang.maChucNang === PHONG_BAN));
  readonly daChon = signal<HoatDong[]>([]);
  readonly daSua = computed(() => this.daChon().length !== this.banGoc().length ||
    this.daChon().some(h => !this.banGoc().includes(h)));
  readonly dangTai = signal(false);
  readonly dangLuu = signal(false);
  readonly loi = signal('');
  readonly thongDiep = signal('');
  readonly xungDot = signal(false);
  readonly xem = HoatDong.Xem;
  readonly ten: Record<HoatDong, string> = {
    [HoatDong.Xem]: 'Xem phòng ban', [HoatDong.Them]: 'Thêm phòng ban',
    [HoatDong.Sua]: 'Sửa thông tin', [HoatDong.Xoa]: 'Xóa phòng ban',
    [HoatDong.PhanCongTruongPhong]: 'Phân công trưởng phòng', [HoatDong.XemNhanSu]: 'Xem nhân sự'
  };
  readonly moTa: Record<HoatDong, string> = {
    [HoatDong.Xem]: 'Mở menu, danh sách và chi tiết phòng ban.',
    [HoatDong.Them]: 'Tạo phòng ban mới.',
    [HoatDong.Sua]: 'Cập nhật tên và mô tả phòng ban.',
    [HoatDong.Xoa]: 'Xóa phòng ban khi không còn nhân viên.',
    [HoatDong.PhanCongTruongPhong]: 'Chọn, đổi hoặc bỏ trưởng phòng khi có quyền thêm hoặc sửa tương ứng.',
    [HoatDong.XemNhanSu]: 'Quản trị viên và giám đốc xem mọi phòng. Quản lý chỉ xem phòng mình phụ trách.'
  };

  /// <summary>Chuyển giữa 3 tab cấu hình phân quyền (Phòng ban, Dự án hệ thống, Vai trò nội bộ dự án).</summary>
  chonTab(tab: 'phong-ban' | 'du-an-he-thong' | 'vai-tro-du-an'): void {
    if (this.tabDangChon() === 'phong-ban' && this.daSua() && tab !== 'phong-ban') {
      if (!confirm('Bỏ các thay đổi chưa lưu của tab Phòng ban?')) return;
      this.hoanTac();
    }
    this.tabDangChon.set(tab);
  }

  /// Tải danh sách vai trò thật trước khi chọn cấu hình.
  ngOnInit() {
    this.taiDanhMuc();
  }

  /// Mở cấu hình của vai trò đầu tiên khi danh mục sẵn sàng.
  taiDanhMuc() {
    this.loi.set('');
    this.dangTai.set(true);
    this.dichVu.danhMuc().pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: data => {
        this.danhMuc.set(data);
        if (!data.vaiTro.length || !this.phongBan()?.hoatDong.length) {
          this.loi.set('Chưa có vai trò hoặc chức năng để cấu hình.');
          this.dangTai.set(false);
          return;
        }
        this.tai(data.vaiTro[0].id);
      },
      error: () => {
        this.dangTai.set(false);
        this.loi.set('Không tải được danh mục phân quyền.');
      }
    });
  }

  /// Chọn thẻ vai trò và giữ xác nhận khi chuyển bản nháp chưa lưu.
  chonTheVaiTro(id: string): void {
    if (this.dangLuu() || this.quyenHeThong?.dangLuu()) return;
    if (id !== this.id() && (this.daSua() || this.quyenHeThong?.daSua())) {
      if (!confirm('Bỏ các thay đổi chưa lưu để chuyển vai trò?')) return;
      this.quyenHeThong?.hoanTac();
    }
    if (id !== this.id()) this.tai(id);
    this.moChiTietQuyen.set(true);
  }

  /// Hỏi trước khi bỏ lựa chọn chưa lưu của vai trò hiện tại.
  doiVaiTro(chon: HTMLSelectElement) {
    if (this.daSua() && !confirm('Bỏ các thay đổi chưa lưu để chuyển vai trò?')) {
      chon.value = this.id();
      return;
    }
    this.tai(chon.value);
  }

  /// Bỏ phản hồi cũ khi chuyển vai trò hoặc nạp lại sau xung đột.
  tai(id: string) {
    this.lanDoc?.unsubscribe();
    this.id.set(id);
    this.phienBan = '';
    this.banGoc.set([]);
    this.daChon.set([]);
    this.loi.set('');
    this.thongDiep.set('');
    this.xungDot.set(false);
    this.dangTai.set(true);
    this.lanDoc = this.dichVu.doc(id).pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: res => {
        this.dangTai.set(false);
        this.nhanMaTran(res);
      },
      error: () => {
        this.dangTai.set(false);
        this.loi.set('Không tải được quyền của vai trò. Hãy thử lại.');
      }
    });
  }

  /// Luôn giữ phiên bản và nội dung cùng một phản hồi.
  private nhanMaTran(res: HttpResponse<QuyenVaiTroResponse>) {
    this.phienBan = res.headers.get('ETag') || '';
    if (!this.phienBan || res.body?.vaiTroId !== this.id()) {
      this.phienBan = '';
      this.loi.set('Không xác nhận được phiên bản. Hãy tải lại quyền.');
      return;
    }
    this.banGoc.set(res.body.quyen.filter(q => q.maChucNang === PHONG_BAN).map(q => q.hoatDong));
    this.daChon.set(this.banGoc());
  }

  /// Bỏ Xem sẽ bỏ mọi quyền phụ thuộc trong bản đang chỉnh sửa.
  chon(h: HoatDong) {
    this.thongDiep.set('');
    this.daChon.update(ds => ds.includes(h) ? (h === this.xem ? [] : ds.filter(x => x !== h)) : [...ds, h]);
  }

  /// Khôi phục bản đã đọc mà không gọi API ghi.
  hoanTac() {
    this.daChon.set(this.banGoc());
    this.thongDiep.set('');
  }

  /// Chỉ gửi một lần, yêu cầu nạp lại khi có người khác sửa trước.
  luu() {
    if (!this.daSua() || !this.phienBan || this.dangLuu() || this.xungDot()) return;
    if (!this.daChon().length && !confirm('Thu hồi toàn bộ quyền Phòng ban của vai trò ' + this.vaiTro()?.tenVaiTro + '?')) return;
    this.hienXacNhan.set(false);
    this.dangLuu.set(true);
    this.loi.set('');
    const ds = this.daChon().map(hoatDong => ({ maChucNang: PHONG_BAN, hoatDong }));
    this.dichVu.luu(this.id(), ds, this.phienBan).pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: res => {
        this.nhanMaTran(res);
        this.dangLuu.set(false);
        if (this.phienBan) this.thongDiep.set('Đã lưu quyền cho ' + this.vaiTro()?.tenVaiTro + '.');
        this.quyen.tai(true).subscribe();
      },
      error: err => {
        this.dangLuu.set(false);
        this.xungDot.set(err.status === 412 || err.status === 428);
        this.loi.set(this.xungDot() ? 'Cấu hình đã thay đổi. Tải lại bản mới nhất và chọn lại quyền cần sửa.' :
          err.message || 'Chưa lưu được quyền.');
      }
    });
  }
}
