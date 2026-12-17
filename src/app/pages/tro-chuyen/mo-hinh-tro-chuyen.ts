export interface LienHeChat { taiKhoanId: string; hoTen: string; }
export interface ThanhVienChat extends LienHeChat { vaiTro: number; xemLichSuCu: boolean; daDocDen?: number; }
export interface TinNhanChat {
  id: string; cuocTroChuyenId: string; nguoiGuiId: string; tenNguoiGui: string;
  noiDung: string; thoiGianGui: string; daThuHoi: boolean; daChinhSua: boolean;
  thuTu: number; traLoiId?: string; trichDan?: string; tepId?: string; fileName?: string; fileSize?: number; maYeuCau?: string;
  tepDinhKem?: TepDinhKemChat[]; bieuCam?: { ma: string; soLuong: number; cuaToi: boolean }[]; daGhim?: boolean; laChuyenTiep?: boolean; binhChonId?: string;
}
export interface HoiThoaiChat {
  id: string; tenCuocTroChuyen: string; mieuTa?: string; loaiCuocTroChuyen: number;
  thanhVien: ThanhVienChat[]; vaiTroCuaToi: number; daLuuTru: boolean; chiQuanTriNhanTin: boolean;
  soTinNhanChuaDoc: number; tinNhanMoiNhat?: TinNhanChat; phienBan: string; daDocDen: number;
  daGhim?: boolean; tatThongBao?: boolean; chuaDocThuCong?: boolean; nhan?: NhanChat[];
}
export interface TrangHoiThoaiChat { duLieu: HoiThoaiChat[]; conTiep: boolean; boQuaTiep: number; }
export interface TrangDongBoChat { duLieu: TinNhanChat[]; phienBan: string; conTiep: boolean; sau?: number; conTinCu: boolean; }
export interface TepDinhKemChat { tepId: string; fileName: string; fileSize?: number; }
export interface TepChoTaiChat { tep: File; trangThai: 'dang-tai' | 'xong' | 'loi'; ketQua?: TepDinhKemChat; loi?: string; }
export interface BanNhapChat { noiDung: string; traLoi?: TinNhanChat; dangSua?: TinNhanChat; tep?: TepDinhKemChat; cacTep?: TepChoTaiChat[]; }
export interface GuiTinChatRequest { cuocTroChuyenId: string; noiDung: string; loaiNoiDung: string; traLoiId?: string; tepId?: string; tepIds?: string[]; }
export interface TinChoGuiChat { khoa: string; yeuCau: GuiTinChatRequest; trangThai: 'dang-gui' | 'loi'; dangGui?: boolean; loi?: string; }
export interface NhanChat { id: string; ten: string; mau: string; }
export interface MauTinChat { id: string; ten: string; noiDung: string; }
export interface NhacHenChat { id: string; hoiThoaiId: string; tinNhanId?: string; noiDung: string; gioNhac: string; daGui: boolean; daHuy: boolean; }
export interface BinhChonChat { id: string; tinNhanId: string; nguoiTaoId: string; tieuDe: string; nhieuLuaChon: boolean; choThemLuaChon: boolean; daDong: boolean; hanChot?: string; luaChon: {id: string; noiDung: string; soPhieu: number; daChon: boolean}[]; }

/// Hợp nhất trang lịch sử theo ID, giữ thứ tự do máy chủ cấp.
export function HopNhatTin(danhSachCu: TinNhanChat[], danhSachMoi: TinNhanChat[]): TinNhanChat[] {
  return [...new Map([...danhSachCu, ...danhSachMoi].map(tin => [tin.id, tin])).values()].sort((a, b) => a.thuTu - b.thuTu);
}

/// Chỉ ghi đã đọc khi người dùng xem cuối hội thoại trong cửa sổ đang hoạt động.
export function DuocDanhDauDoc(dangHien: boolean, coTieuDiem: boolean, cachDay: number): boolean {
  return dangHien && coTieuDiem && cachDay < 80;
}
