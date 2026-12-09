import { Directive, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

/// Directive hãm nhịp (debounce) cho các ô input tìm kiếm
/// Giúp trì hoãn sự kiện tìm kiếm khi người dùng đang gõ liên tục,
/// tránh spam request lên server hoặc chạy lọc danh sách liên tục gây quá tải CPU/RAM.
@Directive({
  selector: '[appDebounceInput]',
  standalone: true
})
export class DebounceInputDirective implements OnInit, OnDestroy {
  /// Thời gian hãm nhịp (mili-giây), mặc định là 300ms (0.3 giây)
  @Input() debounceTime: number = 300;

  /// Sự kiện phát ra giá trị input sau khi người dùng đã ngừng gõ đủ debounceTime
  @Output() debounceChange = new EventEmitter<string>();

  private inputSubject = new Subject<string>();
  private subscription = new Subscription();

  ngOnInit(): void {
    this.subscription.add(
      this.inputSubject
        .pipe(
          debounceTime(this.debounceTime),
          distinctUntilChanged()
        )
        .subscribe(val => {
          this.debounceChange.emit(val);
        })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  /// Bắt sự kiện người dùng gõ phím vào thẻ input
  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target) {
      this.inputSubject.next(target.value);
    }
  }
}
