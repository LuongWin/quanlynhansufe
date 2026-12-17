import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { TinNhanChat } from '../../tro-chuyen/mo-hinh-tro-chuyen';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CongViecService } from '../../../core/services/cong-viec.service';
import { DuAnService } from '../../../core/services/du-an.service';
import { GiaiDoanService } from '../../../core/services/giai-doan.service';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { TepTinService } from '../../../core/services/tep-tin.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ChonTepDinhKemComponent } from '../../../shared/components/chon-tep-dinh-kem/chon-tep-dinh-kem.component';
import { TepDinhKemComponent } from '../../../shared/components/tep-dinh-kem/tep-dinh-kem.component';
import { QuillEditorComponent } from 'ngx-quill';
import { environment } from '../../../../environments/environment';
import { firstValueFrom, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DuAn } from '../../../models/du-an.model';
import { GiaiDoanDto } from '../../../models/giai-doan.model';
import {
  ChuanHoaMucUuTien,
  CongViecDto,
  DANH_SACH_TRANG_THAI_CONG_VIEC,
  NhanMucUuTien,
  NhanTrangThaiCongViec
} from '../../../models/cong-viec.model';

@Component({
  selector: 'app-cong-viec-ca-nhan',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, QuillEditorComponent, PageHeaderComponent, ChonTepDinhKemComponent, TepDinhKemComponent],
  templateUrl: './cong-viec-ca-nhan.component.html'
})
export class CongViecCaNhanComponent implements OnInit {
  readonly apiUrl = environment.apiUrl;
  private congViecService = inject(CongViecService);
  private duAnService = inject(DuAnService);
  private giaiDoanService = inject(GiaiDoanService);
  private tepTinService = inject(TepTinService);
  private thongBao = inject(ThongBaoService);
  private tuyen = inject(ActivatedRoute);
  private http = inject(HttpClient);
  tinNguon?: TinNhanChat;
  viecChoLienKet = '';
  daLienKetTin = false;
  dangLienKetTin = false;
  loiLienKetTin = '';

  readonly danhSachCongViec = signal<CongViecDto[]>([]);
  readonly dangTai = signal(true);
  readonly loi = signal('');
  readonly cheDoHienThi = signal<'danh-sach' | 'kanban'>('danh-sach');

  readonly danhSachDuAn = signal<DuAn[]>([]);
  readonly giaiDoanFormTao = signal<GiaiDoanDto[]>([]);

  // Bộ lọc
  readonly locLoai = signal<'tat-ca' | 'trong-du-an' | 'ngoai-du-an'>('tat-ca');
  readonly locTrangThai = signal('');
  readonly tuKhoa = signal('');

  // Pop-up 2 cột tự tạo công việc cá nhân
  readonly hienDrawerTaoViec = signal(false);
  readonly moRongPopupTaoViec = signal(false);
  readonly dangTaoViec = signal(false);
  readonly loaiTaoViec = signal<'ngoai-du-an' | 'trong-du-an'>('ngoai-du-an');
  tepDinhKemTao: File[] = [];
  private maYeuCauTao = '';
  formTaoViec = {
    duAnId: '',
    giaiDoanId: '',
    tieuDe: '',
    moTa: '',
    ngayBatDau: new Date().toISOString().substring(0, 10),
    ngayHanChot: new Date().toISOString().substring(0, 10),
    mucDoUuTien: 2
  };

  // Modal nộp báo cáo & xem chi tiết
  readonly congViecNopBaoCao = signal<CongViecDto | null>(null);
  noiDungBaoCao = '';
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

  /// <summary>Thống kê nhanh số lượng công việc cá nhân theo trạng thái.</summary>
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

