import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CdkMenuModule } from '@angular/cdk/menu';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GiaiDoanService } from '../../../core/services/giai-doan.service';
import { CongViecService } from '../../../core/services/cong-viec.service';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { TepTinService } from '../../../core/services/tep-tin.service';
import { XacThucStore } from '../../../store/xac-thuc.store';
import { ChonTepDinhKemComponent } from '../../../shared/components/chon-tep-dinh-kem/chon-tep-dinh-kem.component';
import { TepDinhKemComponent } from '../../../shared/components/tep-dinh-kem/tep-dinh-kem.component';
import { QuillEditorComponent } from 'ngx-quill';
import { environment } from '../../../../environments/environment';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  ChuanHoaTrangThaiGiaiDoan,
  GiaiDoanDto,
  NhanTrangThaiGiaiDoan
} from '../../../models/giai-doan.model';
import {
  ChuanHoaMucUuTien,
  CongViecDto,
  DANH_SACH_TRANG_THAI_CONG_VIEC,
  NhanMucUuTien,
  NhanTrangThaiCongViec
} from '../../../models/cong-viec.model';
import { QuyenThaoTacDuAn, ThanhVienDuAn } from '../../../models/du-an.model';

@Component({
  selector: 'app-tab-giai-doan',
  standalone: true,
  imports: [CdkMenuModule, CommonModule, FormsModule, QuillEditorComponent, ChonTepDinhKemComponent, TepDinhKemComponent],
  templateUrl: './tab-giai-doan.component.html',
  styleUrl: './tab-giai-doan.component.css'
})
export class TabGiaiDoanComponent implements OnChanges {
  readonly apiUrl = environment.apiUrl;
  private giaiDoanService = inject(GiaiDoanService);
  private congViecService = inject(CongViecService);
  private tepTinService = inject(TepTinService);
  private thongBao = inject(ThongBaoService);
  private xacThuc = inject(XacThucStore);
  private readonly duongDan = inject(ActivatedRoute);
  private readonly dieuHuong = inject(Router);

  @Input({ required: true }) duAnId = '';
  @Input() tenDuAn = '';
  @Input() quyenThaoTac?: QuyenThaoTacDuAn;
  @Input() thanhVien: ThanhVienDuAn[] = [];
  @Input() congViecDuAn: CongViecDto[] = [];
  @Output() daThayDoiDuLieu = new EventEmitter<void>();

  readonly danhSachGiaiDoan = signal<GiaiDoanDto[]>([]);
  readonly dangTaiGiaiDoan = signal(false);
  readonly anThanhGiaiDoan = signal(false);
  readonly hienTongQuanGiaiDoan = signal(true);
  private readonly congViecInput = signal<CongViecDto[]>([]);
  readonly giaiDoanDangXem = signal<GiaiDoanDto | 'tat-ca' | 'chua-xep'>('tat-ca');
  readonly cheDoHienThi = signal<'danh-sach' | 'kanban'>('danh-sach');

  // Bộ lọc trong chế độ chi tiết công việc của giai đoạn
  readonly tuKhoa = signal('');
  readonly chiCuaToi = signal(false);
  readonly locTrangThai = signal('');
  readonly locUuTien = signal<number | null>(null);
  readonly locNguoiThucHien = signal('');

  // Modal tạo / sửa giai đoạn
  readonly hienModalGiaiDoan = signal(false);
  readonly giaiDoanDangSua = signal<GiaiDoanDto | null>(null);
  readonly dangLuuGiaiDoan = signal(false);
  formGiaiDoan = {
    tenGiaiDoan: '',
    moTa: '',
    thuTu: 1,
    ngayBatDau: '',
    ngayKetThucDuKien: ''
  };

  // Modal nhập lý do (Tạm dừng / Mở lại giai đoạn)
  readonly hienModalLyDo = signal(false);
  readonly loaiThaoTacLyDo = signal<'tam-dung' | 'mo-lai'>('tam-dung');
  readonly giaiDoanLyDo = signal<GiaiDoanDto | null>(null);
  readonly dangXuLyLyDo = signal(false);
  lyDoThaoTac = '';

  // Pop-up 2 cột giao việc nhanh vào giai đoạn
  readonly hienModalGiaoViec = signal(false);
  readonly moRongPopupGiaoViec = signal(false);
  readonly dangGiaoViec = signal(false);
  tepDinhKemGiao: File[] = [];
  private maYeuCauGiaoViec = '';
  formGiaoViec = {
    tieuDe: '',
    moTa: '',
    giaiDoanId: '' as string | null,
    nguoiNhanViecId: '',
    ngayBatDau: new Date().toISOString().substring(0, 10),
    ngayHanChot: new Date().toISOString().substring(0, 10),
    mucDoUuTien: 2
  };

  // Modal chuyển giai đoạn công việc
  readonly congViecChuyenGiaiDoan = signal<CongViecDto | null>(null);
  giaiDoanDichId = '';
  readonly dangChuyenGiaiDoan = signal(false);

