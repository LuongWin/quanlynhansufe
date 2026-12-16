import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CapNhatGiaiDoanRequest,
  GiaiDoanDto,
  TaoGiaiDoanRequest,
  ThaoTacGiaiDoanLyDoRequest
} from '../../models/giai-doan.model';
import { ChuanHoaIfMatch } from '../../models/phan-quyen-du-an.model';

@Injectable({ providedIn: 'root' })
export class GiaiDoanService {
  private http = inject(HttpClient);

  /// <summary>Tạo URL gốc giai đoạn theo mã dự án.</summary>
  private diaChiGoc(duAnId: string): string {
    return `${environment.apiUrl}/du-an/${duAnId}/giai-doan`;
  }

  /// <summary>Tạo header If-Match từ phiên bản hiện tại của giai đoạn.</summary>
  private taoHeaderPhienBan(phienBan?: string): Record<string, string> {
    const ifMatch = ChuanHoaIfMatch(phienBan);
    return ifMatch ? { 'If-Match': ifMatch } : {};
  }

  /// <summary>Lấy danh sách các giai đoạn thuộc một dự án.</summary>
  layDanhSach(duAnId: string): Observable<GiaiDoanDto[]> {
    return this.http.get<GiaiDoanDto[] | { danhSach: GiaiDoanDto[] }>(this.diaChiGoc(duAnId)).pipe(
      map(kq => Array.isArray(kq) ? kq : (kq?.danhSach || []))
    );
  }

  /// <summary>Tạo mới một giai đoạn trong dự án.</summary>
  taoGiaiDoan(duAnId: string, request: TaoGiaiDoanRequest, maYeuCau?: string): Observable<GiaiDoanDto> {
    const r = request as any;
    const payload = { ...r, ngayHanChot: r.ngayHanChot || r.ngayKetThucDuKien };
    return this.http.post<GiaiDoanDto>(this.diaChiGoc(duAnId), payload, {
      headers: maYeuCau ? { 'Idempotency-Key': maYeuCau } : {}
    });
  }

  /// <summary>Cập nhật thông tin giai đoạn kèm khóa lạc quan If-Match.</summary>
  capNhatGiaiDoan(
    duAnId: string,
    giaiDoanId: string,
    request: CapNhatGiaiDoanRequest,
    phienBan?: string
  ): Observable<GiaiDoanDto> {
    const r = request as any;
    const payload = { ...r, ngayHanChot: r.ngayHanChot || r.ngayKetThucDuKien };
    return this.http.put<GiaiDoanDto>(`${this.diaChiGoc(duAnId)}/${giaiDoanId}`, payload, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Tạm dừng giai đoạn kèm lý do và If-Match.</summary>
  tamDung(duAnId: string, giaiDoanId: string, lyDo: string, phienBan?: string): Observable<GiaiDoanDto> {
    const payload: ThaoTacGiaiDoanLyDoRequest = { lyDo };
    return this.http.post<GiaiDoanDto>(`${this.diaChiGoc(duAnId)}/${giaiDoanId}/tam-dung`, payload, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Đóng giai đoạn khi đã hoàn thành kèm If-Match.</summary>
  dongGiaiDoan(duAnId: string, giaiDoanId: string, phienBan?: string): Observable<GiaiDoanDto> {
    return this.http.post<GiaiDoanDto>(`${this.diaChiGoc(duAnId)}/${giaiDoanId}/dong`, {}, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Mở lại giai đoạn đang tạm dừng hoặc đã đóng kèm lý do bắt buộc và If-Match.</summary>
  moLaiGiaiDoan(duAnId: string, giaiDoanId: string, lyDo: string, phienBan?: string): Observable<GiaiDoanDto> {
    const payload: ThaoTacGiaiDoanLyDoRequest = { lyDo };
    return this.http.post<GiaiDoanDto>(`${this.diaChiGoc(duAnId)}/${giaiDoanId}/mo-lai`, payload, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }

  /// <summary>Xóa mềm giai đoạn kèm If-Match.</summary>
  xoaGiaiDoan(duAnId: string, giaiDoanId: string, phienBan?: string): Observable<void> {
    return this.http.delete<void>(`${this.diaChiGoc(duAnId)}/${giaiDoanId}`, {
      headers: this.taoHeaderPhienBan(phienBan)
    });
  }
}
