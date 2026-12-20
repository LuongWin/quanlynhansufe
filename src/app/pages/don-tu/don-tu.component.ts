import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { DonTuService, DonTuResponse, TaoDonTuRequest, DuyetDonTuRequest, TienTrinhThongBaoResponse, LichSuDonTuResponse } from '../../core/services/don-tu.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { Subscription } from 'rxjs';
import { TepDinhKemComponent } from '../../shared/components/tep-dinh-kem/tep-dinh-kem.component';
import { environment } from '../../../environments/environment';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-don-tu',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent, TepDinhKemComponent],
  templateUrl: './don-tu.component.html',
  styleUrl: './don-tu.component.css'
})
export class DonTuComponent implements OnInit, OnDestroy {
  readonly apiUrl = environment.apiUrl;
  donXemTep = signal<DonTuResponse | null>(null);
  private donTuService = inject(DonTuService);
  private thongBaoService = inject(ThongBaoService);
  private authStore = inject(XacThucStore);
  private fb = inject(FormBuilder);

  // Subscription cho sự kiện đơn từ mới
  private donTuMoiSubscription: Subscription | null = null;
  private taiLaiTimer: ReturnType<typeof setTimeout> | null = null;

  vaiTro = computed(() => this.authStore.currentUser()?.vaiTro || '');
  coQuyenDuyetDon = computed(() => {
    const role = this.vaiTro().toLowerCase();
    return role.includes('admin') || role.includes('manager') || role.includes('quản lý') || role.includes('trưởng phòng') || role.includes('hr') || role.includes('director') || role.includes('giám đốc');
  });

  activeTab = signal<'cua-toi' | 'cho-duyet'>('cua-toi');
  boLocChucVu = signal<'tat-ca' | 'nhan-vien' | 'quan-ly'>('tat-ca');
  
  danhSachCuaToi = signal<DonTuResponse[]>([]);
  danhSachChoDuyet = signal<DonTuResponse[]>([]);
  
  danhSachChoDuyetHienThi = computed(() => {
    const list = this.danhSachChoDuyet();
    const filter = this.boLocChucVu();
    if (filter === 'nhan-vien') {
      return list.filter(item => !item.laQuanLy);
    } else if (filter === 'quan-ly') {
      return list.filter(item => item.laQuanLy);
    }
    return list;
  });

  soLuongDonNhanVien = computed(() => this.danhSachChoDuyet().filter(i => !i.laQuanLy).length);
  soLuongDonQuanLy = computed(() => this.danhSachChoDuyet().filter(i => i.laQuanLy).length);

  chonBoLocChucVu(loai: 'tat-ca' | 'nhan-vien' | 'quan-ly') {
    this.boLocChucVu.set(loai);
  }
  
  isLoading = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  loiTaiDuLieu = signal('');
  private maYeuCau = '';
  private noiDungDaGui = '';
  
  isDrawerOpen = signal(false);
  isDuyetDrawerOpen = signal(false);
  
  donTuSelected = signal<DonTuResponse | null>(null);
  donXemTienTrinh = signal<DonTuResponse | null>(null);
  tienTrinhThongBao = signal<TienTrinhThongBaoResponse[]>([]);
  dangTaiTienTrinh = signal(false);
  dangThuLai = signal(false);
  loiTienTrinh = signal('');
  private tienTrinhSubscription: Subscription | null = null;
  donXemLichSu = signal<DonTuResponse | null>(null);
  lichSuDon = signal<LichSuDonTuResponse[]>([]);
  dangTaiLichSu = signal(false);
  loiLichSu = signal('');
  private lichSuSubscription: Subscription | null = null;

  /** Mở trạng thái gửi thông báo của đúng đơn được chọn. */
  moTienTrinh(don: DonTuResponse): void {
    this.dongTienTrinh();
    this.donXemTienTrinh.set(don);
    this.taiTienTrinh();
  }

