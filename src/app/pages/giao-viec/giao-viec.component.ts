import { Component, OnInit, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GiaoViecService, GiaoViecResponse } from '../../services/giao-viec.service';
import { DuAnService } from '../../core/services/du-an.service';
import { ThongBaoService } from '../../core/services/thong-bao.service';
import { XacThucStore } from '../../store/xac-thuc.store';
import { TepDinhKemComponent } from '../../shared/components/tep-dinh-kem/tep-dinh-kem.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-giao-viec',
  standalone: true,
  imports: [CommonModule, FormsModule, TepDinhKemComponent],
  templateUrl: './giao-viec.component.html',
  styleUrls: ['./giao-viec.component.css']
})
export class GiaoViecComponent implements OnInit {
  readonly apiUrl = environment.apiUrl;
  @Input() duAnId: string = '';
  @Input() isProjectManager: boolean = false;
  @Input() isProjectMember: boolean = true;
  @Output() daThayDoi = new EventEmitter<void>();
  danhSachTask: GiaoViecResponse[] = [];
  thanhVienDuAn: any[] = [];
  
  // Form giao task
  showFormGiaoTask = false;
  dangGuiCongViec = false;
  private maYeuCauTao = '';
  private noiDungTao = '';
  formData = {
    nguoiNhanViecId: '',
    tieuDe: '',
    moTa: '',
    ngayBatDau: new Date().toISOString().substring(0, 10) as any,
    ngayHanChot: new Date().toISOString().substring(0, 10) as any,
    mucDoUuTien: 1
  };

  trangThaiOptions = [
    { value: 'ChuaNhan', label: 'Chưa nhận' },
    { value: 'DangLam', label: 'Đang làm' },
    { value: 'DanhGia', label: 'Đánh giá' },
    { value: 'HoanThanh', label: 'Hoàn thành' },
    { value: 'DaDong', label: 'Đã đóng' }
  ];

  private giaoViecService = inject(GiaoViecService);
  private duAnService = inject(DuAnService);
  private thongBaoService = inject(ThongBaoService);
  public xacThucStore = inject(XacThucStore);

  ngOnInit(): void {
    if (this.duAnId) {
      this.layDanhSachTask();
      this.layThanhVienDuAn();
    }
  }

  layDanhSachTask(): void {
    this.giaoViecService.layDanhSachDuAn(this.duAnId).subscribe({
      next: (data) => {
        this.danhSachTask = data;
      },
      error: (err) => {
        console.error('Lỗi khi lấy danh sách task:', err);
      }
    });
  }

  layThanhVienDuAn(): void {
    this.duAnService.layDanhSachThanhVien(this.duAnId).subscribe({
      next: (data) => {
        this.thanhVienDuAn = data;
      },
      error: (err) => {
        console.error('Lỗi khi lấy thành viên dự án:', err);
      }
    });
  }

  openFormGiaoTask(): void {
    if (!this.isProjectMember) {
      this.thongBaoService.warning('Chỉ xem', 'Bạn đang ở chế độ Khách (Viewer) nên không thể tạo task trong dự án.');
      return;
    }

    // Nếu là thành viên thông thường, tự động gán người nhận là chính mình
    if (!this.isProjectManager) {
      const currentEmpId = this.xacThucStore.currentUser()?.nhanVienId;
      if (currentEmpId) {
        this.formData.nguoiNhanViecId = currentEmpId;
      }
    }

    this.showFormGiaoTask = true;
  }

  closeFormGiaoTask(): void {
    this.showFormGiaoTask = false;
    this.resetForm();
  }