  /// <summary>Danh sách công việc cá nhân sau khi lọc client.</summary>
  readonly danhSachHienThi = computed(() => {
    let ds = this.danhSachCongViec();
    const kw = this.tuKhoa().trim().toLowerCase();
    if (this.locLoai() === 'trong-du-an') ds = ds.filter(x => !!x.duAnId);
    if (this.locLoai() === 'ngoai-du-an') ds = ds.filter(x => !x.duAnId);
    if (this.locTrangThai()) ds = ds.filter(x => x.trangThaiViec === this.locTrangThai());
    if (kw) {
      ds = ds.filter(x =>
        (x.tieuDe || '').toLowerCase().includes(kw) ||
        (x.tenDuAn || '').toLowerCase().includes(kw) ||
        (x.tenGiaiDoan || '').toLowerCase().includes(kw)
      );
    }
    return ds;
  });

  /// <summary>Nạp danh sách dự án tham gia và công việc cá nhân khi mở màn hình.</summary>
  ngOnInit(): void {
    this.duAnService.layDanhSachDuAn().subscribe({ next: ds => this.danhSachDuAn.set(ds || []), error: () => {} });
    this.taiDanhSach();
    const tinId=this.tuyen.snapshot.queryParamMap.get('tuTinNhan');
    if(tinId)void this.MoTuTinNhanAsync(tinId);
  }

  /// Đọc lại tin nguồn bằng API phân quyền trước khi điền gợi ý vào form hiện tại.
  async MoTuTinNhanAsync(id:string){
    try{this.tinNguon=await firstValueFrom(this.http.get<TinNhanChat>(`${this.apiUrl}/chat/tin-nhan/${id}`));
      if(this.tinNguon.daThuHoi)throw new Error('Tin nguồn đã thu hồi.');
      this.moDrawerTaoViec();this.formTaoViec.tieuDe=this.tinNguon.noiDung.slice(0,200);
    }catch(loi:any){this.tinNguon=undefined;this.thongBao.warning('Tin nguồn',loi?.error?.message||loi?.message||'Không đọc được tin nhắn nguồn.');}
  }

  /// Liên kết lại việc đã tạo, không gọi API tạo việc thêm lần nữa khi liên kết lỗi.
  async LienKetTinAsync(id=this.viecChoLienKet){
    if(!this.tinNguon||!id||this.dangLienKetTin)return;
    this.viecChoLienKet=id;this.dangLienKetTin=true;this.loiLienKetTin='';
    try{await firstValueFrom(this.http.post(`${this.apiUrl}/chat/tin-nhan/${this.tinNguon.id}/nhiem-vu`,{congViecId:id}));this.daLienKetTin=true;}
    catch(loi:any){this.loiLienKetTin=loi?.error?.message||'Việc đã tạo, chưa liên kết được tin nhắn. Bấm thử liên kết lại.';}
    finally{this.dangLienKetTin=false;}
  }

