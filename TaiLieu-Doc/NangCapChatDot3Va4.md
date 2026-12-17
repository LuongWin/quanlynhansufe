# Giao diện nhắn tin phần 3–4

Từ hội thoại, nút tìm kiếm mở vùng tiện ích chung: tìm tin, thư viện ảnh/tệp/liên kết, tin ghim, bình chọn, nhắc hẹn, nhãn cá nhân và trả lời nhanh. Menu từng tin có biểu cảm, ghim, chuyển tiếp, nhắc hẹn, nhiệm vụ liên kết cùng thao tác sửa/thu hồi theo quy tắc cũ.

Gửi nhiều tệp có trạng thái riêng từng tệp, bỏ/thử lại tệp lỗi và giữ bản nháp theo hội thoại. Tin một tệp cũ vẫn xem/tải được qua endpoint xác thực. Menu được giới hạn trong viewport để không tràn dưới thanh điều hướng trên màn hẹp.

Mẫu trả lời chỉ chèn vào bản nháp. Tạo nhiệm vụ mở lại form công việc cá nhân hiện có với tiêu đề gợi ý; toàn bộ trường nhập, đính kèm và nghiệp vụ cũ được giữ nguyên. Liên kết lỗi có nút thử lại với ID việc đã tạo. Người xem khác được kiểm tra quyền nhiệm vụ qua service Dự án.

BE đi cùng cần migration `20261217154732_MoRongChatTienIchVaNghiepVu`. Hướng dẫn vận hành và kết quả bảo toàn dữ liệu nằm trong repo BE: `TaiLieu-Doc/TrienKhaiChatDot3Va4.md`. Không đưa mật khẩu KT, bản sao lưu, upload hoặc file env lên Git.

Kiểm chứng: build phát triển FE, ChromeHeadless kiểm thử đồng bộ/tiện ích, kiểm thử tay đổi KT_NV_A ↔ KT_NV_B. Tham khảo báo cáo BE để phân biệt kiểm thử tự động, kiểm thử tay và giới hạn vận hành.
