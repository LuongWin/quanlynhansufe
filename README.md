# Quản lý nhân sự — Frontend

> Cập nhật 14/12/2026: FE gọi Gateway 5214, đã mở cả bốn phân hệ Nhân sự, Nghỉ phép, Dự án/công việc và Thông báo. `moNghiPhep`, `moDuAn`, `moThongBao` bật các phân hệ tương ứng. `chiNhanSu: true` vẫn giữ dashboard tổng hợp/chat/cuộc gọi chưa chuyển ở trạng thái chờ. Cổng FE mặc định 4200. Hướng dẫn BE: `TaiLieu-Doc/HuongDanBonService.md`.

Nộp đơn mới gửi `Idempotency-Key`: thử gửi lại cùng nội dung giữ nguyên khóa, sửa nội dung hoặc mở form mới sinh khóa mới. Duyệt/hủy gửi phiên bản `If-Match` để phát hiện đơn đã đổi. Backend quyết định quyền và trạng thái; lỗi được hiển thị trên form/trang.

Giao diện Angular 17 kế thừa base HRM cho dự án mới của nhóm. Repo BE đi cùng là `quanlynhansube`. FE gọi Gateway, nơi điều hướng tới API và database riêng của từng service.

## Chạy trên máy thành viên

Cài Git và Node.js tương thích Angular 17. Dùng `package-lock.json` để cài đúng bộ thư viện. Lần kiểm chứng clone sạch trên máy phát triển dùng Node `24.0.2`, npm `11.3.0`; đây là phiên bản đã thử thực tế trên máy này.

```powershell
npm ci
npm start
```

Mở `http://localhost:4200`. Cấu hình và chạy BE theo README repo BE trước. API mặc định `http://localhost:5214/api`, khai báo trong `src/environments/environment.ts` và `environment.development.ts`. Google OAuth chưa cấu hình cho dự án mới nên nút Google được ẩn; dùng tài khoản/mật khẩu của BE. Khi bổ sung OAuth riêng, điền `maUngDungGoogle` trong hai file môi trường và cấu hình backend tương ứng.

Kiểm tra biên dịch:

```powershell
npm run build:dev
```

Lệnh này dùng cấu hình development có sẵn trong Angular; không cần tải Google Fonts trong lúc build.

## Làm việc qua Git

Mỗi người dùng danh tính Git của mình, cập nhật `main`, tạo nhánh theo công việc, commit và mở Pull Request. Không commit `node_modules/`, `dist/`, `.angular/cache/` hay cấu hình cá nhân. Có thể clone BE/FE vào hai thư mục cạnh nhau trên bất kỳ ổ đĩa nào.

Trên máy phát triển đã xác nhận đăng nhập tài khoản demo và tải danh sách phòng ban tại `http://localhost:4200`, gọi API BE cổng `5214` thành công. Kiểm tra luồng API và quyền cơ bản được ghi trong README của repo BE và báo cáo bản nền. Cả bốn phân hệ đã chạy qua Gateway.

Dự án/công việc: tạo dự án và tạo việc gửi khóa retry; cập nhật dự án, nhận việc, nộp báo cáo và duyệt đóng gửi phiên bản dữ liệu. PM/Team Lead giao việc cho thành viên; thành viên thường được tự tạo việc. Luồng chuẩn: Chưa nhận → Đang làm → Đánh giá → Đã đóng (điểm 1–5). Quản lý khác đánh giá, không tự duyệt việc của mình. Dự án riêng chỉ mở cho thành viên và quản trị; dự án công khai có chế độ Viewer. Dòng thời gian Thông báo đã mở và chỉ hiển thị tin người dùng đã nhận/tự gửi.

Thông báo: `/thong-bao` có hộp thư cá nhân phân trang, đánh dấu đọc/đọc tất cả, gửi tin và lịch sử gửi. Gửi tin giữ khóa retry khi mạng lỗi, đổi nội dung hoặc gửi thành công rồi gửi tiếp sẽ tạo khóa mới. Backend quyết định quyền gửi theo công ty/phòng ban/dự án; FE chỉ gợi ý phạm vi theo vai trò. Chuông và hộp thư tải số đếm từ DB khi nhận SignalR hoặc kết nối lại, không tăng đếm theo số lần nhận sự kiện. Kết nối chỉ bắt đầu sau đăng nhập và được đổi/ngắt khi đổi người dùng hoặc đăng xuất. Cấu hình SMTP/email nằm ngoài mốc này.
