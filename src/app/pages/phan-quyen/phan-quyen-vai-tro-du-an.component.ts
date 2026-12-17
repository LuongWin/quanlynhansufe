import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { PhanQuyenDuAnService } from '../../core/services/phan-quyen-du-an.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { MauQuyenVaiTroDuAnResponse } from '../../models/phan-quyen-du-an.model';

interface MucQuyenNoiBo {
  ma: string;
  ten: string;
  moTa: string;
}

const TEN_CHUC_NANG: Record<string, string> = {
  DU_AN: 'Dự án',
  GIAI_DOAN_DU_AN: 'Giai đoạn dự án',
  CONG_VIEC_QUAN_LY: 'Quản lý & Giao việc',
  CONG_VIEC_CA_NHAN: 'Công việc cá nhân'
};

const NHAN_HOAT_DONG: Record<number, { ten: string; moTa: string }> = {
  1: { ten: 'Xem', moTa: 'Xem thông tin và dữ liệu trong dự án tham gia.' },
  2: { ten: 'Thêm mới', moTa: 'Khởi tạo giai đoạn mới trong dự án.' },
  3: { ten: 'Chỉnh sửa', moTa: 'Cập nhật thông tin dự án hoặc giai đoạn.' },
  4: { ten: 'Xóa', moTa: 'Xóa mềm giai đoạn không còn công việc.' },
  7: { ten: 'Quản lý thành viên', moTa: 'Thêm, gỡ và đổi vai trò thành viên nội bộ.' },
  8: { ten: 'Chỉ định PM', moTa: 'Bổ nhiệm hoặc thay đổi Quản lý dự án (PM).' },
  9: { ten: 'Xem lịch sử', moTa: 'Xem nhật ký thao tác của dự án.' },
  10: { ten: 'Gửi thông báo', moTa: 'Phát thông báo tới các thành viên dự án.' },
  11: { ten: 'Đóng giai đoạn', moTa: 'Đóng giai đoạn khi toàn bộ công việc đã hoàn tất.' },
  12: { ten: 'Mở lại giai đoạn', moTa: 'Mở lại giai đoạn đã đóng hoặc tạm dừng kèm lý do.' },
  13: { ten: 'Giao việc', moTa: 'Phân công công việc cho thành viên trong dự án.' },
  14: { ten: 'Nhận việc', moTa: 'Nhận xử lý công việc được phân công.' },
  15: { ten: 'Nộp báo cáo', moTa: 'Nộp báo cáo kết quả công việc.' },
  16: { ten: 'Trả việc làm lại', moTa: 'Trả công việc về cho thành viên chỉnh sửa.' },
  17: { ten: 'Duyệt & đóng việc', moTa: 'Chấm điểm 1–5 và duyệt đóng công việc.' },
  18: { ten: 'Chuyển giai đoạn', moTa: 'Chuyển công việc sang giai đoạn khác cùng dự án.' },
  19: { ten: 'Tự tạo công việc', moTa: 'Tự tạo công việc cá nhân trong dự án tham gia.' }
};

@Component({
  selector: 'app-phan-quyen-vai-tro-du-an',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './phan-quyen-vai-tro-du-an.component.html'
})
export class PhanQuyenVaiTroDuAnComponent implements OnInit {
  readonly hienXacNhan = signal(false);
  readonly quyenThem = computed(() => this.danhSachMucQuyen().filter(q => this.quyenChon().includes(q.ma) && !this.quyenGoc().includes(q.ma)));
  readonly quyenBo = computed(() => this.danhSachMucQuyen().filter(q => !this.quyenChon().includes(q.ma) && this.quyenGoc().includes(q.ma)));
  private dichVu = inject(PhanQuyenDuAnService);
  private thongBao = inject(ThongBaoService);
  private vongDoi = inject(DestroyRef);
  private lanDoc?: Subscription;
  private phienBan = '';

  readonly danhSachVaiTro = signal<MauQuyenVaiTroDuAnResponse[]>([]);
  readonly vaiTroDangChon = signal<string>('');
  readonly danhSachMucQuyen = signal<MucQuyenNoiBo[]>([]);

