# Quản lý nhân sự — Frontend

> Cập nhật 14/12/2026: FE gọi Gateway 5214, đang mở Nhân sự và Nghỉ phép. `chiNhanSu: true` giữ chế độ chuyển từng phần, `moNghiPhep: true` mở Đơn từ. Chưa gọi dashboard/SignalR của các nghiệp vụ chưa chuyển. Hướng dẫn BE: `TaiLieu-Doc/HuongDanBonService.md`. Cổng FE vẫn là 4200.

Nộp đơn mới gửi `Idempotency-Key`: thử gửi lại cùng nội dung giữ nguyên khóa, sửa nội dung hoặc mở form mới sinh khóa mới. Duyệt/hủy gửi phiên bản `If-Match` để phát hiện đơn đã đổi. Backend quyết định quyền và trạng thái; lỗi được hiển thị trên form/trang.

Giao diện Angular 17 kế thừa base HRM cho dự án mới của nhóm. Repo BE đi cùng là `quanlynhansube`. FE hiện gọi API nền; việc chuyển qua Gateway sẽ thực hiện khi tách 4 service.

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

Trên máy phát triển đã xác nhận đăng nhập tài khoản demo và tải danh sách phòng ban tại `http://localhost:4200`, gọi API BE cổng `5214` thành công. Kiểm tra luồng API và quyền cơ bản được ghi trong README của repo BE và báo cáo bản nền. Đây vẫn là giao diện cho backend HRM nguyên khối; khi tách service sẽ đổi cấu hình gọi qua Gateway.