  submitGiaoTask(): void {
    if (!this.isProjectMember) {
      this.thongBaoService.error('Từ chối', 'Bạn chỉ có quyền xem, không thể thực hiện giao việc.');
      return;
    }

    if (!this.formData.nguoiNhanViecId) {
      this.thongBaoService.warning('Chưa chọn nhân viên', 'Vui lòng chọn người nhận task.');
      return;
    }

    if (!this.formData.tieuDe?.trim()) {
      this.thongBaoService.warning('Thiếu thông tin', 'Vui lòng nhập tiêu đề công việc.');
      return;
    }

    if (this.dangGuiCongViec) return;
    const noiDung = JSON.stringify(this.formData);
    if (!this.maYeuCauTao || this.noiDungTao !== noiDung) {
      this.maYeuCauTao = crypto.randomUUID(); this.noiDungTao = noiDung;
    }
    this.dangGuiCongViec = true;
    this.giaoViecService.taoGiaoViec(this.duAnId, this.formData, this.maYeuCauTao).subscribe({
      next: () => {
        this.dangGuiCongViec = false;
        this.thongBaoService.success('Thành công', 'Đã giao task mới thành công!');
        this.daThayDoi.emit();
        this.layDanhSachTask();
        this.closeFormGiaoTask();
      },
      error: (err) => {
        this.dangGuiCongViec = false;
        console.error('Lỗi khi giao task:', err);
        this.thongBaoService.error('Lỗi', err.error?.detail || err.error?.message || 'Không thể giao task.');
      }
    });
  }

  // Modal Chi tiết & Duyệt task
  showModalChiTiet = false;
  taskDangXem: GiaoViecResponse | null = null;
  isLoadingChiTietTask = false;

  showModalDuyet = false;
  taskDangDuyet: GiaoViecResponse | null = null;
  diemDanhGia: number = 5;
  nhanXetPM: string = 'Hoàn thành tốt công việc được giao.';

  // Modal Nộp Báo Cáo
  showModalNopBaoCao = false;
  taskDangNopBaoCao: GiaoViecResponse | null = null;
  noiDungBaoCao: string = '';

  isAssignee(task: GiaoViecResponse): boolean {
    const user = this.xacThucStore.currentUser();
    const currentEmpId = user?.nhanVienId || user?.taiKhoanId;
    return !!currentEmpId && task.nguoiNhanViecId === currentEmpId;
  }

  nhanViec(task: GiaoViecResponse): void {
    this.giaoViecService.capNhatTrangThai(task.id, { trangThaiMoi: 'DangLam' }, task.phienBan).subscribe({
      next: (ketQua) => {
        this.thongBaoService.success('Đã nhận việc', `Bạn đã nhận nhiệm vụ '${task.tieuDe}'. Trạng thái chuyển sang Đang làm.`);
        this.daThayDoi.emit();
        this.layDanhSachTask();
        if (this.showModalChiTiet && this.taskDangXem?.id === task.id) {
          this.taskDangXem = ketQua;
        }
      },
      error: (err) => {
        console.error('Lỗi khi nhận việc:', err);
        this.thongBaoService.error('Lỗi', err.error?.detail || err.error?.message || 'Không thể nhận việc.');
      }
    });
  }

  openModalNopBaoCao(task: GiaoViecResponse): void {
    this.taskDangNopBaoCao = task;
    this.noiDungBaoCao = '';
    this.showModalNopBaoCao = true;
  }

  closeModalNopBaoCao(): void {
    this.showModalNopBaoCao = false;
    this.taskDangNopBaoCao = null;
    this.noiDungBaoCao = '';
  }

  xacNhanNopBaoCao(): void {
    if (!this.taskDangNopBaoCao) return;

    this.giaoViecService.capNhatTrangThai(this.taskDangNopBaoCao.id, {
      trangThaiMoi: 'DanhGia',
      baoCaoKetQua: this.noiDungBaoCao
    }, this.taskDangNopBaoCao.phienBan).subscribe({
      next: (ketQua) => {
        this.thongBaoService.success('Đã nộp báo cáo', `Nhiệm vụ '${this.taskDangNopBaoCao?.tieuDe}' đã được nộp báo cáo kết quả và gửi yêu cầu duyệt tới Leader/PM.`);
        this.daThayDoi.emit();
        this.layDanhSachTask();
        if (this.showModalChiTiet && this.taskDangXem?.id === ketQua.id) this.taskDangXem = ketQua;
        this.closeModalNopBaoCao();
      },
      error: (err) => {
        console.error('Lỗi khi nộp báo cáo:', err);
        this.thongBaoService.error('Lỗi', err.error?.detail || err.error?.message || 'Không thể gửi yêu cầu duyệt.');
      }
    });
  }

