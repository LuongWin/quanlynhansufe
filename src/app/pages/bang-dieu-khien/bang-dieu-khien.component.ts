import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { XacThucStore } from '../../store/xac-thuc.store';
import { PhanQuyenStore } from '../../store/phan-quyen.store';
import { PhanQuyenDuAnStore } from '../../store/phan-quyen-du-an.store';
import { NhanVienService } from '../../core/services/nhan-vien.service';
import { PhongBan, PhongBanService } from '../../core/services/phong-ban.service';
import { DuAnService } from '../../core/services/du-an.service';
import { CongViecService } from '../../core/services/cong-viec.service';
import { DonTuResponse, DonTuService } from '../../core/services/don-tu.service';
import { QuanLyThongBaoService, ThongBaoCaNhanDto } from '../../core/services/quan-ly-thong-bao.service';
import { VanBanThuanPipe } from '../../core/pipes/van-ban-thuan.pipe';
import { DuAn, TrangThaiDuAn } from '../../models/du-an.model';
import { CongViecDto, NhanMucUuTien, NhanTrangThaiCongViec, ChuanHoaMucUuTien } from '../../models/cong-viec.model';

interface LatCatDonut {
  ma: string;
  nhan: string;
  soLuong: number;
  phanTram: number;
  mau: string;
  chuVi: number;
  doDai: number;
  doLech: number;
}

interface CotDocDuLieu {
  id: string;
  nhan: string;
  nhanNgan: string;
  giaTri: number;
  phanTramChieuCao: number;
  mau: string;
  duongDan?: string;
}

interface DiemXuHuongThang {
  nhan: string;
  congViec: number;
  donTu: number;
  x: number;
  yCongViec: number;
  yDonTu: number;
}

@Component({
  selector: 'app-bang-dieu-khien',
  standalone: true,
  imports: [CommonModule, RouterLink, VanBanThuanPipe],
  templateUrl: './bang-dieu-khien.component.html',
  styleUrl: './bang-dieu-khien.component.css'
})
export class BangDieuKhienComponent implements OnInit, OnDestroy {
  private xacThuc = inject(XacThucStore);
  readonly quyen = inject(PhanQuyenStore);
  readonly quyenDuAn = inject(PhanQuyenDuAnStore);
  private nhanVienService = inject(NhanVienService);
  private phongBanService = inject(PhongBanService);
  private duAnService = inject(DuAnService);
  private congViecService = inject(CongViecService);
  private donTuService = inject(DonTuService);
  private thongBaoService = inject(QuanLyThongBaoService);

  // Đồng hồ thời gian thực
  readonly gioHienTai = signal<Date>(new Date());
  private boDemGio?: ReturnType<typeof setInterval>;

  // Trạng thái tải dữ liệu
  readonly dangTai = signal(true);
  readonly lanCapNhatCuoi = signal<Date | null>(null);

  // Dữ liệu thô từ 4 microservices (0 sửa BE)
  readonly tongNhanVien = signal(0);
  readonly nhanVienHoatDong = signal(0);
  readonly nhanVienBiKhoa = signal(0);
  readonly danhSachPhongBan = signal<PhongBan[]>([]);
  readonly danhSachDuAn = signal<DuAn[]>([]);
  readonly danhSachCongViecQuanLy = signal<CongViecDto[]>([]);
  readonly danhSachCongViecCaNhan = signal<CongViecDto[]>([]);
  readonly danhSachDonChoDuyet = signal<DonTuResponse[]>([]);
  readonly danhSachDonCuaToi = signal<DonTuResponse[]>([]);
  readonly danhSachThongBao = signal<ThongBaoCaNhanDto[]>([]);

  // Trạng thái tương tác trên các biểu đồ & tab
  readonly latCatDangDiChuot = signal<string | null>(null);
  readonly thangDangDiChuot = signal<number | null>(null);
  readonly tabPheDuyet = signal<'don-tu' | 'cong-viec'>('don-tu');

  readonly NhanTrangThaiCongViec = NhanTrangThaiCongViec;
  readonly NhanMucUuTien = NhanMucUuTien;
  readonly ChuanHoaMucUuTien = ChuanHoaMucUuTien;

