import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { QuanLyThongBaoService, LoaiDoiTuongNhan, GuiThongBaoRequest, ThongBaoLichSuDto, ThongBaoCaNhanDto } from '../../core/services/quan-ly-thong-bao.service';
import { DanhMucPhongBan, PhongBanService } from '../../core/services/phong-ban.service';
import { DuAnService } from '../../core/services/du-an.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { XacThucStore } from '../../store/xac-thuc.store';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { TepTinService } from '../../core/services/tep-tin.service';
import { TepDinhKemComponent } from '../../shared/components/tep-dinh-kem/tep-dinh-kem.component';
import { ChonTepDinhKemComponent } from '../../shared/components/chon-tep-dinh-kem/chon-tep-dinh-kem.component';
import { environment } from '../../../environments/environment';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { QuillEditorComponent } from 'ngx-quill';
import { KiemTraNoiDungRichText, VanBanThuanPipe } from '../../core/pipes/van-ban-thuan.pipe';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-quan-ly-thong-bao',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, QuillEditorComponent, PageHeaderComponent, TepDinhKemComponent, ChonTepDinhKemComponent, VanBanThuanPipe],
  templateUrl: './quan-ly-thong-bao.component.html',
})
export class QuanLyThongBaoComponent implements OnInit {
  readonly apiUrl = environment.apiUrl;

  moTinDaGui(tin: ThongBaoLichSuDto): void {
    this.thongBaoDangXem = { id: tin.id, thongBaoId: tin.id, tieuDe: tin.tieuDe, noiDung: tin.noiDung,
      ngayTao: tin.thoiGianGui, daDoc: true, tenNguoiGui: 'Bạn' };
    this.moRongModalThongBao = false;
  }
  private fb = inject(FormBuilder);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
  private phongBanService = inject(PhongBanService);
  private duAnService = inject(DuAnService);
  private toastService = inject(ThongBaoService);
  private tepTinService = inject(TepTinService);

  private xacThuc = inject(XacThucStore);
  private phanQuyen = inject(PhanQuyenStore);
  get coQuyenCongTy(): boolean {
    const vaiTro = (this.xacThuc.currentUser()?.vaiTro || '').toUpperCase().split(',');
    return vaiTro.includes('ADMIN') || vaiTro.includes('DIRECTOR');
  }
  get coQuyenPhongBan(): boolean {
    return this.coQuyenCongTy || (this.xacThuc.currentUser()?.vaiTro || '').toUpperCase().split(',').includes('MANAGER');
  }

  tabDangChon: 'hop-thu' | 'phat-tin' = 'hop-thu';
  tuKhoaDoiTuong = '';
  thongBaoDangXem: ThongBaoCaNhanDto | null = null;
  moRongModalThongBao = false;

  hopThu: ThongBaoCaNhanDto[] = [];
  trangHopThu = 1;
  tongTrangHopThu = 0;
  tongTin = 0;
  dangTaiHopThu = false;
  loiHopThu = '';
  loiLichSu = '';
  loiDanhMuc = '';

  form: FormGroup;
  loaiDoiTuong = LoaiDoiTuongNhan;

  danhSachPhongBan: DanhMucPhongBan[] = [];
  danhSachDuAn: any[] = [];

  lichSuGui: ThongBaoLichSuDto[] = [];

  dangGui = false;
  dangTaiTep = false;
  dangTaiLichSu = false;
  tepDinhKem: File[] = [];

  constructor() {
    this.form = this.fb.group({
      tieuDe: ['', Validators.required],
      noiDung: ['', KiemTraNoiDungRichText],
      loaiDoiTuong: [this.coQuyenCongTy ? LoaiDoiTuongNhan.ToanCongTy : LoaiDoiTuongNhan.DuAn, Validators.required],
      doiTuongIds: [[]]
    });
    this.toastService.thongBaoMoi$.pipe(takeUntilDestroyed()).subscribe(() => this.TaiHopThu());
  }

  ngOnInit(): void {
    this.TaiHopThu();
    if (!this.coQuyenCongTy) this.layDanhSachDuAn();
    this.layLichSuGui();

    // Subscribe to changes in loaiDoiTuong to fetch necessary data
    this.form.get('loaiDoiTuong')?.valueChanges.subscribe(value => {
      this.loiDanhMuc = '';
      this.tuKhoaDoiTuong = '';
      this.form.patchValue({ doiTuongIds: [] }); // Reset selection when changing type
      if (value === LoaiDoiTuongNhan.PhongBan && this.danhSachPhongBan.length === 0) {
        this.layDanhSachPhongBan();
      } else if (value === LoaiDoiTuongNhan.DuAn && this.danhSachDuAn.length === 0) {
        this.layDanhSachDuAn();
      }
    });
  }

