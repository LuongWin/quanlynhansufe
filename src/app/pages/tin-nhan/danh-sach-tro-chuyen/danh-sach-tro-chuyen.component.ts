import { Component, EventEmitter, Output, OnInit, inject, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService } from '../../../core/services/chat.service';
import { NhanVienService } from '../../../core/services/nhan-vien.service';
import { XacThucStore } from '../../../store/xac-thuc.store';
import { CuocTroChuyenDto } from '../../../models/chat.model';
import { Subscription } from 'rxjs';
import { DuongDanAnhPipe } from '../../../core/pipes/duong-dan-anh.pipe';
import { DebounceInputDirective } from '../../../shared/directives/debounce-input.directive';

@Component({
  selector: 'app-danh-sach-tro-chuyen',
  standalone: true,
  imports: [CommonModule, FormsModule, DuongDanAnhPipe, DebounceInputDirective],
  templateUrl: './danh-sach-tro-chuyen.component.html',
  styleUrl: './danh-sach-tro-chuyen.component.css'
})
export class DanhSachTroChuyenComponent implements OnInit, OnDestroy {
  @Output() contactSelected = new EventEmitter<CuocTroChuyenDto>();

  private chatService = inject(ChatService);
  private nhanVienService = inject(NhanVienService);
  private authStore = inject(XacThucStore);
  private sub: Subscription = new Subscription();

  currentUserId = computed(() => this.authStore.currentUser()?.taiKhoanId || this.authStore.currentUser()?.nhanVienId);

  /// Chế độ hiển thị: 'recent' = lịch sử chat, 'contacts' = danh sách tài khoản
  activeView: 'recent' | 'contacts' = 'recent';
  searchQuery: string = '';
  debouncedSearchQuery: string = '';
  selectedContactId: string | null = null;

  /// Danh sách các cuộc trò chuyện gần đây
  contacts: CuocTroChuyenDto[] = [];

  /// Danh sách tất cả tài khoản để bắt đầu chat mới
  danhSachTaiKhoan: any[] = [];
  isLoadingTaiKhoan: boolean = false;
  isCreatingChat: boolean = false;

  // Group Chat Modal States
  showCreateGroupModal: boolean = false;
  groupName: string = '';
  groupDescription: string = '';
  selectedMemberIds: Set<string> = new Set<string>();
  groupSearchQuery: string = '';
  debouncedGroupSearchQuery: string = '';
  isCreatingGroup: boolean = false;

  /// Xử lý hãm nhịp 300ms cho ô tìm kiếm chính
  onSearchDebounced(val: string) {
    this.debouncedSearchQuery = val;
  }

  /// Xử lý hãm nhịp 300ms cho ô tìm kiếm trong popup tạo nhóm
  onGroupSearchDebounced(val: string) {
    this.debouncedGroupSearchQuery = val;
  }

  /// Xóa tìm kiếm tức thì
  clearSearch() {
    this.searchQuery = '';
    this.debouncedSearchQuery = '';
  }

