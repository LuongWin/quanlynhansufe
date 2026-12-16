/// <summary>Các mã chức năng chuẩn của mô-đun Dự án và Công việc do máy chủ cấp.</summary>
export const MA_CHUC_NANG_DU_AN = {
  DU_AN: 'DU_AN',
  QUAN_LY_CONG_VIEC: 'QUAN_LY_CONG_VIEC',
  CONG_VIEC_QUAN_LY: 'CONG_VIEC_QUAN_LY',
  CONG_VIEC_CA_NHAN: 'CONG_VIEC_CA_NHAN'
} as const;

/// <summary>Phạm vi dữ liệu Dự án/Công việc theo vai trò hệ thống.</summary>
export type PhamViDuAn = 'ToanBo' | 'PhongPhuTrach' | 'DuAnThamGiaHoacCongKhai';

/// <summary>Một mục trình đơn động do API phân quyền Dự án trả về.</summary>
export interface MucTrinhDonDuAn {
  maChucNang: string;
  tenChucNang?: string;
  ten?: string;
  duongDan?: string;
  bieuTuong?: string;
}

/// <summary>Cấu trúc trình đơn 2 cấp Quản lý công việc (cha + danh sách mục con).</summary>
export interface NhomTrinhDonCongViec {
  cha: string | MucTrinhDonDuAn;
  tenCha?: string;
  con: (string | MucTrinhDonDuAn)[];
}

/// <summary>Tập cờ quyền thao tác cấp hệ thống của phiên đăng nhập hiện tại đối với Dự án & Công việc.</summary>
export interface CoQuyenDuAn {
  xemDuAn?: boolean;
  taoDuAn?: boolean;
  suaDuAn?: boolean;
  xoaDuAn?: boolean;
  quanLyThanhVien?: boolean;
  quanLyGiaiDoan?: boolean;
  giaoViec?: boolean;
  quanLyCongViec?: boolean;
  congViecCaNhan?: boolean;
  duyetCongViec?: boolean;
  quanTriPhanQuyenDuAn?: boolean;
  [maQuyen: string]: boolean | undefined;
}

/// <summary>Phản hồi từ GET /api/phan-quyen/du-an/cua-toi.</summary>
export interface QuyenDuAnCuaToiResponse {
  taiKhoanId?: string;
  trinhDonDuAn?: boolean | MucTrinhDonDuAn | null;
  trinhDonCongViec?: NhomTrinhDonCongViec | null;
  phamVi?: PhamViDuAn | number;
  phamViDuAn?: PhamViDuAn | number;
  quyen?: CoQuyenDuAn | Array<string | { maChucNang?: string; maQuyen?: string; hoatDong?: string | number }>;
  laQuanTriPhanQuyen?: boolean;
}

/// <summary>Mục mô tả một quyền trong danh mục cấu hình phân quyền Dự án.</summary>
export interface MucQuyenDuAnDanhMuc {
  ma: string;
  ten: string;
  moTa?: string;
  nhom?: string;
}

/// <summary>Danh mục vai trò, phạm vi và quyền hệ thống từ GET /api/phan-quyen/du-an/danh-muc.</summary>
export interface DanhMucPhanQuyenDuAnResponse {
  vaiTro: Array<{ id: string; maVaiTro: string; tenVaiTro: string }>;
  phamVi?: Array<{ giaTri: PhamViDuAn | string | number; ten: string; moTa?: string }>;
  quyen?: MucQuyenDuAnDanhMuc[];
  chucNang?: Array<{
    maChucNang?: string;
    tenChucNang?: string;
    chucNang?: MucTrinhDonDuAn;
    hoatDong?: Array<{ id?: number | string; ma?: string; maHoatDong?: string; ten?: string; moTa?: string }>;
  }>;
}

/// <summary>Cấu hình quyền Dự án của một vai trò hệ thống (GET/PUT /api/phan-quyen/du-an/vai-tro/{id}).</summary>
export interface QuyenDuAnVaiTroResponse {
  vaiTroId: string;
  maVaiTro?: string;
  tenVaiTro?: string;
  phamVi?: PhamViDuAn;
  phamViDuAn?: PhamViDuAn;
  quyen: string[] | Record<string, boolean> | Array<{ maChucNang?: string; maQuyen?: string; hoatDong?: string | number }>;
  phienBan?: string;
}

/// <summary>Payload lưu cấu hình quyền Dự án theo vai trò hệ thống.</summary>
export interface CapNhatQuyenDuAnVaiTroRequest {
  phamVi: PhamViDuAn;
  phamViDuAn: PhamViDuAn;
  quyen: string[] | Record<string, boolean>;
}

/// <summary>Mẫu quyền của một vai trò nội bộ Dự án (PM, TeamLead, Member, QA, BA).</summary>
export interface MauQuyenVaiTroDuAnResponse {
  vaiTro: string | number;
  maVaiTro?: string;
  tenVaiTro?: string;
  moTa?: string;
  quyen: Record<string, boolean> | string[];
  phienBan?: string;
  ngayCapNhat?: string;
}

/// <summary>Payload cập nhật mẫu quyền vai trò nội bộ dự án.</summary>
export interface CapNhatMauQuyenVaiTroDuAnRequest {
  quyen: Record<string, boolean> | string[];
}

/// <summary>Kết quả đồng bộ mẫu quyền sang các dự án hiện hành.</summary>
export interface DongBoPhanQuyenVaiTroResponse {
  soDuAnDaDongBo?: number;
  soThanhVienDaCapNhat?: number;
  thongDiep?: string;
}

/// <summary>Chuẩn hóa giá trị ETag/phienBan để gửi trong header If-Match đúng chuẩn HTTP.</summary>
export function ChuanHoaIfMatch(phienBan?: string | null): string | null {
  if (!phienBan) return null;
  const giaTri = phienBan.trim();
  if (!giaTri) return null;
  if (giaTri.startsWith('"') || giaTri.startsWith('W/"')) return giaTri;
  return `"${giaTri}"`;
}