  /// <summary>Chuyển giữa tab Hộp thư cá nhân và tab Phát thông báo.</summary>
  chonTab(tab: 'hop-thu' | 'phat-tin'): void {
    this.tabDangChon = tab;
    if (tab === 'phat-tin') {
      const loai = this.form.get('loaiDoiTuong')?.value;
      if (loai === LoaiDoiTuongNhan.PhongBan && this.danhSachPhongBan.length === 0) {
        this.layDanhSachPhongBan();
      } else if (loai === LoaiDoiTuongNhan.DuAn && this.danhSachDuAn.length === 0) {
        this.layDanhSachDuAn();
      }
    }
  }

  /// <summary>Lọc danh sách phòng ban theo từ khóa tìm nhanh.</summary>
  get danhSachPhongBanLoc(): DanhMucPhongBan[] {
    const kw = this.tuKhoaDoiTuong.trim().toLowerCase();
    if (!kw) return this.danhSachPhongBan;
    return this.danhSachPhongBan.filter(pb => (pb.tenPhongBan || '').toLowerCase().includes(kw));
  }

  /// <summary>Lọc danh sách dự án theo từ khóa tìm nhanh.</summary>
  get danhSachDuAnLoc(): any[] {
    const kw = this.tuKhoaDoiTuong.trim().toLowerCase();
    if (!kw) return this.danhSachDuAn;
    return this.danhSachDuAn.filter(da => (da.tenDuAn || '').toLowerCase().includes(kw));
  }

  /// <summary>Kiểm tra một phòng ban hoặc dự án có đang được chọn nhận tin hay không.</summary>
  laDoiTuongDuocChon(id: string): boolean {
    const ids: string[] = this.form.get('doiTuongIds')?.value || [];
    return ids.includes(id);
  }

  /// <summary>Bật/tắt chọn một phòng ban hoặc dự án nhận thông báo.</summary>
  chuyenChonDoiTuong(id: string): void {
    const ids: string[] = [...(this.form.get('doiTuongIds')?.value || [])];
    const idx = ids.indexOf(id);
    if (idx >= 0) {
      ids.splice(idx, 1);
    } else {
      ids.push(id);
    }
    this.form.patchValue({ doiTuongIds: ids });
  }

  /// <summary>Chọn toàn bộ đối tượng đang hiển thị theo bộ lọc hiện tại.</summary>
  chonTatCaDoiTuong(danhSach: Array<{ id: string }>): void {
    this.form.patchValue({ doiTuongIds: danhSach.map(x => x.id) });
  }

  /// <summary>Bỏ chọn toàn bộ đối tượng nhận.</summary>
  boChonTatCaDoiTuong(): void {
    this.form.patchValue({ doiTuongIds: [] });
  }

  /// <summary>Đếm số đối tượng đã chọn hiện tại.</summary>
  get soDoiTuongDaChon(): number {
    return (this.form.get('doiTuongIds')?.value || []).length;
  }

  layDanhSachPhongBan() {
    const taiDanhMuc$ = this.coQuyenCongTy
      ? forkJoin({ ds: this.phongBanService.layDanhMuc(), daTaiQuyen: of(true) })
      : forkJoin({ ds: this.phongBanService.layDanhMuc(), daTaiQuyen: this.phanQuyen.tai() });

    taiDanhMuc$.subscribe({
      next: ({ ds }) => {
        if (this.coQuyenCongTy) {
          this.danhSachPhongBan = ds;
        } else {
          const phamVi = this.phanQuyen.phamViNhanSu();
          if (phamVi?.toanBo) {
            this.danhSachPhongBan = ds;
          } else if (phamVi && phamVi.phongBanIds.length > 0) {
            const tapHop = new Set(phamVi.phongBanIds.map(id => id.toLowerCase()));
            this.danhSachPhongBan = ds.filter(pb => tapHop.has((pb.id || '').toLowerCase()));
          } else {
            const phongBanId = (this.xacThuc.currentUser()?.phongBanId || '').toLowerCase();
            this.danhSachPhongBan = phongBanId
              ? ds.filter(pb => (pb.id || '').toLowerCase() === phongBanId)
              : [];
          }
        }
        this.loiDanhMuc = '';
      },
      error: () => this.loiDanhMuc = 'Không tải được danh sách phòng ban. Hãy chọn lại để thử.'
    });
  }

  layDanhSachDuAn() {
    this.duAnService.layDanhSachDuAn().subscribe({
      next: (res) => {
        this.danhSachDuAn = res.filter(d => ['pm', 'projectmanager', 'teamlead'].includes((d.currentUserRole || '').toLowerCase()));
        this.loiDanhMuc = '';
      },
      error: () => this.loiDanhMuc = 'Không tải được danh sách dự án. Hãy chọn lại để thử.'
    });
  }

  layLichSuGui() {
    this.dangTaiLichSu = true;
    this.loiLichSu = '';
    this.quanLyThongBaoService.layLichSuGui(1, 10).subscribe({
      next: (res) => {
        this.lichSuGui = res.danhSach;
        this.dangTaiLichSu = false;
      },
      error: () => {
        this.loiLichSu = 'Không tải được lịch sử gửi.';
        this.dangTaiLichSu = false;
      }
    });
  }

