import { Component, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { TepTin, TepTinService, QuyenTepDinhKem } from '../../../core/services/tep-tin.service';

@Component({
  selector: 'app-tep-dinh-kem',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="border border-outline-variant rounded-md overflow-hidden">
      <div class="px-3.5 py-2 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
        <h5 class="text-xs font-semibold text-on-surface">Tệp đính kèm</h5>
        <label *ngIf="duocTaiLen" class="btn-secondary btn-sm cursor-pointer" [class.opacity-50]="dangXuLy">
          {{ dangXuLy ? 'Đang kiểm tra tệp…' : 'Tải tệp lên' }}
          <input type="file" class="hidden" [accept]="dichVu.dinhDangChoPhep" [disabled]="dangXuLy" (change)="chonTep($event)" />
        </label>
      </div>
      <div class="p-3.5 space-y-2">
        <p class="text-xs text-on-surface-variant">Ảnh tối đa 5 MB; PDF, TXT, CSV, DOCX, XLSX, PPTX tối đa 25 MB.</p>
        <p *ngIf="thongBaoLoi" role="alert" class="text-xs text-error">{{ thongBaoLoi }}</p>
        <p *ngIf="dangTaiDanhSach" class="text-xs text-on-surface-variant">Đang tải danh sách…</p>
        <p *ngIf="!dangTaiDanhSach && !danhSach.length" class="text-xs text-on-surface-variant">Chưa có tệp đính kèm.</p>
        <div *ngFor="let tep of danhSach" class="flex items-center justify-between gap-2 py-1">
          <button type="button" class="text-sm text-primary text-left break-all hover:underline" (click)="taiXuong(tep)">{{ tep.tenTep }}</button>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-xs text-on-surface-variant">{{ tep.dungLuong / 1024 | number:'1.0-0' }} KB</span>
            <button *ngIf="duocXoa" type="button" class="text-xs text-error" [disabled]="dangXuLy" (click)="xoa(tep)" [attr.aria-label]="'Xóa ' + tep.tenTep">Xóa</button>
          </div>
        </div>
      </div>
    </section>`
})
export class TepDinhKemComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) duongDanApi = '';
  @Input() coQuyenSua = false;
  @Input() duongDanQuyen = '';
  private quyen: QuyenTepDinhKem | null = null;
  get duocTaiLen(): boolean { return this.duongDanQuyen ? !!this.quyen?.coQuyenTaiLen : this.coQuyenSua; }
  get duocXoa(): boolean { return this.duongDanQuyen ? !!this.quyen?.coQuyenXoa : this.coQuyenSua; }
  readonly dichVu = inject(TepTinService);
  danhSach: TepTin[] = [];
  thongBaoLoi = '';
  dangXuLy = false;
  dangTaiDanhSach = false;
  private cacYeuCau = new Subscription();

  ngOnChanges(): void {
    this.cacYeuCau.unsubscribe();
    this.cacYeuCau = new Subscription();
    this.danhSach = [];
    this.thongBaoLoi = '';
    this.quyen = null;
    this.dangXuLy = false;
    this.taiQuyen();
    this.taiDanhSach();
  }

  private taiQuyen(): void {
    if (!this.duongDanQuyen) return;
    const diaChi = this.duongDanQuyen;
    this.cacYeuCau.add(this.dichVu.layQuyen(diaChi).subscribe({
      next: quyen => { if (diaChi === this.duongDanQuyen) this.quyen = quyen; },
      error: loi => {
        if (diaChi !== this.duongDanQuyen) return;
        this.quyen = null;
        this.thongBaoLoi = loi.error?.message || 'Không xác định được quyền thao tác tệp.';
      }
    }));
  }

  private taiDanhSach(): void {
    if (!this.duongDanApi) return;
    const diaChi = this.duongDanApi;
    this.dangTaiDanhSach = true;
    this.cacYeuCau.add(this.dichVu.layDanhSach(diaChi).subscribe({
      next: tep => {
        if (diaChi !== this.duongDanApi) return;
        this.danhSach = tep;
        this.dangTaiDanhSach = false;
      },
      error: loi => {
        if (diaChi !== this.duongDanApi) return;
        this.dangTaiDanhSach = false;
        this.thongBaoLoi = loi.error?.message || 'Không tải được danh sách tệp.';
      }
    }));
  }

  chonTep(suKien: Event): void {
    const oChon = suKien.target as HTMLInputElement;
    const tep = oChon.files?.[0];
    oChon.value = '';
    if (!tep || !this.duocTaiLen || this.dangXuLy) return;
    this.thongBaoLoi = this.dichVu.kiemTra(tep) || '';
    if (this.thongBaoLoi) return;
    this.dangXuLy = true;
    this.cacYeuCau.add(this.dichVu.taiLen(this.duongDanApi, tep).subscribe({
      next: () => { this.dangXuLy = false; this.taiDanhSach(); },
      error: loi => { this.dangXuLy = false; this.thongBaoLoi = loi.error?.message || 'Tải tệp thất bại.'; this.taiQuyen(); }
    }));
  }

  taiXuong(tep: TepTin): void {
    this.thongBaoLoi = '';
    this.cacYeuCau.add(this.dichVu.taiXuong(this.duongDanApi, tep).subscribe({
      next: noiDung => {
        const diaChi = URL.createObjectURL(noiDung);
        const lienKet = document.createElement('a');
        lienKet.href = diaChi;
        lienKet.download = tep.tenTep;
        lienKet.click();
        setTimeout(() => URL.revokeObjectURL(diaChi), 1000);
      },
      error: () => this.thongBaoLoi = 'Không tải được tệp. Hãy kiểm tra quyền truy cập và thử lại.'
    }));
  }

  xoa(tep: TepTin): void {
    if (!this.duocXoa || this.dangXuLy) return;
    this.dangXuLy = true;
    this.thongBaoLoi = '';
    this.cacYeuCau.add(this.dichVu.xoa(this.duongDanApi, tep).subscribe({
      next: () => { this.dangXuLy = false; this.taiDanhSach(); },
      error: loi => { this.dangXuLy = false; this.thongBaoLoi = loi.error?.message || 'Không xóa được tệp.'; this.taiQuyen(); }
    }));
  }

  ngOnDestroy(): void {
    this.cacYeuCau.unsubscribe();
  }
}
