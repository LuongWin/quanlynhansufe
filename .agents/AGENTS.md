# QUY TẮC BẮT BUỘC CHO AI (AI CODING RULES)
Tất cả các AI Assistant (Cursor, Windsurf, Gemini, Copilot...) khi tham gia vào dự án này BẮT BUỘC phải tuân thủ các quy tắc đặt tên sau đây để tránh xung đột code giữa các lập trình viên.

## 1. Ngôn ngữ (Language)
- **Tên biến, hàm, class, file, database:** BẮT BUỘC sử dụng **Tiếng Việt Không Dấu**.
- **Không dùng tiếng Anh** (Ngoại trừ các từ khóa hệ thống, tên thư viện của .NET, hoặc các chuẩn toàn cầu như JWT, Id, Request, Response).
- Ví dụ Đúng: `LayDanhSachNhanVien`, `NhanVienId`.
- Ví dụ Sai: `GetEmployeeList`, `EmployeeId`.

## 2. Quy ước Đặt tên (Naming Conventions)
- **Class, Record, Struct:** `PascalCase`. (VD: `NhanVien`, `TaiKhoan`, `GiaoViecController`).
- **Interface:** `PascalCase`, luôn bắt đầu bằng chữ `I`. (VD: `IDonViCongViec`, `IXuLyToken`).
- **Method / Hàm:** `PascalCase`. (VD: `DangNhapAsync`, `LayThongTin`).
- **Hàm Bất đồng bộ (Async):** BẮT BUỘC thêm hậu tố `Async`. (VD: `LayThongTinNhanVienAsync`).
- **Thuộc tính (Property):** `PascalCase`. (VD: `HoTen`, `SoDienThoai`).
- **Biến cục bộ & Tham số truyền vào:** `camelCase`. (VD: `nhanVienId`, `danhSachPhongBan`).
- **Hằng số (Constant):** `UPPER_SNAKE_CASE` hoặc `PascalCase`. (VD: `THOI_GIAN_HET_HAN` hoặc `ThoiGianHetHan`).

## 3. Quy ước về API & DTO
- **DTO Request:** Luôn kết thúc bằng `Request`. (VD: `DangNhapRequest`, `TaoNhanVienRequest`).
- **DTO Response:** Luôn kết thúc bằng `Response`. (VD: `DangNhapResponse`, `DanhSachNhanVienResponse`).
- **Route API:** Sử dụng `kebab-case` (chữ thường có gạch ngang). (VD: `api/nhan-vien`, `api/giao-viec/{id}/trang-thai`).

## 4. Quy ước Code (Clean Code)
- Không dùng `cat` hay `ls` để sửa file.
- Luôn giữ lại các comment hoặc docstring có sẵn nếu không thực sự cần thay đổi.
- Mọi hàm mới sinh ra cần đi kèm summary (comment `///`) bằng Tiếng Việt có dấu để giải thích chức năng.

## 5. Quy ước Giao diện Tài liệu HTML (Documentation Theme)
- Tất cả các file tài liệu HTML trong dự án (`TaiLieu-Doc/html/`) BẮT BUỘC sử dụng **Giao diện Màu Tối (Dark Mode / Dark Theme)** sang trọng, tương phản cao, dịu mắt.