  // Modal xem chi tiết / nộp báo cáo / duyệt / trả làm lại
  readonly congViecChiTiet = signal<CongViecDto | null>(null);
  readonly dangTaiChiTietViec = signal(false);
  readonly loiTaiChiTietViec = signal(false);
  readonly congViecNopBaoCao = signal<CongViecDto | null>(null);
  noiDungBaoCao = '';
  readonly congViecDuyet = signal<CongViecDto | null>(null);
  diemDanhGia = 5;
  nhanXetDuyet = 'Hoàn thành tốt công việc.';
  readonly congViecTraLai = signal<CongViecDto | null>(null);
  lyDoTraLai = '';
  readonly dangXuLyCongViec = signal(false);

  readonly danhSachTrangThai = DANH_SACH_TRANG_THAI_CONG_VIEC;
  readonly cotKanban = [
    { ma: 'ChuaNhan', ten: 'Chưa nhận', lop: 'border-t-gray-400' },
    { ma: 'DangLam', ten: 'Đang làm', lop: 'border-t-secondary' },
    { ma: 'DanhGia', ten: 'Chờ duyệt', lop: 'border-t-warning' },
    { ma: 'HoanThanh', ten: 'Hoàn thành / Đã đóng', lop: 'border-t-primary' }
  ];

  readonly ChuanHoaTrangThaiGiaiDoan = ChuanHoaTrangThaiGiaiDoan;
  readonly NhanTrangThaiGiaiDoan = NhanTrangThaiGiaiDoan;
  readonly NhanTrangThaiCongViec = NhanTrangThaiCongViec;
  readonly ChuanHoaMucUuTien = ChuanHoaMucUuTien;
  readonly NhanMucUuTien = NhanMucUuTien;

  /// <summary>Kiểm tra chế độ chỉ xem (Viewer) — ẩn thao tác quản trị và báo cáo/điểm/nhận xét.</summary>
  get laViewer(): boolean {
    return this.quyenThaoTac?.laViewer === true;
  }

  /// <summary>Quyền quản lý (tạo/sửa/tạm dừng/đóng/mở lại/xóa) giai đoạn.</summary>
  get coQuyenQuanLyGiaiDoan(): boolean {
    if (this.laViewer) return false;
    return !!(this.quyenThaoTac?.quanLyGiaiDoan || this.quyenThaoTac?.taoGiaiDoan || this.quyenThaoTac?.suaGiaiDoan);
  }

  /// <summary>Quyền giao việc cho người khác trong dự án (Quản lý/PM/TeamLead).</summary>
  get coQuyenGiaoViecQuanLy(): boolean {
    if (this.laViewer) return false;
    return !!this.quyenThaoTac?.giaoViec;
  }

  /// <summary>Quyền tự tạo công việc cho chính mình trong dự án (Member/QA/BA).</summary>
  get coQuyenTuTaoViec(): boolean {
    if (this.laViewer) return false;
    return !!this.quyenThaoTac?.taoCongViec;
  }

  /// <summary>Chỉ được tự tạo việc cho bản thân (không có quyền giao cho người khác).</summary>
  get chiTuTaoChoMinh(): boolean {
    return !this.coQuyenGiaoViecQuanLy && this.coQuyenTuTaoViec;
  }

  /// <summary>Quyền tạo/giao việc mới trong dự án (bao gồm cả giao việc và tự tạo).</summary>
  get coQuyenGiaoViec(): boolean {
    return this.coQuyenGiaoViecQuanLy || this.coQuyenTuTaoViec;
  }

  /// <summary>Kiểm tra giai đoạn đang chọn có cho phép thêm công việc mới không.</summary>
  get giaiDoanDangChonChoPhepTaoViec(): boolean {
    const gd = this.giaiDoanDangXem();
    if (gd === 'tat-ca' || gd === 'chua-xep') {
      return this.danhSachGiaiDoan().some(x => ChuanHoaTrangThaiGiaiDoan(x.trangThai) !== 'TamDung' && ChuanHoaTrangThaiGiaiDoan(x.trangThai) !== 'DaDong');
    }
    const tt = ChuanHoaTrangThaiGiaiDoan(gd.trangThai);
    return tt !== 'TamDung' && tt !== 'DaDong';
  }

  /// <summary>Quyền duyệt chấm điểm hoặc trả làm lại công việc.</summary>
  get coQuyenDuyetViec(): boolean {
    if (this.laViewer) return false;
    return !!this.quyenThaoTac?.duyetCongViec;
  }

  /// <summary>Quyền chuyển công việc giữa các giai đoạn.</summary>
  get coQuyenChuyenGiaiDoan(): boolean {
    if (this.laViewer) return false;
    return !!(this.quyenThaoTac?.chuyenGiaiDoan || this.quyenThaoTac?.giaoViec || this.quyenThaoTac?.quanLyGiaiDoan);
  }

