import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TepTinService } from '../../../core/services/tep-tin.service';

@Component({
  selector: 'app-chon-tep-dinh-kem',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="border border-outline-variant rounded-md bg-surface overflow-hidden">
      <div class="px-4 py-2.5 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[17px] text-primary">attach_file</span>
          <h4 class="text-xs font-semibold uppercase tracking-wider text-on-surface">Tài liệu đính kèm</h4>
        </div>
        @if (danhSachTep.length > 0) {
          <span class="font-mono text-xs text-primary font-medium tabular-nums">{{ danhSachTep.length }} tệp</span>
        }
      </div>

      <div class="p-4 space-y-3">
        <!-- Vùng kéo thả hoặc nhấp chọn tệp -->
        <label class="block rounded-lg border-2 border-dashed px-4 py-7 text-center transition-colors cursor-pointer"
               [ngClass]="dangKeoQua()
                 ? 'border-primary bg-[#ECFDF5]'
                 : 'border-outline-variant bg-surface-container-low/40 hover:border-primary/60 hover:bg-[#ECFDF5]/40'"
               (dragover)="khiKeoQua($event)"
               (dragleave)="khiRoiVung($event)"
               (drop)="khiThaTep($event)">
          <input type="file"
                 multiple
                 class="hidden"
                 [accept]="tepTinService.dinhDangChoPhep"
                 [disabled]="voHieuHoa"
                 (change)="khiChonTuHopThoai($event)" />
          <div class="w-11 h-11 rounded-full bg-[#ECFDF5] text-primary border border-[#A7F3D0] flex items-center justify-center mx-auto mb-2.5">
            <span class="material-symbols-outlined text-[22px]">cloud_upload</span>
          </div>
          <p class="text-sm font-medium text-on-surface">Kéo thả tệp tin vào đây hoặc nhấp chọn</p>
          <p class="text-xs text-on-surface-variant mt-1">
            Ảnh (.jpg, .png, .webp) tối đa 5 MB · Tài liệu (.pdf, .docx, .xlsx, .pptx, .txt, .csv) tối đa 25 MB
          </p>
        </label>

        @if (loiTep()) {
          <p role="alert" class="px-3 py-2 rounded-md bg-error-container border border-error/25 text-xs text-on-error-container">
            {{ loiTep() }}
          </p>
        }

        <!-- Danh sách tệp đã chọn chờ tải lên -->
        @if (danhSachTep.length > 0) {
          <ul class="divide-y divide-outline-variant/70 border border-outline-variant rounded-md overflow-hidden">
            @for (tep of danhSachTep; track $index) {
              <li class="px-3 py-2 bg-surface flex items-center justify-between gap-2.5">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-8 h-8 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary shrink-0">
                    <span class="material-symbols-outlined text-[18px]">
                      {{ laTepAnh(tep) ? 'image' : 'description' }}
                    </span>
                  </span>
                  <div class="min-w-0">
                    <p class="text-[13px] font-medium text-on-surface truncate">{{ tep.name }}</p>
                    <p class="font-mono text-[11px] text-outline tabular-nums">{{ dinhDangDungLuong(tep.size) }}</p>
                  </div>
                </div>
                <button type="button"
                        (click)="xoaTep($index)"
                        [disabled]="voHieuHoa"
                        title="Gỡ tệp"
                        class="btn-icon hover:text-error hover:bg-error-container shrink-0">
                  <span class="material-symbols-outlined text-[17px]">close</span>
                </button>
              </li>
            }
          </ul>
        }
      </div>
    </section>
  `
})
export class ChonTepDinhKemComponent {
  readonly tepTinService = inject(TepTinService);

  @Input() danhSachTep: File[] = [];
  @Input() voHieuHoa = false;
  @Output() danhSachTepChange = new EventEmitter<File[]>();

  readonly dangKeoQua = signal(false);
  readonly loiTep = signal('');

  /// <summary>Xử lý sự kiện kéo tệp đi qua vùng thả.</summary>
  khiKeoQua(suKien: DragEvent): void {
    suKien.preventDefault();
    suKien.stopPropagation();
    if (!this.voHieuHoa) this.dangKeoQua.set(true);
  }

  /// <summary>Xử lý khi con trỏ rời khỏi vùng kéo thả.</summary>
  khiRoiVung(suKien: DragEvent): void {
    suKien.preventDefault();
    suKien.stopPropagation();
    this.dangKeoQua.set(false);
  }

  /// <summary>Nhận tệp khi người dùng thả vào khung đính kèm.</summary>
  khiThaTep(suKien: DragEvent): void {
    suKien.preventDefault();
    suKien.stopPropagation();
    this.dangKeoQua.set(false);
    if (this.voHieuHoa) return;
    const files = suKien.dataTransfer?.files;
    if (files?.length) this.themCacTep(Array.from(files));
  }

  /// <summary>Nhận tệp từ hộp thoại chọn tệp của trình duyệt.</summary>
  khiChonTuHopThoai(suKien: Event): void {
    const input = suKien.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    if (files.length) this.themCacTep(files);
  }

  /// <summary>Gỡ một tệp ra khỏi danh sách chờ tải lên.</summary>
  xoaTep(viTri: number): void {
    const moi = this.danhSachTep.filter((_, idx) => idx !== viTri);
    this.danhSachTep = moi;
    this.danhSachTepChange.emit(moi);
  }

  /// <summary>Kiểm tra nhanh tệp có phải định dạng hình ảnh hay không.</summary>
  laTepAnh(tep: File): boolean {
    return tep.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(tep.name);
  }

  /// <summary>Định dạng dung lượng tệp sang KB hoặc MB dễ đọc.</summary>
  dinhDangDungLuong(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /// <summary>Kiểm tra định dạng/dung lượng từng tệp bằng TepTinService trước khi thêm vào danh sách.</summary>
  private themCacTep(cacTepMoi: File[]): void {
    this.loiTep.set('');
    const hopLe = [...this.danhSachTep];
    const loi: string[] = [];

    for (const tep of cacTepMoi) {
      const ketQuaLoi = this.tepTinService.kiemTra(tep);
      if (ketQuaLoi) {
        loi.push(`${tep.name}: ${ketQuaLoi}`);
        continue;
      }
      const daTrung = hopLe.some(x => x.name === tep.name && x.size === tep.size);
      if (!daTrung) hopLe.push(tep);
    }

    if (loi.length > 0) {
      this.loiTep.set(loi.join(' · '));
    }
    this.danhSachTep = hopLe;
    this.danhSachTepChange.emit(hopLe);
  }
}