  /// Nhóm các quyền hiện có để trình bày, không thay đổi mã hoặc cách hợp quyền.
  readonly nhomQuyenHienThi = computed(() => {
    const nhom = new Map<string, { ten: string; quyen: MucQuyenNoiBo[] }>();
    for (const quyen of this.danhSachMucQuyen()) {
      const ma = quyen.ma.split(':')[0];
      if (!nhom.has(ma)) nhom.set(ma, { ten: TEN_CHUC_NANG[ma] || ma, quyen: [] });
      nhom.get(ma)!.quyen.push(quyen);
    }
    return [...nhom.values()].map(muc => ({ ...muc, soDangBat: muc.quyen.filter(q => this.quyenChon().includes(q.ma)).length }));
  });

  private quyenGoc = signal<string[]>([]);
  readonly quyenChon = signal<string[]>([]);

  readonly dangTai = signal(false);
  readonly dangLuu = signal(false);
  readonly dangDongBo = signal(false);
  readonly loi = signal('');
  readonly thongDiep = signal('');
  readonly xungDot = signal(false);

  readonly thongTinVaiTro = computed(() =>
    this.danhSachVaiTro().find(v => String(v.vaiTro) === this.vaiTroDangChon())
  );

  readonly daSua = computed(() => {
    const hienTai = this.quyenChon();
    const goc = this.quyenGoc();
    return hienTai.length !== goc.length || hienTai.some(m => !goc.includes(m));
  });

  ngOnInit(): void {
    this.taiDanhSachVaiTro();
  }

