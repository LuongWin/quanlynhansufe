export interface LienHeChat { taiKhoanId: string; hoTen: string; }
export interface ThanhVienChat extends LienHeChat { vaiTro: number; xemLichSuCu: boolean; }
export interface TinNhanChat {
  id: string; cuocTroChuyenId: string; nguoiGuiId: string; tenNguoiGui: string;
  noiDung: string; thoiGianGui: string; daThuHoi: boolean; daChinhSua: boolean;
  thuTu: number; traLoiId?: string; trichDan?: string; tepId?: string; fileName?: string; fileSize?: number; maYeuCau?: string;
}
export interface HoiThoaiChat {
  id: string; tenCuocTroChuyen: string; mieuTa?: string; loaiCuocTroChuyen: number;
  thanhVien: ThanhVienChat[]; vaiTroCuaToi: number; daLuuTru: boolean; chiQuanTriNhanTin: boolean;
  soTinNhanChuaDoc: number; tinNhanMoiNhat?: TinNhanChat; phienBan: string; daDocDen: number;
}
export interface TrangHoiThoaiChat { duLieu: HoiThoaiChat[]; conTiep: boolean; boQuaTiep: number; }
export interface TrangDongBoChat { duLieu: TinNhanChat[]; phienBan: string; conTiep: boolean; sau?: number; conTinCu: boolean; }
export interface TepDinhKemChat { tepId: string; fileName: string; fileSize?: number; }
export interface BanNhapChat { noiDung: string; traLoi?: TinNhanChat; dangSua?: TinNhanChat; tep?: TepDinhKemChat; }
export interface GuiTinChatRequest { cuocTroChuyenId: string; noiDung: string; loaiNoiDung: string; traLoiId?: string; tepId?: string; }
export interface TinChoGuiChat { khoa: string; yeuCau: GuiTinChatRequest; trangThai: 'dang-gui' | 'loi'; dangGui?: boolean; loi?: string; }

/// Hợp nhất trang lịch sử theo ID, giữ thứ tự do máy chủ cấp.
export function HopNhatTin(danhSachCu: TinNhanChat[], danhSachMoi: TinNhanChat[]): TinNhanChat[] {
  return [...new Map([...danhSachCu, ...danhSachMoi].map(tin => [tin.id, tin])).values()].sort((a, b) => a.thuTu - b.thuTu);
}

/// Chỉ ghi đã đọc khi người dùng xem cuối hội thoại trong cửa sổ đang hoạt động.
export function DuocDanhDauDoc(dangHien: boolean, coTieuDiem: boolean, cachDay: number): boolean {
  return dangHien && coTieuDiem && cachDay < 80;
}
