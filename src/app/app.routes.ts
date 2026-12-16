import { environment } from '../environments/environment';
import { Routes } from '@angular/router';
import { DangNhapComponent } from './pages/dang-nhap/dang-nhap.component';
import { NhanVienComponent } from './pages/nhan-vien/nhan-vien.component';
import { TongQuanComponent } from './pages/tong-quan/tong-quan.component';
import { ChucVuComponent } from './pages/chuc-vu/chuc-vu.component';
import { PhongBanComponent } from './pages/phong-ban/phong-ban.component';
import { ChiTietPhongBanComponent } from './pages/chi-tiet-phong-ban/chi-tiet-phong-ban.component';
import { vaiTroGuard } from './core/guards/vai-tro.guard';
import { phanQuyenGuard, phanQuyenDuAnGuard, phienDangNhapGuard } from './core/guards/phan-quyen.guard';
import { MA_CHUC_NANG_DU_AN } from './models/phan-quyen-du-an.model';

export const routes: Routes = [
  { path: 'dang-nhap', component: DangNhapComponent },
  { path: 'quen-mat-khau', loadComponent: () => import('./pages/quen-mat-khau/quen-mat-khau.component').then(m => m.QuenMatKhauComponent) },
  { 
    path: '', 
    component: TongQuanComponent,
    canActivate: [phienDangNhapGuard],
    children: [
      { path: '', redirectTo: 'tong-quan', pathMatch: 'full' },
      {
        path: 'tong-quan',
        loadComponent: () => import('./pages/bang-dieu-khien/bang-dieu-khien.component').then(m => m.BangDieuKhienComponent)
      },
      { path: 'chuc-vu', component: ChucVuComponent, canActivate: [vaiTroGuard] },
      { path: 'phong-ban', component: PhongBanComponent, canActivate: [phanQuyenGuard] },
      { path: 'phong-ban/:id', component: ChiTietPhongBanComponent, canActivate: [phanQuyenGuard] },
      { path: 'phan-quyen', canActivate: [phanQuyenGuard], data: { quanTri: true },
        loadComponent: () => import('./pages/phan-quyen/phan-quyen.component').then(m => m.PhanQuyenComponent) },
      { path: 'khong-co-quyen', loadComponent: () => import('./pages/phan-quyen/khong-co-quyen.component').then(m => m.KhongCoQuyenComponent) },
      { path: 'nhan-vien', loadComponent: () => import('./pages/nhan-vien/nhan-vien.component').then(m => m.NhanVienComponent) },
      { path: 'thong-tin-ca-nhan', loadComponent: () => import('./pages/thong-tin-ca-nhan/thong-tin-ca-nhan.component').then(m => m.ThongTinCaNhanComponent) },
      {
        path: 'du-an',
        canActivate: environment.chiNhanSu && !environment.moDuAn ? [] : [phanQuyenDuAnGuard],
        data: { maChucNang: MA_CHUC_NANG_DU_AN.DU_AN },
        loadComponent: environment.chiNhanSu && !environment.moDuAn
          ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent)
          : () => import('./pages/du-an/danh-sach-du-an/danh-sach-du-an.component').then(m => m.DanhSachDuAnComponent)
      },
      {
        path: 'du-an/:id',
        canActivate: environment.chiNhanSu && !environment.moDuAn ? [] : [phanQuyenDuAnGuard],
        data: { maChucNang: MA_CHUC_NANG_DU_AN.DU_AN },
        loadComponent: environment.chiNhanSu && !environment.moDuAn
          ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent)
          : () => import('./pages/du-an/chi-tiet-du-an/chi-tiet-du-an.component').then(m => m.ChiTietDuAnComponent)
      },
      {
        path: 'cong-viec/quan-ly',
        canActivate: [phanQuyenDuAnGuard],
        data: { maChucNang: MA_CHUC_NANG_DU_AN.CONG_VIEC_QUAN_LY },
        loadComponent: () => import('./pages/cong-viec/quan-ly-cong-viec/quan-ly-cong-viec.component').then(m => m.QuanLyCongViecComponent)
      },
      {
        path: 'cong-viec/ca-nhan',
        canActivate: [phanQuyenDuAnGuard],
        data: { maChucNang: MA_CHUC_NANG_DU_AN.CONG_VIEC_CA_NHAN },
        loadComponent: () => import('./pages/cong-viec/cong-viec-ca-nhan/cong-viec-ca-nhan.component').then(m => m.CongViecCaNhanComponent)
      },
      { path: 'don-tu', loadComponent: environment.chiNhanSu && !environment.moNghiPhep ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/don-tu/don-tu.component').then(m => m.DonTuComponent) },
      { path: 'tin-nhan', loadComponent: () => import('./pages/tro-chuyen/tro-chuyen.component').then(m => m.TroChuyenComponent) },
      { path: 'cuoc-goi', loadComponent: environment.chiNhanSu ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/cuoc-goi/cuoc-goi.component').then(m => m.CuocGoiComponent) },
      { path: 'thong-bao', loadComponent: environment.chiNhanSu && !environment.moThongBao ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/quan-ly-thong-bao/quan-ly-thong-bao.component').then(m => m.QuanLyThongBaoComponent) },
      { path: 'sao-luu-du-lieu', loadComponent: environment.chiNhanSu ? () => import('./pages/chua-san-sang/chua-san-sang.component').then(m => m.ChuaSanSangComponent) : () => import('./pages/sao-luu-du-lieu/sao-luu-du-lieu.component').then(m => m.SaoLuuDuLieuComponent), canActivate: [vaiTroGuard] }
    ]
  },
  { path: '**', redirectTo: '/dang-nhap' }
];
