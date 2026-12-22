# Tài liệu tích hợp và kiểm thử phân hệ Thông báo (Frontend)

## 1. Phạm vi & cấu hình môi trường
- **Repository Frontend:** `quanlynhanfe` (Angular, chạy mặc định tại `http://localhost:4200`)
- **Repository Backend:** `quanlynhansube` (API Gateway tại `http://localhost:5214`)
- **Cờ tính năng:** cả `src/environments/environment.ts` và `src/environments/environment.development.ts` đều bật sẵn:
  - `chiNhanSu: true`
  - `moNghiPhep: true`
  - `moDuAn: true`
  - `moThongBao: true`
  - `production: false`
  - `apiUrl: 'http://localhost:5214/api'`

## 2. Các tệp FE sử dụng phân hệ Thông báo
| Tệp | Vai trò |
| --- | --- |
| `src/app/app.routes.ts` | Route `thong-bao` tải `QuanLyThongBaoComponent` khi bật `moThongBao`; nếu `chiNhanSu && !moThongBao` sẽ chuyển sang `ChuaSanSangComponent`. |
| `src/app/core/services/thong-bao.service.ts` | Giao tiếp REST API và kiểm tra cờ `environment.moThongBao` / `environment.chiNhanSu` trước khi xử lý. |
| `src/app/pages/tong-quan/tong-quan.component.ts` & `.html` | Gọi `loadUnreadCount()` khi `moThongBao = true`, hiển thị nút chuông (`toggleNotificationDropdown($event)`) và dòng trạng thái mô-đun đang mở. |
| `src/app/pages/du-an/chi-tiet-du-an/chi-tiet-du-an.component.ts` & `.html` | Hiển thị tab `thong-bao` trong chi tiết dự án khi `moThongBao = true` và tải dữ liệu khi chuyển sang tab này. |

## 3. Các endpoint tích hợp qua API Gateway (`http://localhost:5214`)
Tất cả request `/api/thong-bao/**` và SignalR Hub `/thongbaohub/**` được `Gateway.Api` chuyển tiếp sang cluster `ThongBao` (`http://localhost:5218/`):

| Phương thức | Đường dẫn | Ghi chú |
| --- | --- | --- |
| `GET` | `/health/thongbao` | Gateway chuyển thành `/health/ready` để kiểm tra trạng thái service. |
| `POST` | `/api/thong-bao/gui-tin` | Gửi thông báo; dùng header `Idempotency-Key` chống gửi trùng (trả `409` nếu tái sử dụng khóa cũ với nội dung khác). |
| `GET` | `/api/thong-bao?duAnId=&phongBanId=&trang=1&soLuong=10` | Lọc danh sách thông báo theo dự án hoặc phòng ban. |
| `GET` | `/api/thong-bao/cua-toi?trang=1&soLuong=10` | Lấy hộp thư của người dùng hiện tại. |
| `GET` | `/api/thong-bao/lich-su-gui?trang=1&soLuong=10` | Lấy lịch sử các thông báo đã gửi. |
| `GET` | `/api/thong-bao/so-luong-chua-doc` | Trả về `{ unreadCount }`. |
| `PUT` | `/api/thong-bao/{id}/da-doc` | Đánh dấu 1 thông báo là đã đọc. |
| `PUT` | `/api/thong-bao/da-doc-tat-ca` | Đánh dấu toàn bộ thông báo của người dùng là đã đọc. |

> **Lưu ý thiết kế:** Hệ thống không có endpoint `GET /api/thong-bao/{id}` hay popup xem chi tiết riêng. Tiêu đề và nội dung đầy đủ được hiển thị trực tiếp trong danh sách; thao tác bấm vào dòng thông báo chỉ gọi `PUT /api/thong-bao/{id}/da-doc` để cập nhật trạng thái đã đọc.

## 4. Khởi chạy & kịch bản kiểm thử nhanh
1. **Khởi động Backend (Docker):**
   ```bat
   cd /d D:\PTIT-SOA\quanlynhansube
   docker compose --env-file .env.bon-service -f docker-compose.yml -f docker-compose.bon-service.yml up -d --wait
   ```
2. **Khởi động Frontend (cổng 4200):**
   ```bat
   cd /d D:\PTIT-SOA\quanlynhanfe
   npx ng serve --port 4200
   ```
3. **Kịch bản kiểm tra tay trên trình duyệt:**
   - Truy cập `http://localhost:4200`, đăng nhập `admin` / `Admin@123`.
   - Mở biểu tượng chuông thông báo trên thanh tiêu đề để kiểm tra số lượng chưa đọc.
   - Vào mục **Thông báo** (`/thong-bao`), gửi thử 1 thông báo tới **Toàn công ty** và quan sát số chưa đọc cập nhật theo thời gian thực qua SignalR mà không cần tải lại trang.
   - Kiểm tra nhận tin giữa 2 người dùng bằng cách tạo 1 tài khoản nhân viên mới từ mục **Tài khoản**, đăng nhập tài khoản đó ở cửa sổ ẩn danh (`Ctrl + Shift + N`), sau đó gửi thông báo từ cửa sổ `admin`.

## 5. Tham chiếu kiểm thử Backend liên quan
- Commit `3d86b8c`: bổ sung endpoint kiểm tra sức khỏe `GET /health`.
- Commit `8b473ab`: bộ kiểm thử `postman/ThongBao.postman_collection.json` (13 request).
- `Scripts/KiemTraThongBao.ps1`: đạt `Tong 93 kiem tra, loi 0`.
- `Scripts/KiemTraPhuThuocThongBao.ps1 -ThuNgatPhuThuoc`: ghi nhận 41 kiểm tra trong `KiemTraChay/KetQuaPhuThuocThongBao.json`.