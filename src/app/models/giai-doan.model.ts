/// <summary>Trạng thái vòng đời của một giai đoạn trong dự án.</summary>
export type TrangThaiGiaiDoan = 'ChuaBatDau' | 'DangThucHien' | 'TamDung' | 'DaDong' | number;

/// <summary>Thông tin một giai đoạn thuộc dự án (tầng 2 trong mô hình 3 tầng).</summary>
export interface GiaiDoanDto {
  id: string;
  duAnId: string;
  tenGiaiDoan: string;
  moTa?: string | null;
  thuTu?: number;
  ngayBatDau?: string | null;
  ngayKetThucDuKien?: string | null;
  ngayKetThucThucTe?: string | null;
  trangThai: TrangThaiGiaiDoan;
  lyDoTamDung?: string | null;
  lyDoMoLai?: string | null;
  lyDo?: string | null;
  tongCongViec?: number;
  soCongViecHoanThanh?: number;
  phienBan?: string;
  ngayTao?: string;
  ngayCapNhat?: string;
}

/// <summary>Payload tạo mới giai đoạn trong dự án.</summary>
export interface TaoGiaiDoanRequest {
  tenGiaiDoan: string;
  moTa?: string | null;
  thuTu?: number;
  ngayBatDau?: string | null;
  ngayKetThucDuKien?: string | null;
}

/// <summary>Payload cập nhật thông tin giai đoạn.</summary>
export interface CapNhatGiaiDoanRequest {
  tenGiaiDoan: string;
  moTa?: string | null;
  thuTu?: number;
  ngayBatDau?: string | null;
  ngayKetThucDuKien?: string | null;
}

/// <summary>Payload thao tác có kèm lý do (tạm dừng, mở lại giai đoạn).</summary>
export interface ThaoTacGiaiDoanLyDoRequest {
  lyDo: string;
}

/// <summary>Chuẩn hóa mã trạng thái giai đoạn (hỗ trợ cả chuỗi và số enum từ Backend).</summary>
export function ChuanHoaTrangThaiGiaiDoan(trangThai: TrangThaiGiaiDoan | undefined): 'ChuaBatDau' | 'DangThucHien' | 'TamDung' | 'DaDong' {
  if (trangThai === undefined || trangThai === null) return 'ChuaBatDau';
  if (typeof trangThai === 'number') {
    switch (trangThai) {
      case 0: return 'ChuaBatDau';
      case 1: return 'DangThucHien';
      case 2: return 'TamDung';
      case 3: return 'DaDong';
      default: return 'DangThucHien';
    }
  }
  const chuan = String(trangThai).toLowerCase().trim();
  if (chuan === 'chuabatdau' || chuan === 'khoitao') return 'ChuaBatDau';
  if (chuan === 'tamdung') return 'TamDung';
  if (chuan === 'dadong' || chuan === 'hoanthanh' || chuan === 'dong') return 'DaDong';
  return 'DangThucHien';
}

/// <summary>Nhãn Tiếng Việt hiển thị cho trạng thái giai đoạn.</summary>
export function NhanTrangThaiGiaiDoan(trangThai: TrangThaiGiaiDoan | undefined): string {
  switch (ChuanHoaTrangThaiGiaiDoan(trangThai)) {
    case 'ChuaBatDau': return 'Chưa bắt đầu';
    case 'DangThucHien': return 'Đang thực hiện';
    case 'TamDung': return 'Tạm dừng';
    case 'DaDong': return 'Đã đóng';
  }
}
