import { Component, Input, OnChanges, SimpleChanges, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CuocTroChuyenDto, TinNhanResponse } from '../../../models/chat.model';
import { ChatService } from '../../../core/services/chat.service';
import { NhanVienService } from '../../../core/services/nhan-vien.service';
import { FileUploadService } from '../../../core/services/file-upload.service';
import { DuongDanAnhPipe } from '../../../core/pipes/duong-dan-anh.pipe';

@Component({
  selector: 'app-thong-tin-chi-tiet',
  standalone: true,
  imports: [CommonModule, DuongDanAnhPipe],
  templateUrl: './thong-tin-chi-tiet.component.html',
  styleUrl: './thong-tin-chi-tiet.component.css'
})
export class ThongTinChiTietComponent implements OnInit, OnChanges {
  @Input() conversation!: CuocTroChuyenDto;

  private chatService = inject(ChatService);
  private nhanVienService = inject(NhanVienService);
  private fileService = inject(FileUploadService);

  sharedFiles: any[] = [];
  groupMembers: any[] = [];
  allEmployees: any[] = [];

  // Preview Modal
  previewImageUrl: string | null = null;
  isPreviewOpen: boolean = false;

  openFile(file: any, event?: Event) {
    if (file.type === 'image') {
      this.previewImageUrl = file.url;
      this.isPreviewOpen = true;
    } else if (file.type === 'pdf') {
      window.open(file.url, '_blank');
    } else {
      this.downloadFile(file, event);
    }
  }

  downloadFile(file: any, event?: Event) {
    if (event) event.stopPropagation();
    const link = document.createElement('a');
    link.href = file.url;
    link.download = file.name || 'download';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  closePreview() {
    this.isPreviewOpen = false;
    this.previewImageUrl = null;
  }

  ngOnInit() {
    this.nhanVienService.layDanhSachNhanVienDeNhanTin().subscribe({
      next: (users) => {
        this.allEmployees = users;
        this.loadGroupMembers();
      },
      error: () => {}
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['conversation'] && this.conversation) {
      this.loadSharedFiles();
      this.loadGroupMembers();
    }
  }

  loadGroupMembers() {
    if (!this.conversation || this.conversation.loaiCuocTroChuyen !== 1 || !this.conversation.thanhVienIds) {
      this.groupMembers = [];
      return;
    }
    const memberIdSet = new Set(this.conversation.thanhVienIds.map(id => id.toLowerCase()));
    this.groupMembers = this.allEmployees.filter(emp => 
      (emp.taiKhoanId && memberIdSet.has(emp.taiKhoanId.toLowerCase())) ||
      (emp.id && memberIdSet.has(emp.id.toLowerCase()))
    );
  }

  loadSharedFiles() {
    this.chatService.getLichSuTinNhan(this.conversation.id, 0, 100).subscribe(messages => {
      this.sharedFiles = messages
        .filter(m => m.loaiNoiDung === 'file' && m.fileName && !m.daThuHoi)
        .map(m => {
          const extension = m.fileName?.split('.').pop()?.toLowerCase() || '';
          let type = 'other';
          if (['pdf'].includes(extension)) type = 'pdf';
          else if (['doc', 'docx'].includes(extension)) type = 'word';
          else if (['xls', 'xlsx', 'csv'].includes(extension)) type = 'excel';
          else if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(extension)) type = 'image';

          return {
            name: m.fileName,
            size: this.fileService.formatFileSize(m.fileSize || 0),
            time: new Date(m.thoiGianGui).toLocaleDateString('vi-VN'),
            type: type,
            url: m.fileUrl
          };
        });
    });
  }
}