  /// <summary>Xác định vai trò Quản trị / Quản lý để chỉ gọi API quản trị khi có quyền (tránh 403).</summary>
  readonly laQuanLy = computed(() => {
    const vaiTro = (this.xacThuc.currentUser()?.vaiTro || '').toLowerCase();
    return (
      vaiTro.includes('admin') ||
      vaiTro.includes('director') ||
      vaiTro.includes('manager') ||
      vaiTro.includes('hr') ||
      vaiTro.includes('quản trị') ||
      vaiTro.includes('giám đốc') ||
      vaiTro.includes('quản lý') ||
      vaiTro.includes('trưởng phòng')
    );
  });

  readonly hoTen = computed(() => this.xacThuc.currentUser()?.hoTen || 'Người dùng');
  readonly tenPhongBan = computed(() => this.xacThuc.currentUser()?.tenPhongBan || '');

  /// <summary>Lời chào theo khung giờ trong ngày.</summary>
  readonly loiChao = computed(() => {
    const gio = this.gioHienTai().getHours();
    if (gio >= 5 && gio < 12) return 'Chào buổi sáng';
    if (gio >= 12 && gio < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  });

  /// <summary>Biểu tượng nắng/trăng theo khung giờ.</summary>
  readonly bieuTuongBuoi = computed(() => {
    const gio = this.gioHienTai().getHours();
    if (gio >= 5 && gio < 12) return 'wb_sunny';
    if (gio >= 12 && gio < 18) return 'light_mode';
    return 'dark_mode';
  });

  /// <summary>Chuỗi ngày tháng Tiếng Việt chuẩn.</summary>
  readonly ngayThangViet = computed(() => {
    const d = this.gioHienTai();
    const thu = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][d.getDay()];
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${thu}, ${dd}/${mm}/${d.getFullYear()}`;
  });

  /// <summary>Phần trăm tiến độ ngày làm việc chuẩn (08:00 – 17:30).</summary>
  readonly tienDoNgayLamViec = computed(() => {
    const d = this.gioHienTai();
    const phut = d.getHours() * 60 + d.getMinutes();
    const batDau = 8 * 60;
    const ketThuc = 17 * 60 + 30;
    if (phut <= batDau) return 0;
    if (phut >= ketThuc) return 100;
    return Math.round(((phut - batDau) / (ketThuc - batDau)) * 100);
  });

  /// <summary>Tập công việc chính dùng để phân tích trên biểu đồ (Quản lý dùng tập quản lý, Nhân viên dùng cá nhân).</summary>
  readonly nguonCongViecBieuDo = computed(() =>
    this.laQuanLy() && this.danhSachCongViecQuanLy().length > 0
      ? this.danhSachCongViecQuanLy()
      : this.danhSachCongViecCaNhan()
  );

  /// <summary>Thống kê 4 chỉ số KPI tổng hợp.</summary>
  readonly kpi = computed(() => {
    const duAn = this.danhSachDuAn();
    const duAnDangChay = duAn.filter(d => d.trangThaiDuAn === TrangThaiDuAn.DangThucHien).length;
    const tienDoTb = duAn.length
      ? Math.round(duAn.reduce((tong, d) => tong + this.tinhTienDoDuAn(d), 0) / duAn.length)
      : 0;

    const cv = this.nguonCongViecBieuDo();
    const cvDangLam = cv.filter(t => t.trangThaiViec === 'DangLam').length;
    const cvChoDuyet = cv.filter(t => t.trangThaiViec === 'DanhGia').length;
    const cvHoanThanh = cv.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length;
    const tyLeHoanThanh = cv.length ? Math.round((cvHoanThanh / cv.length) * 100) : 0;

    const donCho = this.laQuanLy()
      ? this.danhSachDonChoDuyet().length
      : this.danhSachDonCuaToi().filter(d => d.trangThaiDon === 'ChoXetDuyet').length;
    const tinChuaDoc = this.danhSachThongBao().filter(t => !t.daDoc).length;
    const tyLeHoatDongNv = this.tongNhanVien()
      ? Math.round((this.nhanVienHoatDong() / this.tongNhanVien()) * 100)
      : 0;

    return {
      tongDuAn: duAn.length,
      duAnDangChay,
      tienDoTb,
      tongCongViec: cv.length,
      cvDangLam,
      cvChoDuyet,
      cvHoanThanh,
      tyLeHoanThanh,
      donCho,
      tongCanPheDuyet: donCho + cvChoDuyet,
      tinChuaDoc,
      tyLeHoatDongNv
    };
  });

  /// <summary>Biểu đồ 1: Donut Chart phân bổ trạng thái Công việc.</summary>
  readonly duLieuDonut = computed<LatCatDonut[]>(() => {
    const cv = this.nguonCongViecBieuDo();
    const tong = cv.length;
    const r = 64;
    const chuVi = 2 * Math.PI * r;
    const nhom = [
      { ma: 'ChuaNhan', nhan: 'Chưa nhận', mau: '#94A3B8', soLuong: cv.filter(t => t.trangThaiViec === 'ChuaNhan').length },
      { ma: 'DangLam', nhan: 'Đang làm', mau: '#2563EB', soLuong: cv.filter(t => t.trangThaiViec === 'DangLam').length },
      { ma: 'DanhGia', nhan: 'Chờ duyệt', mau: '#D97706', soLuong: cv.filter(t => t.trangThaiViec === 'DanhGia').length },
      { ma: 'HoanThanh', nhan: 'Hoàn thành / Đóng', mau: '#059669', soLuong: cv.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length }
    ];

    let tichLuy = 0;
    return nhom.map(item => {
      const phanTram = tong > 0 ? Math.round((item.soLuong / tong) * 100) : 0;
      const doDai = tong > 0 ? (item.soLuong / tong) * chuVi : 0;
      const doLech = -tichLuy;
      tichLuy += doDai;
      return { ...item, phanTram, chuVi, doDai, doLech };
    });
  });

  /// <summary>Thông tin hiển thị ở tâm Donut Chart (cập nhật động khi di chuột).</summary>
  readonly tamDonut = computed(() => {
    const maHover = this.latCatDangDiChuot();
    const ds = this.duLieuDonut();
    if (maHover) {
      const muc = ds.find(x => x.ma === maHover);
      if (muc) return { giaTri: muc.soLuong, nhan: muc.nhan, phu: `${muc.phanTram}%` };
    }
    const tong = this.nguonCongViecBieuDo().length;
    return { giaTri: tong, nhan: 'Tổng công việc', phu: `${this.kpi().tyLeHoanThanh}% xong` };
  });

  /// <summary>Biểu đồ 2: Top 6 Dự án kèm thanh tiến độ ngang (%).</summary>
  readonly topDuAnTienDo = computed(() => {
    return [...this.danhSachDuAn()]
      .map(da => {
        const cvDuAn = this.nguonCongViecBieuDo().filter(t => t.duAnId === da.id);
        const tongViec = da.tongSoViec ?? cvDuAn.length;
        const daDong = da.soViecDaDong ?? cvDuAn.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length;
        const phanTram = this.tinhTienDoDuAn(da);
        return { duAn: da, tongViec, daDong, phanTram };
      })
      .sort((a, b) => b.phanTram - a.phanTram)
      .slice(0, 6);
  });

  /// <summary>Biểu đồ 3: Cột dọc Nhân sự theo Phòng ban (Quản lý) hoặc Trạng thái Đơn từ (Nhân viên).</summary>
  readonly duLieuCotDoc = computed<CotDocDuLieu[]>(() => {
    const bangMau = ['#059669', '#0D9488', '#2563EB', '#4F46E5', '#D97706', '#0891B2'];
    if (this.laQuanLy() && this.danhSachPhongBan().length > 0) {
      const topPb = [...this.danhSachPhongBan()]
        .sort((a, b) => (b.soLuongNhanVien || 0) - (a.soLuongNhanVien || 0))
        .slice(0, 6);
      const max = Math.max(1, ...topPb.map(p => p.soLuongNhanVien || 0));
      return topPb.map((pb, idx) => ({
        id: pb.id,
        nhan: pb.tenPhongBan,
        nhanNgan: pb.maPhongBan || pb.tenPhongBan.slice(0, 8),
        giaTri: pb.soLuongNhanVien || 0,
        phanTramChieuCao: Math.max(8, Math.round(((pb.soLuongNhanVien || 0) / max) * 100)),
        mau: bangMau[idx % bangMau.length],
        duongDan: `/phong-ban/${pb.id}`
      }));
    }

    const don = this.danhSachDonCuaToi();
    const nhomDon = [
      { id: 'ChoXetDuyet', nhan: 'Chờ duyệt', nhanNgan: 'Chờ duyệt', giaTri: don.filter(d => d.trangThaiDon === 'ChoXetDuyet').length, mau: '#D97706' },
      { id: 'DaDuyet', nhan: 'Đã duyệt', nhanNgan: 'Đã duyệt', giaTri: don.filter(d => d.trangThaiDon === 'DaDuyet').length, mau: '#059669' },
      { id: 'TuChoi', nhan: 'Từ chối', nhanNgan: 'Từ chối', giaTri: don.filter(d => d.trangThaiDon === 'TuChoi').length, mau: '#DC2626' },
      { id: 'DaHuy', nhan: 'Đã hủy', nhanNgan: 'Đã hủy', giaTri: don.filter(d => d.trangThaiDon === 'DaHuy').length, mau: '#94A3B8' }
    ];
    const maxDon = Math.max(1, ...nhomDon.map(x => x.giaTri));
    return nhomDon.map(x => ({
      ...x,
      phanTramChieuCao: x.giaTri > 0 ? Math.max(12, Math.round((x.giaTri / maxDon) * 100)) : 6
    }));
  });

  /// <summary>Biểu đồ 4: Đường xu hướng 6 tháng gần nhất (Công việc vs Đơn từ).</summary>
  readonly duLieuXuHuong = computed(() => {
    const homNay = new Date();
    const cacThang: Array<{ nam: number; thang: number; nhan: string; congViec: number; donTu: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(homNay.getFullYear(), homNay.getMonth() - i, 1);
      cacThang.push({
        nam: d.getFullYear(),
        thang: d.getMonth(),
        nhan: `T${d.getMonth() + 1}`,
        congViec: 0,
        donTu: 0
      });
    }

    for (const cv of this.nguonCongViecBieuDo()) {
      const moc = cv.ngayTao || cv.ngayBatDau;
      if (!moc) continue;
      const d = new Date(moc);
      const muc = cacThang.find(m => m.nam === d.getFullYear() && m.thang === d.getMonth());
      if (muc) muc.congViec++;
    }

    const nguonDon = this.laQuanLy()
      ? [...this.danhSachDonChoDuyet(), ...this.danhSachDonCuaToi()]
      : this.danhSachDonCuaToi();
    const daDemDon = new Set<string>();
    for (const don of nguonDon) {
      if (daDemDon.has(don.id)) continue;
      daDemDon.add(don.id);
      const moc = don.ngayTao || don.tuNgay;
      if (!moc) continue;
      const d = new Date(moc);
      const muc = cacThang.find(m => m.nam === d.getFullYear() && m.thang === d.getMonth());
      if (muc) muc.donTu++;
    }

    const maxVal = Math.max(4, ...cacThang.map(m => Math.max(m.congViec, m.donTu)));
    const w = 440;
    const h = 155;
    const padX = 28;
    const padY = 18;
    const stepX = (w - padX * 2) / (cacThang.length - 1);

    const diem: DiemXuHuongThang[] = cacThang.map((m, idx) => ({
      nhan: m.nhan,
      congViec: m.congViec,
      donTu: m.donTu,
      x: Math.round(padX + idx * stepX),
      yCongViec: Math.round(h - padY - (m.congViec / maxVal) * (h - padY * 2)),
      yDonTu: Math.round(h - padY - (m.donTu / maxVal) * (h - padY * 2))
    }));

    const duongCongViec = diem.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yCongViec}`).join(' ');
    const vungCongViec = `${duongCongViec} L ${diem[diem.length - 1].x} ${h - padY} L ${diem[0].x} ${h - padY} Z`;
    const duongDonTu = diem.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yDonTu}`).join(' ');

    return { diem, duongCongViec, vungCongViec, duongDonTu, maxVal, w, h, padY };
  });

  /// <summary>Top 5 công việc cá nhân ưu tiên / sắp hết hạn.</summary>
  readonly viecSapDenHan = computed(() => {
    return [...this.danhSachCongViecCaNhan()]
      .filter(t => t.trangThaiViec !== 'HoanThanh' && t.trangThaiViec !== 'DaDong')
      .sort((a, b) => {
        const ha = a.ngayHanChot ? new Date(a.ngayHanChot).getTime() : Number.MAX_SAFE_INTEGER;
        const hb = b.ngayHanChot ? new Date(b.ngayHanChot).getTime() : Number.MAX_SAFE_INTEGER;
        return ha - hb;
      })
      .slice(0, 5);
  });

  /// <summary>Top 5 công việc đang chờ quản lý duyệt & chấm điểm 1–5.</summary>
  readonly viecChoDuyet = computed(() =>
    this.danhSachCongViecQuanLy()
      .filter(t => t.trangThaiViec === 'DanhGia')
      .slice(0, 5)
  );

  /// <summary>Khởi động đồng hồ thời gian thực và nạp dữ liệu song song từ 4 microservices.</summary>
  ngOnInit(): void {
    this.boDemGio = setInterval(() => this.gioHienTai.set(new Date()), 1000);
    this.taiDuLieuTongQuan();
  }

  /// <summary>Giải phóng bộ đếm đồng hồ khi rời trang.</summary>
  ngOnDestroy(): void {
    if (this.boDemGio) clearInterval(this.boDemGio);
  }

  /// <summary>Gọi song song (forkJoin) các API sẵn có theo đúng quyền tài khoản, không gây 403.</summary>
  taiDuLieuTongQuan(): void {
    this.dangTai.set(true);
    const laQl = this.laQuanLy();

    forkJoin({
      nhanVien: laQl
        ? this.nhanVienService.layDanhSachNhanVien(1, 1).pipe(catchError(() => of(null)))
        : of(null),
      phongBan: laQl
        ? this.phongBanService.layDanhSachPhongBan(1, 50).pipe(catchError(() => of(null)))
        : of(null),
      duAn: this.duAnService.layDanhSachDuAn().pipe(catchError(() => of([] as DuAn[]))),
      congViecQuanLy: laQl
        ? this.congViecService.layDanhSachQuanLy({ soLuong: 200 }).pipe(catchError(() => of([] as CongViecDto[])))
        : of([] as CongViecDto[]),
      congViecCaNhan: this.congViecService.layDanhSachCaNhan({ soLuong: 50 }).pipe(catchError(() => of([] as CongViecDto[]))),
      donChoDuyet: laQl
        ? this.donTuService.layDanhSachChoDuyet(1, 50).pipe(catchError(() => of(null)))
        : of(null),
      donCuaToi: this.donTuService.layDanhSachCuaToi(1, 50).pipe(catchError(() => of(null))),
      thongBao: this.thongBaoService.layDanhSachCuaToi(1, 5).pipe(catchError(() => of(null)))
    }).subscribe({
      next: kq => {
        if (kq.nhanVien) {
          this.tongNhanVien.set(kq.nhanVien.tongToanBo ?? kq.nhanVien.tongSoDong ?? 0);
          this.nhanVienHoatDong.set(kq.nhanVien.soLuongHoatDong ?? 0);
          this.nhanVienBiKhoa.set(kq.nhanVien.soLuongDaKhoa ?? 0);
        }
        this.danhSachPhongBan.set(kq.phongBan?.danhSach || []);
        this.danhSachDuAn.set(kq.duAn || []);
        this.danhSachCongViecQuanLy.set(kq.congViecQuanLy || []);
        this.danhSachCongViecCaNhan.set(kq.congViecCaNhan || []);
        this.danhSachDonChoDuyet.set(kq.donChoDuyet?.danhSach || []);
        this.danhSachDonCuaToi.set(kq.donCuaToi?.danhSach || []);
        this.danhSachThongBao.set(kq.thongBao?.danhSach || []);
        this.lanCapNhatCuoi.set(new Date());
        this.dangTai.set(false);
      },
      error: () => {
        this.dangTai.set(false);
      }
    });
  }

  /// <summary>Tính phần trăm tiến độ của một dự án (ưu tiên phanTramTienDo từ BE, fallback theo công việc).</summary>
  tinhTienDoDuAn(da: DuAn): number {
    if (typeof da.phanTramTienDo === 'number') return Math.min(100, Math.max(0, Math.round(da.phanTramTienDo)));
    const cv = this.nguonCongViecBieuDo().filter(t => t.duAnId === da.id);
    if (!cv.length) return da.trangThaiDuAn === TrangThaiDuAn.HoanThanh ? 100 : 0;
    const xong = cv.filter(t => t.trangThaiViec === 'HoanThanh' || t.trangThaiViec === 'DaDong').length;
    return Math.round((xong / cv.length) * 100);
  }

  /// <summary>Kiểm tra hạn công việc để gắn nhãn Quá hạn / Hôm nay / Bình thường.</summary>
  trangThaiHan(ngayHan?: string | null): 'qua-han' | 'hom-nay' | 'binh-thuong' {
    if (!ngayHan) return 'binh-thuong';
    const han = new Date(ngayHan).getTime();
    const hienTai = Date.now();
    if (han < hienTai) return 'qua-han';
    if (han - hienTai <= 24 * 3600 * 1000) return 'hom-nay';
    return 'binh-thuong';
  }
}
