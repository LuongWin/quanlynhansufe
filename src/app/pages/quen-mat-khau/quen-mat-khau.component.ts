import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { XacThucService } from '../../core/services/xac-thuc.service';

@Component({
  selector: 'app-quen-mat-khau',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './quen-mat-khau.component.html',
  styleUrl: './quen-mat-khau.component.css'
})
export class QuenMatKhauComponent {
  private fb = inject(FormBuilder);
  private authService = inject(XacThucService);
  private router = inject(Router);

  step = signal<1 | 2 | 3>(1); // 1: Nhập Email, 2: Nhập OTP & Mật khẩu mới, 3: Thành công
  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  hidePassword = signal<boolean>(true);

  emailForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]]
  });

  resetForm = this.fb.group({
    otp: ['', [Validators.required]],
    matKhauMoi: ['', [
      Validators.required, 
      Validators.minLength(8), 
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/)
    ]]
  });

  togglePassword() {
    this.hidePassword.update(v => !v);
  }

  onSubmitEmail() {
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const email = this.emailForm.value.email!;

    this.authService.quenMatKhau({ email }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.successMessage.set(res.message || 'Mã xác nhận đã được gửi đến email của bạn.');
        this.step.set(2);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.message || 'Có lỗi xảy ra, vui lòng thử lại!');
      }
    });
  }

  onSubmitReset() {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const request = {
      email: this.emailForm.value.email!,
      otp: this.resetForm.value.otp!,
      matKhauMoi: this.resetForm.value.matKhauMoi!
    };

    this.authService.datLaiMatKhau(request).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.successMessage.set(res.message || 'Đặt lại mật khẩu thành công.');
        this.step.set(3);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.message || 'OTP không hợp lệ hoặc đã hết hạn.');
      }
    });
  }

  quayLaiDangNhap() {
    this.router.navigate(['/dang-nhap']);
  }
}
