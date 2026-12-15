/**
 * Xuất CSV dùng chung (sổ điểm, báo cáo, nhật ký, CRUD): BOM UTF-8 (Excel đọc đúng tiếng Việt), CRLF, mọi ô trong ngoặc kép.
 * Chặn CSV injection: ô CHỮ bắt đầu bằng = + - @ tab CR (tên học viên "=HYPERLINK(...)") được thêm ' để Excel coi là chữ;
 * số (kể cả số âm như xu hướng -5) giữ nguyên.
 */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+([.,]\d+)?%?$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export const toCsv = (rows: unknown[][]) => '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export function downloadCsv(filename: string, rows: unknown[][]) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Lấy mọi email trong văn bản bất kỳ (CSV, Excel dán vào, danh sách tự do) — bỏ trùng, viết thường, giữ thứ tự */
export const emailsIn = (text: string) => [...new Set((text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []).map((e) => e.toLowerCase()))];