  taiDanhSachVaiTro(): void {
    this.loi.set('');
    this.dangTai.set(true);
    this.dichVu.layDanhSachMauVaiTroDuAn().pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: (res: any) => {
        const dsVaiTroRaw: Array<{ id?: number; maVaiTro?: string; vaiTro?: string | number; tenVaiTro?: string }> =
          Array.isArray(res) ? res : (Array.isArray(res?.vaiTro) ? res.vaiTro : []);

        const danhSach: MauQuyenVaiTroDuAnResponse[] = dsVaiTroRaw.map(v => {
          const ma = String(v.maVaiTro ?? v.vaiTro ?? v.id ?? '');
          return {
            vaiTro: ma,
            tenVaiTro: v.tenVaiTro || this.tenHienThiVaiTro(ma),
            quyen: []
          };
        });

        const dsChucNangRaw: Array<{ maChucNang: string; hoatDong: number[] }> = Array.isArray(res?.chucNang)
          ? res.chucNang
          : [];
        const mucQuyen: MucQuyenNoiBo[] = [];
        for (const cn of dsChucNangRaw) {
          const tenNhom = TEN_CHUC_NANG[cn.maChucNang] || cn.maChucNang;
          for (const hd of cn.hoatDong || []) {
            const nhan = NHAN_HOAT_DONG[hd];
            mucQuyen.push({
              ma: `${cn.maChucNang}:${hd}`,
              ten: `${tenNhom} — ${nhan?.ten || hd}`,
              moTa: nhan?.moTa || ''
            });
          }
        }
        this.danhSachMucQuyen.set(mucQuyen);
        this.danhSachVaiTro.set(danhSach);

        if (!danhSach.length) {
          this.dangTai.set(false);
          this.loi.set('Chưa có mẫu vai trò nội bộ dự án nào từ máy chủ.');
          return;
        }
        this.taiChiTietVaiTro(String(danhSach[0].vaiTro));
      },
      error: err => {
        this.dangTai.set(false);
        this.loi.set(err?.error?.message || err?.message || 'Không tải được danh sách mẫu quyền vai trò nội bộ.');
      }
    });
  }

  laVaiTroDangChon(vaiTro: string | number): boolean {
    return this.vaiTroDangChon() === String(vaiTro);
  }

  chonVaiTro(vaiTro: string | number): void {
    const giaTriMoi = String(vaiTro);
    if (giaTriMoi === this.vaiTroDangChon()) return;
    if (this.daSua() && !confirm('Bỏ các thay đổi chưa lưu của vai trò hiện tại?')) return;
    this.taiChiTietVaiTro(giaTriMoi);
  }

  taiChiTietVaiTro(vaiTro: string): void {
    this.lanDoc?.unsubscribe();
    this.vaiTroDangChon.set(vaiTro);
    this.phienBan = '';
    this.loi.set('');
    this.thongDiep.set('');
    this.xungDot.set(false);
    this.dangTai.set(true);

    this.lanDoc = this.dichVu.docMauVaiTroDuAn(vaiTro).pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: res => {
        this.dangTai.set(false);
        this.nhanKetQua(res);
      },
      error: err => {
        this.dangTai.set(false);
        this.loi.set(err?.error?.message || err?.message || 'Không tải được chi tiết mẫu quyền vai trò dự án.');
      }
    });
  }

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
    this.quyenChon.set([...this.quyenGoc()]);
    this.thongDiep.set('');
  }

  luu(): void {
    if (!this.daSua() || !this.phienBan || this.dangLuu() || this.xungDot()) return;
    this.hienXacNhan.set(false);
    this.dangLuu.set(true);
    this.loi.set('');
    this.thongDiep.set('');

    const quyenGui = this.quyenChon()
      .map(khoa => {
        const [maChucNang, hdStr] = khoa.split(':');
        const hoatDong = Number(hdStr);
        if (!maChucNang || !Number.isFinite(hoatDong)) return null;
        return { maChucNang, hoatDong };
      })
      .filter((x): x is { maChucNang: string; hoatDong: number } => x !== null);

    this.dichVu
      .luuMauVaiTroDuAn(this.vaiTroDangChon(), { quyen: quyenGui } as any, this.phienBan)
      .pipe(takeUntilDestroyed(this.vongDoi))
      .subscribe({
        next: res => {
          this.nhanKetQua(res);
          this.dangLuu.set(false);
          this.thongDiep.set(`Đã lưu mẫu quyền cho vai trò ${this.tenHienThiVaiTro(this.vaiTroDangChon())}.`);
        },
        error: err => {
          this.dangLuu.set(false);
          this.xungDot.set(err?.status === 412 || err?.status === 428);
          this.loi.set(
            this.xungDot()
              ? 'Mẫu quyền đã thay đổi bởi quản trị viên khác. Vui lòng tải lại.'
              : err?.error?.message || err?.message || 'Không thể lưu mẫu quyền vai trò nội bộ.'
          );
        }
      });
  }

  dongBoToanBoDuAn(): void {
    if (this.dangDongBo()) return;
    if (this.daSua()) {
      this.thongBao.warning('Chưa lưu', 'Vui lòng lưu các thay đổi hiện tại trước khi đồng bộ sang toàn bộ dự án.');
      return;
    }
    if (!confirm('Đồng bộ snapshot phân quyền mới nhất từ Nhân sự sang Dự án?')) return;

    this.dangDongBo.set(true);
    this.dichVu.dongBoMauVaiTroDuAn().pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: (res: any) => {
        this.dangDongBo.set(false);
        const moTa = res?.thongDiep || 'Đã đồng bộ phân quyền Dự án thành công.';
        this.thongBao.success('Đồng bộ thành công', moTa);
        this.thongDiep.set(moTa);
      },
      error: err => {
        this.dangDongBo.set(false);
        this.thongBao.error('Lỗi đồng bộ', err?.error?.message || err?.message || 'Không thể đồng bộ mẫu quyền vai trò dự án.');
      }
    });
  }

  tenHienThiVaiTro(vaiTro: string | number): string {
    const chuan = String(vaiTro).toLowerCase();
    if (chuan === '1' || chuan === 'pm' || chuan === 'projectmanager') return 'Quản lý dự án (PM)';
    if (chuan === '2' || chuan === 'teamlead') return 'Trưởng nhóm (TeamLead)';
    if (chuan === '3' || chuan === 'qa') return 'Kiểm thử (QA)';
    if (chuan === '4' || chuan === 'ba') return 'Phân tích nghiệp vụ (BA)';
    if (chuan === '0' || chuan === 'member') return 'Thành viên (Member)';
    return String(vaiTro);
  }

  private nhanKetQua(res: HttpResponse<MauQuyenVaiTroDuAnResponse>): void {
    const body = res.body as any;
    this.phienBan = res.headers.get('ETag') || body?.phienBan || '';
    if (!body) {
      this.loi.set('Không đọc được mẫu quyền vai trò dự án.');
      return;
    }

    const dsRaw: Array<{ maChucNang: string; hoatDong: number }> = Array.isArray(body.quyen) ? body.quyen : [];
    const danhSach = Array.from(
      new Set(
        dsRaw
          .filter(x => x && x.maChucNang && x.hoatDong !== undefined)
          .map(x => `${x.maChucNang}:${Number(x.hoatDong)}`)
      )
    );
    this.quyenGoc.set(danhSach);
    this.quyenChon.set([...danhSach]);
  }
}
