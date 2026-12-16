import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ThongBaoChungDto } from './thong-bao-chung.dto';
import { QuanLyThongBaoService, LoaiDoiTuongNhan, GuiThongBaoRequest } from '../../../core/services/quan-ly-thong-bao.service';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { TepDinhKemComponent } from '../tep-dinh-kem/tep-dinh-kem.component';
import { environment } from '../../../../environments/environment';
import { QuillEditorComponent } from 'ngx-quill';
import { KiemTraNoiDungRichText, LayVanBanThuan } from '../../../core/pipes/van-ban-thuan.pipe';

@Component({
  selector: 'app-bang-thong-bao',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, QuillEditorComponent, TepDinhKemComponent],
  templateUrl: './bang-thong-bao.component.html',
  styleUrl: './bang-thong-bao.component.css'
})
export class BangThongBaoComponent {
  readonly apiUrl = environment.apiUrl;
  thongBaoXemTep: ThongBaoChungDto | null = null;
  private fb = inject(FormBuilder);
  private quanLyThongBaoService = inject(QuanLyThongBaoService);
  private toastService = inject(ThongBaoService);

  @Input() isShortcutMode: boolean = false;
  @Input() loaiDoiTuong: LoaiDoiTuongNhan | 'DuAn' | 'PhongBan' | 'ToanCongTy' = LoaiDoiTuongNhan.ToanCongTy;
  @Input() doiTuongIds: string[] = [];

  @Input() danhSachThongBao: ThongBaoChungDto[] = [];
  @Input() coQuyenGui: boolean = false;
  @Input() isLoading: boolean = false;
  @Input() isSubmitting: boolean = false;

  @Output() onGuiThongBaoThanhCong = new EventEmitter<void>();
  @Output() onGuiThongBao = new EventEmitter<{tieuDe: string, noiDung: string}>();

  tuKhoa: string = '';
  isModalTaoThongBaoOpen: boolean = false;

  thongBaoForm = this.fb.group({
    tieuDe: ['', Validators.required],
    noiDung: ['', KiemTraNoiDungRichText]
  });

  get danhSachHienThi(): ThongBaoChungDto[] {
    if (!this.tuKhoa || !this.tuKhoa.trim()) {
      return this.danhSachThongBao;
    }
    const keyword = this.tuKhoa.toLowerCase().trim();
    return this.danhSachThongBao.filter(tb =>
      (tb.tieuDe && tb.tieuDe.toLowerCase().includes(keyword)) ||
      (tb.noiDung && LayVanBanThuan(tb.noiDung).toLowerCase().includes(keyword)) ||
      (tb.tenNguoiGui && tb.tenNguoiGui.toLowerCase().includes(keyword))
    );
  }

  openModalTaoThongBao() {
    this.thongBaoForm.reset();
    this.isModalTaoThongBaoOpen = true;
  }

  closeModalTaoThongBao() {
    this.isModalTaoThongBaoOpen = false;
  }

  taiLai() {
    this.onGuiThongBaoThanhCong.emit();
  }

  guiThongBao() {
    if (this.thongBaoForm.invalid) {
      this.thongBaoForm.markAllAsTouched();
      return;
    }

    if (this.isShortcutMode) {
      this.guiQuaCentralHub();
    } else {
      this.onGuiThongBao.emit({
        tieuDe: this.thongBaoForm.value.tieuDe!,
        noiDung: this.thongBaoForm.value.noiDung!
      });
      this.closeModalTaoThongBao();
    }
  }

  private guiQuaCentralHub() {
    let targetEnum: LoaiDoiTuongNhan = LoaiDoiTuongNhan.ToanCongTy;
    
    if (typeof this.loaiDoiTuong === 'string') {
      if (this.loaiDoiTuong === 'DuAn') targetEnum = LoaiDoiTuongNhan.DuAn;
      else if (this.loaiDoiTuong === 'PhongBan') targetEnum = LoaiDoiTuongNhan.PhongBan;
      else targetEnum = LoaiDoiTuongNhan.ToanCongTy;
    } else {
      targetEnum = this.loaiDoiTuong;
    }

    const request: GuiThongBaoRequest = {
      tieuDe: this.thongBaoForm.value.tieuDe!,
      noiDung: this.thongBaoForm.value.noiDung!,
      loaiDoiTuong: targetEnum,
      doiTuongIds: this.doiTuongIds
    };

    this.isSubmitting = true;
    this.quanLyThongBaoService.guiThongBao(request).subscribe({
      next: () => {
        this.toastService.success('Thành công', 'Đã gửi thông báo thành công.');
        this.resetForm();
        this.isSubmitting = false;
        this.closeModalTaoThongBao();
        this.onGuiThongBaoThanhCong.emit();
        this.onGuiThongBao.emit({
          tieuDe: request.tieuDe,
          noiDung: request.noiDung
        });
      },
      error: (err) => {
        console.error(err);
        this.toastService.error('Lỗi', err.error?.message || 'Không thể gửi thông báo.');
        this.isSubmitting = false;
      }
    });
  }

  resetForm() {
    this.thongBaoForm.reset();
  }
}
