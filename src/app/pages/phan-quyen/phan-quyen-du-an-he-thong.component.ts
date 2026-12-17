import { Component, DestroyRef, Input, OnChanges, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { PhanQuyenDuAnService } from '../../core/services/phan-quyen-du-an.service';
import { PhanQuyenDuAnStore } from '../../store/phan-quyen-du-an.store';
import {
  DanhMucPhanQuyenDuAnResponse,
  MucQuyenDuAnDanhMuc,
  PhamViDuAn,
  QuyenDuAnVaiTroResponse
} from '../../models/phan-quyen-du-an.model';

const TEN_CHUC_NANG: Record<string, string> = {
  DU_AN: 'Dự án',
  GIAI_DOAN_DU_AN: 'Giai đoạn dự án',
  CONG_VIEC_QUAN_LY: 'Quản lý & Giao việc',
  CONG_VIEC_CA_NHAN: 'Công việc cá nhân'
};

const NHAN_HOAT_DONG: Record<number, { ten: string; moTa: string }> = {
  1: { ten: 'Xem', moTa: 'Mở menu, xem danh sách và chi tiết trong phạm vi được cấp.' },
  2: { ten: 'Thêm mới', moTa: 'Tạo mới đối tượng trong phạm vi được cấp.' },
  3: { ten: 'Chỉnh sửa', moTa: 'Cập nhật thông tin đối tượng trong phạm vi.' },
  4: { ten: 'Xóa', moTa: 'Xóa mềm đối tượng khi thỏa điều kiện nghiệp vụ.' },
  7: { ten: 'Quản lý thành viên', moTa: 'Thêm, gỡ và thay đổi vai trò thành viên trong dự án.' },
  8: { ten: 'Chỉ định PM', moTa: 'Bổ nhiệm, thay đổi hoặc gỡ vai trò Quản lý dự án (PM).' },
  9: { ten: 'Xem lịch sử', moTa: 'Xem nhật ký thao tác và biến động của dự án.' },
  10: { ten: 'Gửi thông báo', moTa: 'Phát thông báo tới toàn bộ thành viên của dự án.' },
  11: { ten: 'Đóng giai đoạn', moTa: 'Đóng giai đoạn khi toàn bộ công việc đã hoàn tất.' },
  12: { ten: 'Mở lại giai đoạn', moTa: 'Mở lại giai đoạn đã đóng hoặc tạm dừng kèm lý do.' },
  13: { ten: 'Giao việc', moTa: 'Phân công công việc trong dự án hoặc ngoài dự án trong phạm vi.' },
  14: { ten: 'Nhận việc', moTa: 'Tiếp nhận và bắt đầu xử lý công việc được giao.' },
  15: { ten: 'Nộp báo cáo', moTa: 'Nộp báo cáo kết quả công việc để quản lý đánh giá.' },
  16: { ten: 'Trả việc làm lại', moTa: 'Yêu cầu nhân viên bổ sung hoặc chỉnh sửa kết quả.' },
  17: { ten: 'Duyệt & đóng việc', moTa: 'Chấm điểm 1–5 và xác nhận hoàn thành công việc.' },
  18: { ten: 'Chuyển giai đoạn', moTa: 'Điều chuyển công việc giữa các giai đoạn cùng dự án.' },
  19: { ten: 'Tự tạo công việc', moTa: 'Tạo việc cá nhân ngoài dự án hoặc tự tạo việc trong dự án tham gia.' }
};

function chuyenPhamViTuSo(giaTri: unknown): PhamViDuAn {
  if (giaTri === 3 || giaTri === '3' || giaTri === 'ToanBo') return 'ToanBo';
  if (giaTri === 2 || giaTri === '2' || giaTri === 'PhongPhuTrach') return 'PhongPhuTrach';
  return 'DuAnThamGiaHoacCongKhai';
}

function chuyenPhamViSangSo(phamVi: PhamViDuAn): number {
  if (phamVi === 'ToanBo') return 3;
  if (phamVi === 'PhongPhuTrach') return 2;
  return 1;
}

@Component({
  selector: 'app-phan-quyen-du-an-he-thong',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './phan-quyen-du-an-he-thong.component.html'
})
export class PhanQuyenDuAnHeThongComponent implements OnInit, OnChanges {
  @Input() maVaiTroChon = '';
  readonly hienXacNhan = signal(false);
  readonly quyenThem = computed(() => this.danhSachQuyenDanhMuc().filter(q => this.quyenChon().includes(q.ma) && !this.quyenGoc().includes(q.ma)));
  readonly quyenBo = computed(() => this.danhSachQuyenDanhMuc().filter(q => !this.quyenChon().includes(q.ma) && this.quyenGoc().includes(q.ma)));
  readonly phamViDaDoi = computed(() => this.phamViChon() !== this.phamViGoc());

  /// Chọn cùng mã vai trò với thẻ hệ thống, giữ các bản nháp chưa lưu.
  ngOnChanges(): void {
    const vaiTro = this.danhMuc()?.vaiTro.find(v => v.maVaiTro === this.maVaiTroChon);
    if (vaiTro && vaiTro.id !== this.vaiTroId() && !this.daSua()) this.taiTheoVaiTro(vaiTro.id);
  }
  private dichVu = inject(PhanQuyenDuAnService);
  private quyenDuAn = inject(PhanQuyenDuAnStore);
  private vongDoi = inject(DestroyRef);
  private lanDoc?: Subscription;
  private phienBan = '';

  readonly danhMuc = signal<DanhMucPhanQuyenDuAnResponse | null>(null);
  readonly vaiTroId = signal('');
  readonly danhSachQuyenDanhMuc = signal<MucQuyenDuAnDanhMuc[]>([]);

  /// Nhóm các quyền hiện có để trình bày, không thay đổi mã hoặc cách hợp quyền.
  readonly nhomQuyenHienThi = computed(() => {
    const nhom = new Map<string, { ten: string; quyen: MucQuyenDuAnDanhMuc[] }>();
    for (const quyen of this.danhSachQuyenDanhMuc()) {
      const ma = quyen.ma.split(':')[0];
      if (!nhom.has(ma)) nhom.set(ma, { ten: TEN_CHUC_NANG[ma] || ma, quyen: [] });
      nhom.get(ma)!.quyen.push(quyen);
    }
    return [...nhom.values()].map(muc => ({ ...muc, soDangBat: muc.quyen.filter(q => this.quyenChon().includes(q.ma)).length }));
  });

  private phamViGoc = signal<PhamViDuAn>('DuAnThamGiaHoacCongKhai');
  private quyenGoc = signal<string[]>([]);

  readonly phamViChon = signal<PhamViDuAn>('DuAnThamGiaHoacCongKhai');
  readonly quyenChon = signal<string[]>([]);

  readonly dangTai = signal(false);
  readonly dangLuu = signal(false);
  readonly loi = signal('');
  readonly thongDiep = signal('');
  readonly xungDot = signal(false);

  readonly vaiTroDangChon = computed(() =>
    this.danhMuc()?.vaiTro?.find(v => v.id === this.vaiTroId())
  );

  readonly tenPhamViChon = computed(() =>
    this.danhSachPhamVi.find(p => p.giaTri === this.phamViChon())?.ten || this.phamViChon()
  );

  readonly daSua = computed(() => {
    if (this.phamViChon() !== this.phamViGoc()) return true;
    const hienTai = this.quyenChon();
    const goc = this.quyenGoc();
    return hienTai.length !== goc.length || hienTai.some(m => !goc.includes(m));
  });

  readonly danhSachPhamVi: Array<{ giaTri: PhamViDuAn; ten: string; moTa: string }> = [
    {
      giaTri: 'ToanBo',
      ten: 'Toàn bộ doanh nghiệp',
      moTa: 'Xem và quản trị mọi dự án, cho phép tạo dự án toàn công ty (không gắn phòng ban chủ trì).'
    },
    {
      giaTri: 'PhongPhuTrach',
      ten: 'Theo phòng ban phụ trách',
      moTa: 'Quản lý dự án thuộc phòng ban phụ trách và các dự án tham gia.'
    },
    {
      giaTri: 'DuAnThamGiaHoacCongKhai',
      ten: 'Dự án tham gia hoặc công khai',
      moTa: 'Chỉ truy cập dự án là thành viên hoặc dự án ở chế độ công khai.'
    }
  ];

  ngOnInit(): void {
    this.taiDanhMuc();
  }

  taiDanhMuc(): void {
    this.loi.set('');
    this.dangTai.set(true);
    this.dichVu.layDanhMuc().pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: duLieu => {
        this.danhMuc.set(duLieu);
        this.danhSachQuyenDanhMuc.set(this.chuanHoaDanhMucQuyen(duLieu));
        if (!duLieu.vaiTro?.length) {
          this.loi.set('Chưa có vai trò hệ thống nào để cấu hình.');
          this.dangTai.set(false);
          return;
        }
        this.taiTheoVaiTro((duLieu.vaiTro.find(v => v.maVaiTro === this.maVaiTroChon) || duLieu.vaiTro[0]).id);
      },
      error: err => {
        this.dangTai.set(false);
        this.loi.set(err?.message || 'Không tải được danh mục phân quyền Dự án.');
      }
    });
  }

  doiVaiTro(chon: HTMLSelectElement): void {
    if (this.daSua() && !confirm('Bỏ các thay đổi chưa lưu để chuyển sang vai trò khác?')) {
      chon.value = this.vaiTroId();
      return;
    }
    this.taiTheoVaiTro(chon.value);
  }

  taiTheoVaiTro(id: string): void {
    this.lanDoc?.unsubscribe();
    this.vaiTroId.set(id);
    this.phienBan = '';
    this.loi.set('');
    this.thongDiep.set('');
    this.xungDot.set(false);
    this.dangTai.set(true);

    this.lanDoc = this.dichVu.docTheoVaiTro(id).pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: res => {
        this.dangTai.set(false);
        this.nhanKetQua(res);
      },
      error: err => {
        this.dangTai.set(false);
        this.loi.set(err?.message || 'Không tải được quyền Dự án của vai trò này.');
      }
    });
  }

  chonPhamVi(phamVi: PhamViDuAn): void {
    this.thongDiep.set('');
    this.phamViChon.set(phamVi);
  }

  // Giữ ràng buộc nghiệp vụ: bật thao tác khác tự bật Xem; tắt Xem tự tắt các thao tác cùng chức năng.
  chuyenQuyen(ma: string): void {
    this.thongDiep.set('');
    const [maChucNang, hdStr] = ma.split(':');
    const hoatDong = Number(hdStr);
    this.quyenChon.update(ds => {
      const dangBat = ds.includes(ma);
      if (dangBat) {
        if (hoatDong === 1) {
          return ds.filter(x => !x.startsWith(`${maChucNang}:`));
        }
        return ds.filter(x => x !== ma);
      }
      const ketQua = [...ds, ma];
      const maXem = `${maChucNang}:1`;
      if (hoatDong !== 1 && !ketQua.includes(maXem)) {
        ketQua.push(maXem);
      }
      return ketQua;
    });
  }

  hoanTac(): void {
    this.phamViChon.set(this.phamViGoc());
    this.quyenChon.set([...this.quyenGoc()]);
    this.thongDiep.set('');
  }

  luu(): void {
    if (!this.daSua() || !this.phienBan || this.dangLuu() || this.xungDot()) return;
    this.hienXacNhan.set(false);
    this.dangLuu.set(true);
    this.loi.set('');
    this.thongDiep.set('');

    const phamViSo = chuyenPhamViSangSo(this.phamViChon());
    const quyenGui = this.quyenChon()
      .map(khoa => {
        const [maChucNang, hdStr] = khoa.split(':');
        const hoatDong = Number(hdStr);
        if (!maChucNang || !Number.isFinite(hoatDong)) return null;
        return {
          maChucNang,
          hoatDong,
          phamVi: maChucNang === 'CONG_VIEC_CA_NHAN' ? 1 : phamViSo
        };
      })
      .filter((x): x is { maChucNang: string; hoatDong: number; phamVi: number } => x !== null);

    this.dichVu
      .luuTheoVaiTro(this.vaiTroId(), { quyen: quyenGui } as any, this.phienBan)
      .pipe(takeUntilDestroyed(this.vongDoi))
      .subscribe({
        next: res => {
          this.nhanKetQua(res);
          this.dangLuu.set(false);
          if (this.phienBan) {
            this.thongDiep.set(`Đã lưu phân quyền Dự án cho ${this.vaiTroDangChon()?.tenVaiTro || 'vai trò'}.`);
          }
          this.quyenDuAn.tai(true).subscribe();
        },
        error: err => {
          this.dangLuu.set(false);
          this.xungDot.set(err?.status === 412 || err?.status === 428);
          this.loi.set(
            this.xungDot()
              ? 'Cấu hình đã được người khác cập nhật trước đó. Vui lòng tải lại bản mới nhất.'
              : err?.error?.message || err?.message || 'Không thể lưu phân quyền Dự án.'
          );
        }
      });
  }

  private nhanKetQua(res: HttpResponse<QuyenDuAnVaiTroResponse>): void {
    const body = res.body as any;
    this.phienBan = res.headers.get('ETag') || body?.phienBan || '';
    if (!body) {
      this.loi.set('Phản hồi cấu hình không hợp lệ. Vui lòng tải lại.');
      return;
    }

    const danhSachRaw: Array<{ maChucNang: string; hoatDong: number; phamVi?: number }> = Array.isArray(body.quyen)
      ? body.quyen
      : [];

    const danhSachKhoa = Array.from(
      new Set(
        danhSachRaw
          .filter(x => x && x.maChucNang && x.hoatDong !== undefined)
          .map(x => `${x.maChucNang}:${Number(x.hoatDong)}`)
      )
    );

    const mucQuanLy = danhSachRaw.find(x => x.maChucNang !== 'CONG_VIEC_CA_NHAN' && x.phamVi !== undefined)
      || danhSachRaw[0];
    const phamVi = chuyenPhamViTuSo(mucQuanLy?.phamVi ?? body.phamVi ?? 1);

    this.phamViGoc.set(phamVi);
    this.phamViChon.set(phamVi);
    this.quyenGoc.set(danhSachKhoa);
    this.quyenChon.set([...danhSachKhoa]);
  }

  private chuanHoaDanhMucQuyen(duLieu: DanhMucPhanQuyenDuAnResponse): MucQuyenDuAnDanhMuc[] {
    const ketQua: MucQuyenDuAnDanhMuc[] = [];
    for (const cn of (duLieu.chucNang || []) as any[]) {
      const maChucNang = String(cn.chucNang?.maChucNang || cn.maChucNang || '');
      const nhom = TEN_CHUC_NANG[maChucNang] || cn.chucNang?.tenChucNang || cn.tenChucNang || maChucNang;
      for (const hd of cn.hoatDong || []) {
        const soHd = Number(typeof hd === 'number' ? hd : (hd.ma ?? hd.id ?? 0));
        if (!maChucNang || !soHd) continue;
        const nhan = NHAN_HOAT_DONG[soHd];
        ketQua.push({
          ma: `${maChucNang}:${soHd}`,
          ten: `${nhom} — ${nhan?.ten || hd.ten || soHd}`,
          moTa: nhan?.moTa || hd.moTa || '',
          nhom
        });
      }
    }
    return ketQua;
  }
}
