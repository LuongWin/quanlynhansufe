import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { PhongBanService, UngVienTruongPhong } from '../../core/services/phong-ban.service';

@Component({
  selector: 'app-chon-truong-phong',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="form-group" [formGroup]="bieuMau">
      <label class="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2" for="truongPhong">Trưởng phòng (Tùy chọn)</label>
      @if (loi()) {
        <p class="text-sm text-amber-800">Chưa tải được ứng viên. <button type="button" (click)="tai()" class="underline">Thử lại</button></p>
      } @else if (!danhSach()) {
        <p class="text-sm text-slate-500">Đang tải ứng viên…</p>
      } @else {
        <select id="truongPhong" formControlName="truongPhongId"
          class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:ring-2 focus:ring-emerald-500">
          <option value="">Chưa có trưởng phòng</option>
          @if (giuHienTai) { <option [value]="hienTai" disabled>Trưởng phòng hiện tại (không còn trong danh sách ứng viên)</option> }
          @for (nv of danhSach(); track nv.id) {
            <option [value]="nv.id">{{ nv.hoTen }} ({{ nv.maNhanVien }})</option>
          }
        </select>
      }
    </div>`
})
export class ChonTruongPhongComponent implements OnInit {
  private dichVu = inject(PhongBanService);
  private vongDoi = inject(DestroyRef);
  @Input({ required: true }) bieuMau!: FormGroup;
  @Input() phongBanId?: string | null;
  readonly danhSach = signal<UngVienTruongPhong[] | null>(null);
  readonly loi = signal(false);
  hienTai = '';
  giuHienTai = false;

  /// Chỉ khởi tạo khi trường phân công được mở.
  ngOnInit() {
    this.hienTai = this.bieuMau.get('truongPhongId')?.value;
    this.tai();
  }

  /// Không làm mất giá trị hiện tại khi tải lỗi hoặc khi người cũ đã nghỉ.
  tai() {
    this.loi.set(false);
    this.dichVu.layUngVien(this.phongBanId ?? undefined).pipe(takeUntilDestroyed(this.vongDoi)).subscribe({
      next: danhSach => {
        this.giuHienTai = !!this.hienTai && !danhSach.some(n => n.id === this.hienTai);
        this.danhSach.set(danhSach);
      },
      error: () => this.loi.set(true)
    });
  }
}
