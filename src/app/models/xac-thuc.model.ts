export interface DangNhapRequest {
  tenDangNhap: string;
  matKhau: string;
  ghiNhoDangNhap: boolean;
}

export interface TaoTaiKhoanRequest {
  tenDangNhap: string;
  matKhau: string;
  email: string;
  hoTen: string;
  ngaySinh: string;  // ISO date string
  gioiTinh: string;
  soDienThoai?: string;
  diaChi?: string;
  queQuan?: string;
  trinhDoHocVan?: string;
  cccd?: string;
  danToc?: string;
  phongBanId?: string;
  chucVuId?: string;
  vaiTroIds: string[];  // Array of role IDs (required)
}

export interface DangNhapResponse {
  accessToken: string;
  refreshToken: string;
  taiKhoanId?: string;
  nhanVienId?: string;
  hoTen: string;
  vaiTro: string;
  phongBanId?: string;
  tenPhongBan?: string;
  thoiGianHetHan: string;
}

export interface UserInfo {
  taiKhoanId?: string;
  nhanVienId?: string;
  hoTen: string;
  vaiTro: string;
  phongBanId?: string;
  tenPhongBan?: string;
  anhDaiDien?: string;
  email?: string;
}

export interface QuenMatKhauRequest {
  email: string;
}

export interface DatLaiMatKhauRequest {
  email: string;
  otp: string;
  matKhauMoi: string;
}
