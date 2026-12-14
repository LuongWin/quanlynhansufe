import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { QuanLyThongBaoService, LoaiDoiTuongNhan, GuiThongBaoRequest, ThongBaoLichSuDto, ThongBaoCaNhanDto } from '../../core/services/quan-ly-thong-bao.service';
import { PhongBanService } from '../../core/services/phong-ban.service';
import { DuAnService } from '../../core/services/du-an.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { XacThucStore } from '../../store/xac-thuc.store';
import { ThongBaoService } from '../../core/services/thong-bao.service';

@Component({
  selector: 'app-quan-ly-thong-bao',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './quan-ly-thong-bao.component.html',
})
export class QuanLyThongBaoComponent implements OnInit {
  private fb = inject(FormBuilder);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
  private phongBanService = inject(PhongBanService);
  private duAnService = inject(DuAnService);
  private toastService = inject(ThongBaoService);

  private xacThuc = inject(XacThucStore);
  get coQuyenCongTy(): boolean {
    const vaiTro = (this.xacThuc.currentUser()?.vaiTro || '').toUpperCase().split(',');
    return vaiTro.includes('ADMIN') || vaiTro.includes('DIRECTOR');
  }
  get coQuyenPhongBan(): boolean {
    return this.coQuyenCongTy || (this.xacThuc.currentUser()?.vaiTro || '').toUpperCase().split(',').includes('MANAGER');
  }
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
  
  danhSachPhongBan: any[] = [];
  danhSachDuAn: any[] = [];
  
  lichSuGui: ThongBaoLichSuDto[] = [];
  
  dangGui = false;
  dangTaiLichSu = false;

  constructor() {
    this.form = this.fb.group({
      tieuDe: ['', Validators.required],
      noiDung: ['', Validators.required],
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
      this.form.patchValue({ doiTuongIds: [] }); // Reset selection when changing type
      if (value === LoaiDoiTuongNhan.PhongBan && this.danhSachPhongBan.length === 0) {
        this.layDanhSachPhongBan();
      } else if (value === LoaiDoiTuongNhan.DuAn && this.danhSachDuAn.length === 0) {
        this.layDanhSachDuAn();
      }
    });
  }

  layDanhSachPhongBan() {
    this.phongBanService.layDanhSachPhongBan(1, 100).subscribe({
      next: (res) => {
        this.danhSachPhongBan = res.danhSach;
        this.loiDanhMuc = '';
      },
      error: () => this.loiDanhMuc = 'Không tải được danh sách phòng ban. Hãy chọn lại để thử.'
    });
  }

  layDanhSachDuAn() {
    this.duAnService.layDanhSachDuAn().subscribe({
      next: (res) => {
        this.danhSachDuAn = res.filter(d => ['pm','projectmanager','teamlead'].includes((d.currentUserRole || '').toLowerCase()));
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
      error: (err) => {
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
    this.quanLyThongBaoService.guiThongBao(request).subscribe({
      next: () => {
        this.toastService.success('Thành công', 'Đã gửi thông báo thành công.');
        this.form.reset({ loaiDoiTuong: this.coQuyenCongTy ? LoaiDoiTuongNhan.ToanCongTy : LoaiDoiTuongNhan.DuAn, doiTuongIds: [] });
        this.dangGui = false;
        this.layLichSuGui(); // Refresh history
      },
      error: (err) => {
        this.toastService.error('Lỗi', err.error?.message || 'Không thể gửi thông báo.');
        this.dangGui = false;
      }
    });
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

  /// <summary>Đánh dấu tất cả tin cá nhân, không đổi hộp thư của tài khoản khác.</summary>
  DocTatCa(): void {
    this.quanLyThongBaoService.danhDauDaDocTatCa().subscribe({
      next: () => { this.TaiHopThu(); this.toastService.ThongBaoTrangThaiDaDoc(); },
      error: () => this.toastService.error('Lỗi', 'Chưa đánh dấu được hộp thư đã đọc.')
    });
  }
}
