import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DanhSachTroChuyenComponent } from './danh-sach-tro-chuyen/danh-sach-tro-chuyen.component';
import { KhungTroChuyenComponent } from './khung-tro-chuyen/khung-tro-chuyen.component';
import { ThongTinChiTietComponent } from './thong-tin-chi-tiet/thong-tin-chi-tiet.component';
import { ChatService } from '../../core/services/chat.service';
import { CuocTroChuyenDto } from '../../models/chat.model';

@Component({
  selector: 'app-tin-nhan',
  standalone: true,
  imports: [CommonModule, DanhSachTroChuyenComponent, KhungTroChuyenComponent, ThongTinChiTietComponent],
  templateUrl: './tin-nhan.component.html',
  styleUrl: './tin-nhan.component.css'
})
export class TinNhanComponent implements OnInit, OnDestroy {
  private chatService = inject(ChatService);
  
  selectedConversation: CuocTroChuyenDto | null = null;

  ngOnInit(): void {
    // Khởi tạo kết nối SignalR khi vào trang Chat
    this.chatService.startConnection();
  }

  ngOnDestroy(): void {
    // Ngắt kết nối SignalR khi rời trang Chat
    this.chatService.stopConnection();
  }

  onConversationSelected(conversation: CuocTroChuyenDto) {
    this.selectedConversation = conversation;
  }
}
