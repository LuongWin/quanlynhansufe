# Áp dụng giao diện Enterprise Flat, Light Mode duy nhất và thống nhất hệ màu

Chúng ta thay thế toàn bộ các phong cách phân mảnh hiện tại (Hero Banner gradient, Bento KPI cards, Terracotta accent, font `Inter`, và Dark Mode màu tím đè bằng `!important`) bằng một hệ thống giao diện duy nhất: **Enterprise Flat mật độ cao**, chỉ hỗ trợ **Light Mode**, dùng nền trắng thuần (`#FFFFFF`) kết hợp sắc độ trung tính sạch (`#FAFAFA`, `#E5E5E5`) và một màu chủ đạo duy nhất là Xanh lục thương hiệu (`#007A3D`), bộ font `IBM Plex Sans` + `IBM Plex Mono` (`tabular-nums`), và trình bày các danh sách nghiệp vụ (kể cả Phòng ban và Dự án) dưới dạng bảng dữ liệu mật độ cao.

## Considered Options

- **Giữ Dark Mode và viết lại bằng CSS variables:** Bị loại ở giai đoạn hiện tại vì phần mềm HRM nội bộ chủ yếu dùng ban ngày; duy trì hai bộ màu trong lúc đại tu 12 màn hình làm tăng gấp đôi công sức kiểm thử độ tương phản và dễ phát sinh lỗi lệch màu.
- **Giữ lại card bọc lớn, lưới thẻ cho Phòng ban/Dự án và Hero Banner (`hrm-hero-banner`, `hrm-card-terracotta`):** Bị loại vì làm loãng mật độ thông tin, ẩn thao tác sau hover và tạo cảm giác giống template AI dựng sẵn.

## Consequences

- `ThemeService` và tùy chọn chuyển giao diện Sáng/Tối trong modal Cài đặt sẽ bị ẩn/vô hiệu hóa (mặc định luôn ở Light Mode), đồng thời toàn bộ khối `.dark` dùng `!important` trong `src/styles.css` sẽ bị gỡ bỏ.
- `DESIGN_SYSTEM.html` và các class `.hrm-hero-banner`, `.hrm-card-terracotta`, `.glass-panel` trong `src/styles.css` trở thành lỗi thời và sẽ được thay bằng token mật độ cao, bo góc nhỏ (`4px–6px`).
- Ba module đang khóa sau cờ `chiNhanSu: true` (`tin-nhan`, `cuoc-goi`, `sao-luu-du-lieu`) không nằm trong đợt đại tu template lần này; khi mở lại các module đó cần đồng bộ theo cùng hệ thống.
