import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { PhanQuyenDuAnStore } from '../../store/phan-quyen-du-an.store';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="m-8 rounded-lg border border-outline-variant bg-surface p-8 text-center shadow-card" role="status">
      <h1 class="text-xl font-bold text-on-surface">{{ coLoiTaiQuyen ? 'Chưa tải được quyền truy cập' : 'Bạn không có quyền mở trang này' }}</h1>
      <p class="my-4 text-sm text-on-surface-variant">{{ coLoiTaiQuyen ? 'Kiểm tra kết nối và thử lại.' : 'Liên hệ quản trị viên nếu bạn cần sử dụng chức năng này.' }}</p>
      <a class="text-primary font-semibold hover:underline" routerLink="/nhan-vien">Về trang nhân sự</a>
      @if (trang) { <a class="ml-5 text-primary font-semibold hover:underline" [routerLink]="trang">Thử lại</a> }
    </section>`
})
export class KhongCoQuyenComponent {
  readonly quyen = inject(PhanQuyenStore);
  readonly quyenDuAn = inject(PhanQuyenDuAnStore);
  private diaChi = inject(ActivatedRoute).snapshot.queryParamMap.get('trang') || '';
  readonly trang = /^\/(phan-quyen|phong-ban(\/[0-9a-f-]+)?|du-an(\/[0-9a-f-]+)?|cong-viec\/(quan-ly|ca-nhan))$/i.test(this.diaChi)
    ? this.diaChi
    : null;

  /// <summary>Kiểm tra xem trang bị chặn do lỗi kết nối tải quyền hay do không có quyền.</summary>
  get coLoiTaiQuyen(): boolean {
    return this.quyen.loi() || this.quyenDuAn.loi();
  }
}
