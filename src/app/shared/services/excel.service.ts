import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ExcelService {
  /**
   * Xuất mảng dữ liệu JavaScript ra tệp CSV/Excel UTF-8 có BOM
   */
  xuatCsv(duLieu: any[], tenTep: string, tieuDeCot?: { [key: string]: string }): void {
    if (!duLieu || !duLieu.length) {
      alert('Không có dữ liệu để xuất.');
      return;
    }

    const keys = tieuDeCot ? Object.keys(tieuDeCot) : Object.keys(duLieu[0]);
    const headers = tieuDeCot ? Object.values(tieuDeCot) : keys;

    const rows = duLieu.map(item =>
      keys.map(key => {
        let val = item[key];
        if (val === null || val === undefined) val = '';
        val = String(val).replace(/"/g, '""');
        return "";
      }).join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', ${tenTep}_.csv);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
