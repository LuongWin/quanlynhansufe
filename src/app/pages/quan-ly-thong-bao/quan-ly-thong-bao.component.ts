import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { QuanLyThongBaoService, LoaiDoiTuongNhan, GuiThongBaoRequest, ThongBaoLichSuDto } from '../../core/services/quan-ly-thong-bao.service';
import { PhongBanService } from '../../core/services/phong-ban.service';
import { DuAnService } from '../../core/services/du-an.service';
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
      loaiDoiTuong: [LoaiDoiTuongNhan.ToanCongTy, Validators.required],
      doiTuongIds: [[]]
    });
  }

  ngOnInit(): void {
    this.layLichSuGui();
    
    // Subscribe to changes in loaiDoiTuong to fetch necessary data
    this.form.get('loaiDoiTuong')?.valueChanges.subscribe(value => {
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
      }
    });
  }

  layDanhSachDuAn() {
    this.duAnService.layDanhSachDuAn().subscribe({
      next: (res) => {
        this.danhSachDuAn = res;
      }
    });
  }

  layLichSuGui() {
    this.dangTaiLichSu = true;
    this.quanLyThongBaoService.layLichSuGui(1, 10).subscribe({
      next: (res) => {
        this.lichSuGui = res.danhSach;
        this.dangTaiLichSu = false;
      },
      error: (err) => {
        this.dangTaiLichSu = false;
      }
    });
  }

  guiThongBao() {
    if (this.form.invalid) return;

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
        this.form.reset({ loaiDoiTuong: LoaiDoiTuongNhan.ToanCongTy, doiTuongIds: [] });
        this.dangGui = false;
        this.layLichSuGui(); // Refresh history
      },
      error: (err) => {
        this.toastService.error('Lỗi', err.error?.message || 'Không thể gửi thông báo.');
        this.dangGui = false;
      }
    });
  }
}
