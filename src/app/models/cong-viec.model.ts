/// <summary>Các trạng thái chuẩn của công việc.</summary>
export type TrangThaiCongViec = 'ChuaNhan' | 'DangLam' | 'DanhGia' | 'HoanThanh' | 'DaDong' | string;

/// <summary>Đối tượng công việc hợp nhất cho cả màn Quản lý & Giao việc, Công việc cá nhân và Chi tiết dự án.</summary>
export interface CongViecDto {
  id: string;
  phienBan?: string;
  tieuDe: string;
  moTa?: string | null;
  duAnId?: string | null;
  tenDuAn?: string | null;
  giaiDoanId?: string | null;
  tenGiaiDoan?: string | null;
  nguoiGiaoViecId?: string | null;
  tenNguoiGiaoViec?: string | null;
  nguoiNhanViecId?: string | null;
  tenNguoiNhanViec?: string | null;
  ngayBatDau?: string | null;
  ngayHanChot?: string | null;
  ngayHoanThanh?: string | null;
  trangThaiViec: TrangThaiCongViec;
  mucDoUuTien: string | number;
  diemDanhGia?: number | null;
  nhanXetPM?: string | null;
  nhanXet?: string | null;
  baoCaoKetQua?: string | null;
  coBaoCao?: boolean;
  tuHoanTat?: boolean;
  laViecCaNhan?: boolean;
  laNgoaiDuAn?: boolean;
  ngayTao?: string;
  ngayCapNhat?: string;
}

/// <summary>Tham số lọc danh sách công việc (quản lý hoặc cá nhân).</summary>
export interface BoLocCongViec {
  duAnId?: string | null;
  giaiDoanId?: string | null;
  loaiCongViec?: 'tat-ca' | 'trong-du-an' | 'ngoai-du-an';
  trangThai?: string | null;
  tuKhoa?: string | null;
  trang?: number;
  soLuong?: number;
}

/// <summary>Payload giao việc từ màn hình Quản lý & Giao việc (hỗ trợ cả trong dự án và ngoài dự án).</summary>
export interface GiaoViecQuanLyRequest {
  duAnId?: string | null;
  giaiDoanId?: string | null;
  nguoiNhanViecId: string;
  tieuDe: string;
  moTa?: string | null;
  ngayBatDau?: string | null;
  ngayHanChot?: string | null;
  mucDoUuTien: number;
}

/// <summary>Payload tự tạo công việc cá nhân (thuộc dự án + giai đoạn hoặc việc cá nhân ngoài dự án).</summary>
export interface TaoCongViecCaNhanRequest {
  duAnId?: string | null;
  giaiDoanId?: string | null;
  tieuDe: string;
  moTa?: string | null;
  ngayBatDau?: string | null;
  ngayHanChot?: string | null;
  mucDoUuTien: number;
}

/// <summary>Payload cập nhật trạng thái và nộp báo cáo kết quả công việc.</summary>
export interface CapNhatTrangThaiCongViecRequest {
  trangThaiMoi: string;
  baoCaoKetQua?: string | null;
  nhanXet?: string | null;
  lyDo?: string | null;
}

/// <summary>Payload chuyển công việc sang giai đoạn khác trong cùng dự án.</summary>
export interface ChuyenGiaiDoanCongViecRequest {
  giaiDoanId: string | null;
  giaiDoanMoiId?: string | null;
}

/// <summary>Payload duyệt và chấm điểm công việc từ 1 đến 5.</summary>
export interface DuyetDongCongViecRequest {
  diemDanhGia: number;
  nhanXet?: string | null;
}

/// <summary>Payload trả công việc về cho nhân viên làm lại.</summary>
export interface TraLamLaiCongViecRequest {
  trangThaiMoi: 'DangLam';
  lyDo: string;
  nhanXet: string;
}

/// <summary>Danh sách nhãn trạng thái công việc chuẩn Tiếng Việt.</summary>
export const DANH_SACH_TRANG_THAI_CONG_VIEC: Array<{ giaTri: string; nhan: string }> = [
  { giaTri: 'ChuaNhan', nhan: 'Chưa nhận' },
  { giaTri: 'DangLam', nhan: 'Đang làm' },
  { giaTri: 'DanhGia', nhan: 'Chờ duyệt' },
  { giaTri: 'HoanThanh', nhan: 'Hoàn thành' },
  { giaTri: 'DaDong', nhan: 'Đã đóng' }
];

/// <summary>Trả về nhãn Tiếng Việt của trạng thái công việc.</summary>
export function NhanTrangThaiCongViec(trangThai?: string | null): string {
  const muc = DANH_SACH_TRANG_THAI_CONG_VIEC.find(x => x.giaTri === trangThai);
  return muc ? muc.nhan : (trangThai || 'Không xác định');
}

/// <summary>Trả về mức ưu tiên chuẩn hóa về 1 (Thấp), 2 (Trung bình), 3 (Cao).</summary>
export function ChuanHoaMucUuTien(uuTien?: string | number | null): 1 | 2 | 3 {
  if (uuTien === 3 || uuTien === '3' || String(uuTien).toLowerCase().includes('cao')) return 3;
  if (uuTien === 2 || uuTien === '2' || String(uuTien).toLowerCase().includes('trung')) return 2;
  return 1;
}

/// <summary>Nhãn Tiếng Việt cho mức độ ưu tiên công việc.</summary>
export function NhanMucUuTien(uuTien?: string | number | null): string {
  const muc = ChuanHoaMucUuTien(uuTien);
  if (muc === 3) return 'Cao';
  if (muc === 2) return 'Trung bình';
  return 'Thấp';
}
