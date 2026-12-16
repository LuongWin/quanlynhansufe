/// <summary>Các cờ quyền thao tác cụ thể của người dùng hiện tại trên một dự án từ GET /api/du-an/{id}.</summary>
export interface QuyenThaoTacDuAn {
  suaDuAn?: boolean;
  xoaDuAn?: boolean;
  quanLyThanhVien?: boolean;
  quanLyGiaiDoan?: boolean;
  taoGiaiDoan?: boolean;
  suaGiaiDoan?: boolean;
  xoaGiaiDoan?: boolean;
  giaoViec?: boolean;
  taoCongViec?: boolean;
  duyetCongViec?: boolean;
  chuyenGiaiDoan?: boolean;
  guiThongBao?: boolean;
  laViewer?: boolean;
  xemBaoCao?: boolean;
}

export interface DuAn {
  phienBan?: string;
  id: string;
  tenDuAn: string;
  moTa: string;
  ngayBatDau: string; // ISO date string
  ngayKetThucDuKien?: string;
  ngayKetThucThucTe?: string;
  trangThaiDuAn: number; // Enum
  loaiDuAn?: number; // 0: Private, 1: Public
  phongBanChuTriId?: string | null;
  tenPhongBanChuTri?: string | null;
  pmIds?: string[];
  tongSoViec?: number;
  soViecDaDong?: number;
  soViecChoDuyet?: number;
  phanTramTienDo?: number;
  currentUserRole?: string; // Ví dụ: 'ProjectManager', 'Member', 'Admin', 'Viewer'
  quyenThaoTac?: QuyenThaoTacDuAn;
  danhSachThanhVien?: ThanhVienDuAn[];
}

export interface ThanhVienDuAn {
  id: string;
  nhanVienId: string;
  hoTen?: string;
  tenNhanVien?: string;
  maNhanVien?: string;
  tenChucVu?: string;
  vaiTro?: number;
  vaiTroDuAn?: number;
  ngayThamGia?: string;
}

export interface TaoDuAnRequest {
  tenDuAn: string;
  moTa: string;
  ngayBatDau: string;
  ngayKetThucDuKien?: string;
  trangThaiDuAn: number;
  loaiDuAn?: number;
  phongBanChuTriId?: string | null;
  pmIds?: string[];
}

export interface CapNhatDuAnRequest {
  tenDuAn: string;
  moTa: string;
  ngayBatDau: string;
  ngayKetThucDuKien?: string;
  ngayKetThucThucTe?: string;
  trangThaiDuAn: number;
  loaiDuAn?: number;
  phongBanChuTriId?: string | null;
  pmIds?: string[];
}

export interface ThemThanhVienRequest {
  nhanVienIds: string[];
  vaiTroDuAn: number;
}

export enum TrangThaiDuAn {
  KhoiTao = 1,
  DangThucHien = 2,
  TamDung = 3,
  HoanThanh = 4,
  Huy = 5
}

export enum LoaiDuAn {
  Private = 0,
  Public = 1
}

export enum VaiTroDuAn {
  Member = 0,
  PM = 1,
  TeamLead = 2,
  QA = 3,
  BA = 4
}

export interface GuiThongBaoDuAnRequest {
  tieuDe: string;
  noiDung: string;
}

export interface ThongBaoDuAnDto {
  id: string;
  tieuDe: string;
  noiDung: string;
  thoiGianTao: string;
  tenNguoiGui: string;
  anhDaiDien: string;
}

export interface NhanVienCoTheThem {
  id: string;
  maNhanVien: string;
  hoTen: string;
  tenChucVu: string;
  tenPhongBan: string;
  anhDaiDien?: string;
}

export interface PhanTrangResponse<T> {
  tongSoDong: number;
  trangHienTai: number;
  soDongTrenTrang: number;
  tongSoTrang: number;
  danhSach: T[];
}

