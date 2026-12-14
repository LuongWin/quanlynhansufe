import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Hiển thị trạng thái của chức năng chưa được mở trong phiên bản hiện tại. */
@Component({
  standalone: true,
  imports: [RouterLink],
  template: `<section class="p-8"><h1 class="text-xl font-bold">Chức năng đang được chuẩn bị</h1>
    <p class="my-4">Phiên bản hiện tại hỗ trợ hồ sơ nhân viên, phòng ban, chức vụ và nghỉ phép. Các chức năng khác sẽ được mở trong những bản cập nhật tiếp theo.</p>
    <a routerLink="/nhan-vien" class="text-primary">Về trang nhân sự</a></section>`
})
export class ChuaSanSangComponent {}