  /// <summary>Thống kê tiến độ tổng thể dự án ở góc trên phải màn Giai đoạn.</summary>
  readonly tienDoDuAn = computed(() => {
    const ds = this.congViecInput();
    const tong = ds.length;
    const hoanThanh = ds.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length;
    const phanTram = tong > 0 ? Math.round((hoanThanh / tong) * 100) : 0;
    return { tong, hoanThanh, phanTram };
  });

  /// <summary>Danh sách công việc chưa gắn giai đoạn nào.</summary>
  readonly congViecChuaXep = computed(() =>
    this.congViecInput().filter(t => !t.giaiDoanId)
  );

  /// <summary>Danh sách công việc thuộc giai đoạn đang chọn (trước khi lọc trạng thái/từ khóa).</summary>
  readonly congViecTheoGiaiDoanChon = computed(() => {
    const gd = this.giaiDoanDangXem();
    const tatCa = this.congViecInput();
    if (gd === 'tat-ca') return tatCa;
    if (gd === 'chua-xep') return tatCa.filter(t => !t.giaiDoanId);
    return tatCa.filter(t => t.giaiDoanId === gd.id);
  });

  /// <summary>Đếm số công việc theo từng trạng thái cho hàng status pills kiểu qlcv-cndn.</summary>
  readonly thongKeTrangThai = computed(() => {
    const ds = this.congViecTheoGiaiDoanChon();
    return {
      tatCa: ds.length,
      chuaNhan: ds.filter(t => t.trangThaiViec === 'ChuaNhan').length,
      dangLam: ds.filter(t => t.trangThaiViec === 'DangLam').length,
      danhGia: ds.filter(t => t.trangThaiViec === 'DanhGia').length,
      daDong: ds.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length
    };
  });

  /// <summary>Danh sách công việc thuộc giai đoạn đang xem sau khi áp dụng bộ lọc.</summary>
  readonly congViecTrongGiaiDoanLoc = computed(() => {
    let ds = this.congViecTheoGiaiDoanChon();

    const kw = this.tuKhoa().trim().toLowerCase();
    if (kw) {
      ds = ds.filter(t =>
        (t.tieuDe || '').toLowerCase().includes(kw) ||
        (t.tenNguoiNhanViec || '').toLowerCase().includes(kw)
      );
    }
    if (this.chiCuaToi()) {
      const myId = this.xacThuc.currentUser()?.nhanVienId || this.xacThuc.currentUser()?.taiKhoanId;
      ds = ds.filter(t => t.nguoiNhanViecId === myId);
    }
    if (this.locTrangThai()) {
      if (this.locTrangThai() === 'DaDong') {
        ds = ds.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong');
      } else {
        ds = ds.filter(t => t.trangThaiViec === this.locTrangThai());
      }
    }
    if (this.locUuTien() !== null) {
      ds = ds.filter(t => ChuanHoaMucUuTien(t.mucDoUuTien) === this.locUuTien());
    }
    if (this.locNguoiThucHien()) {
      ds = ds.filter(t => t.nguoiNhanViecId === this.locNguoiThucHien());
    }
    return ds;
  });

