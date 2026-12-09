import { Component, Input, OnChanges, SimpleChanges, ViewChild, ElementRef, inject, OnInit, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ChatService } from '../../../core/services/chat.service';
import { NhanVienService } from '../../../core/services/nhan-vien.service';
import { FileUploadService } from '../../../core/services/file-upload.service';
import { FileCompressionService } from '../../../core/services/file-compression.service';
import { CuocGoiService } from '../../../core/services/cuoc-goi.service';
import { ThongBaoService } from '../../../core/services/thong-bao.service';
import { XacThucStore } from '../../../store/xac-thuc.store';
import { FileMessageComponent } from './file-message.component';
import { CuocTroChuyenDto, TinNhanResponse } from '../../../models/chat.model';
import { Subscription, interval } from 'rxjs';

import { DuongDanAnhPipe } from '../../../core/pipes/duong-dan-anh.pipe';
import { DebounceInputDirective } from '../../../shared/directives/debounce-input.directive';

@Component({
  selector: 'app-khung-tro-chuyen',
  standalone: true,
  imports: [CommonModule, FormsModule, FileMessageComponent, DuongDanAnhPipe, DebounceInputDirective],
  templateUrl: './khung-tro-chuyen.component.html',
  styleUrl: './khung-tro-chuyen.component.css'
})
export class KhungTroChuyenComponent implements OnInit, OnChanges, OnDestroy {
  @Input() conversation!: CuocTroChuyenDto;
  @ViewChild('scrollMe') private myScrollContainer!: ElementRef;

  private chatService = inject(ChatService);
  private nhanVienService = inject(NhanVienService);
  private fileUploadService = inject(FileUploadService);
  private fileCompressionService = inject(FileCompressionService);
  private cuocGoiService = inject(CuocGoiService);
  private thongBaoService = inject(ThongBaoService);
  private router = inject(Router);
  private authStore = inject(XacThucStore);
  private sub = new Subscription();

  currentUserId = computed(() => this.authStore.currentUser()?.taiKhoanId || this.authStore.currentUser()?.nhanVienId);

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  messages: TinNhanResponse[] = [];
  newMessage: string = '';
  isSending: boolean = false;
  isUploadingFile: boolean = false;
  uploadProgress: number = 0;
  editingMessageId: string | null = null;

  // Pagination & Loading States
  isLoadingInitial: boolean = false;
  isLoadingOlderMessages: boolean = false;
  hasMoreOlderMessages: boolean = true;
  readonly pageSize: number = 30;

  // Scroll & Floating Action Button States
  isScrolledUp: boolean = false;
  newUnreadWhileScrolled: number = 0;

  // Sender name lookup map for group chat
  private userNamesMap: Map<string, string> = new Map<string, string>();
  allEmployees: any[] = [];

  // Group Members Modal States
  showGroupMembersModal: boolean = false;
  isAddingMembersView: boolean = false;
  searchMemberQuery: string = '';
  debouncedSearchMemberQuery: string = '';
  searchAvailableQuery: string = '';
  debouncedSearchAvailableQuery: string = '';
  selectedNewMemberIds: Set<string> = new Set<string>();
  isUpdatingMembers: boolean = false;

  onSearchMemberDebounced(val: string) {
    this.debouncedSearchMemberQuery = val;
  }

  onSearchAvailableDebounced(val: string) {
    this.debouncedSearchAvailableQuery = val;
  }

  // Image Viewer Modal States
  showImageModal: boolean = false;
  currentImageUrl: string = '';

  // Quản lý trạng thái các phòng gọi (phòng đã kết thúc/đóng)
  closedRooms = signal<Set<string>>(new Set<string>());
  private checkedRooms = new Set<string>();

