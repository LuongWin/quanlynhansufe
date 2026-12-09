import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThongBaoComponent } from './shared/components/thong-bao/thong-bao.component';
import { NgProgressbar } from 'ngx-progressbar';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ThongBaoComponent, NgProgressbar],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'hrm-client';
}
