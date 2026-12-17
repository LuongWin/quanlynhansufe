import { RouterLink } from '@angular/router';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CongViecService } from '../../../core/services/cong-viec.service';
import { DuAnService } from '../../../core/services/du-an.service';
import { GiaiDoanService } from '../../../core/services/giai-doan.service';
import { NhanVienDto, NhanVienService } from '../../../core/services/nhan-vien.service';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { TepTinService } from '../../../core/services/tep-tin.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ChonTepDinhKemComponent } from '../../../shared/components/chon-tep-dinh-kem/chon-tep-dinh-kem.component';
import { TepDinhKemComponent } from '../../../shared/components/tep-dinh-kem/tep-dinh-kem.component';
import { QuillEditorComponent } from 'ngx-quill';
import { environment } from '../../../../environments/environment';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DuAn, ThanhVienDuAn } from '../../../models/du-an.model';
import { GiaiDoanDto } from '../../../models/giai-doan.model';
import {
  ChuanHoaMucUuTien,
  CongViecDto,
  DANH_SACH_TRANG_THAI_CONG_VIEC,
  NhanMucUuTien,
  NhanTrangThaiCongViec
} from '../../../models/cong-viec.model';

@Component({
  selector: 'app-quan-ly-cong-viec',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, QuillEditorComponent, PageHeaderComponent, ChonTepDinhKemComponent, TepDinhKemComponent],
  templateUrl: './quan-ly-cong-viec.component.html'
})
export class QuanLyCongViecComponent implements OnInit {
  readonly apiUrl = environment.apiUrl;
  private congViecService = inject(CongViecService);
  private duAnService = inject(DuAnService);
  private giaiDoanService = inject(GiaiDoanService);
  private nhanVienService = inject(NhanVienService);
  private tepTinService = inject(TepTinService);
  private thongBao = inject(ThongBaoService);

  readonly danhSachCongViec = signal<CongViecDto[]>([]);
  readonly dangTai = signal(true);
  readonly loi = signal('');
  readonly cheDoHienThi = signal<'danh-sach' | 'kanban'>('danh-sach');

  // Dữ liệu danh mục lọc & giao việc
  readonly danhSachDuAn = signal<DuAn[]>([]);
  readonly giaiDoanBoLoc = signal<GiaiDoanDto[]>([]);
  readonly danhSachNhanVien = signal<NhanVienDto[]>([]);

  // Bộ lọc chính
  readonly locLoai = signal<'tat-ca' | 'trong-du-an' | 'ngoai-du-an'>('tat-ca');
  readonly locDuAnId = signal('');
  readonly locGiaiDoanId = signal('');
  readonly locTrangThai = signal('');
  readonly tuKhoa = signal('');

  // Pop-up 2 cột giao việc mới
  readonly hienDrawerGiaoViec = signal(false);
  readonly moRongPopupGiaoViec = signal(false);
  readonly dangGiaoViec = signal(false);
  readonly loaiGiaoViec = signal<'trong-du-an' | 'ngoai-du-an'>('trong-du-an');
  readonly giaiDoanFormGiao = signal<GiaiDoanDto[]>([]);
  readonly thanhVienFormGiao = signal<ThanhVienDuAn[]>([]);
  tepDinhKemGiao: File[] = [];
  private maYeuCauGiaoViec = '';
  formGiaoViec = {
    duAnId: '',
    giaiDoanId: '',
    nguoiNhanViecId: '',
    tieuDe: '',
    moTa: '',
    ngayBatDau: new Date().toISOString().substring(0, 10),
    ngayHanChot: new Date().toISOString().substring(0, 10),
    mucDoUuTien: 2
  };

  // Modal chuyển giai đoạn
  readonly congViecChuyenGiaiDoan = signal<CongViecDto | null>(null);
  readonly danhSachGiaiDoanChuyen = signal<GiaiDoanDto[]>([]);
  giaiDoanDichId = '';
  readonly dangChuyenGiaiDoan = signal(false);