  ngOnInit() {
    this.loadConversations();
    this.loadDanhSachTaiKhoan();

    // Lắng nghe tin nhắn mới qua SignalR để cập nhật cuộc trò chuyện lên đầu Realtime
    this.sub.add(
      this.chatService.tinNhanMoi$.subscribe(event => {
        const idx = this.contacts.findIndex(c => c.id === event.cuocTroChuyenId);
        if (idx !== -1) {
          const ctc = this.contacts[idx];
          ctc.tinNhanMoiNhat = {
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
            tuyenBoCuaToi: false
          };
          if (this.selectedContactId !== ctc.id) {
            ctc.soTinNhanChuaDoc++;
          }
          this.contacts.splice(idx, 1);
          this.contacts.unshift(ctc);
          // Khi có tin nhắn mới thì chuyển sang view recent
          this.activeView = 'recent';
        } else {
          this.loadConversations();
        }
      })
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  /// Tải danh sách cuộc trò chuyện gần đây
  loadConversations() {
    this.chatService.getDanhSachCuocTroChuyen().subscribe(res => {
      this.contacts = res;
      this.mapConversationsData();
    });
  }

  myPhongBanTen: string = '';

  /// Tải danh sách tất cả tài khoản nhân viên
  loadDanhSachTaiKhoan() {
    this.isLoadingTaiKhoan = true;
    this.nhanVienService.layDanhSachNhanVienDeNhanTin().subscribe({
      next: (res: any[]) => {
        // Tự động nhận diện phòng ban của tài khoản đang đăng nhập từ cờ laToi
        const toi = res.find(u => u.laToi);
        if (toi && toi.phongBan) {
          this.myPhongBanTen = toi.phongBan;
        }
        // Danh bạ chỉ chứa đồng nghiệp (loại bỏ chính mình)
        this.danhSachTaiKhoan = res.filter(u => !u.laToi);
        this.isLoadingTaiKhoan = false;
        this.mapConversationsData();
      },
      error: () => {
        this.isLoadingTaiKhoan = false;
      }
    });
  }

  /// Ánh xạ tên và ảnh đại diện cho các cuộc trò chuyện 1-1
  mapConversationsData() {
    if (!this.contacts || !this.danhSachTaiKhoan || this.danhSachTaiKhoan.length === 0) return;
    const myUserId = this.currentUserId()?.toLowerCase();

    this.contacts.forEach(c => {
      if (c.loaiCuocTroChuyen === 0 && c.thanhVienIds && c.thanhVienIds.length > 0) {
        const otherUserId = c.thanhVienIds.find(id => id.toLowerCase() !== myUserId) || c.thanhVienIds[0];
        const otherUser = this.danhSachTaiKhoan.find(nv =>
          (nv.taiKhoanId && nv.taiKhoanId.toString().toLowerCase() === otherUserId.toLowerCase()) ||
          (nv.id && nv.id.toString().toLowerCase() === otherUserId.toLowerCase())
        );

        if (otherUser) {
          c.tenCuocTroChuyen = otherUser.hoTen || otherUser.email;
          c.anhDaiDien = otherUser.anhDaiDien;
        }
      }
    });
  }

  selectedPhongBan: string | null = null;

  get isDirectorOrAdmin(): boolean {
    const user = this.authStore.currentUser();
    const role = (user?.vaiTro || '').toLowerCase();
    return role.includes('admin') || role.includes('director') || role.includes('giám đốc') || role.includes('quản trị');
  }

  get myPhongBan(): string {
    if (this.myPhongBanTen) return this.myPhongBanTen;
    const user = this.authStore.currentUser();
    if (user?.tenPhongBan) return user.tenPhongBan;
    return '';
  }

  /// Lấy danh sách các phòng ban duy nhất từ danh bạ
  get danhSachPhongBan(): string[] {
    const pbs = new Set<string>();
    this.danhSachTaiKhoan.forEach(nv => {
      if (nv.phongBan && nv.phongBan.trim() !== '') {
        pbs.add(nv.phongBan.trim());
      }
    });
    return Array.from(pbs).sort();
  }

  /// Đếm số lượng nhân viên theo từng phòng ban
  soLuongNhanVienTheoPhong(pb: string): number {
    return this.danhSachTaiKhoan.filter(nv => nv.phongBan === pb).length;
  }

  /// Hàm chuẩn hóa chuỗi tiếng Việt (loại bỏ dấu và chuyển chữ thường) để tìm kiếm LIKE thông minh
  private xoaDau(str: string): string {
    if (!str) return '';
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  get filteredContacts() {
    const query = this.debouncedSearchQuery;
    if (!query || query.trim() === '') return this.contacts;
    const q = this.xoaDau(query);
    return this.contacts.filter(c => {
      const ten = this.xoaDau(c.tenCuocTroChuyen || '');
      const tinNhan = this.xoaDau(c.tinNhanMoiNhat?.noiDung || '');
      return ten.includes(q) || tinNhan.includes(q);
    });
  }

  get filteredDanhSachTaiKhoan() {
    let filtered = this.danhSachTaiKhoan;

    // Loại trừ tài khoản của chính mình
    const myUserId = this.currentUserId()?.toLowerCase();
    if (myUserId) {
      filtered = filtered.filter(nv => {
        const tkId = (nv.taiKhoanId || nv.id || '').toString().toLowerCase();
        return tkId !== myUserId;
      });
    }

    // 🔎 1. NẾU ĐANG TÌM KIẾM (Sau khi ngừng gõ 300ms): Tìm kiếm trên TOÀN BỘ CÔNG TY (1.000+ nhân sự)
    const query = this.debouncedSearchQuery;
    if (query && query.trim() !== '') {
      const q = this.xoaDau(query);
      return filtered.filter(nv => {
        const hoTen = this.xoaDau(nv.hoTen || '');
        const email = this.xoaDau(nv.email || '');
        const sdt = (nv.soDienThoai || '').toString();
        const chucVu = this.xoaDau(nv.chucVu || '');
        const phongBan = this.xoaDau(nv.phongBan || '');

        return hoTen.includes(q) ||
               email.includes(q) ||
               sdt.includes(q) ||
               chucVu.includes(q) ||
               phongBan.includes(q);
      });
    }

    // 🏢 2. NẾU KHÔNG TÌM KIẾM:
    if (this.isDirectorOrAdmin) {
      // Với Giám đốc / Admin: Lọc theo phòng ban đang được chọn (tránh render 1000 người cùng lúc)
      if (this.selectedPhongBan) {
        filtered = filtered.filter(nv => nv.phongBan === this.selectedPhongBan);
      }
    } else {
      // Với Nhân viên thường: CHỈ HIỂN THỊ ĐỒNG NGHIỆP TRONG CÙNG PHÒNG BAN
      const myPb = this.myPhongBan;
      if (myPb) {
        filtered = filtered.filter(nv => nv.phongBan === myPb);
      }
    }

    return filtered;
  }

  selectContact(contact: CuocTroChuyenDto) {
    this.selectedContactId = contact.id;
    if (contact.soTinNhanChuaDoc > 0) {
      this.chatService.danhDauDaDoc(contact.id).subscribe();
      contact.soTinNhanChuaDoc = 0;
    }
    this.contactSelected.emit(contact);
  }

  /// Bắt đầu chat với một tài khoản trong danh sách
  startChatWithTaiKhoan(nv: any) {
    if (this.isCreatingChat) return;
    this.isCreatingChat = true;

    const receiverId = (nv.taiKhoanId || nv.id || '').toString();
    const receiverName = nv.hoTen || nv.email || 'Đồng nghiệp';

    this.chatService.taoHoacLayCuocTroChuyenTrucTiep(receiverId, receiverName).subscribe({
      next: (chatDto) => {
        if (!chatDto.tenCuocTroChuyen || chatDto.tenCuocTroChuyen === 'Chat 1-1') {
          chatDto.tenCuocTroChuyen = receiverName;
        }

        const existingIdx = this.contacts.findIndex(c => c.id === chatDto.id);
        if (existingIdx !== -1) {
          this.contacts[existingIdx] = chatDto;
        } else {
          this.contacts.unshift(chatDto);
        }

        this.mapConversationsData();
        this.activeView = 'recent';
        this.selectContact(chatDto);
        this.isCreatingChat = false;
      },
      error: (err: any) => {
        console.error('Lỗi khi tạo cuộc trò chuyện:', err);
        alert('Lỗi khi mở cuộc trò chuyện: ' + (err.error?.message || err.message || 'Lỗi không xác định'));
        this.isCreatingChat = false;
      }
    });
  }

  // --- Group Chat Actions ---

  openCreateGroupModal() {
    this.showCreateGroupModal = true;
    this.groupName = '';
    this.groupDescription = '';
    this.selectedMemberIds.clear();
    this.groupSearchQuery = '';

    // Đảm bảo luôn có danh sách nhân viên khi mở modal
    if (!this.danhSachTaiKhoan || this.danhSachTaiKhoan.length === 0) {
      this.loadDanhSachTaiKhoan();
    }
  }

  closeCreateGroupModal() {
    this.showCreateGroupModal = false;
    this.isCreatingGroup = false;
  }

  toggleMemberSelection(member: any) {
    const id = (member.taiKhoanId || member.id || '').toString();
    if (!id) return;

    if (this.selectedMemberIds.has(id)) {
      this.selectedMemberIds.delete(id);
    } else {
      this.selectedMemberIds.add(id);
    }
  }

  isMemberSelected(member: any): boolean {
    const id = (member.taiKhoanId || member.id || '').toString();
    return this.selectedMemberIds.has(id);
  }

  removeSelectedMember(memberId: string) {
    this.selectedMemberIds.delete(memberId);
  }

  getSelectedMembersList(): any[] {
    if (!this.danhSachTaiKhoan || this.danhSachTaiKhoan.length === 0) return [];
    return this.danhSachTaiKhoan.filter(nv => {
      const id = (nv.taiKhoanId || nv.id || '').toString();
      return this.selectedMemberIds.has(id);
    });
  }

  get filteredMembersForGroup(): any[] {
    if (!this.danhSachTaiKhoan || !Array.isArray(this.danhSachTaiKhoan)) return [];

    let list = this.danhSachTaiKhoan;
    const myUserId = this.currentUserId()?.toString().toLowerCase();

    if (myUserId) {
      list = list.filter(nv => {
        const tkId = (nv.taiKhoanId || nv.id || '').toString().toLowerCase();
        return tkId !== myUserId;
      });
    }

    const query = this.xoaDau(this.debouncedGroupSearchQuery || '');
    if (!query) return list;

    return list.filter(nv => {
      const hoTen = this.xoaDau(nv.hoTen || '');
      const email = this.xoaDau(nv.email || '');
      const tenDangNhap = this.xoaDau(nv.tenDangNhap || '');
      const phongBan = this.xoaDau(nv.phongBan || '');
      const chucVu = this.xoaDau(nv.chucVu || '');

      return hoTen.includes(query) ||
             email.includes(query) ||
             tenDangNhap.includes(query) ||
             phongBan.includes(query) ||
             chucVu.includes(query);
    });
  }

  createGroup() {
    if (!this.groupName.trim() || this.selectedMemberIds.size < 2 || this.isCreatingGroup) return;

    this.isCreatingGroup = true;
    const request = {
      tenNhom: this.groupName.trim(),
      thanhVienIds: Array.from(this.selectedMemberIds),
      mieuTa: this.groupDescription.trim() || undefined
    };

    this.chatService.taoCuocTroChuyenNhom(request).subscribe({
      next: (newGroupDto) => {
        this.contacts.unshift(newGroupDto);
        this.activeView = 'recent';
        this.closeCreateGroupModal();
        this.isCreatingGroup = false;
        setTimeout(() => {
          this.selectContact(newGroupDto);
        }, 50);
      },
      error: (err) => {
        console.error('Lỗi khi tạo nhóm trò chuyện:', err);
        alert('Lỗi khi tạo nhóm: ' + (err.error?.message || 'Vui lòng thử lại'));
        this.isCreatingGroup = false;
      }
    });
  }
}