  openModalDuyet(task: GiaoViecResponse): void {
    if (!this.isProjectManager) {
      this.thongBaoService.warning('Không có quyền', 'Chỉ PM hoặc Team Lead mới có quyền duyệt task.');
      return;
    }
    this.taskDangDuyet = task;
    this.diemDanhGia = 5;
    this.nhanXetPM = 'Hoàn thành tốt công việc được giao.';
    this.showModalDuyet = true;
  }

  closeModalDuyet(): void {
    this.showModalDuyet = false;
    this.taskDangDuyet = null;
  }

  xacNhanDuyetTask(): void {
    if (!this.taskDangDuyet) return;

    this.giaoViecService.duyetVaDongTask(this.taskDangDuyet.id, {
      diemDanhGia: Number(this.diemDanhGia),
      nhanXet: this.nhanXetPM
    }, this.taskDangDuyet.phienBan).subscribe({
      next: (ketQua) => {
        this.thongBaoService.success('Đã duyệt thành công', `Nhiệm vụ '${this.taskDangDuyet?.tieuDe}' đã được duyệt và đóng thành công.`);
        this.daThayDoi.emit();
        this.layDanhSachTask();
        this.closeModalDuyet();
        if (this.showModalChiTiet && this.taskDangXem?.id === ketQua.id) {
          this.closeModalChiTiet();
        }
      },
      error: (err) => {
        console.error('Lỗi khi duyệt task:', err);
        this.thongBaoService.error('Lỗi', err.error?.detail || err.error?.message || 'Không thể duyệt task.');
      }
    });
  }

  openModalChiTiet(task: GiaoViecResponse): void {
    this.taskDangXem = task;
    this.showModalChiTiet = true;
    this.isLoadingChiTietTask = true;

    // On-Demand Lazy Load: Gọi API để giải nén Báo cáo kết quả
    this.giaoViecService.layChiTietTask(task.id).subscribe({
      next: (detail) => {
        this.taskDangXem = detail;
        this.isLoadingChiTietTask = false;
      },
      error: (err) => {
        console.error('Lỗi khi tải chi tiết task:', err);
        this.isLoadingChiTietTask = false;
      }
    });
  }

  closeModalChiTiet(): void {
    this.showModalChiTiet = false;
    this.taskDangXem = null;
  }

  resetForm(): void {
    this.maYeuCauTao = '';
    this.noiDungTao = '';
    this.formData = {
      nguoiNhanViecId: '',
      tieuDe: '',
      moTa: '',
      ngayBatDau: new Date().toISOString().substring(0, 10) as any,
      ngayHanChot: new Date().toISOString().substring(0, 10) as any,
      mucDoUuTien: 1
    };
  }

  getVaiTroLabel(vaiTro: any): string {
    const val = Number(vaiTro);
    if (val === 1 || vaiTro === 'PM' || vaiTro === 'ProjectManager') return 'PM';
    if (val === 2 || vaiTro === 'TeamLead') return 'Team Lead';
    if (val === 3 || vaiTro === 'QA') return 'QA / Tester';
    if (val === 4 || vaiTro === 'BA') return 'BA';
    return 'Member';
  }

  getTenTrangThai(trangThai: string): string {
    const option = this.trangThaiOptions.find(x => x.value === trangThai);
    return option ? option.label : trangThai;
  }

  getMauSacTrangThai(trangThai: string): string {
    switch (trangThai) {
      case 'ChuaNhan': return '#FFC107'; // Vàng
      case 'DangLam': return '#17A2B8'; // Xanh dương
      case 'DanhGia': return '#6C63FF'; // Tím
      case 'HoanThanh': return '#28A745'; // Xanh
      case 'DaDong': return '#6C757D'; // Xám
      default: return '#999';
    }
  }
}
