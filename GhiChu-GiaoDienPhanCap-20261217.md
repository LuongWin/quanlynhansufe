# Giao diện phân cấp HRM

Ngày 17/12/2026. Triển khai theo mockup đã được duyệt, giữ các biểu mẫu và nghiệp vụ hiện có.

## Phần đã thay đổi

- Danh sách dự án nhóm theo phòng chủ trì, có mở rộng/thu gọn, giữ bộ lọc, dạng bảng, tạo và xóa theo quyền hiện tại. Tiến độ trên thẻ chỉ hiển thị khi API cung cấp số liệu.
- Chi tiết dự án mở tổng quan các thẻ giai đoạn. Người dùng chọn giai đoạn để vào nhiệm vụ, dùng tiếp bộ lọc, Danh sách/Kanban và toàn bộ thao tác hiện có.
- Chi tiết nhiệm vụ trong dự án mở ở drawer, thêm các lối vào form nhận/báo cáo/duyệt/trả lại hiện có bằng đúng điều kiện hiển thị cũ.
- Tab giai đoạn được giữ trạng thái khi chuyển sang thông tin/thành viên/thông báo. URL nhận `giaiDoan` và `congViec` từ lối tắt công việc. Đóng chi tiết giữ danh sách và các bộ lọc.
- Màn quyền có Người dùng, Vai trò hệ thống và Vai trò dự án. Thẻ vai trò hệ thống chọn cùng mã cho nhóm quyền Phòng ban và Dự án/Công việc. Hai nhóm vẫn lưu độc lập.
- Tóm tắt theo nhân sự dùng API đọc hiện có, giữ phân trang, hủy tìm kiếm cũ, giới hạn bốn truy vấn thành viên đồng thời. Thông tin trưởng phòng theo hồ sơ hiện có và có chú thích giới hạn. Quan hệ dự án chỉ lấy trong dữ liệu API cho phép đọc, báo rõ nếu không đọc đủ.
- Giữ mọi quyền chi tiết. Hộp xác nhận tính quyền thêm/bỏ trên bản gốc và bản nháp, kèm phạm vi mới khi có. Không tính tác động xuyên service.
- Đặt lại nhãn lưu quyền nội bộ và đồng bộ snapshot hệ thống để đúng với API. Không thay cơ chế lưu/đồng bộ.

## Bảo toàn

Không sửa backend, database, dữ liệu, cấu hình quyền đang lưu, route guard, store quyền, service API hoặc migration. Không đưa dữ liệu và bộ quyền giả của mockup vào ứng dụng.

Đã đối chiếu trực tiếp nội dung trước/sau khi sửa bằng bộ phân tích TypeScript và các thuộc tính biểu mẫu.

- Form tạo dự án giữ nguyên cả khối form.
- Các liên kết `formControlName`, `formGroup`, `ngModel` trong những template đã sửa đều được giữ.
- Các hàm nghiệp vụ ghi của danh sách dự án và giai đoạn không đổi. Những hàm thay đổi tại tab giai đoạn phục vụ chọn/khôi phục bối cảnh và hiển thị tổng quan.
- Ba hàm lưu quyền giữ nguyên sau khi loại trừ dòng đóng hộp xác nhận mới. Nội dung gửi, ETag, xử lý xung đột và tải lại quyền giữ nguyên.
- Form nhân sự, phòng ban, chức vụ, đơn từ cùng những module không thuộc phạm vi không được chỉnh sửa.

## Kiểm tra và giới hạn

- Build development đã thành công. Dev server Angular đã biên dịch các chỉnh sửa cuối và đang phục vụ cổng 4200.
- Build production đã thành công, bundle khởi tạo khoảng 789 kB, đạt giới hạn dung lượng cấu hình hiện tại. Có cảnh báo tối ưu CommonJS của `quill-delta`.
- `git diff --check` không có lỗi whitespace. Có thông báo chuẩn hóa CRLF của Git.
- Build có cảnh báo CSS về lớp `[-:T]` do Tailwind sinh. Không có thay đổi lớp này trong phần triển khai.
- Trình duyệt đã mở frontend. Khi chưa lấy được quyền từ backend, route guard đưa về trang “Chưa tải được quyền truy cập”. Không bỏ qua kiểm quyền để xem giao diện.
- Backend tại cổng 5214 chưa phản hồi trong lượt kiểm tra. Chưa kiểm thử hồi quy bằng dữ liệu thật hoặc lưu thay đổi quyền trên hệ thống. Không thể coi kiểm tra mã nguồn/build là xác nhận toàn bộ ca nghiệp vụ đã đạt.

Khi backend hoạt động, cần đối chiếu ADMIN thường, DIRECTOR, MANAGER đúng/sai phòng, PM, TeamLead, Member, QA, BA, Viewer và quản trị gốc. Bao gồm chuyển tab giữ nháp, hủy/lưu quyền, xung đột phiên bản, công khai/riêng tư, việc ngoài dự án, dữ liệu chưa phân giai đoạn, tệp, thông báo, chống tự duyệt và các ràng buộc ngày/trạng thái.

## Chỉnh gọn màn giai đoạn theo phản hồi giao diện