  /** Đóng và hủy yêu cầu đang đọc để dữ liệu cũ không xuất hiện ở đơn khác. */
  dongTienTrinh(): void {
    this.tienTrinhSubscription?.unsubscribe();
    this.donXemTienTrinh.set(null);
    this.tienTrinhThongBao.set([]);
    this.dangThuLai.set(false);
    this.loiTienTrinh.set('');
  }

  /** Cập nhật kết quả xác nhận, hiển thị lỗi riêng thay vì coi lỗi tải là đã gửi. */
  taiTienTrinh(): void {
    const don = this.donXemTienTrinh();
    if (!don) return;
    this.tienTrinhSubscription?.unsubscribe();
    this.dangTaiTienTrinh.set(true);
    this.loiTienTrinh.set('');
    this.tienTrinhSubscription = this.donTuService.layTienTrinhThongBao(don.id).subscribe({
      next: ds => { this.tienTrinhThongBao.set(ds); this.dangTaiTienTrinh.set(false); },
      error: err => {
        this.loiTienTrinh.set(err.error?.message || 'Chưa tải được trạng thái thông báo. Vui lòng cập nhật lại.');
        this.dangTaiTienTrinh.set(false);
      }
    });
  }

  /** Yêu cầu phục hồi bước đang chờ; 202 chỉ xác nhận tiếp nhận, không có nghĩa người duyệt đã nhận tin. */
  thuLaiTienTrinh(t: TienTrinhThongBaoResponse): void {
    if (this.dangThuLai()) return;
    this.dangThuLai.set(true);
    this.donTuService.thuLaiThongBao(t.donTuId, t.maSuKien).subscribe({
      next: () => {
        if (this.donXemTienTrinh()?.id !== t.donTuId) return;
        this.dangThuLai.set(false);
        this.taiTienTrinh();
      },
      error: err => {
        if (this.donXemTienTrinh()?.id !== t.donTuId) return;
        this.dangThuLai.set(false);
        this.loiTienTrinh.set(err.error?.message || 'Chưa tiếp nhận được yêu cầu thử lại.');
      }
    });
  }

  /** Tên thay đổi đơn hiển thị cho người dùng trong tiến trình. */
  tenBuocThongBao(hanhDong: string): string {
    return ({ Tao: 'Nộp đơn', Duyet: 'Duyệt đơn', TuChoi: 'Từ chối đơn', Huy: 'Hủy đơn' } as Record<string, string>)[hanhDong] || hanhDong;
  }

  /// Mở hộp thoại lịch sử xử lý của đơn được chọn.
  moLichSu(don: DonTuResponse): void {
    this.dongLichSu();
    this.donXemLichSu.set(don);
    this.taiLichSu();
  }

  /// Đóng hộp thoại lịch sử và hủy request đang chạy nếu có.
  dongLichSu(): void {
    this.lichSuSubscription?.unsubscribe();
    this.donXemLichSu.set(null);
    this.lichSuDon.set([]);
    this.dangTaiLichSu.set(false);
    this.loiLichSu.set('');
  }

  /// Tải lại lịch sử tạo, duyệt, từ chối hoặc hủy của đơn hiện tại.
  taiLichSu(): void {
    const don = this.donXemLichSu();
    if (!don) return;
    this.lichSuSubscription?.unsubscribe();
    this.dangTaiLichSu.set(true);
    this.loiLichSu.set('');
    this.lichSuSubscription = this.donTuService.layLichSuDonTu(don.id).subscribe({
      next: ds => {
        if (this.donXemLichSu()?.id !== don.id) return;
        this.lichSuDon.set(ds);
        this.dangTaiLichSu.set(false);
      },
      error: err => {
        if (this.donXemLichSu()?.id !== don.id) return;
        this.loiLichSu.set(err.error?.message || 'Chưa tải được lịch sử xử lý đơn. Vui lòng thử lại.');
        this.dangTaiLichSu.set(false);
      }
    });
  }