  // Modal duyệt & chấm điểm 1-5 / trả làm lại / xem chi tiết
  readonly congViecDuyet = signal<CongViecDto | null>(null);
  diemDanhGia = 5;
  nhanXetDuyet = 'Hoàn thành tốt công việc được giao.';
  readonly congViecTraLai = signal<CongViecDto | null>(null);
  lyDoTraLai = '';
  readonly congViecChiTiet = signal<CongViecDto | null>(null);
  readonly dangXuLy = signal(false);

  readonly danhSachTrangThai = DANH_SACH_TRANG_THAI_CONG_VIEC;
  readonly cotKanban = [
    { ma: 'ChuaNhan', ten: 'Chưa nhận', lop: 'border-t-gray-400' },
    { ma: 'DangLam', ten: 'Đang làm', lop: 'border-t-secondary' },
    { ma: 'DanhGia', ten: 'Chờ duyệt', lop: 'border-t-warning' },
    { ma: 'HoanThanh', ten: 'Hoàn thành / Đã đóng', lop: 'border-t-primary' }
  ];

  readonly NhanTrangThaiCongViec = NhanTrangThaiCongViec;
  readonly ChuanHoaMucUuTien = ChuanHoaMucUuTien;
  readonly NhanMucUuTien = NhanMucUuTien;

  /// <summary>Thống kê nhanh số lượng công việc theo trạng thái.</summary>
  readonly thongKe = computed(() => {
    const ds = this.danhSachCongViec();
    return {
      tong: ds.length,
      chuaNhan: ds.filter(x => x.trangThaiViec === 'ChuaNhan').length,
      dangLam: ds.filter(x => x.trangThaiViec === 'DangLam').length,
      choDuyet: ds.filter(x => x.trangThaiViec === 'DanhGia').length,
      hoanThanh: ds.filter(x => x.trangThaiViec === 'HoanThanh' || x.trangThaiViec === 'DaDong').length
    };
  });

  /// <summary>Danh sách công việc sau khi lọc nhanh từ khóa ở client.</summary>
  readonly danhSachHienThi = computed(() => {
    const kw = this.tuKhoa().trim().toLowerCase();
    let ds = this.danhSachCongViec();
    if (this.locLoai() === 'trong-du-an') ds = ds.filter(x => !!x.duAnId);
    if (this.locLoai() === 'ngoai-du-an') ds = ds.filter(x => !x.duAnId);
    if (this.locTrangThai()) ds = ds.filter(x => x.trangThaiViec === this.locTrangThai());
    if (kw) {
      ds = ds.filter(x =>
        (x.tieuDe || '').toLowerCase().includes(kw) ||
        (x.tenNguoiNhanViec || '').toLowerCase().includes(kw) ||
        (x.tenDuAn || '').toLowerCase().includes(kw) ||
        (x.tenGiaiDoan || '').toLowerCase().includes(kw)
      );
    }
    return ds;
  });

  /// <summary>Tải danh mục dự án, nhân viên và danh sách công việc quản lý khi vào trang.</summary>
  ngOnInit(): void {
    this.duAnService.layDanhSachDuAn().subscribe({ next: ds => this.danhSachDuAn.set(ds || []), error: () => {} });
    this.nhanVienService.layDanhSachNhanVienDeNhanTin().subscribe({ next: ds => this.danhSachNhanVien.set(ds || []), error: () => {} });
    this.taiDanhSach();
  }

  /// <summary>Gọi GET /api/cong-viec/quan-ly theo bộ lọc hiện hành.</summary>
  taiDanhSach(): void {
    this.dangTai.set(true);
    this.loi.set('');
    this.congViecService
      .layDanhSachQuanLy({
        duAnId: this.locDuAnId() || null,
        giaiDoanId: this.locGiaiDoanId() || null,
        loaiCongViec: this.locLoai(),
        trangThai: this.locTrangThai() || null,
        tuKhoa: this.tuKhoa().trim() || null
      })
      .subscribe({
        next: ds => {
          this.danhSachCongViec.set(ds);
          this.dangTai.set(false);
        },
        error: err => {
          this.loi.set(err?.message || 'Không tải được danh sách công việc quản lý.');
          this.dangTai.set(false);
        }
      });
  }

