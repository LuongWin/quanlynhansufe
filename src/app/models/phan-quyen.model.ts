export const PHONG_BAN = 'PHONG_BAN';

export enum HoatDong {
  Xem = 1, Them = 2, Sua = 3, Xoa = 4, PhanCongTruongPhong = 5, XemNhanSu = 6
}

export interface Quyen {
  maChucNang: string;
  hoatDong: HoatDong;
}

export interface MucTrinhDon {
  maChucNang: string;
  tenChucNang: string;
  duongDan: string;
  bieuTuong: string;
}

export interface QuyenCuaToiResponse {
  taiKhoanId: string;
  quyen: Quyen[];
  trinhDon: MucTrinhDon[];
  laQuanTriPhanQuyen: boolean;
  phamViNhanSu: { toanBo: boolean; phongBanIds: string[] };
}

export interface DanhMucQuyenResponse {
  vaiTro: { id: string; maVaiTro: string; tenVaiTro: string }[];
  chucNang: { chucNang: MucTrinhDon; hoatDong: { id: HoatDong; maHoatDong: string }[] }[];
}

export interface QuyenVaiTroResponse {
  vaiTroId: string;
  quyen: Quyen[];
}
