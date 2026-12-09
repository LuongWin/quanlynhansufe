import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-table-skeleton',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './table-skeleton.component.html',
  styleUrl: './table-skeleton.component.css'
})
export class TableSkeletonComponent {
  @Input() columns: number = 4;
  @Input() rows: number = 5;

  get rowArray(): number[] {
    return Array(this.rows).fill(0);
  }

  get colArray(): number[] {
    return Array(this.columns).fill(0);
  }
}
