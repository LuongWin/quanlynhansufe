import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Observable } from 'rxjs';

export interface VaiTro {
  id: string;
  maVaiTro?: string;
  tenVaiTro: string;
  moTa?: string;
}

@Injectable({
  providedIn: 'root'
})
export class VaiTroService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/vai-tro`;

  layDanhSachVaiTro(): Observable<VaiTro[]> {
    return this.http.get<VaiTro[]>(this.apiUrl);
  }
}