  /// <summary>Xử lý khi đổi loại công việc trên thanh lọc (reset dự án/giai đoạn nếu chọn Ngoài dự án).</summary>
  doiLocLoai(loai: 'tat-ca' | 'trong-du-an' | 'ngoai-du-an'): void {
    this.locLoai.set(loai);
    if (loai === 'ngoai-du-an') {
      this.locDuAnId.set('');
      this.locGiaiDoanId.set('');
      this.giaiDoanBoLoc.set([]);
    }
    this.taiDanhSach();
  }

  /// <summary>Xử lý khi chọn Dự án trên bộ lọc: tự nạp danh sách Giai đoạn tương ứng.</summary>
  doiLocDuAn(duAnId: string): void {
    this.locDuAnId.set(duAnId);
    this.locGiaiDoanId.set('');
    this.giaiDoanBoLoc.set([]);
    if (duAnId) {
      this.giaiDoanService.layDanhSach(duAnId).subscribe({
        next: ds => this.giaiDoanBoLoc.set(ds),
        error: () => {}
      });
    }
    this.taiDanhSach();
  }

  /// <summary>Xử lý khi chọn Giai đoạn trên bộ lọc.</summary>
  doiLocGiaiDoan(giaiDoanId: string): void {
    this.locGiaiDoanId.set(giaiDoanId);
    this.taiDanhSach();
  }

  /// <summary>Lấy công việc cho từng cột Kanban.</summary>
  layCongViecCotKanban(maCot: string): CongViecDto[] {
    const ds = this.danhSachHienThi();
    if (maCot === 'HoanThanh') {
      return ds.filter(x => x.trangThaiViec === 'HoanThanh' || x.trangThaiViec === 'DaDong');
    }
    return ds.filter(x => x.trangThaiViec === maCot);
  }

  // ==================== DRAWER GIAO VIỆC MỚI ====================

  /// <summary>Mở Drawer giao việc mới (hỗ trợ chọn Trong dự án hoặc Ngoài dự án).</summary>
  moDrawerGiaoViec(): void {
    this.maYeuCauGiaoViec = '';
    this.tepDinhKemGiao = [];
    this.moRongPopupGiaoViec.set(false);
    this.loaiGiaoViec.set(this.locLoai() === 'ngoai-du-an' ? 'ngoai-du-an' : 'trong-du-an');
    this.formGiaoViec = {
      duAnId: this.locDuAnId() || '',
      giaiDoanId: this.locGiaiDoanId() || '',
      nguoiNhanViecId: '',
      tieuDe: '',
      moTa: '',
      ngayBatDau: new Date().toISOString().substring(0, 10),
      ngayHanChot: new Date().toISOString().substring(0, 10),
      mucDoUuTien: 2
    };
    this.giaiDoanFormGiao.set([]);
    this.thanhVienFormGiao.set([]);
    if (this.formGiaoViec.duAnId) {
      this.napThongTinDuAnChoForm(this.formGiaoViec.duAnId);
    }
    this.hienDrawerGiaoViec.set(true);
  }

  /// <summary>Chuyển loại công việc giao trong Drawer (Trong dự án vs Ngoài dự án).</summary>
  chonLoaiGiaoViec(loai: 'trong-du-an' | 'ngoai-du-an'): void {
    this.loaiGiaoViec.set(loai);
    this.formGiaoViec.nguoiNhanViecId = '';
    if (loai === 'ngoai-du-an') {
      this.formGiaoViec.duAnId = '';
      this.formGiaoViec.giaiDoanId = '';
      this.giaiDoanFormGiao.set([]);
      this.thanhVienFormGiao.set([]);
    }
  }