  /// Kiểm tra lý do không chỉ chứa toàn khoảng trắng.
  private static kiemTraLyDoKhongRong(control: AbstractControl): ValidationErrors | null {
    if (typeof control.value === 'string' && control.value.length > 0 && control.value.trim().length === 0) {
      return { lyDoRong: true };
    }
    return null;
  }

  /// Kiểm tra ngày kết thúc không nhỏ hơn ngày bắt đầu.
  private static kiemTraKhoangNgayHopLe(group: AbstractControl): ValidationErrors | null {
    const tuNgay = group.get('tuNgay')?.value;
    const denNgay = group.get('denNgay')?.value;
    if (tuNgay && denNgay && denNgay < tuNgay) {
      return { khoangNgayKhongHopLe: true };
    }
    return null;
  }

  donTuForm: FormGroup = this.fb.group({
    loaiDon: [0, Validators.required],
    tuNgay: ['', Validators.required],
    denNgay: ['', Validators.required],
    lyDo: ['', [Validators.required, Validators.maxLength(500), DonTuComponent.kiemTraLyDoKhongRong]]
  }, { validators: DonTuComponent.kiemTraKhoangNgayHopLe });

  duyetForm: FormGroup = this.fb.group({
    trangThai: [1, Validators.required], // 1: Duyệt, 2: Từ chối
    ghiChu: ['']
  });

  ngOnInit(): void {
    this.loadData();
    
    // Subscribe đến sự kiện đơn từ mới từ SignalR
    this.donTuMoiSubscription = this.thongBaoService.donTuMoi$.subscribe((event) => {
      console.log('🔔 [DonTuComponent] Nhận sự kiện đơn từ mới:', event);
      
      // Reload danh sách đơn chờ duyệt (auto-update)
      if (this.activeTab() === 'cho-duyet') {
        this.loadData();
      } else {
        // Nếu đang xem "Đơn của tôi", vẫn reload để cập nhật trạng thái
        if (this.taiLaiTimer) clearTimeout(this.taiLaiTimer);
        this.taiLaiTimer = setTimeout(() => this.loadData(), 1000);
      }
    });
  }

  ngOnDestroy(): void {
    // Cleanup subscription
    this.donTuMoiSubscription?.unsubscribe();
    if (this.taiLaiTimer) {
      clearTimeout(this.taiLaiTimer);
      this.taiLaiTimer = null;
    }
    this.dongTienTrinh();
    this.dongLichSu();
  }

  loadData() {
    this.isLoading.set(true);
    this.loiTaiDuLieu.set('');
    if (this.activeTab() === 'cua-toi') {
      this.donTuService.layDanhSachCuaToi(1, 100).subscribe({
        next: (res) => {
          this.danhSachCuaToi.set(res.danhSach);
          this.isLoading.set(false);
        },
        error: (err) => {
          console.error(err);
          this.loiTaiDuLieu.set(err.error?.message || 'Không tải được đơn nghỉ phép. Vui lòng thử lại.');
          this.isLoading.set(false);
        }
      });
    } else {
      this.donTuService.layDanhSachChoDuyet(1, 100).subscribe({
        next: (res) => {
          this.danhSachChoDuyet.set(res.danhSach);
          this.isLoading.set(false);
        },
        error: (err) => {
          console.error(err);
          this.loiTaiDuLieu.set(err.error?.message || 'Không tải được đơn chờ duyệt. Vui lòng thử lại.');
          this.isLoading.set(false);
        }
      });
    }
  }

  switchTab(tab: 'cua-toi' | 'cho-duyet') {
    this.activeTab.set(tab);
    this.loadData();
  }

  // ---- Đơn của tôi ----
  openAddDrawer() {
    this.maYeuCau = '';
    this.noiDungDaGui = '';
    this.donTuForm.reset({ loaiDon: 0 });
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
  }

