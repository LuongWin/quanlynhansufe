export interface TinNhanResponse {
  id: string;
  cuocTroChuyenId: string;
  nguoiGuiId: string;
  tenNguoiGui?: string; // Tên hiển thị của người gửi (trong nhóm chat)
  noiDung: string;
  loaiNoiDung: string;
  fileUrl?: string;
  fileName?: string;    // NEW: File name for display
  fileSize?: number;    // NEW: File size in bytes
  thoiGianGui: string;
  daThuHoi: boolean;
  daChinhSua?: boolean;
  ngayCapNhat?: string;
  tuyenBoCuaToi: boolean;
}

export interface CuocTroChuyenDto {
  id: string;
  loaiCuocTroChuyen: number; // 0: TrucTiep, 1: Nhom
  tenCuocTroChuyen?: string;
  mieuTa?: string;
  anhDaiDien?: string;
  nguoiTaoId?: string;
  thanhVienIds?: string[];
  tinNhanMoiNhat?: TinNhanResponse;
  soTinNhanChuaDoc: number;
}

export interface TaoCuocTroChuyenNhomRequest {
  tenNhom: string;
  thanhVienIds: string[];
  mieuTa?: string;
  anhDaiDien?: string;
}

export interface GuiTinNhanRequest {
  cuocTroChuyenId: string;
  noiDung: string;
  loaiNoiDung: string;
  fileUrl?: string;
  fileName?: string;     // NEW: For file uploads
  fileSize?: number;     // NEW: For file uploads
}

export interface TinNhanMoiEvent {
  tinNhanId: string;
  cuocTroChuyenId: string;
  nguoiGuiId: string;
  tenNguoiGui?: string;
  noiDung: string;
  loaiNoiDung: string;
  fileUrl?: string;
  fileName?: string;     // NEW: For file uploads
  fileSize?: number;     // NEW: For file uploads
  thoiGianGui: string;
  daChinhSua?: boolean;
  ngayCapNhat?: string;
  daThuHoi?: boolean;
}
