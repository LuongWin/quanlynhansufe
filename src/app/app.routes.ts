import { environment } from '../environments/environment';
import { Routes } from '@angular/router';
import { DangNhapComponent } from './pages/dang-nhap/dang-nhap.component';
import { NhanVienComponent } from './pages/nhan-vien/nhan-vien.component';
import { TongQuanComponent } from './pages/tong-quan/tong-quan.component';
import { ChucVuComponent } from './pages/chuc-vu/chuc-vu.component';
import { PhongBanComponent } from './pages/phong-ban/phong-ban.component';
import { ChiTietPhongBanComponent } from './pages/chi-tiet-phong-ban/chi-tiet-phong-ban.component';
import { vaiTroGuard } from './core/guards/vai-tro.guard';

export const routes: Routes = [
  { path: 'dang-nhap', component: DangNhapComponent },
  { path: 'quen-mat-khau', loadComponent: () => import('./pages/quen-mat-khau/quen-mat-khau.component').then(m => m.QuenMatKhauComponent) },
  { 
    path: '', 
    component: TongQuanComponent,
    children: [
      { path: '', redirectTo: 'tong-quan', pathMatch: 'full' },
      { path: 'tong-quan', children: [] },
      { path: 'chuc-vu', component: ChucVuComponent, canActivate: [vaiTroGuard] },
      { path: 'phong-ban', component: PhongBanComponent, canActivate: [vaiTroGuard] },
      { path: 'phong-ban/:id', component: ChiTietPhongBanComponent, canActivate: [vaiTroGuard] },
      { path: 'nhan-vien', loadComponent: () => import('./pages/nhan-vien/nhan-vien.component').then(m => m.NhanVienComponent) },
      { path: 'du-an', loadComponent: environment.chiNhanSu && !environment.moDuAn ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/du-an/danh-sach-du-an/danh-sach-du-an.component').then(m => m.DanhSachDuAnComponent) },
      { path: 'du-an/:id', loadComponent: environment.chiNhanSu && !environment.moDuAn ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/du-an/chi-tiet-du-an/chi-tiet-du-an.component').then(m => m.ChiTietDuAnComponent) },
      { path: 'don-tu', loadComponent: environment.chiNhanSu && !environment.moNghiPhep ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/don-tu/don-tu.component').then(m => m.DonTuComponent) },
      { path: 'tin-nhan', loadComponent: environment.chiNhanSu ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/tin-nhan/tin-nhan.component').then(m => m.TinNhanComponent) },
      { path: 'cuoc-goi', loadComponent: environment.chiNhanSu ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/cuoc-goi/cuoc-goi.component').then(m => m.CuocGoiComponent) },
      { path: 'thong-bao', loadComponent: environment.chiNhanSu && !environment.moThongBao ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/quan-ly-thong-bao/quan-ly-thong-bao.component').then(m => m.QuanLyThongBaoComponent) },
      { path: 'sao-luu-du-lieu', loadComponent: environment.chiNhanSu ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/sao-luu-du-lieu/sao-luu-du-lieu.component').then(m => m.SaoLuuDuLieuComponent), canActivate: [vaiTroGuard] }
    ]
  },
  { path: '**', redirectTo: '/dang-nhap' }
];
