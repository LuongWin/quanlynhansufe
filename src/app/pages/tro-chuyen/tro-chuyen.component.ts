import { Component, OnInit, OnDestroy, ViewChild, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { XacThucStore } from '../../store/xac-thuc.store';

interface Contact { taiKhoanId: string; hoTen: string; }
interface Member extends Contact { vaiTro: number; xemLichSuCu: boolean; }
interface Message {
  id: string; cuocTroChuyenId: string; nguoiGuiId: string; tenNguoiGui: string;
  noiDung: string; thoiGianGui: string; daThuHoi: boolean; daChinhSua: boolean;
  thuTu: number; traLoiId?: string; trichDan?: string; tepId?: string; fileName?: string;
}
interface Conversation {
  id: string; tenCuocTroChuyen: string; mieuTa?: string; loaiCuocTroChuyen: number;
  thanhVien: Member[]; vaiTroCuaToi: number; daLuuTru: boolean; chiQuanTriNhanTin: boolean;
  soTinNhanChuaDoc: number; tinNhanMoiNhat?: Message;
}

@Component({
  selector: 'app-tro-chuyen', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './tro-chuyen.component.html', styleUrl: './tro-chuyen.component.css'
})
export class TroChuyenComponent implements OnInit, OnDestroy {
  @ViewChild('messageList') messageList?: ElementRef<HTMLDivElement>;
  private scrollRequested = true;
  private http = inject(HttpClient);
  private auth = inject(XacThucStore);
  private api = environment.apiUrl + '/chat';
  private hub?: signalR.HubConnection;
  private timer?: ReturnType<typeof setInterval>;
  private stopped = false;
  private refreshing = false;
  private seen = new Set<string>();
  private pending?: { body: string; key: string };
  conversations: Conversation[] = [];
  selected?: Conversation;
  messages: Message[] = [];
  text = ''; error = ''; busy = false; connected = false; hasOlder = false;
  reply?: Message; editing?: Message; attachment?: { tepId: string; fileName: string };
  mode: '' | 'direct' | 'group' | 'add' = '';
  contacts: Contact[] = []; picked = new Map<string, Contact>(); search = ''; groupName = ''; description = '';
  allowHistory = false; settings = false; successor = '';
  get myId() { return this.auth.currentUser()?.taiKhoanId; }
  get canSend() { return !!this.selected && !this.selected.daLuuTru && (!this.selected.chiQuanTriNhanTin || this.selected.vaiTroCuaToi > 0); }
  role(n: number) { return ['Thành viên', 'Phó nhóm', 'Trưởng nhóm'][n] || 'Thành viên'; }
  mine(m: Message) { return m.nguoiGuiId.toLowerCase() === this.myId?.toLowerCase(); }
  canEdit(m: Message) { const age = Date.now() - new Date(m.thoiGianGui).getTime(); return this.canSend && this.mine(m) && !m.daThuHoi && age >= 0 && age <= 15 * 60000; }
  track(_: number, item: { id: string }) { return item.id; }

  async ngOnInit() {
    await this.refresh();
    this.hub = new signalR.HubConnectionBuilder().withUrl(environment.apiUrl.replace(/\/api\/?$/, '') + '/chathub', { withCredentials: true })
      .withAutomaticReconnect([0, 2000, 5000, 10000]).build();
    this.hub.on('ChatCapNhat', (e: { maSuKien: string; tinNhanId?: string; hanhDong: string }) => {
      if (this.seen.has(e.maSuKien)) return;
      if (this.seen.size > 200) this.seen.clear();
      this.seen.add(e.maSuKien); void this.updateEvent(e);
    });
    this.hub.onreconnecting(() => this.connected = false);
    this.hub.onclose(() => this.connected = false);
    this.hub.onreconnected(() => { this.connected = true; void this.refresh(); });
    try { await this.hub.start(); this.connected = true; } catch { this.connected = false; }
    if (this.stopped) { await this.hub.stop(); return; }
    this.timer = setInterval(() => {
      void this.refresh();
      if (this.hub?.state === signalR.HubConnectionState.Disconnected) void this.hub.start().then(() => this.connected = true).catch(() => {});
    }, 15000);
  }
  ngOnDestroy() { this.stopped = true; if (this.timer) clearInterval(this.timer); void this.hub?.stop(); }
  private fail(e: any) { this.error = e?.error?.message || 'Không thực hiện được thao tác. Vui lòng thử lại.'; }
  private async updateEvent(e: { tinNhanId?: string; hanhDong: string }) {
    if (e.tinNhanId && this.messages.some(m => m.id === e.tinNhanId)) {
      try {
        const tin = await firstValueFrom(this.http.get<Message>(`${this.api}/tin-nhan/${e.tinNhanId}`));
        if (this.selected?.id === tin.cuocTroChuyenId) this.messages = this.messages.map(m => m.id === tin.id ? tin :
          m.traLoiId === tin.id ? { ...m, trichDan: tin.daThuHoi ? 'Tin nhắn đã thu hồi' : tin.noiDung.slice(0, 120) } : m);
      } catch { /* Đọc lại hội thoại bên dưới để thu hồi quyền nếu đã bị xóa khỏi nhóm. */ }
    }
    await this.refresh();
  }
  async refresh() {
    if (this.refreshing || this.stopped) return;
    this.refreshing = true;
    try {
      const ds = await firstValueFrom(this.http.get<Conversation[]>(this.api + '/cuoc-tro-chuyen'));
      if (this.stopped) return;
      this.conversations = ds;
      if (this.selected) {
        const id = this.selected.id;
        try {
          const detail = await firstValueFrom(this.http.get<Conversation>(`${this.api}/cuoc-tro-chuyen/${id}`));
          if (this.selected?.id === id) { this.selected = detail; await this.loadMessages(id); }
        } catch (e: any) {
          if ([403, 404].includes(e?.status)) { this.selected = undefined; this.messages = []; this.settings = false; }
          else throw e;
        }
      }
    } catch (e) { this.fail(e); } finally { this.refreshing = false; }
  }
  async select(c: Conversation) {
    this.scrollRequested = true;
    this.selected = c; this.messages = []; this.reply = undefined; this.editing = undefined; this.text = '';
    this.attachment = undefined; this.pending = undefined; this.settings = false; this.successor = '';
    this.groupName = c.tenCuocTroChuyen; this.description = c.mieuTa || ''; this.error = '';
    try {
      const detail = await firstValueFrom(this.http.get<Conversation>(`${this.api}/cuoc-tro-chuyen/${c.id}`));
      if (this.selected?.id !== c.id) return;
      this.selected = detail; await this.loadMessages(c.id);
    } catch (e) { this.fail(e); }
  }
  private async loadMessages(id: string) {
    const ds = await firstValueFrom(this.http.get<Message[]>(`${this.api}/cuoc-tro-chuyen/${id}/tin-nhan?take=50`));
    if (this.stopped || this.selected?.id !== id) return;
    // Giữ phần lịch sử đã tải, cập nhật trang mới nhất sau chỉnh sửa/thu hồi.
    const node = this.messageList?.nativeElement;
    const scroll = this.scrollRequested || !node || node.scrollHeight - node.scrollTop - node.clientHeight < 80;
    if (!this.messages.length) this.hasOlder = ds.length === 50;
    const map = new Map(this.messages.map(m => [m.id, m])); ds.forEach(m => map.set(m.id, m));
    this.messages = [...map.values()].sort((a, b) => a.thuTu - b.thuTu);
    this.scrollRequested = false;
    if (scroll) setTimeout(() => { const el = this.messageList?.nativeElement; if (el) el.scrollTop = el.scrollHeight; });
    const max = ds[0]?.thuTu;
    if (max) {
      await firstValueFrom(this.http.post(`${this.api}/cuoc-tro-chuyen/${id}/danh-dau-da-doc?den=${max}`, {}));
      const c = this.conversations.find(c => c.id === id); if (c) c.soTinNhanChuaDoc = 0;
    }
  }
  async older() {
    if (!this.selected || !this.messages.length || this.busy) return;
    this.busy = true;
    try {
      const id = this.selected.id;
      const ds = await firstValueFrom(this.http.get<Message[]>(`${this.api}/cuoc-tro-chuyen/${id}/tin-nhan?take=50&truoc=${this.messages[0].thuTu}`));
      if (this.selected?.id === id) {
        const node = this.messageList?.nativeElement; const oldHeight = node?.scrollHeight || 0;
        const map = new Map([...ds.reverse(), ...this.messages].map(m => [m.id, m]));
        this.messages = [...map.values()].sort((a, b) => a.thuTu - b.thuTu); this.hasOlder = ds.length === 50;
        setTimeout(() => { if (node) node.scrollTop += node.scrollHeight - oldHeight; });
      }
    } catch (e) { this.fail(e); } finally { this.busy = false; }
  }
  async send() {
    if (!this.selected || !this.canSend || !this.text.trim() || this.busy) return;
    this.busy = true; this.error = '';
    const id = this.selected.id;
    try {
      if (this.editing) await firstValueFrom(this.http.put(`${this.api}/tin-nhan/${this.editing.id}`, { noiDung: this.text }));
      else {
        const req = { cuocTroChuyenId: id, noiDung: this.text, loaiNoiDung: this.attachment ? 'file' : 'text', traLoiId: this.reply?.id, tepId: this.attachment?.tepId };
        const body = JSON.stringify(req);
        if (this.pending?.body !== body) this.pending = { body, key: crypto.randomUUID() };
        await firstValueFrom(this.http.post(`${this.api}/tin-nhan`, req, { headers: { 'Idempotency-Key': this.pending!.key } }));
      }
      if (this.selected?.id === id) { this.text = ''; this.reply = undefined; this.editing = undefined; this.attachment = undefined; this.pending = undefined; }
      this.scrollRequested = true;
      await this.refresh();
    } catch (e) { this.fail(e); } finally { this.busy = false; }
  }
  edit(m: Message) { this.editing = m; this.reply = undefined; this.attachment = undefined; this.text = m.noiDung; }
  cancelCompose() { this.editing = undefined; this.reply = undefined; this.attachment = undefined; this.text = ''; this.pending = undefined; }
  async recall(m: Message) {
    if (!confirm('Thu hồi tin nhắn này?')) return;
    await this.mutate(() => firstValueFrom(this.http.delete(`${this.api}/tin-nhan/${m.id}`)));
  }
  async upload(event: Event) {
    const input = event.target as HTMLInputElement; const file = input.files?.[0];
    if (!file || !this.selected || !this.canSend || this.busy) return;
    if (file.size > 25 * 1024 * 1024) { this.error = 'Tệp tối đa 25 MB.'; input.value = ''; return; }
    const id = this.selected.id;
    await this.mutate(async () => {
      const form = new FormData(); form.append('file', file); form.append('conversationId', id);
      const meta = await firstValueFrom(this.http.post<{ tepId: string; fileName: string }>(this.api + '/upload', form));
      if (this.selected?.id === id) { this.attachment = meta; this.editing = undefined; if (!this.text.trim()) this.text = 'Đã gửi tệp: ' + meta.fileName; }
    }, false);
    input.value = '';
  }
  async download(m: Message) {
    if (!m.tepId) return;
    try {
      const blob = await firstValueFrom(this.http.get(`${this.api}/cuoc-tro-chuyen/${m.cuocTroChuyenId}/tep/${m.tepId}`, { responseType: 'blob' }));
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = m.fileName || 'tep'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { this.fail(e); }
  }
  async openPicker(mode: 'direct' | 'group' | 'add') { this.mode = mode; this.picked.clear(); this.search = ''; this.allowHistory = false; if (mode === 'group') { this.groupName = ''; this.description = ''; } await this.findContacts(); }
  async findContacts() {
    try { this.contacts = (await firstValueFrom(this.http.get<Contact[]>(this.api + '/danh-ba', { params: { q: this.search } }))).filter(c => c.taiKhoanId !== this.myId); }
    catch (e) { this.fail(e); }
  }
  toggle(c: Contact) { this.picked.has(c.taiKhoanId) ? this.picked.delete(c.taiKhoanId) : this.picked.set(c.taiKhoanId, c); }
  async direct(c: Contact) {
    await this.mutate(async () => { const h = await firstValueFrom(this.http.post<Conversation>(this.api + '/cuoc-tro-chuyen/truc-tiep', { receiverId: c.taiKhoanId })); this.mode = ''; await this.select(h); });
  }
  async savePicked() {
    if (!this.picked.size) return;
    await this.mutate(async () => {
      const ids = [...this.picked.keys()];
      const h = this.mode === 'group' ? await firstValueFrom(this.http.post<Conversation>(this.api + '/cuoc-tro-chuyen/nhom', { tenNhom: this.groupName, mieuTa: this.description, thanhVienIds: ids })) :
        await firstValueFrom(this.http.post<Conversation>(`${this.api}/cuoc-tro-chuyen/${this.selected!.id}/thanh-vien`, { thanhVienIds: ids, xemLichSuCu: this.allowHistory }));
      this.mode = ''; await this.select(h);
    });
  }
  async groupAction(action: string, member?: Member, role?: number) {
    if (!this.selected) return;
    const h = this.selected; const base = `${this.api}/cuoc-tro-chuyen/${h.id}`;
    if (['delete', 'leave', 'disband'].includes(action) && !confirm('Xác nhận ' + ({ delete: 'xóa thành viên khỏi nhóm', leave: 'rời nhóm (trưởng nhóm sẽ chuyển quyền cho người kế nhiệm)', disband: 'giải tán nhóm, mọi thành viên sẽ mất quyền truy cập' } as any)[action] + '?')) return;
    if (action === 'role' && role === 2 && !confirm('Chuyển quyền trưởng nhóm? Bạn sẽ trở thành thành viên.')) return;
    await this.mutate(async () => {
      if (action === 'delete') await firstValueFrom(this.http.delete(`${base}/thanh-vien/${member!.taiKhoanId}`));
      if (action === 'role') await firstValueFrom(this.http.put(`${base}/thanh-vien/${member!.taiKhoanId}/vai-tro`, { vaiTro: role }));
      if (action === 'name') await firstValueFrom(this.http.put(base, { tenNhom: this.groupName, mieuTa: this.description }));
      if (action === 'archive') await firstValueFrom(this.http.put(base + '/luu-tru', { bat: !h.daLuuTru }));
      if (action === 'only') await firstValueFrom(this.http.put(base + '/chi-quan-tri-nhan-tin', { bat: !h.chiQuanTriNhanTin }));
      if (action === 'leave') await firstValueFrom(this.http.post(base + '/roi-nhom', { nguoiKeNhiemId: this.successor || null }));
      if (action === 'disband') await firstValueFrom(this.http.delete(base));
      if (['leave', 'disband'].includes(action)) { this.selected = undefined; this.messages = []; this.settings = false; }
    });
  }
  private async mutate(work: () => Promise<unknown>, reload = true) {
    if (this.busy) return;
    this.busy = true; this.error = '';
    try { await work(); if (reload) await this.refresh(); }
    catch (e) { this.fail(e); } finally { this.busy = false; }
  }
}
