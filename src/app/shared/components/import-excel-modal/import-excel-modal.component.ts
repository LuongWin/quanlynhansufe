import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ChiTietLoiDongExcel {
  soDong: number;
  truongLoi: string;
  giaTriDauVao: string;
  thongDiepLoi: string;
}

export interface KetQuaNhapExcelDto {
  thanhCong: boolean;
  thongDiepChung: string;
  tongSoDong: number;
  soDongThanhCong: number;
  soDongThatBai: number;
  danhSachLoi: ChiTietLoiDongExcel[];
}

@Component({
  selector: 'app-import-excel-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './import-excel-modal.component.html'
})
export class ImportExcelModalComponent {
  // Inputs
  isOpen = input<boolean>(false);
  tieuDe = input<string>('Nhập dữ liệu từ Excel');
  moTa = input<string>('Tải lên bảng tính Excel để nhập dữ liệu hàng loạt vào hệ thống.');
  tenFileMau = input<string>('Mau_Nhap_Du_Lieu.xlsx');
  isUploading = input<boolean>(false);
  ketQuaNhap = input<KetQuaNhapExcelDto | null>(null);

  // Outputs
  close = output<void>();
  taiFileMau = output<void>();
  xacNhanUpload = output<File>();

  selectedFile = signal<File | null>(null);
  isDragging = signal<boolean>(false);
  fileError = signal<string | null>(null);

  onDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragging.set(false);

    if (e.dataTransfer && e.dataTransfer.files.length > 0) {
      this.validateAndSetFile(e.dataTransfer.files[0]);
    }
  }

  onFileSelected(e: Event) {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.validateAndSetFile(input.files[0]);
    }
  }

  validateAndSetFile(file: File) {
    this.fileError.set(null);
    const validExtensions = ['.xlsx', '.xls'];
    const fileName = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValid) {
      this.fileError.set('Chỉ chấp nhận file định dạng Excel (.xlsx hoặc .xls).');
      this.selectedFile.set(null);
      return;
    }

    if (file.size > 15 * 1024 * 1024) { // 15MB
      this.fileError.set('Dung lượng file vượt quá giới hạn cho phép (tối đa 15MB).');
      this.selectedFile.set(null);
      return;
    }

    this.selectedFile.set(file);
  }

  removeFile() {
    this.selectedFile.set(null);
    this.fileError.set(null);
  }

  onClose() {
    this.selectedFile.set(null);
    this.fileError.set(null);
    this.close.emit();
  }

  onTaiMau() {
    this.taiFileMau.emit();
  }

  onConfirm() {
    const file = this.selectedFile();
    if (file && !this.isUploading()) {
      this.xacNhanUpload.emit(file);
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(2) + ' ' + sizes[i];
  }
}