  ngOnInit() {
    this.loadUserNames();
    this.cuocGoiService.startConnection();

    // Định kỳ quét lại trạng thái các cuộc gọi mỗi 8 giây để tự động cập nhật khi mọi người rời phòng
    this.sub.add(
      interval(8000).subscribe(() => {
        this.quetTrangThaiCacCuocGoi(true);
      })
    );

    this.sub.add(
      this.chatService.tinNhanMoi$.subscribe(event => {
        if (this.conversation && event.cuocTroChuyenId === this.conversation.id) {
          // Nếu nhận tin nhắn kết thúc cuộc gọi
          if (event.noiDung && event.noiDung.startsWith('[CALL_ENDED]:')) {
            const maPhong = event.noiDung.split(':')[1];
            if (maPhong) {
              this.closedRooms.update(set => {
                const next = new Set(set);
                next.add(maPhong);
                return next;
              });
            }
          }

          if (!this.messages.find(m => m.id === event.tinNhanId)) {
            this.messages.push({
              id: event.tinNhanId,
              cuocTroChuyenId: event.cuocTroChuyenId,
              nguoiGuiId: event.nguoiGuiId,
              noiDung: event.noiDung,
              loaiNoiDung: event.loaiNoiDung,
              fileUrl: event.fileUrl,
              fileName: event.fileName,
              fileSize: event.fileSize,
              thoiGianGui: event.thoiGianGui,
              daThuHoi: false,
              tuyenBoCuaToi: event.nguoiGuiId === this.currentUserId()
            });

            if (this.isScrolledUp) {
              this.newUnreadWhileScrolled++;
            } else {
              setTimeout(() => this.scrollToBottom(), 50);
            }
          }
        }
      })
    );

    // Lắng nghe sự kiện SignalR khi có phòng họp bị đóng
    this.sub.add(
      this.cuocGoiService.phongDaDong$.subscribe(() => {
        // Tự động quét lại trạng thái các tin nhắn cuộc gọi
        this.messages.forEach(msg => {
          if (this.isCallMessage(msg.noiDung)) {
            const maPhong = this.parseCallMessage(msg.noiDung).maPhong;
            if (maPhong) {
              this.closedRooms.update(set => {
                const next = new Set(set);
                next.add(maPhong);
                return next;
              });
            }
          }
        });
      })
    );

    this.sub.add(
      this.chatService.messageEdited$.subscribe(event => {
        if (this.conversation && event.cuocTroChuyenId === this.conversation.id) {
          const msg = this.messages.find(m => m.id === event.id);
          if (msg) {
            msg.noiDung = event.noiDung;
            msg.daChinhSua = true;
          }
        }
      })
    );

    this.sub.add(
      this.chatService.messageRecalled$.subscribe(event => {
        if (this.conversation && event.cuocTroChuyenId === this.conversation.id) {
          const msg = this.messages.find(m => m.id === event.id);
          if (msg) {
            msg.daThuHoi = true;
            msg.noiDung = 'Tin nhắn đã bị thu hồi';
            msg.fileUrl = undefined;
            msg.fileName = undefined;
          }
        }
      })
    );
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['conversation'] && this.conversation) {
      this.hasMoreOlderMessages = true;
      this.messages = [];
      this.loadInitialMessages();
      this.chatService.joinChat(this.conversation.id);
    }
  }

  ngOnDestroy() {
    try {
      if (this.sub && !this.sub.closed) {
        this.sub.unsubscribe();
      }
    } catch (e) {
      console.warn('Lỗi khi hủy đăng ký subscription trong khung trò chuyện:', e);
    }
  }

  // --- Pagination & Infinite Scroll Logic ---

  loadInitialMessages() {
    if (!this.conversation) return;

    this.isLoadingInitial = true;
    this.chatService.getLichSuTinNhan(this.conversation.id, 0, this.pageSize).subscribe({
      next: (res) => {
        this.messages = res.reverse(); // Đảo ngược để hiển thị Cũ -> Mới
        this.isLoadingInitial = false;
        this.hasMoreOlderMessages = res.length === this.pageSize;
        this.isScrolledUp = false;
        this.newUnreadWhileScrolled = 0;
        this.quetTrangThaiCacCuocGoi();
        setTimeout(() => this.scrollToBottom(), 50);
      },
      error: (err) => {
        console.error('Lỗi khi tải lịch sử tin nhắn:', err);
        this.isLoadingInitial = false;
      }
    });
  }

  loadOlderMessages() {
    if (this.isLoadingOlderMessages || !this.hasMoreOlderMessages || !this.conversation) return;

    this.isLoadingOlderMessages = true;
    const currentMessageCount = this.messages.length;
    const scrollContainer = this.myScrollContainer?.nativeElement;
    const previousScrollHeight = scrollContainer ? scrollContainer.scrollHeight : 0;

    this.chatService.getLichSuTinNhan(this.conversation.id, currentMessageCount, this.pageSize).subscribe({
      next: (olderMessages) => {
        this.isLoadingOlderMessages = false;
        if (!olderMessages || olderMessages.length === 0) {
          this.hasMoreOlderMessages = false;
          return;
        }

        if (olderMessages.length < this.pageSize) {
          this.hasMoreOlderMessages = false;
        }

        // Lọc trùng lặp và đảo ngược
        const existingIds = new Set(this.messages.map(m => m.id));
        const uniqueOlder = olderMessages.filter(m => !existingIds.has(m.id)).reverse();

        if (uniqueOlder.length > 0) {
          this.messages = [...uniqueOlder, ...this.messages];
          this.quetTrangThaiCacCuocGoi();
          setTimeout(() => {
            if (scrollContainer) {
              scrollContainer.scrollTop = scrollContainer.scrollHeight - previousScrollHeight;
            }
          }, 0);
        }
      },
      error: (err) => {
        console.error('Lỗi khi tải tin nhắn cũ:', err);
        this.isLoadingOlderMessages = false;
      }
    });
  }

  onScroll(event: Event) {
    const el = event.target as HTMLElement;
    if (!el) return;

    if (el.scrollTop < 60 && !this.isLoadingOlderMessages && this.hasMoreOlderMessages && !this.isLoadingInitial) {
      this.loadOlderMessages();
    }

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.isScrolledUp = distanceFromBottom > 250;
    if (!this.isScrolledUp) {
      this.newUnreadWhileScrolled = 0;
    }
  }

  scrollToBottom(): void {
    try {
      if (this.myScrollContainer) {
        this.myScrollContainer.nativeElement.scrollTop = this.myScrollContainer.nativeElement.scrollHeight;
      }
    } catch (err) { }
  }

  scrollToBottomSmooth(): void {
    try {
      if (this.myScrollContainer) {
        this.myScrollContainer.nativeElement.scrollTo({
          top: this.myScrollContainer.nativeElement.scrollHeight,
          behavior: 'smooth'
        });
        this.newUnreadWhileScrolled = 0;
        this.isScrolledUp = false;
      }
    } catch (err) { }
  }

  // --- Image Viewer ---

  isImageFile(fileName: string | undefined): boolean {
    if (!fileName) return false;
    const lowerName = fileName.toLowerCase();
    return lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || 
           lowerName.endsWith('.png') || lowerName.endsWith('.gif') || 
           lowerName.endsWith('.webp');
  }

  openImageModal(url: string | undefined) {
    if (!url) return;
    this.currentImageUrl = url;
    this.showImageModal = true;
  }

  closeImageModal() {
    this.showImageModal = false;
    this.currentImageUrl = '';
  }

  // --- Message Sending & Editing ---

  guiTinNhan() {
    if ((!this.newMessage || !this.newMessage.trim()) && !this.editingMessageId) return;

    if (this.editingMessageId) {
      this.xacNhanSua();
      return;
    }

    const request = {
      cuocTroChuyenId: this.conversation.id,
      noiDung: this.newMessage.trim(),
      loaiNoiDung: 'text'
    };

    this.isSending = true;
    this.chatService.guiTinNhan(request).subscribe({
      next: (res) => {
        this.messages.push(res);
        this.newMessage = '';
        this.isSending = false;
        setTimeout(() => this.scrollToBottom(), 50);
      },
      error: (err) => {
        console.error('Lỗi khi gửi tin nhắn:', err);
        this.isSending = false;
      }
    });
  }

  startEditing(msg: TinNhanResponse) {
    if (!msg.tuyenBoCuaToi || msg.daThuHoi) return;
    this.editingMessageId = msg.id;
    this.newMessage = msg.noiDung;
  }

  cancelEditing() {
    this.editingMessageId = null;
    this.newMessage = '';
  }

  xacNhanSua() {
    if (!this.editingMessageId || !this.newMessage.trim()) return;

    const id = this.editingMessageId;
    const noiDungMoi = this.newMessage.trim();

    this.chatService.chinhSuaTinNhan(id, noiDungMoi).subscribe({
      next: () => {
        const msg = this.messages.find(m => m.id === id);
        if (msg) {
          msg.noiDung = noiDungMoi;
          msg.daChinhSua = true;
        }
        this.cancelEditing();
      },
      error: (err) => {
        console.error('Lỗi khi chỉnh sửa tin nhắn:', err);
      }
    });
  }

  thuHoi(id: string) {
    if (!confirm('Bạn có chắc chắn muốn thu hồi tin nhắn này không?')) return;

    this.chatService.thuHoiTinNhan(id).subscribe({
      next: () => {
        const msg = this.messages.find(m => m.id === id);
        if (msg) {
          msg.daThuHoi = true;
          msg.noiDung = 'Tin nhắn đã bị thu hồi';
          msg.fileUrl = undefined;
          msg.fileName = undefined;
        }
      },
      error: (err) => {
        console.error('Lỗi khi thu hồi tin nhắn:', err);
      }
    });
  }

  // --- File Upload ---

  triggerFileInput() {
    this.fileInput.nativeElement.click();
  }

  async onFileSelected(event: any) {
    const files: FileList = event.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      await this.uploadAndSendFile(file);
    }
    this.fileInput.nativeElement.value = '';
  }

  private async uploadAndSendFile(file: File): Promise<void> {
    const MAX_FILE_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      alert(`Tệp "${file.name}" quá lớn. Kích thước tối đa là 50 MB.`);
      return;
    }

    this.isUploadingFile = true;
    this.uploadProgress = 0;

    let processedFile = file;
    if (file.type.startsWith('image/')) {
      try {
        const compressionRes = await this.fileCompressionService.compressImage(file);
        if (compressionRes.success && compressionRes.compressedFile) {
          processedFile = compressionRes.compressedFile;
        }
      } catch (err) {
        console.warn('Không thể nén ảnh, sử dụng ảnh gốc:', err);
      }
    }

    return new Promise((resolve, reject) => {
      this.fileUploadService.uploadFile(processedFile, this.conversation.id).subscribe({
        next: (event: any) => {
          if (event.type === 1 && event.total) {
            this.uploadProgress = Math.round(100 * event.loaded / event.total);
          } else if (event.body) {
            const fileMessage = {
              cuocTroChuyenId: this.conversation.id,
              noiDung: `Đã gửi tệp: ${file.name}`,
              loaiNoiDung: 'file',
              fileUrl: event.body.downloadUrl,
              fileName: file.name,
              fileSize: file.size
            };

            this.chatService.guiTinNhan(fileMessage).subscribe({
              next: (res) => {
                this.messages.push(res);
                this.isUploadingFile = false;
                setTimeout(() => this.scrollToBottom(), 100);
                resolve();
              },
              error: (err) => {
                console.error('Lỗi khi gửi tin nhắn tệp:', err);
                this.isUploadingFile = false;
                reject(err);
              }
            });
          }
        },
        error: (err) => {
          console.error('Lỗi tải tệp:', err);
          this.isUploadingFile = false;
          alert('Lỗi tải tệp: ' + (err.error?.message || 'Không thể upload'));
          reject(err);
        }
      });
    });
  }

  formatFileSize(bytes: number): string {
    return this.fileUploadService.formatFileSize(bytes);
  }

  // --- User Names Mapping ---

  private loadUserNames() {
    this.nhanVienService.layDanhSachNhanVienDeNhanTin().subscribe({
      next: (users) => {
        this.allEmployees = users;
        users.forEach(u => {
          if (u.taiKhoanId) this.userNamesMap.set(u.taiKhoanId.toLowerCase(), u.hoTen || u.email);
          if (u.id) this.userNamesMap.set(u.id.toLowerCase(), u.hoTen || u.email);
        });
      },
      error: () => {}
    });
  }

  getSenderDisplayName(msg: TinNhanResponse): string {
    if (msg.tenNguoiGui) return msg.tenNguoiGui;
    if (msg.nguoiGuiId) {
      const found = this.userNamesMap.get(msg.nguoiGuiId.toLowerCase());
      if (found) return found;
    }
    return 'Đồng nghiệp';
  }

  // --- Group Members Management ---

  openGroupMembersModal() {
    if (!this.conversation || this.conversation.loaiCuocTroChuyen !== 1) return;
    this.showGroupMembersModal = true;
    this.isAddingMembersView = false;
    this.searchMemberQuery = '';
    this.searchAvailableQuery = '';
    this.selectedNewMemberIds.clear();

    if (!this.allEmployees || this.allEmployees.length === 0) {
      this.loadUserNames();
    }
  }

  closeGroupMembersModal() {
    this.showGroupMembersModal = false;
    this.isAddingMembersView = false;
    this.selectedNewMemberIds.clear();
  }

  get currentGroupMembers(): any[] {
    if (!this.conversation || !this.conversation.thanhVienIds || !this.allEmployees) return [];
    const memberIdSet = new Set(this.conversation.thanhVienIds.map(id => id.toLowerCase()));
    
    let list = this.allEmployees.filter(emp => {
      const tkId = (emp.taiKhoanId || emp.id || '').toString().toLowerCase();
      return memberIdSet.has(tkId);
    });

    const query = this.debouncedSearchMemberQuery?.trim().toLowerCase();
    if (!query) return list;

    return list.filter(emp =>
      (emp.hoTen && emp.hoTen.toLowerCase().includes(query)) ||
      (emp.email && emp.email.toLowerCase().includes(query))
    );
  }

  get availableEmployeesToAdd(): any[] {
    if (!this.conversation || !this.conversation.thanhVienIds || !this.allEmployees) return [];
    const memberIdSet = new Set(this.conversation.thanhVienIds.map(id => id.toLowerCase()));

    let list = this.allEmployees.filter(emp => {
      const tkId = (emp.taiKhoanId || emp.id || '').toString().toLowerCase();
      return !memberIdSet.has(tkId);
    });

    const query = this.debouncedSearchAvailableQuery?.trim().toLowerCase();
    if (!query) return list;

    return list.filter(emp =>
      (emp.hoTen && emp.hoTen.toLowerCase().includes(query)) ||
      (emp.email && emp.email.toLowerCase().includes(query))
    );
  }

  toggleNewMemberSelection(emp: any) {
    const id = (emp.taiKhoanId || emp.id || '').toString();
    if (!id) return;

    if (this.selectedNewMemberIds.has(id)) {
      this.selectedNewMemberIds.delete(id);
    } else {
      this.selectedNewMemberIds.add(id);
    }
  }

  isNewMemberSelected(emp: any): boolean {
    const id = (emp.taiKhoanId || emp.id || '').toString();
    return this.selectedNewMemberIds.has(id);
  }

  removeSelectedNewMember(id: string) {
    this.selectedNewMemberIds.delete(id);
  }

  getSelectedNewMembersList(): any[] {
    if (!this.allEmployees || this.allEmployees.length === 0) return [];
    return this.allEmployees.filter(emp => {
      const id = (emp.taiKhoanId || emp.id || '').toString();
      return this.selectedNewMemberIds.has(id);
    });
  }

  submitAddMembers() {
    if (this.selectedNewMemberIds.size === 0 || this.isUpdatingMembers) return;

    this.isUpdatingMembers = true;
    const newIds = Array.from(this.selectedNewMemberIds);

    this.chatService.themThanhVienVaoNhom(this.conversation.id, newIds).subscribe({
      next: (res) => {
        this.conversation.thanhVienIds = res.thanhVienIds;
        this.selectedNewMemberIds.clear();
        this.isAddingMembersView = false;
        this.isUpdatingMembers = false;
      },
      error: (err) => {
        console.error('Lỗi khi thêm thành viên:', err);
        alert('Lỗi: ' + (err.error?.message || 'Không thể thêm thành viên'));
        this.isUpdatingMembers = false;
      }
    });
  }

  isGroupOwner(member: any): boolean {
    if (!this.conversation || !this.conversation.nguoiTaoId) return false;
    const ownerId = this.conversation.nguoiTaoId.toLowerCase();
    const tkId = (member.taiKhoanId || '').toString().toLowerCase();
    const nvId = (member.nhanVienId || member.id || '').toString().toLowerCase();
    return ownerId === tkId || ownerId === nvId;
  }

  canKickMember(member: any): boolean {
    const myId = this.currentUserId()?.toString().toLowerCase();
    if (!myId || !this.conversation || !this.conversation.nguoiTaoId) return false;

    // 👑 DUY NHẤT CHỦ PHÒNG (Người tạo phòng) mới có quyền xóa thành viên khác khỏi nhóm
    const ownerId = this.conversation.nguoiTaoId.toLowerCase();
    const isSelfOwner = ownerId === myId;
    if (!isSelfOwner) return false;

    const tkId = (member.taiKhoanId || '').toString().toLowerCase();
    const nvId = (member.nhanVienId || member.id || '').toString().toLowerCase();

    // Không tự kick bản thân
    if (tkId === myId || nvId === myId) return false;

    // Không thể kick Chủ phòng
    if (this.isGroupOwner(member)) return false;

    return true;
  }

  roiNhomChat() {
    if (!this.conversation) return;
    const myId = this.currentUserId();
    if (!myId) return;

    if (!confirm('Bạn có chắc chắn muốn rời khỏi nhóm trò chuyện này không?')) return;

    this.isUpdatingMembers = true;
    this.chatService.xoaThanhVienKhoiNhom(this.conversation.id, myId).subscribe({
      next: (res) => {
        this.conversation.thanhVienIds = res.thanhVienIds;
        this.isUpdatingMembers = false;
        this.closeGroupMembersModal();
        // Thông báo và chuyển trạng thái
        this.thongBaoService.success('Thành công', 'Bạn đã rời khỏi nhóm chat.');
      },
      error: (err) => {
        console.error('Lỗi khi rời nhóm:', err);
        alert('Lỗi: ' + (err.error?.message || 'Không thể rời nhóm'));
        this.isUpdatingMembers = false;
      }
    });
  }

  removeMember(member: any) {
    const memberId = (member.taiKhoanId || member.id || '').toString();
    const myId = this.currentUserId()?.toString().toLowerCase();
    const isSelf = memberId.toLowerCase() === myId;

    if (!isSelf && !this.canKickMember(member)) {
      alert('Bạn không có quyền xóa thành viên này.');
      return;
    }

    const confirmMsg = isSelf 
      ? 'Bạn có chắc chắn muốn rời khỏi nhóm trò chuyện này?' 
      : `Bạn có chắc chắn muốn xóa "${member.hoTen || member.email}" khỏi nhóm chat?`;

    if (!confirm(confirmMsg)) return;

    this.isUpdatingMembers = true;
    this.chatService.xoaThanhVienKhoiNhom(this.conversation.id, memberId).subscribe({
      next: (res) => {
        this.conversation.thanhVienIds = res.thanhVienIds;
        this.isUpdatingMembers = false;
        if (isSelf) {
          this.closeGroupMembersModal();
        }
      },
      error: (err) => {
        console.error('Lỗi khi xóa thành viên:', err);
        alert('Lỗi: ' + (err.error?.message || 'Không thể xóa thành viên'));
        this.isUpdatingMembers = false;
      }
    });
  }

  /// Khởi tạo cuộc gọi thoại hoặc video cho cuộc trò chuyện (Người đầu tiên là chủ phòng)
  batDauCuocGoi(loaiGoi: 'audio' | 'video' = 'video') {
    if (!this.conversation) return;
    const currentUser = this.authStore.currentUser();
    const tenPhong = this.conversation.tenCuocTroChuyen || (this.conversation.loaiCuocTroChuyen === 1 ? 'Cuộc gọi nhóm' : 'Cuộc gọi 1-1');
    const nguoiGoi = currentUser?.hoTen || currentUser?.email || 'Thành viên';

    this.cuocGoiService.taoPhongHop({
      tenPhong: tenPhong,
      nguoiTaoId: currentUser?.taiKhoanId
    }).subscribe({
      next: (res) => {
        const maPhong = res.maPhong;

        // Gửi tin nhắn vào cuộc trò chuyện để các thành viên khác có nút tham gia
        const noiDungCall = `[CALL_START]:${maPhong}:${loaiGoi}:${nguoiGoi}`;
        this.chatService.guiTinNhan({
          cuocTroChuyenId: this.conversation.id,
          noiDung: noiDungCall,
          loaiNoiDung: 'text'
        }).subscribe({
          next: (msgRes) => {
            if (!this.messages.find(m => m.id === msgRes.id)) {
              this.messages.push(msgRes);
              setTimeout(() => this.scrollToBottom(), 50);
            }
          }
        });

        // Mở phòng họp trong TAB MỚI trên trình duyệt (giúp tab cũ vẫn tiếp tục làm việc bình thường)
        const callUrl = `/cuoc-goi?maPhong=${maPhong}&isHost=true&loai=${loaiGoi}&tenPhong=${encodeURIComponent(tenPhong)}&cuocTroChuyenId=${this.conversation.id}`;
        window.open(callUrl, '_blank');
      },
      error: (err) => {
        console.error('Lỗi tạo phòng gọi:', err);
        alert('Không thể tạo phòng gọi: ' + (err.error?.message || err.message));
      }
    });
  }

  /// Thành viên khác bấm nút để tham gia vào cuộc gọi đang diễn ra
  thamGiaCuocGoi(maPhong: string, loaiGoi: string = 'video') {
    if (!maPhong) return;
    const tenPhong = this.conversation?.tenCuocTroChuyen || 'Phòng họp trực tuyến';
    // Mở phòng họp trong TAB MỚI trên trình duyệt
    const callUrl = `/cuoc-goi?maPhong=${maPhong}&isHost=false&loai=${loaiGoi}&tenPhong=${encodeURIComponent(tenPhong)}&cuocTroChuyenId=${this.conversation?.id || ''}`;
    window.open(callUrl, '_blank');
  }

  /// Kiểm tra xem tin nhắn có phải là thông báo cuộc gọi không
  /// Quét và cập nhật trạng thái toàn bộ tin nhắn cuộc gọi trong danh sách
  private quetTrangThaiCacCuocGoi(forceRefresh = false) {
    this.messages.forEach(msg => {
      if (this.isCallMessage(msg.noiDung)) {
        const info = this.parseCallMessage(msg.noiDung);
        if (info.maPhong) {
          if (msg.noiDung.startsWith('[CALL_ENDED]:')) {
            this.closedRooms.update(set => {
              const next = new Set(set);
              next.add(info.maPhong);
              return next;
            });
          } else {
            // Nếu phòng chưa bị đóng, kiểm tra lại trạng thái thực tế từ server
            if (!this.closedRooms().has(info.maPhong)) {
              this.checkRoomStatus(info.maPhong, forceRefresh);
            }
          }
        }
      }
    });
  }

  /// Kiểm tra xem tin nhắn có phải là thông báo cuộc gọi không
  isCallMessage(noiDung: string): boolean {
    return !!noiDung && (noiDung.startsWith('[CALL_START]:') || noiDung.startsWith('[CALL_ENDED]:'));
  }

  /// Kiểm tra xem phòng gọi đã kết thúc chưa
  isRoomClosed(maPhong: string): boolean {
    if (!maPhong) return false;
    return this.closedRooms().has(maPhong);
  }

  /// Kiểm tra trạng thái phòng họp từ máy chủ Backend
  private checkRoomStatus(maPhong: string, forceRefresh = false) {
    if (!maPhong) return;
    if (!forceRefresh && this.checkedRooms.has(maPhong)) return;
    this.checkedRooms.add(maPhong);

    this.cuocGoiService.layThongTinPhong(maPhong).subscribe({
      next: (res) => {
        if (res.trangThai === 'DA_KET_THUC') {
          this.closedRooms.update(set => {
            const next = new Set(set);
            next.add(maPhong);
            return next;
          });
        }
      },
      error: () => {
        // Phòng không tồn tại hoặc đã bị xóa -> đánh dấu kết thúc
        this.closedRooms.update(set => {
          const next = new Set(set);
          next.add(maPhong);
          return next;
        });
      }
    });
  }

  /// Giải mã dữ liệu cuộc gọi từ nội dung tin nhắn
  parseCallMessage(noiDung: string): { maPhong: string; loaiGoi: string; nguoiGoi: string } {
    if (!noiDung) return { maPhong: '', loaiGoi: 'video', nguoiGoi: 'Thành viên' };
    const parts = noiDung.split(':');
    return {
      maPhong: parts[1] || '',
      loaiGoi: parts[2] || 'video',
      nguoiGoi: parts[3] || 'Thành viên'
    };
  }
}