  onSubmit() {
    if (this.donTuForm.invalid) {
      this.donTuForm.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    const formValue = this.donTuForm.value;
    const req: TaoDonTuRequest = {
      loaiDon: Number(formValue.loaiDon),
      tuNgay: formValue.tuNgay,
      denNgay: formValue.denNgay,
      lyDo: String(formValue.lyDo || '').trim()
    };

    const noiDung = JSON.stringify(req);
    if (!this.maYeuCau || noiDung !== this.noiDungDaGui) {
      this.maYeuCau = crypto.randomUUID();
      this.noiDungDaGui = noiDung;
    }
    this.donTuService.taoDonTu(req, this.maYeuCau).subscribe({
      next: (don) => {
        this.thongBaoService.success('Đã lưu đơn', 'Đơn đã được lưu. Mở Tiến trình thông báo để xem xác nhận gửi đến người duyệt.');
        this.donXemTep.set(don);
        this.closeDrawer();
        this.loadData();
        this.isSubmitting.set(false);
      },
      error: (err) => {
        const msg = err.error?.message || 'Có lỗi xảy ra khi tạo đơn';
        this.thongBaoService.error('Lỗi', msg);
        this.isSubmitting.set(false);
      }
    });
  }

  huyDon(id: string) {
    if (!confirm('Bạn có chắc chắn muốn hủy đơn này?')) return;
    const phienBan = this.danhSachCuaToi().find(don => don.id === id)?.phienBan;
    this.donTuService.huyDonTu(id, phienBan).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Hủy đơn thành công');
        this.loadData();
      },
      error: (err) => {
        const msg = err.error?.message || 'Không thể hủy đơn này';
        this.thongBaoService.error('Lỗi', msg);
      }
    });
  }

  // ---- Duyệt đơn ----
  openDuyetDrawer(don: DonTuResponse) {
    this.donTuSelected.set(don);
    this.duyetForm.reset({ trangThai: 1 }); // Mặc định là duyệt
    this.isDuyetDrawerOpen.set(true);
  }

  closeDuyetDrawer() {
    this.isDuyetDrawerOpen.set(false);
    this.donTuSelected.set(null);
  }

  onSubmitDuyet() {
    if (this.duyetForm.invalid) return;
    const don = this.donTuSelected();
    if (!don) return;

    this.isSubmitting.set(true);
    const formValue = this.duyetForm.value;
    const req: DuyetDonTuRequest = {
      trangThai: Number(formValue.trangThai),
      ghiChu: formValue.ghiChu
    };

    this.donTuService.duyetDonTu(don.id, req, don.phienBan).subscribe({
      next: () => {
        this.thongBaoService.success('Thành công', 'Đã xử lý đơn thành công');
        this.closeDuyetDrawer();
        this.loadData();
        this.isSubmitting.set(false);
      },
      error: (err) => {
        const msg = err.error?.message || 'Lỗi khi xử lý đơn';
        this.thongBaoService.error('Lỗi', msg);
        this.isSubmitting.set(false);
      }
    });
  }

  // Utility
  getLoaiDonName(loai: string | number): string {
    switch (loai.toString()) {
      case '0':
      case 'NghiPhep': return 'Nghỉ phép';
      case '1':
      case 'NghiOm': return 'Nghỉ ốm';
      case '2':
      case 'NghiKhongLuong': return 'Nghỉ không lương';
      case '3':
      case 'CongTac': return 'Công tác';
      case '4':
      case 'NghiCheDo': return 'Nghỉ chế độ';
      case '5':
      case 'Khac': return 'Khác';
      default: return 'Không xác định';
    }
  }

  getTrangThaiBadge(tt: string): { label: string, class: string } {
    switch (tt) {
      case 'ChoXetDuyet': return { label: 'Chờ xét duyệt', class: 'badge-warning' };
      case 'DaDuyet': return { label: 'Đã duyệt', class: 'badge-success' };
      case 'TuChoi': return { label: 'Từ chối', class: 'badge-error' };
      case 'DaHuy': return { label: 'Đã hủy', class: 'badge-neutral' };
      default: return { label: tt, class: 'badge-neutral' };
    }
  }
}