  guiThongBao() {
    if (this.form.invalid || this.dangGui) return;

    const request: GuiThongBaoRequest = this.form.value;

    // Validation
    if (request.loaiDoiTuong !== LoaiDoiTuongNhan.ToanCongTy && (!request.doiTuongIds || request.doiTuongIds.length === 0)) {
      this.toastService.error('Lỗi', 'Vui lòng chọn ít nhất một đối tượng nhận.');
      return;
    }

    this.dangGui = true;
    this.dangTaiTep = false;
    const danhSachTep = [...this.tepDinhKem];

    this.quanLyThongBaoService.guiThongBao(request).subscribe({
      next: (ketQua) => {
        if (danhSachTep.length > 0 && ketQua?.id) {
          this.dangTaiTep = true;
          const duongDanTep = `${this.apiUrl}/thong-bao/${ketQua.id}/tep-dinh-kem`;
          let soLoi = 0;

          forkJoin(
            danhSachTep.map(tep =>
              this.tepTinService.taiLen(duongDanTep, tep).pipe(
                catchError(() => {
                  soLoi++;
                  return of(null);
                })
              )
            )
          ).subscribe(() => {
            if (soLoi > 0) {
              this.toastService.warning(
                'Đã gửi thông báo',
                `Thông báo đã được gửi nhưng ${soLoi}/${danhSachTep.length} tệp đính kèm chưa tải lên được. Bạn có thể mở lại trong Lịch sử phát tin để tải bổ sung.`
              );
            } else {
              this.toastService.success(
                'Thành công',
                `Đã gửi thông báo kèm ${danhSachTep.length} tệp đính kèm thành công.`
              );
            }
            this.hoanTatSauKhiGui();
          });
          return;
        }

        this.toastService.success('Thành công', 'Đã gửi thông báo thành công.');
        this.hoanTatSauKhiGui();
      },
      error: (err) => {
        this.toastService.error('Lỗi', err.error?.message || 'Không thể gửi thông báo.');
        this.dangGui = false;
        this.dangTaiTep = false;
      }
    });
  }

  /// <summary>Đặt lại biểu mẫu soạn thông báo, xóa danh sách tệp tạm và làm mới lịch sử phát tin mà không tự mở popup.</summary>
  private hoanTatSauKhiGui(): void {
    this.form.reset({
      loaiDoiTuong: this.coQuyenCongTy ? LoaiDoiTuongNhan.ToanCongTy : LoaiDoiTuongNhan.DuAn,
      doiTuongIds: []
    });
    this.tuKhoaDoiTuong = '';
    this.tepDinhKem = [];
    this.dangGui = false;
    this.dangTaiTep = false;
    this.layLichSuGui();
  }

  /// <summary>Tải hộp thư cá nhân và phân trang; giữ lỗi hiển thị để người dùng thử lại.</summary>
  TaiHopThu(trang: number = this.trangHopThu): void {
    this.dangTaiHopThu = true; this.loiHopThu = ''; this.trangHopThu = trang;
    this.quanLyThongBaoService.layDanhSachCuaToi(trang, 10).subscribe({
      next: ketQua => {
        this.hopThu = ketQua.danhSach; this.tongTin = ketQua.tongSoDong;
        this.tongTrangHopThu = ketQua.tongSoTrang; this.dangTaiHopThu = false;
      },
      error: () => { this.loiHopThu = 'Không tải được hộp thư. Hãy thử lại.'; this.dangTaiHopThu = false; }
    });
  }

  /// <summary>Chỉ đổi trạng thái đã đọc khi backend xác nhận, đồng bộ chuông thông báo.</summary>
  DocTin(tin: ThongBaoCaNhanDto): void {
    if (tin.daDoc) return;
    this.quanLyThongBaoService.danhDauDaDoc(tin.id).subscribe({
      next: () => { this.TaiHopThu(); this.toastService.ThongBaoTrangThaiDaDoc(); },
      error: () => this.toastService.error('Lỗi', 'Chưa đánh dấu được thông báo đã đọc.')
    });
  }

  /// <summary>Mở hộp thoại đọc đầy đủ thông báo từ hộp thư và đánh dấu đã đọc nếu cần.</summary>
  MoChiTietTin(tin: ThongBaoCaNhanDto): void {
    this.moRongModalThongBao = false;
    this.thongBaoDangXem = tin;
    if (!tin.daDoc) {
      this.DocTin(tin);
    }
  }

  /// <summary>Đóng hộp thoại chi tiết thông báo.</summary>
  DongChiTietTin(): void {
    this.thongBaoDangXem = null;
    this.moRongModalThongBao = false;
  }

  /// <summary>Đánh dấu tất cả tin cá nhân, không đổi hộp thư của tài khoản khác.</summary>
  DocTatCa(): void {
    this.quanLyThongBaoService.danhDauDaDocTatCa().subscribe({
      next: () => { this.TaiHopThu(); this.toastService.ThongBaoTrangThaiDaDoc(); },
      error: () => this.toastService.error('Lỗi', 'Chưa đánh dấu được hộp thư đã đọc.')
    });
  }
}