  /// <summary>Khi chọn Dự án trong Drawer giao việc, tự tải Giai đoạn và Thành viên dự án.</summary>
  napThongTinDuAnChoForm(duAnId: string): void {
    this.formGiaoViec.giaiDoanId = '';
    this.formGiaoViec.nguoiNhanViecId = '';
    this.giaiDoanFormGiao.set([]);
    this.thanhVienFormGiao.set([]);
    if (!duAnId) return;

    this.giaiDoanService.layDanhSach(duAnId).subscribe({
      next: ds => this.giaiDoanFormGiao.set(ds),
      error: () => {}
    });
    this.duAnService.layDanhSachThanhVien(duAnId).subscribe({
      next: ds => this.thanhVienFormGiao.set(ds || []),
      error: () => {}
    });
  }

  /// <summary>Gửi POST /api/cong-viec/quan-ly/giao-viec kèm Idempotency-Key.</summary>
  xacNhanGiaoViec(): void {
    if (!this.formGiaoViec.tieuDe.trim()) {
      this.thongBao.warning('Thiếu tiêu đề', 'Vui lòng nhập tiêu đề công việc.');
      return;
    }
    if (this.loaiGiaoViec() === 'trong-du-an' && !this.formGiaoViec.duAnId) {
      this.thongBao.warning('Thiếu dự án', 'Vui lòng chọn dự án hoặc chuyển sang giao ngoài dự án.');
      return;
    }
    if (!this.formGiaoViec.nguoiNhanViecId) {
      this.thongBao.warning('Thiếu người thực hiện', 'Vui lòng chọn nhân viên nhận việc.');
      return;
    }

    this.dangGiaoViec.set(true);
    if (!this.maYeuCauGiaoViec) this.maYeuCauGiaoViec = crypto.randomUUID();

    this.congViecService
      .giaoViec(
        {
          duAnId: this.loaiGiaoViec() === 'trong-du-an' ? this.formGiaoViec.duAnId : null,
          giaiDoanId: this.loaiGiaoViec() === 'trong-du-an' ? (this.formGiaoViec.giaiDoanId || null) : null,
          nguoiNhanViecId: this.formGiaoViec.nguoiNhanViecId,
          tieuDe: this.formGiaoViec.tieuDe.trim(),
          moTa: this.formGiaoViec.moTa.trim() || null,
          ngayBatDau: this.formGiaoViec.ngayBatDau || null,
          ngayHanChot: this.formGiaoViec.ngayHanChot || null,
          mucDoUuTien: Number(this.formGiaoViec.mucDoUuTien)
        },
        this.maYeuCauGiaoViec
      )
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
              this.hienDrawerGiaoViec.set(false);
              if (soLoi > 0) {
                this.thongBao.warning('Đã giao việc', `Giao việc thành công nhưng ${soLoi} tệp chưa tải lên được.`);
              } else {
                this.thongBao.success('Đã giao việc', 'Đã giao công việc và tải tệp đính kèm thành công.');
              }
              this.taiDanhSach();
            });
            return;
          }
          this.dangGiaoViec.set(false);
          this.hienDrawerGiaoViec.set(false);
          this.thongBao.success('Đã giao việc', 'Công việc mới đã được giao thành công.');
          this.taiDanhSach();
        },
        error: err => {
          this.dangGiaoViec.set(false);
          this.thongBao.error('Lỗi', err?.message || 'Không thể giao công việc.');
        }
      });
  }

  // ==================== CHUYỂN GIAI ĐOẠN / DUYỆT / TRẢ LÀM LẠI ====================

  /// <summary>Mở modal chuyển giai đoạn cho công việc thuộc dự án.</summary>
  moModalChuyenGiaiDoan(cv: CongViecDto): void {
    if (!cv.duAnId) return;
    this.congViecChuyenGiaiDoan.set(cv);
    this.giaiDoanDichId = cv.giaiDoanId || '';
    this.danhSachGiaiDoanChuyen.set([]);
    this.giaiDoanService.layDanhSach(cv.duAnId).subscribe({
      next: ds => this.danhSachGiaiDoanChuyen.set(ds),
      error: () => this.thongBao.error('Lỗi', 'Không tải được danh sách giai đoạn của dự án.')
    });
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
        this.thongBao.success('Thành công', 'Đã chuyển công việc sang giai đoạn mới.');
        this.taiDanhSach();
      },
      error: err => {
        this.dangChuyenGiaiDoan.set(false);
        this.xuLyLoiPhienBan(err, 'Không thể chuyển giai đoạn.');
      }
    });
  }

  /// <summary>Mở modal duyệt & chấm điểm 1–5.</summary>
  moModalDuyet(cv: CongViecDto): void {
    this.congViecDuyet.set(cv);
    this.diemDanhGia = 5;
    this.nhanXetDuyet = 'Hoàn thành tốt công việc được giao.';
  }

  /// <summary>Thực thi POST /api/cong-viec/{id}/duyet-dong kèm If-Match.</summary>
  xacNhanDuyet(): void {
    const cv = this.congViecDuyet();
    if (!cv) return;
    this.dangXuLy.set(true);
    this.congViecService
      .duyetDong(cv.id, { diemDanhGia: Number(this.diemDanhGia), nhanXet: this.nhanXetDuyet.trim() }, cv.phienBan)
      .subscribe({
        next: () => {
          this.dangXuLy.set(false);
          this.congViecDuyet.set(null);
          this.thongBao.success('Đã duyệt & đóng', `Đã đánh giá ${this.diemDanhGia}/5 cho "${cv.tieuDe}".`);
          this.taiDanhSach();
        },
        error: err => {
          this.dangXuLy.set(false);
          this.xuLyLoiPhienBan(err, 'Không thể duyệt công việc.');
        }
      });
  }

  /// <summary>Mở modal trả công việc về cho nhân viên làm lại.</summary>
  moModalTraLai(cv: CongViecDto): void {
    this.congViecTraLai.set(cv);
    this.lyDoTraLai = '';
  }

  /// <summary>Gửi yêu cầu trả làm lại kèm lý do và If-Match.</summary>
  xacNhanTraLai(): void {
    const cv = this.congViecTraLai();
    if (!cv || !this.lyDoTraLai.trim()) {
      this.thongBao.warning('Thiếu lý do', 'Vui lòng nhập nhận xét yêu cầu làm lại.');
      return;
    }
    this.dangXuLy.set(true);
    this.congViecService.traLamLai(cv.id, this.lyDoTraLai.trim(), cv.phienBan).subscribe({
      next: () => {
        this.dangXuLy.set(false);
        this.congViecTraLai.set(null);
        this.thongBao.success('Đã trả làm lại', `Công việc "${cv.tieuDe}" đã chuyển về Đang làm.`);
        this.taiDanhSach();
      },
      error: err => {
        this.dangXuLy.set(false);
        this.xuLyLoiPhienBan(err, 'Không thể trả công việc về làm lại.');
      }
    });
  }

  /// <summary>Mở chi tiết công việc và tải đầy đủ báo cáo/nhận xét từ API.</summary>
  xemChiTiet(cv: CongViecDto): void {
    this.congViecChiTiet.set(cv);
    this.congViecService.layChiTiet(cv.id).subscribe({
      next: ct => this.congViecChiTiet.set(ct),
      error: () => {}
    });
  }

  /// <summary>Xử lý lỗi xung đột phiên bản 412/428 và tự tải lại danh sách mới nhất.</summary>
  private xuLyLoiPhienBan(err: any, macDinh: string): void {
    if (err?.status === 412 || err?.status === 428) {
      this.thongBao.warning('Dữ liệu đã thay đổi', 'Công việc vừa được cập nhật ở nơi khác. Đang tải lại bản mới nhất.');
      this.taiDanhSach();
      return;
    }
    this.thongBao.error('Lỗi', err?.message || macDinh);
  }
}