  /// <summary>Đồng bộ Input congViecDuAn vào signal và tải lại giai đoạn khi duAnId thay đổi.</summary>
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['congViecDuAn']) {
      this.congViecInput.set(Array.isArray(this.congViecDuAn) ? this.congViecDuAn : []);
      const idViec = this.duongDan.snapshot.queryParamMap.get('congViec');
      if (idViec) {
        const viec = this.congViecInput().find(cv => cv.id === idViec);
        if (viec) this.xemChiTietViec(viec);
      }
    }
    if (changes['duAnId'] && this.duAnId) {
      this.giaiDoanDangXem.set('tat-ca');
      this.hienTongQuanGiaiDoan.set(true);
      this.anThanhGiaiDoan.set(false);
      this.taiGiaiDoan();
    }
  }

  xemChiTietViec(viec: CongViecDto): void {
    this.congViecChiTiet.set(viec);
    this.dangTaiChiTietViec.set(true);
    this.loiTaiChiTietViec.set(false);
    this.congViecService.layChiTiet(viec.id).subscribe({
      next: chiTiet => {
        if (this.congViecChiTiet()?.id !== viec.id) return;
        this.congViecChiTiet.set(chiTiet);
        this.dangTaiChiTietViec.set(false);
      },
      error: () => {
        if (this.congViecChiTiet()?.id !== viec.id) return;
        this.loiTaiChiTietViec.set(true);
        this.dangTaiChiTietViec.set(false);
      }
    });
  }

  /// <summary>Gọi GET /api/du-an/{duAnId}/giai-doan để nạp danh sách giai đoạn.</summary>
  taiGiaiDoan(): void {
    if (!this.duAnId) return;
    this.dangTaiGiaiDoan.set(true);
    this.giaiDoanService.layDanhSach(this.duAnId).subscribe({
      next: ds => {
        const sapXep = [...ds].sort((a, b) => (a.thuTu ?? 0) - (b.thuTu ?? 0));
        this.danhSachGiaiDoan.set(sapXep);
        const idGiaiDoan = this.duongDan.snapshot.queryParamMap.get('giaiDoan');
        const tuDuongDan = sapXep.find(gd => gd.id === idGiaiDoan);
        if (tuDuongDan) {
          this.giaiDoanDangXem.set(tuDuongDan);
          this.hienTongQuanGiaiDoan.set(false);
        }
        this.anThanhGiaiDoan.set(false);
        const hienTai = this.giaiDoanDangXem();
        if (hienTai !== 'tat-ca' && hienTai !== 'chua-xep') {
          const capNhat = sapXep.find(x => x.id === hienTai.id) || 'tat-ca';
          this.giaiDoanDangXem.set(capNhat);
        }
        this.dangTaiGiaiDoan.set(false);
      },
      error: err => {
        this.dangTaiGiaiDoan.set(false);
        if (err?.status === 403) {
          this.anThanhGiaiDoan.set(true);
          this.danhSachGiaiDoan.set([]);
          this.giaiDoanDangXem.set('tat-ca');
          return;
        }
        this.thongBao.error('Lỗi', err?.message || 'Không tải được danh sách giai đoạn.');
      }
    });
  }

  /// <summary>Tính số công việc hoàn thành và tổng số của một giai đoạn.</summary>
  thongKeGiaiDoan(gd: GiaiDoanDto): { tong: number; hoanThanh: number; phanTram: number } {
    const dsThuocGiaiDoan = this.congViecInput().filter(t => t.giaiDoanId === gd.id);
    const tong = gd.tongCongViec ?? dsThuocGiaiDoan.length;
    const hoanThanh = gd.soCongViecHoanThanh ??
      dsThuocGiaiDoan.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length;
    const phanTram = tong > 0 ? Math.round((hoanThanh / tong) * 100) : 0;
    return { tong, hoanThanh, phanTram };
  }

  /// <summary>Chọn tab Giai đoạn trên thanh ngang (1 click chuyển ngữ cảnh ngay).</summary>
  moChiTietGiaiDoan(gd: GiaiDoanDto | 'tat-ca' | 'chua-xep'): void {
    this.hienTongQuanGiaiDoan.set(false);
    this.giaiDoanDangXem.set(gd);
    this.locTrangThai.set('');
    this.dieuHuong.navigate([], { relativeTo: this.duongDan, queryParamsHandling: 'merge', replaceUrl: true,
      queryParams: { giaiDoan: typeof gd === 'string' ? null : gd.id, congViec: null } });
  }

  quayLaiTongQuanGiaiDoan(): void {
    this.hienTongQuanGiaiDoan.set(true);
    this.giaiDoanDangXem.set('tat-ca');
    this.dieuHuong.navigate([], { relativeTo: this.duongDan, queryParamsHandling: 'merge', replaceUrl: true,
      queryParams: { giaiDoan: null, congViec: null } });
  }

  /// <summary>Lấy danh sách công việc theo từng cột Kanban.</summary>
  layCongViecTheoCotKanban(maCot: string): CongViecDto[] {
    const ds = this.congViecTrongGiaiDoanLoc();
    if (maCot === 'HoanThanh') {
      return ds.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong');
    }
    return ds.filter(t => t.trangThaiViec === maCot);
  }

  /// <summary>Kiểm tra người dùng hiện tại có phải người được giao công việc hay không.</summary>
  laNguoiThucHien(cv: CongViecDto): boolean {
    const user = this.xacThuc.currentUser();
    const myId = user?.nhanVienId || user?.taiKhoanId;
    return !!myId && cv.nguoiNhanViecId === myId;
  }

  // ==================== QUẢN LÝ VÒNG ĐỜI GIAI ĐOẠN ====================

  /// <summary>Trích chuỗi YYYY-MM-DD an toàn không bị lùi ngày do lệch múi giờ UTC+7.</summary>
  private trichNgayInput(giaTri?: string | Date | null): string {
    if (!giaTri) return '';
    if (typeof giaTri === 'string' && /^\d{4}-\d{2}-\d{2}/.test(giaTri)) {
      return giaTri.substring(0, 10);
    }
    const d = new Date(giaTri);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /// <summary>Mở modal tạo mới giai đoạn (mặc định ngày bắt đầu hôm nay, hạn dự kiến +7 ngày, thứ tự = max + 1).</summary>
  moModalTaoGiaiDoan(): void {
    this.giaiDoanDangSua.set(null);
    const homNay = new Date();
    const hanDuKien = new Date(homNay.getTime() + 7 * 86400000);
    const thuTuLonNhat = this.danhSachGiaiDoan().reduce((max, g) => Math.max(max, Number(g.thuTu) || 0), 0);
    this.formGiaiDoan = {
      tenGiaiDoan: '',
      moTa: '',
      thuTu: thuTuLonNhat + 1,
      ngayBatDau: this.trichNgayInput(homNay),
      ngayKetThucDuKien: this.trichNgayInput(hanDuKien)
    };
    this.hienModalGiaiDoan.set(true);
  }

  /// <summary>Mở modal chỉnh sửa thông tin giai đoạn.</summary>
  moModalSuaGiaiDoan(gd: GiaiDoanDto, event: Event): void {
    event.stopPropagation();
    this.giaiDoanDangSua.set(gd);
    const hanRaw = gd.ngayKetThucDuKien || (gd as any).ngayHanChot || '';
    this.formGiaiDoan = {
      tenGiaiDoan: gd.tenGiaiDoan,
      moTa: gd.moTa || '',
      thuTu: gd.thuTu ?? 1,
      ngayBatDau: this.trichNgayInput(gd.ngayBatDau),
      ngayKetThucDuKien: this.trichNgayInput(hanRaw)
    };
    this.hienModalGiaiDoan.set(true);
  }

  /// <summary>Lưu tạo mới hoặc cập nhật giai đoạn (gửi If-Match khi sửa).</summary>
  luuGiaiDoan(): void {
    if (!this.formGiaiDoan.tenGiaiDoan.trim()) {
      this.thongBao.warning('Thiếu thông tin', 'Vui lòng nhập tên giai đoạn.');
      return;
    }
    if (!this.formGiaiDoan.ngayBatDau || !this.formGiaiDoan.ngayKetThucDuKien) {
      this.thongBao.warning('Thiếu ngày thực hiện', 'Vui lòng chọn đầy đủ ngày bắt đầu và hạn dự kiến cho giai đoạn.');
      return;
    }
    if (this.formGiaiDoan.ngayKetThucDuKien < this.formGiaiDoan.ngayBatDau) {
      this.thongBao.warning('Ngày không hợp lệ', 'Hạn dự kiến phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }
    this.dangLuuGiaiDoan.set(true);
    const payload = {
      tenGiaiDoan: this.formGiaiDoan.tenGiaiDoan.trim(),
      moTa: this.formGiaiDoan.moTa.trim() || null,
      thuTu: Number(this.formGiaiDoan.thuTu) || 1,
      ngayBatDau: this.formGiaiDoan.ngayBatDau,
      ngayKetThucDuKien: this.formGiaiDoan.ngayKetThucDuKien
    };

    const dangSua = this.giaiDoanDangSua();
    const yeuCau$ = dangSua
      ? this.giaiDoanService.capNhatGiaiDoan(this.duAnId, dangSua.id, payload, dangSua.phienBan)
      : this.giaiDoanService.taoGiaiDoan(this.duAnId, payload, crypto.randomUUID());

    yeuCau$.subscribe({
      next: () => {
        this.dangLuuGiaiDoan.set(false);
        this.hienModalGiaiDoan.set(false);
        this.thongBao.success('Thành công', dangSua ? 'Đã cập nhật giai đoạn.' : 'Đã tạo giai đoạn mới.');
        this.taiGiaiDoan();
        this.daThayDoiDuLieu.emit();
      },
      error: err => {
        this.dangLuuGiaiDoan.set(false);
        this.xuLyLoiPhienBan(err, 'Không thể lưu thông tin giai đoạn.');
      }
    });
  }

  /// <summary>Mở modal nhập lý do để Tạm dừng hoặc Mở lại giai đoạn.</summary>
  moModalLyDoGiaiDoan(gd: GiaiDoanDto, loai: 'tam-dung' | 'mo-lai', event: Event): void {
    event.stopPropagation();
    this.giaiDoanLyDo.set(gd);
    this.loaiThaoTacLyDo.set(loai);
    this.lyDoThaoTac = '';
    this.hienModalLyDo.set(true);
  }

  /// <summary>Xác nhận tạm dừng hoặc mở lại giai đoạn kèm lý do bắt buộc và If-Match.</summary>
  xacNhanThaoTacLyDo(): void {
    const gd = this.giaiDoanLyDo();
    if (!gd) return;
    if (!this.lyDoThaoTac.trim()) {
      this.thongBao.warning('Thiếu lý do', 'Vui lòng nhập lý do thực hiện thao tác.');
      return;
    }

    this.dangXuLyLyDo.set(true);
    const yeuCau$ = this.loaiThaoTacLyDo() === 'tam-dung'
      ? this.giaiDoanService.tamDung(this.duAnId, gd.id, this.lyDoThaoTac.trim(), gd.phienBan)
      : this.giaiDoanService.moLaiGiaiDoan(this.duAnId, gd.id, this.lyDoThaoTac.trim(), gd.phienBan);

    yeuCau$.subscribe({
      next: () => {
        this.dangXuLyLyDo.set(false);
        this.hienModalLyDo.set(false);
        this.thongBao.success(
          'Thành công',
          this.loaiThaoTacLyDo() === 'tam-dung' ? 'Đã tạm dừng giai đoạn.' : 'Đã mở lại giai đoạn.'
        );
        this.taiGiaiDoan();
        this.daThayDoiDuLieu.emit();
      },
      error: err => {
        this.dangXuLyLyDo.set(false);
        this.xuLyLoiPhienBan(err, 'Không thể cập nhật trạng thái giai đoạn.');
      }
    });
  }

  /// <summary>Đóng giai đoạn (gửi If-Match).</summary>
  dongGiaiDoan(gd: GiaiDoanDto, event: Event): void {
    event.stopPropagation();
    if (!confirm(`Xác nhận đóng giai đoạn "${gd.tenGiaiDoan}"?`)) return;
    this.giaiDoanService.dongGiaiDoan(this.duAnId, gd.id, gd.phienBan).subscribe({
      next: () => {
        this.thongBao.success('Thành công', `Đã đóng giai đoạn "${gd.tenGiaiDoan}".`);
        this.taiGiaiDoan();
        this.daThayDoiDuLieu.emit();
      },
      error: err => this.xuLyLoiPhienBan(err, 'Không thể đóng giai đoạn.')
    });
  }

  /// <summary>Xóa mềm giai đoạn (gửi If-Match).</summary>
  xoaGiaiDoan(gd: GiaiDoanDto, event: Event): void {
    event.stopPropagation();
    if (!confirm(`Bạn có chắc chắn muốn xóa mềm giai đoạn "${gd.tenGiaiDoan}"?`)) return;
    this.giaiDoanService.xoaGiaiDoan(this.duAnId, gd.id, gd.phienBan).subscribe({
      next: () => {
        this.thongBao.success('Thành công', `Đã xóa giai đoạn "${gd.tenGiaiDoan}".`);
        this.taiGiaiDoan();
        this.daThayDoiDuLieu.emit();
      },
      error: err => this.xuLyLoiPhienBan(err, 'Không thể xóa giai đoạn.')
    });
  }

  // ==================== THAO TÁC CÔNG VIỆC TRONG GIAI ĐOẠN ====================

  /// <summary>Mở modal tạo/giao việc gắn sẵn Dự án và Giai đoạn đang chọn.</summary>
  moModalGiaoViecNhanh(): void {
    const gd = this.giaiDoanDangXem();
    const giaiDoanMoDau = this.danhSachGiaiDoan().find(
      x => ChuanHoaTrangThaiGiaiDoan(x.trangThai) !== 'TamDung' && ChuanHoaTrangThaiGiaiDoan(x.trangThai) !== 'DaDong'
    );
    const gdMacDinh = gd !== 'tat-ca' && gd !== 'chua-xep'
      ? gd.id
      : (giaiDoanMoDau?.id || this.danhSachGiaiDoan()[0]?.id || null);

    if (!gdMacDinh) {
      this.thongBao.warning('Chưa có giai đoạn', 'Vui lòng tạo ít nhất một giai đoạn đang mở trước khi thêm công việc.');
      return;
    }

    const myId = this.xacThuc.currentUser()?.nhanVienId || this.xacThuc.currentUser()?.taiKhoanId || '';
    this.maYeuCauGiaoViec = '';
    this.tepDinhKemGiao = [];
    this.moRongPopupGiaoViec.set(false);
    this.formGiaoViec = {
      tieuDe: '',
      moTa: '',
      giaiDoanId: gdMacDinh,
      nguoiNhanViecId: this.chiTuTaoChoMinh ? myId : (this.thanhVien[0]?.nhanVienId || ''),
      ngayBatDau: new Date().toISOString().substring(0, 10),
      ngayHanChot: new Date().toISOString().substring(0, 10),
      mucDoUuTien: 2
    };
    this.hienModalGiaoViec.set(true);
  }

  /// <summary>Gửi giao việc (Quản lý/PM) hoặc tự tạo việc (Member/QA/BA) đúng phân quyền.</summary>
  xacNhanGiaoViecNhanh(): void {
    if (!this.formGiaoViec.tieuDe.trim()) {
      this.thongBao.warning('Thiếu thông tin', 'Vui lòng nhập tiêu đề công việc.');
      return;
    }
    if (!this.formGiaoViec.giaiDoanId) {
      this.thongBao.warning('Thiếu giai đoạn', 'Công việc thuộc dự án bắt buộc phải chọn giai đoạn.');
      return;
    }
    if (!this.formGiaoViec.ngayBatDau || !this.formGiaoViec.ngayHanChot) {
      this.thongBao.warning('Thiếu ngày thực hiện', 'Vui lòng chọn ngày bắt đầu và hạn chót cho công việc.');
      return;
    }
    if (this.formGiaoViec.ngayHanChot < this.formGiaoViec.ngayBatDau) {
      this.thongBao.warning('Ngày không hợp lệ', 'Hạn chót phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }
    if (!this.chiTuTaoChoMinh && !this.formGiaoViec.nguoiNhanViecId) {
      this.thongBao.warning('Thiếu người thực hiện', 'Vui lòng chọn thành viên thực hiện công việc.');
      return;
    }
    this.dangGiaoViec.set(true);
    if (!this.maYeuCauGiaoViec) this.maYeuCauGiaoViec = crypto.randomUUID();

    const yeuCau$ = this.chiTuTaoChoMinh
      ? this.congViecService.tuTaoCongViec(
          {
            duAnId: this.duAnId,
            giaiDoanId: this.formGiaoViec.giaiDoanId,
            tieuDe: this.formGiaoViec.tieuDe.trim(),
            moTa: this.formGiaoViec.moTa.trim() || null,
            ngayBatDau: this.formGiaoViec.ngayBatDau || null,
            ngayHanChot: this.formGiaoViec.ngayHanChot || null,
            mucDoUuTien: Number(this.formGiaoViec.mucDoUuTien)
          },
          this.maYeuCauGiaoViec
        )
      : this.congViecService.giaoViec(
          {
            duAnId: this.duAnId,
            giaiDoanId: this.formGiaoViec.giaiDoanId,
            nguoiNhanViecId: this.formGiaoViec.nguoiNhanViecId,
            tieuDe: this.formGiaoViec.tieuDe.trim(),
            moTa: this.formGiaoViec.moTa.trim() || null,
            ngayBatDau: this.formGiaoViec.ngayBatDau || null,
            ngayHanChot: this.formGiaoViec.ngayHanChot || null,
            mucDoUuTien: Number(this.formGiaoViec.mucDoUuTien)
          },
          this.maYeuCauGiaoViec
        );

    yeuCau$
      .subscribe({
        next: (cvMoi) => {
          if (this.tepDinhKemGiao.length > 0 && cvMoi?.id) {
            let soLoi = 0;
            forkJoin(
              this.tepDinhKemGiao.map(tep =>
                this.tepTinService.taiLen(`${this.apiUrl}/giaoviec/${cvMoi.id}/tep-dinh-kem`, tep).pipe(
                  catchError(() =>
                    this.tepTinService.taiLen(`${this.apiUrl}/cong-viec/${cvMoi.id}/tep-dinh-kem`, tep).pipe(
                      catchError(() => {
                        soLoi++;
                        return of(null);
                      })
                    )
                  )
                )
              )
            ).subscribe(() => {
              this.dangGiaoViec.set(false);
              this.hienModalGiaoViec.set(false);
              if (soLoi > 0) {
                this.thongBao.warning('Thành công', `Đã giao việc nhưng ${soLoi} tệp chưa tải lên được.`);
              } else {
                this.thongBao.success('Thành công', 'Đã giao công việc và tải tệp đính kèm thành công.');
              }
              this.taiGiaiDoan();
              this.daThayDoiDuLieu.emit();
            });
            return;
          }
          this.dangGiaoViec.set(false);
          this.hienModalGiaoViec.set(false);
          this.thongBao.success('Thành công', 'Đã giao công việc mới vào giai đoạn.');
          this.taiGiaiDoan();
          this.daThayDoiDuLieu.emit();
        },
        error: err => {
          this.dangGiaoViec.set(false);
          this.thongBao.error('Lỗi', err?.message || 'Không thể giao công việc.');
        }
      });
  }

  /// <summary>Mở hộp thoại chuyển giai đoạn cho một công việc.</summary>
  moModalChuyenGiaiDoan(cv: CongViecDto): void {
    this.congViecChuyenGiaiDoan.set(cv);
    this.giaiDoanDichId = cv.giaiDoanId || '';
  }

  /// <summary>Thực thi PUT /api/cong-viec/{id}/chuyen-giai-doan kèm If-Match.</summary>
  xacNhanChuyenGiaiDoan(): void {
    const cv = this.congViecChuyenGiaiDoan();
    if (!cv) return;
    this.dangChuyenGiaiDoan.set(true);
    this.congViecService.chuyenGiaiDoan(cv.id, this.giaiDoanDichId || null, cv.phienBan).subscribe({
      next: () => {
        this.dangChuyenGiaiDoan.set(false);
        this.congViecChuyenGiaiDoan.set(null);
        this.thongBao.success('Thành công', 'Đã chuyển giai đoạn công việc.');
        this.taiGiaiDoan();
        this.daThayDoiDuLieu.emit();
      },
      error: err => {
        this.dangChuyenGiaiDoan.set(false);
        this.xuLyLoiPhienBan(err, 'Không thể chuyển giai đoạn công việc.');
      }
    });
  }

  /// <summary>Nhận việc chuyển trạng thái ChuaNhan -> DangLam.</summary>
  nhanViec(cv: CongViecDto): void {
    this.congViecService.capNhatTrangThai(cv.id, { trangThaiMoi: 'DangLam' }, cv.phienBan).subscribe({
      next: () => {
        this.thongBao.success('Đã nhận việc', `Công việc "${cv.tieuDe}" chuyển sang Đang làm.`);
        this.daThayDoiDuLieu.emit();
      },
      error: err => this.xuLyLoiPhienBan(err, 'Không thể nhận việc.')
    });
  }

  /// <summary>Mở modal nộp báo cáo gửi duyệt.</summary>
  moModalNopBaoCao(cv: CongViecDto): void {
    this.congViecNopBaoCao.set(cv);
    this.noiDungBaoCao = cv.baoCaoKetQua || '';
  }

  /// <summary>Gửi báo cáo kết quả và chuyển trạng thái sang DanhGia.</summary>
  xacNhanNopBaoCao(): void {
    const cv = this.congViecNopBaoCao();
    if (!cv) return;
    this.dangXuLyCongViec.set(true);
    this.congViecService
      .capNhatTrangThai(cv.id, { trangThaiMoi: 'DanhGia', baoCaoKetQua: this.noiDungBaoCao.trim() }, cv.phienBan)
      .subscribe({
        next: () => {
          this.dangXuLyCongViec.set(false);
          this.congViecNopBaoCao.set(null);
          this.thongBao.success('Đã nộp báo cáo', 'Công việc đã được chuyển sang trạng thái Chờ duyệt.');
          this.daThayDoiDuLieu.emit();
        },
        error: err => {
          this.dangXuLyCongViec.set(false);
          this.xuLyLoiPhienBan(err, 'Không thể nộp báo cáo.');
        }
      });
  }

  /// <summary>Mở modal duyệt & chấm điểm 1–5.</summary>
  moModalDuyet(cv: CongViecDto): void {
    this.congViecDuyet.set(cv);
    this.diemDanhGia = 5;
    this.nhanXetDuyet = 'Hoàn thành tốt công việc.';
  }

  /// <summary>Gọi POST /api/cong-viec/{id}/duyet-dong kèm If-Match.</summary>
  xacNhanDuyet(): void {
    const cv = this.congViecDuyet();
    if (!cv) return;
    this.dangXuLyCongViec.set(true);
    this.congViecService
      .duyetDong(cv.id, { diemDanhGia: Number(this.diemDanhGia), nhanXet: this.nhanXetDuyet.trim() }, cv.phienBan)
      .subscribe({
        next: () => {
          this.dangXuLyCongViec.set(false);
          this.congViecDuyet.set(null);
          this.thongBao.success('Đã duyệt', `Đã duyệt và đóng công việc "${cv.tieuDe}".`);
          this.taiGiaiDoan();
          this.daThayDoiDuLieu.emit();
        },
        error: err => {
          this.dangXuLyCongViec.set(false);
          this.xuLyLoiPhienBan(err, 'Không thể duyệt công việc.');
        }
      });
  }

  /// <summary>Mở modal trả công việc về làm lại.</summary>
  moModalTraLai(cv: CongViecDto): void {
    this.congViecTraLai.set(cv);
    this.lyDoTraLai = '';
  }

  /// <summary>Gửi yêu cầu trả công việc về trạng thái Đang làm kèm lý do.</summary>
  xacNhanTraLai(): void {
    const cv = this.congViecTraLai();
    if (!cv || !this.lyDoTraLai.trim()) {
      this.thongBao.warning('Thiếu nhận xét', 'Vui lòng nhập lý do yêu cầu làm lại.');
      return;
    }
    this.dangXuLyCongViec.set(true);
    this.congViecService.traLamLai(cv.id, this.lyDoTraLai.trim(), cv.phienBan).subscribe({
      next: () => {
        this.dangXuLyCongViec.set(false);
        this.congViecTraLai.set(null);
        this.thongBao.success('Đã trả làm lại', `Đã gửi yêu cầu chỉnh sửa cho "${cv.tieuDe}".`);
        this.daThayDoiDuLieu.emit();
      },
      error: err => {
        this.dangXuLyCongViec.set(false);
        this.xuLyLoiPhienBan(err, 'Không thể trả công việc về làm lại.');
      }
    });
  }

  /// <summary>Hiển thị thông báo lỗi chuẩn và tải lại nếu có xung đột phiên bản 412/428.</summary>
  private xuLyLoiPhienBan(err: any, macDinh: string): void {
    if (err?.status === 412 || err?.status === 428) {
      this.thongBao.warning('Dữ liệu đã thay đổi', 'Phiên bản dữ liệu cũ không còn hợp lệ. Hệ thống đang tải lại bản mới nhất.');
      this.taiGiaiDoan();
      this.daThayDoiDuLieu.emit();
      return;
    }
    this.thongBao.error('Lỗi', err?.message || macDinh);
  }
}
