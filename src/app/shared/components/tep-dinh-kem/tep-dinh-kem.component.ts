import { Component, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { TepTin, TepTinService, QuyenTepDinhKem } from '../../../core/services/tep-tin.service';

@Component({
  selector: 'app-tep-dinh-kem',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="border border-outline-variant rounded-md overflow-hidden bg-surface">
      <div class="px-3.5 py-2 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[16px] text-primary">attach_file</span>
          <h5 class="text-xs font-semibold text-on-surface">
            Tệp đính kèm
            <span *ngIf="danhSach.length" class="font-mono text-outline font-normal ml-1">({{ danhSach.length }})</span>
          </h5>
        </div>
        <label *ngIf="duocTaiLen" class="btn-secondary btn-sm cursor-pointer" [class.opacity-50]="dangXuLy">
          {{ dangXuLy ? 'Đang kiểm tra tệp…' : 'Tải tệp lên' }}
          <input type="file" class="hidden" [accept]="dichVu.dinhDangChoPhep" [disabled]="dangXuLy" (change)="chonTep($event)" />
        </label>
      </div>

      <div class="p-3.5 space-y-2">
        <p *ngIf="duocTaiLen" class="text-xs text-on-surface-variant">Ảnh tối đa 5 MB; PDF, TXT, CSV, DOCX, XLSX, PPTX tối đa 25 MB.</p>
        <p *ngIf="thongBaoLoi" role="alert" class="text-xs text-error">{{ thongBaoLoi }}</p>
        <p *ngIf="dangTaiDanhSach" class="text-xs text-on-surface-variant">Đang tải danh sách…</p>
        <p *ngIf="!dangTaiDanhSach && !danhSach.length" class="text-xs text-on-surface-variant">Chưa có tệp đính kèm.</p>

        <div *ngIf="!dangTaiDanhSach && danhSach.length > 0" class="divide-y divide-outline-variant/60">
          <div *ngFor="let tep of danhSach" class="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-8 h-8 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary shrink-0">
                <span class="material-symbols-outlined text-[17px]">{{ laAnh(tep) ? 'image' : 'description' }}</span>
              </span>
              <div class="min-w-0">
                <button type="button"
                        class="text-[13px] font-medium text-on-surface hover:text-primary text-left break-all cursor-pointer block"
                        (click)="coTheXemTrucTiep(tep) ? xemTrucTiep(tep) : taiXuong(tep)">
                  {{ tep.tenTep }}
                </button>
                <span class="font-mono text-[11px] text-outline">{{ tep.dungLuong / 1024 | number:'1.0-0' }} KB</span>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button *ngIf="coTheXemTrucTiep(tep)"
                      type="button"
                      class="btn-secondary btn-sm !py-1 text-xs"
                      [disabled]="dangXuLy"
                      (click)="xemTrucTiep(tep)">
                Xem
              </button>
              <button type="button"
                      class="btn-secondary btn-sm !py-1 text-xs"
                      [disabled]="dangXuLy"
                      (click)="taiXuong(tep)">
                Tải về
              </button>
              <button *ngIf="duocXoa"
                      type="button"
                      class="btn-icon hover:text-error hover:bg-error-container"
                      [disabled]="dangXuLy"
                      (click)="xoa(tep)"
                      [attr.aria-label]="'Xóa ' + tep.tenTep"
                      title="Xóa tệp">
                <span class="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Hộp thoại xem trực tiếp hình ảnh đính kèm -->
    <div *ngIf="anhDangXem" class="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div class="modal-overlay" (click)="dongXemAnh()"></div>
      <div class="bg-surface rounded-lg shadow-modal border border-outline-variant relative z-50 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-modal-in">
        <div class="px-4 py-2.5 border-b border-outline-variant flex items-center justify-between gap-3">
          <span class="text-sm font-semibold text-on-surface truncate">{{ anhDangXem.tenTep }}</span>
          <button type="button" class="btn-icon" (click)="dongXemAnh()" aria-label="Đóng">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div class="p-4 bg-background flex items-center justify-center overflow-auto flex-1">
          <img [src]="anhDangXem.duongDan" [alt]="anhDangXem.tenTep" class="max-w-full max-h-[75vh] rounded object-contain" />
        </div>
      </div>
    </div>`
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
  anhDangXem: { tenTep: string; duongDan: string } | null = null;
  private cacYeuCau = new Subscription();

  ngOnChanges(): void {
    this.dongXemAnh();
    this.cacYeuCau.unsubscribe();
    this.cacYeuCau = new Subscription();
    this.danhSach = [];
    this.thongBaoLoi = '';
    this.quyen = null;
    this.dangXuLy = false;
    this.taiQuyen();
    this.taiDanhSach();
  }

  /// <summary>Kiểm tra tệp có phải định dạng hình ảnh hay không.</summary>
  laAnh(tep: TepTin): boolean {
    return (tep.contentType || '').startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(tep.tenTep);
  }

  /// <summary>Kiểm tra tệp có hỗ trợ xem trực tiếp trên trình duyệt (ảnh hoặc PDF).</summary>
  coTheXemTrucTiep(tep: TepTin): boolean {
    return this.laAnh(tep) || (tep.contentType || '').includes('pdf') || /\.pdf$/i.test(tep.tenTep);
  }

  /// <summary>Mở xem trực tiếp hình ảnh trong lightbox hoặc mở PDF ở tab mới.</summary>
  xemTrucTiep(tep: TepTin): void {
    this.thongBaoLoi = '';
    this.cacYeuCau.add(this.dichVu.taiXuong(this.duongDanApi, tep).subscribe({
      next: noiDung => {
        const diaChi = URL.createObjectURL(noiDung);
        if (this.laAnh(tep)) {
          this.dongXemAnh();
          this.anhDangXem = { tenTep: tep.tenTep, duongDan: diaChi };
        } else {
          window.open(diaChi, '_blank', 'noopener,noreferrer');
          setTimeout(() => URL.revokeObjectURL(diaChi), 60000);
        }
      },
      error: () => this.thongBaoLoi = 'Không mở được tệp. Hãy kiểm tra quyền truy cập và thử lại.'
    }));
  }

  /// <summary>Đóng hộp thoại xem ảnh và giải phóng bộ nhớ Blob URL.</summary>
  dongXemAnh(): void {
    if (this.anhDangXem) {
      URL.revokeObjectURL(this.anhDangXem.duongDan);
      this.anhDangXem = null;
    }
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
    this.dongXemAnh();
    this.cacYeuCau.unsubscribe();
  }
}
