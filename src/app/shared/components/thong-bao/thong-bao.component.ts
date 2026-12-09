import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThongBaoService } from '../../../core/services/thong-bao.service';

@Component({
  selector: 'app-thong-bao',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './thong-bao.component.html',
  styleUrl: './thong-bao.component.css'
})
export class ThongBaoComponent {
  thongBaoService = inject(ThongBaoService);
}
