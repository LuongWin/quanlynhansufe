import { signal } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { XacThucStore } from '../../store/xac-thuc.store';
import { ThongBaoService } from './thong-bao.service';

describe('ThongBaoService', () => {
  let service: ThongBaoService;
  let mockXacThucStore: {
    currentUser: ReturnType<typeof signal<{ nhanVienId?: string } | null>>;
  };

  beforeEach(() => {
    mockXacThucStore = {
      currentUser: signal<{ nhanVienId?: string } | null>(null)
    };

    TestBed.configureTestingModule({
      providers: [
        ThongBaoService,
        { provide: XacThucStore, useValue: mockXacThucStore }
      ]
    });

    service = TestBed.inject(ThongBaoService);
  });

  it('khởi tạo thành công với trạng thái mặc định', () => {
    expect(service).toBeTruthy();
    expect(service.toasts()).toEqual([]);
    expect(service.daKetNoi()).toBe(false);
  });

  it('cấu hình hubUrl thay /api bằng /thongbaohub từ environment', () => {
    const hubUrl = (service as unknown as { hubUrl: string }).hubUrl;
    expect(hubUrl).toBe(environment.apiUrl.replace('/api', '/thongbaohub'));
  });

  it('thêm đúng loại và nội dung toast với success, error, warning, info', fakeAsync(() => {
    service.success('Tiêu đề 1', 'Nội dung 1');
    service.error('Tiêu đề 2', 'Nội dung 2');
    service.warning('Tiêu đề 3', 'Nội dung 3');
    service.info('Tiêu đề 4', 'Nội dung 4');

    const toasts = service.toasts();
    expect(toasts.length).toBe(4);
    expect(toasts.map(t => t.type)).toEqual(['success', 'error', 'warning', 'info']);
    expect(toasts[0].title).toBe('Tiêu đề 1');
    expect(toasts[0].message).toBe('Nội dung 1');
    expect(new Set(toasts.map(t => t.id)).size).toBe(4);

    tick(5000);
    expect(service.toasts()).toEqual([]);
  }));

  it('các hàm alias tiếng Việt dùng đúng tiêu đề mặc định', fakeAsync(() => {
    service.thanhCong('Lưu xong');
    service.thongTin('Có cập nhật');
    service.canhBao('Sắp hết hạn');
    service.loi('Không hợp lệ');

    const toasts = service.toasts();
    expect(toasts.length).toBe(4);
    expect(toasts.map(t => t.type)).toEqual(['success', 'info', 'warning', 'error']);
    expect(toasts.map(t => t.title)).toEqual(['Thành công', 'Thông báo', 'Cảnh báo', 'Lỗi']);

    tick(5000);
  }));

  it('tự động xóa toast sau đúng 5 giây', fakeAsync(() => {
    service.success('Tự ẩn', 'Kiểm tra timer');
    expect(service.toasts().length).toBe(1);

    tick(4999);
    expect(service.toasts().length).toBe(1);

    tick(1);
    expect(service.toasts().length).toBe(0);
  }));

  it('remove(id) chỉ xóa đúng toast theo id', fakeAsync(() => {
    service.info('Tin 1', 'Nội dung A');
    service.warning('Tin 2', 'Nội dung B');

    const idCanXoa = service.toasts()[0].id;
    service.remove(idCanXoa);

    expect(service.toasts().length).toBe(1);
    expect(service.toasts()[0].title).toBe('Tin 2');

    tick(5000);
  }));

  it('ThongBaoTrangThaiDaDoc() phát sự kiện trên thongBaoMoi$', () => {
    const suKienNhanDuoc: Array<{ thongBaoId?: string }> = [];
    const sub = service.thongBaoMoi$.subscribe(tin => suKienNhanDuoc.push(tin));

    service.ThongBaoTrangThaiDaDoc();
    sub.unsubscribe();

    expect(suKienNhanDuoc.length).toBe(1);
    expect(suKienNhanDuoc[0]).toEqual({});
  });

  it('không mở kết nối SignalR khi chưa đăng nhập và disconnect() an toàn', async () => {
    TestBed.flushEffects();
    await Promise.resolve();

    expect(service.daKetNoi()).toBe(false);
    expect(() => service.disconnect()).not.toThrow();
    expect(service.daKetNoi()).toBe(false);
  });
});