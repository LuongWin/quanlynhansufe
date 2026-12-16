import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { XacThucService } from '../../core/services/xac-thuc.service';
import { SocialAuthService, GoogleSigninButtonModule } from '@abacritt/angularx-social-login';
import { Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-dang-nhap',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, GoogleSigninButtonModule],
  templateUrl: './dang-nhap.component.html',
  styleUrl: './dang-nhap.component.css'
})
export class DangNhapComponent implements OnInit, OnDestroy {
  readonly choPhepDangNhapGoogle = Boolean(environment.maUngDungGoogle);
  private fb = inject(FormBuilder);
  private authService = inject(XacThucService);
  private router = inject(Router);
  private socialAuthService = this.choPhepDangNhapGoogle ? inject(SocialAuthService) : null;
  private authSubscription!: Subscription;

  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  hidePassword = signal<boolean>(true);

  ngOnInit() {
    if (!this.socialAuthService) return;
    this.authSubscription = this.socialAuthService.authState.subscribe((user) => {
      if (user && user.idToken) {
        this.dangNhapBangGoogle(user.idToken);
      }
    });
  }

  ngOnDestroy() {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
  }

  togglePassword() {
    this.hidePassword.update(v => !v);
  }

  loginForm = this.fb.group({
    tenDangNhap: ['', [Validators.required]],
    matKhau: ['', [Validators.required]],
    ghiNhoDangNhap: [false]
  });

  onSubmit() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const request = {
      tenDangNhap: this.loginForm.value.tenDangNhap!,
      matKhau: this.loginForm.value.matKhau!,
      ghiNhoDangNhap: this.loginForm.value.ghiNhoDangNhap!
    };

    this.authService.dangNhap(request).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate([environment.chiNhanSu ? '/nhan-vien' : '/tong-quan']);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'Đăng nhập thất bại!');
      }
    });
  }

  dangNhapBangGoogle(idToken: string) {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.authService.dangNhapGoogle(idToken, this.loginForm.value.ghiNhoDangNhap || false).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate([environment.chiNhanSu ? '/nhan-vien' : '/tong-quan']);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'Đăng nhập Google thất bại!');
      }
    });
  }
}
