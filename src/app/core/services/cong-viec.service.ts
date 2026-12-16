import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BoLocCongViec,
  CapNhatTrangThaiCongViecRequest,
  ChuyenGiaiDoanCongViecRequest,
  CongViecDto,
  DuyetDongCongViecRequest,
  GiaoViecQuanLyRequest,
  TaoCongViecCaNhanRequest,
  TraLamLaiCongViecRequest
} from '../../models/cong-viec.model';
import { ChuanHoaIfMatch } from '../../models/phan-quyen-du-an.model';

@Injectable({ providedIn: 'root' })
export class CongViecService {
  private http = inject(HttpClient);
  private diaChi = `${environment.apiUrl}/cong-viec`;

  /// <summary>Tạo HttpParams chuẩn từ bộ lọc công việc.</summary>
  private taoThamSoLoc(boLoc?: BoLocCongViec): HttpParams {
    let params = new HttpParams();
    if (!boLoc) return params;
    if (boLoc.duAnId) params = params.set('duAnId', boLoc.duAnId);
    if (boLoc.giaiDoanId) params = params.set('giaiDoanId', boLoc.giaiDoanId);
    if (boLoc.loaiCongViec === 'trong-du-an') {
      params = params.set('ngoaiDuAn', 'false').set('loaiCongViec', 'TrongDuAn');
    } else if (boLoc.loaiCongViec === 'ngoai-du-an') {
      params = params.set('ngoaiDuAn', 'true').set('loaiCongViec', 'NgoaiDuAn');
    }
    if (boLoc.trangThai) params = params.set('trangThai', boLoc.trangThai);
    if (boLoc.tuKhoa?.trim()) params = params.set('tuKhoa', boLoc.tuKhoa.trim());
    if (boLoc.trang) params = params.set('trang', String(boLoc.trang));
    if (boLoc.soLuong) params = params.set('soLuong', String(boLoc.soLuong));
    return params;
  }

  /// <summary>Tạo header If-Match từ phiên bản công việc.</summary>
  private taoHeaderPhienBan(phienBan?: string): Record<string, string> {
    const ifMatch = ChuanHoaIfMatch(phienBan);
    return ifMatch ? { 'If-Match': ifMatch } : {};
  }

  /// <summary>Chuẩn hóa kết quả trả về dù API trả mảng trực tiếp hay đối tượng phân trang.</summary>
  private trichDanhSach(ketQua: CongViecDto[] | { danhSach?: CongViecDto[]; items?: CongViecDto[] } | null): CongViecDto[] {
    if (!ketQua) return [];
    if (Array.isArray(ketQua)) return ketQua;
    return ketQua.danhSach || ketQua.items || [];
  }

  /// <summary>Lấy danh sách công việc trên màn hình Quản lý & Giao việc.</summary>
  layDanhSachQuanLy(boLoc?: BoLocCongViec): Observable<CongViecDto[]> {
    return this.http
      .get<CongViecDto[] | { danhSach?: CongViecDto[] }>(`${this.diaChi}/quan-ly`, {
        params: this.taoThamSoLoc(boLoc)
      })
      .pipe(map(kq => this.trichDanhSach(kq)));
  }

  /// <summary>Chuyển mức ưu tiên FE (1=Thấp, 2=Trung bình, 3=Cao) sang enum BE (0, 1, 2).</summary>
  private quyDoiMucUuTien(giaTri: number): number {
    const so = Number(giaTri);
    if (so >= 3) return 2;
    if (so === 2) return 1;
    return 0;
  }

  /// <summary>Giao công việc mới (thuộc Dự án + Giai đoạn hoặc giao ngoài dự án).</summary>
  giaoViec(request: GiaoViecQuanLyRequest, maYeuCau?: string): Observable<CongViecDto> {
    const homNay = new Date().toISOString().substring(0, 10);
    const payload = {
      ...request,
      ngayBatDau: request.ngayBatDau || homNay,
      ngayHanChot: request.ngayHanChot || request.ngayBatDau || homNay,
      mucDoUuTien: this.quyDoiMucUuTien(request.mucDoUuTien)
    };
    return this.http.post<CongViecDto>(`${this.diaChi}/quan-ly/giao-viec`, payload, {
      headers: maYeuCau ? { 'Idempotency-Key': maYeuCau } : {}
    });
  }