  /// <summary>Gọi GET /api/cong-viec/ca-nhan.</summary>
  taiDanhSach(): void {
    this.dangTai.set(true);
    this.loi.set('');
    this.congViecService
      .layDanhSachCaNhan({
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
          this.loi.set(err?.message || 'Không tải được danh sách công việc cá nhân.');
          this.dangTai.set(false);
        }
      });
  }

  /// <summary>Lấy công việc theo cột Kanban.</summary>
  layCongViecCotKanban(maCot: string): CongViecDto[] {
    const ds = this.danhSachHienThi();
    if (maCot === 'HoanThanh') {
      return ds.filter(x => x.trangThaiViec === 'HoanThanh' || x.trangThaiViec === 'DaDong');
    }
    return ds.filter(x => x.trangThaiViec === maCot);
  }

  /// <summary>Kiểm tra công việc có được phép bấm Tự hoàn tất (chỉ áp dụng khi tuHoanTat === true và chưa đóng).</summary>
  coTheTuHoanTat(cv: CongViecDto): boolean {
    return cv.tuHoanTat === true && cv.trangThaiViec !== 'HoanThanh' && cv.trangThaiViec !== 'DaDong';
  }

  // ==================== DRAWER TỰ TẠO CÔNG VIỆC CÁ NHÂN ====================

  /// <summary>Mở Drawer tự tạo công việc mới.</summary>
  moDrawerTaoViec(): void {
    this.maYeuCauTao = '';
    this.tepDinhKemTao = [];
    this.moRongPopupTaoViec.set(false);
    this.loaiTaoViec.set('ngoai-du-an');
    this.giaiDoanFormTao.set([]);
    this.formTaoViec = {
      duAnId: '',
      giaiDoanId: '',
      tieuDe: '',
      moTa: '',
      ngayBatDau: new Date().toISOString().substring(0, 10),
      ngayHanChot: new Date().toISOString().substring(0, 10),
      mucDoUuTien: 2
    };
    this.hienDrawerTaoViec.set(true);
  }

  /// <summary>Chuyển giữa tự tạo việc cá nhân ngoài dự án hoặc gắn vào Dự án + Giai đoạn.</summary>
  chonLoaiTaoViec(loai: 'ngoai-du-an' | 'trong-du-an'): void {
    this.loaiTaoViec.set(loai);
    if (loai === 'ngoai-du-an') {
      this.formTaoViec.duAnId = '';
      this.formTaoViec.giaiDoanId = '';
      this.giaiDoanFormTao.set([]);
    }
  }

  /// <summary>Tải giai đoạn khi chọn dự án trong Drawer tự tạo việc.</summary>
  doiDuAnFormTao(duAnId: string): void {
    this.formTaoViec.giaiDoanId = '';
    this.giaiDoanFormTao.set([]);
    if (!duAnId) return;
    this.giaiDoanService.layDanhSach(duAnId).subscribe({
      next: ds => this.giaiDoanFormTao.set(ds),
      error: () => {}
    });
  }

  /// <summary>Gửi POST /api/cong-viec/ca-nhan kèm Idempotency-Key.</summary>
  xacNhanTaoViec(): void {
    if (!this.formTaoViec.tieuDe.trim()) {
      this.thongBao.warning('Thiếu tiêu đề', 'Vui lòng nhập tiêu đề công việc.');
      return;
    }
    if (this.loaiTaoViec() === 'trong-du-an' && !this.formTaoViec.duAnId) {
      this.thongBao.warning('Thiếu dự án', 'Vui lòng chọn dự án hoặc chuyển sang việc cá nhân ngoài dự án.');
      return;
    }

    this.dangTaoViec.set(true);
    if (!this.maYeuCauTao) this.maYeuCauTao = crypto.randomUUID();

    this.congViecService
      .tuTaoCongViec(
        {
          duAnId: this.loaiTaoViec() === 'trong-du-an' ? this.formTaoViec.duAnId : null,
          giaiDoanId: this.loaiTaoViec() === 'trong-du-an' ? (this.formTaoViec.giaiDoanId || null) : null,
          tieuDe: this.formTaoViec.tieuDe.trim(),
          moTa: this.formTaoViec.moTa.trim() || null,
          ngayBatDau: this.formTaoViec.ngayBatDau || null,
          ngayHanChot: this.formTaoViec.ngayHanChot || null,
          mucDoUuTien: Number(this.formTaoViec.mucDoUuTien)
        },
        this.maYeuCauTao
      )
      .subscribe({
        next: (cvMoi) => {
          if(this.tinNguon && cvMoi?.id)void this.LienKetTinAsync(cvMoi.id);
          if (this.tepDinhKemTao.length > 0 && cvMoi?.id) {
            let soLoi = 0;
            forkJoin(
              this.tepDinhKemTao.map(tep =>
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
              this.dangTaoViec.set(false);
              this.hienDrawerTaoViec.set(false);
              if (soLoi > 0) {
                this.thongBao.warning('Đã tạo công việc', `Tạo công việc thành công nhưng ${soLoi} tệp chưa tải lên được.`);
              } else {
                this.thongBao.success('Đã tạo công việc', 'Đã tạo công việc và tải tệp đính kèm thành công.');
              }
              this.taiDanhSach();
            });
            return;
          }
          this.dangTaoViec.set(false);
          this.hienDrawerTaoViec.set(false);
          this.thongBao.success('Đã tạo công việc', 'Công việc cá nhân mới đã được thêm vào danh sách.');
          this.taiDanhSach();
        },
        error: err => {
          this.dangTaoViec.set(false);
          this.thongBao.error('Lỗi', err?.message || 'Không thể tạo công việc cá nhân.');
        }
      });
  }

  // ==================== CẬP NHẬT TRẠNG THÁI / NỘP BÁO CÁO / TỰ HOÀN TẤT ====================

  /// <summary>Nhận việc chuyển trạng thái ChuaNhan -> DangLam.</summary>
  nhanViec(cv: CongViecDto): void {
    this.congViecService.capNhatTrangThai(cv.id, { trangThaiMoi: 'DangLam' }, cv.phienBan).subscribe({
      next: () => {
        this.thongBao.success('Đã nhận việc', `Công việc "${cv.tieuDe}" chuyển sang Đang làm.`);
        this.taiDanhSach();
      },
      error: err => this.xuLyLoiPhienBan(err, 'Không thể nhận việc.')
    });
  }

  /// <summary>Mở modal nộp báo cáo gửi quản lý duyệt.</summary>
  moModalNopBaoCao(cv: CongViecDto): void {
    this.congViecNopBaoCao.set(cv);
    this.noiDungBaoCao = cv.baoCaoKetQua || '';
  }

  /// <summary>Gửi PUT /api/cong-viec/{id}/trang-thai với trangThaiMoi = DanhGia và baoCaoKetQua.</summary>
  xacNhanNopBaoCao(): void {
    const cv = this.congViecNopBaoCao();
    if (!cv) return;
    this.dangXuLy.set(true);
    this.congViecService
      .capNhatTrangThai(cv.id, { trangThaiMoi: 'DanhGia', baoCaoKetQua: this.noiDungBaoCao.trim() }, cv.phienBan)
      .subscribe({
        next: () => {
          this.dangXuLy.set(false);
          this.congViecNopBaoCao.set(null);
          this.thongBao.success('Đã nộp báo cáo', 'Công việc đã được gửi duyệt thành công.');
          this.taiDanhSach();
        },
        error: err => {
          this.dangXuLy.set(false);
          this.xuLyLoiPhienBan(err, 'Không thể nộp báo cáo.');
        }
      });
  }

  /// <summary>Gọi POST /api/cong-viec/{id}/tu-hoan-tat cho việc cá nhân ngoài dự án (tuHoanTat === true).</summary>
  tuHoanTat(cv: CongViecDto): void {
    if (!this.coTheTuHoanTat(cv)) return;
    if (!confirm(`Đánh dấu hoàn tất công việc cá nhân "${cv.tieuDe}"?`)) return;

    this.congViecService.tuHoanTat(cv.id, cv.phienBan).subscribe({
      next: () => {
        this.thongBao.success('Đã hoàn tất', `Công việc "${cv.tieuDe}" đã được hoàn tất.`);
        this.taiDanhSach();
      },
      error: err => this.xuLyLoiPhienBan(err, 'Không thể tự hoàn tất công việc.')
    });
  }

  /// <summary>Mở modal xem chi tiết công việc cá nhân.</summary>
  xemChiTiet(cv: CongViecDto): void {
    this.congViecChiTiet.set(cv);
    this.congViecService.layChiTiet(cv.id).subscribe({
      next: ct => this.congViecChiTiet.set(ct),
      error: () => {}
    });
  }

  /// <summary>Xử lý lỗi xung đột phiên bản 412/428 và nạp lại dữ liệu mới nhất.</summary>
  private xuLyLoiPhienBan(err: any, macDinh: string): void {
    if (err?.status === 412 || err?.status === 428) {
      this.thongBao.warning('Dữ liệu đã thay đổi', 'Phiên bản công việc đã cũ. Đang tải lại dữ liệu mới nhất.');
      this.taiDanhSach();
      return;
    }
    this.thongBao.error('Lỗi', err?.message || macDinh);
  }
}
