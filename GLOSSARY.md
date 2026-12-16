# HRM Core

Hệ thống quản trị nhân sự và điều phối công việc nội bộ dành cho doanh nghiệp.

## Tổ chức & Nhân sự

**Nhân viên**:
Hồ sơ con người đang làm việc hoặc từng làm việc tại doanh nghiệp, gắn với một **Phòng ban** và một **Chức vụ**.
_Avoid_: Nhân sự (khi chỉ một cá nhân cụ thể), Tài khoản (khi nói về hồ sơ con người), User

**Tài khoản**:
Thông tin đăng nhập và trạng thái truy cập hệ thống (hoạt động, đã khóa) gắn với một **Nhân viên**.
_Avoid_: Account, Hồ sơ nhân viên

**Phòng ban**:
Đơn vị tổ chức trong cơ cấu doanh nghiệp, tập hợp các **Nhân viên** và có thể có một trưởng phòng phụ trách.
_Avoid_: Khối phòng, Department

**Chức vụ**:
Chức danh nghề nghiệp của **Nhân viên** trong tổ chức, có thể liên kết với một **Vai trò** để tự động cấp quyền.
_Avoid_: Vị trí, Role (khi chỉ chức danh)

**Vai trò**:
Tập hợp quyền thao tác trong hệ thống được gán cho **Tài khoản** (trực tiếp hoặc thông qua **Chức vụ**).
_Avoid_: Quyền hạn (khi chỉ tên nhóm quyền), Role

## Vận hành & Điều phối

**Đơn từ**:
Yêu cầu hành chính do **Nhân viên** gửi lên (nghỉ phép, nghỉ ốm, công tác, nghỉ chế độ...) để cấp quản lý xét duyệt.
_Avoid_: Yêu cầu, Leave, Request

**Dự án**:
Không gian làm việc có thời hạn và phạm vi truy cập (riêng tư hoặc công khai), quy tụ một nhóm **Nhân viên** do **Quản lý dự án** điều phối.
_Avoid_: Project, Không gian làm việc

**Quản lý dự án**:
**Nhân viên** chịu trách nhiệm điều hành một **Dự án**, phân công **Công việc** và quản lý thành viên tham gia.
_Avoid_: Project Manager, PM

**Công việc**:
Đầu việc cụ thể trong một **Dự án**, được giao cho một **Nhân viên** thực hiện với mức độ ưu tiên và hạn chót.
_Avoid_: Task, Đầu mục

**Thông báo**:
Bản tin nội bộ được phát tới toàn công ty, một nhóm **Phòng ban**, hoặc thành viên **Dự án**, hiển thị trong hộp thư của người nhận.
_Avoid_: Notification, Notification Hub, Bản tin hệ thống

**Ghi chú**:
Mục nhắc việc cá nhân do **Nhân viên** tự tạo theo từng ngày trên lịch làm việc của mình.
_Avoid_: Note