- Đưa lối về tổng quan giai đoạn vào cùng hàng chuyển nhanh, giảm một hàng nút riêng.
- Gom Sửa, Tạm dừng, Đóng, Mở lại và Xóa vào menu Angular CDK. Giữ nguyên điều kiện quyền/trạng thái và các hàm xử lý. Xóa nằm cuối menu, có đường ngăn riêng và vẫn dùng xác nhận cũ.
- Giữ nút tạo công việc làm thao tác chính ngoài menu.
- Giữ pill trạng thái có số đếm, bỏ dropdown lọc trạng thái trùng. Bộ lọc vẫn dùng signal và hàm lọc hiện tại.
- Đưa góc nhìn Tất cả/Của tôi và Danh sách/Kanban lên hàng trạng thái, tự xuống hàng khi thiếu chiều ngang. Gộp thanh tìm kiếm, ưu tiên, người thực hiện và bảng vào một vùng chung.
- Giảm đường viền, bóng và khoảng cách giữa các khối. Bỏ khung banner dày ở đầu dự án. CSS được giới hạn trong màn chi tiết dự án/giai đoạn, bổ sung CSS overlay chuẩn cho menu CDK.
- Đối chiếu trước/sau cho thấy thân lớp xử lý giai đoạn và toàn bộ phần popup/form từ tạo giai đoạn trở xuống không đổi.
- Đã xem trực tiếp màn giai đoạn bằng tài khoản KT nhân viên B. Kiểm tra Danh sách/Kanban và tìm kiếm nhiệm vụ thành công. Tài khoản không có quyền quản lý giai đoạn không thấy menu. Không lưu, xóa, đóng giai đoạn hay thay đổi dữ liệu trong lần kiểm tra giao diện này.

## Đồng bộ các màn nghiệp vụ còn lại

### Phạm vi giao diện

- Chuẩn hóa tiêu đề dùng chung, giảm khung và bóng quanh vùng lọc/dữ liệu. Dùng lớp đánh dấu riêng cho bảng, thẻ và thanh công cụ để không áp kiểu mới lên các trường trong form.
- Áp dụng cho Nhân viên, Phòng ban, Chi tiết phòng ban, Chức vụ, Đơn từ, Thông báo, Thông tin cá nhân, Danh sách dự án, hai màn Công việc, các bề mặt dùng chung ở Tổng quan và Sao lưu.
- Màn phân quyền chọn vai trò một lần rồi chuyển nhóm Phòng ban hoặc Dự án & Công việc. Các vùng cấu hình vẫn được giữ trong DOM khi đổi nhóm để giữ bản nháp. Lưu mỗi nhóm độc lập như trước.
- Quyền hệ thống Dự án/Công việc và quyền nội bộ dự án được chia theo mã chức năng hiện có, hiển thị hai cột trên màn rộng và một cột trên màn hẹp. Mỗi nhóm có số quyền đang bật. Không gộp hoặc bỏ cờ quyền.
- Phạm vi vẫn giữ ba lựa chọn cũ. Các hướng dẫn và thống kê dài được thu gọn; lỗi, trạng thái chưa lưu và nút lưu vẫn ở vùng cấu hình.
- Hai màn Công việc đặt số liệu trạng thái, lọc và bảng trong một bề mặt. Giữ bộ chọn trạng thái chi tiết vì Hoàn thành và Đã đóng là hai giá trị riêng, không tự thay đổi cách lọc của nghiệp vụ cũ.
- Không thay bố cục đặc thù của hội thoại, cuộc gọi hoặc đăng nhập. Các màn đó không dùng ma trận/danh sách quản trị cần gom trong đợt này.

### Đối chiếu bảo toàn

Ghi nhận 158 tệp giao diện/mã xử lý trước khi sửa và đối chiếu các tệp đã thay đổi trong lượt đồng bộ.

- Các khối `<form>` vẫn giữ nguyên nội dung sau khi chuẩn hóa xuống dòng.
- Không mất liên kết form, trường nhập, điều kiện checked/disabled, xử lý change hoặc submit cũ.
- Toàn bộ phương thức/getter/constructor cũ trong các lớp TypeScript đã chỉnh đều giữ nguyên. Chỉ thêm trạng thái chọn nhóm và các giá trị computed phục vụ trình bày nhóm quyền.
- Không chỉnh service, store, route guard, request ghi hoặc backend/database trong lượt đồng bộ này.

### Kiểm tra trực tiếp

- Nhân viên thường vẫn bị chặn khi mở URL phân quyền.
- Đăng nhập admin đã được cung cấp để xem ba tab quyền. Vai trò MANAGER vẫn đọc được 23 quyền hệ thống và đúng phạm vi Phòng phụ trách. Vai trò nội bộ hiển thị đủ 21 quyền, đủ năm vai trò.
- Mở/đóng form Thêm nhân viên, xem các trường hiện có. Xem màn Phòng ban, Chức vụ, Quản lý & Giao việc, Đơn từ và Thông báo.
- Chỉ xem và điều hướng, không bấm lưu quyền, đồng bộ quyền, tạo dữ liệu, gửi tin hoặc xóa đối tượng. Kết thúc đã đăng nhập lại nhân viên thử ban đầu.
- Đây là kiểm tra hiển thị và bảo toàn mã/form. Không thay cho đợt kiểm thử ghi dữ liệu hoặc hồi quy mọi vai trò và nghiệp vụ.