  /// <summary>Lấy danh sách công việc cá nhân của người dùng hiện tại.</summary>
  layDanhSachCaNhan(boLoc?: BoLocCongViec): Observable<CongViecDto[]> {
    return this.http
      .get<CongViecDto[] | { danhSach?: CongViecDto[] }>(`${this.diaChi}/ca-nhan`, {
        params: this.taoThamSoLoc(boLoc)
      })
      .pipe(map(kq => this.trichDanhSach(kq)));
  }

  /// <summary>Tự tạo công việc cá nhân (có thể gắn Dự án + Giai đoạn hoặc ngoài dự án).</summary>
  tuTaoCongViec(request: TaoCongViecCaNhanRequest, maYeuCau?: string): Observable<CongViecDto> {
    const homNay = new Date().toISOString().substring(0, 10);
    const payload = {
      ...request,
      ngayBatDau: request.ngayBatDau || homNay,
      ngayHanChot: request.ngayHanChot || request.ngayBatDau || homNay,
      mucDoUuTien: this.quyDoiMucUuTien(request.mucDoUuTien)
    };
    return this.http.post<CongViecDto>(`${this.diaChi}/ca-nhan`, payload, {
      headers: maYeuCau ? { 'Idempotency-Key': maYeuCau } : {}
    });
  }

  /// <summary>Lấy thông tin chi tiết một công việc (bao gồm báo cáo kết quả, điểm, nhận xét).</summary>
  layChiTiet(id: string): Observable<CongViecDto> {
    return this.http.get<CongViecDto>(`${this.diaChi}/${id}`);
  }

  /// <summary>Cập nhật trạng thái hoặc nộp báo cáo kết quả công việc kèm If-Match.</summary>
  capNhatTrangThai(
    id: string,
    request: CapNhatTrangThaiCongViecRequest,
    phienBan?: string
  ): Observable<CongViecDto> {
    return this.http.put<CongViecDto>(`${this.diaChi}/${id}/trang-thai`, request, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Chuyển công việc sang giai đoạn khác trong cùng dự án kèm If-Match.</summary>
  chuyenGiaiDoan(id: string, giaiDoanMoiId: string | null, phienBan?: string): Observable<CongViecDto> {
    const payload: ChuyenGiaiDoanCongViecRequest = {
      giaiDoanId: giaiDoanMoiId,
      giaiDoanMoiId
    };
    return this.http.put<CongViecDto>(`${this.diaChi}/${id}/chuyen-giai-doan`, payload, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Duyệt và chấm điểm công việc từ 1 đến 5 kèm If-Match.</summary>
  duyetDong(id: string, request: DuyetDongCongViecRequest, phienBan?: string): Observable<CongViecDto> {
    return this.http.post<CongViecDto>(`${this.diaChi}/${id}/duyet-dong`, request, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Trả công việc chờ duyệt về trạng thái Đang làm kèm nhận xét/lý do và If-Match.</summary>
  traLamLai(id: string, lyDo: string, phienBan?: string): Observable<CongViecDto> {
    const payload: TraLamLaiCongViecRequest = {
      trangThaiMoi: 'DangLam',
      lyDo,
      nhanXet: lyDo
    };
    return this.http.put<CongViecDto>(`${this.diaChi}/${id}/trang-thai`, payload, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Tự hoàn tất công việc cá nhân ngoài dự án (chỉ áp dụng khi tuHoanTat === true).</summary>
  tuHoanTat(id: string, phienBan?: string): Observable<CongViecDto> {
    return this.http.post<CongViecDto>(`${this.diaChi}/${id}/tu-hoan-tat`, {}, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }
}
