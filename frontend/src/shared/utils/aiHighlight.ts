/**
 * Đánh dấu lỗi AI tìm được ngay trong bài làm: tìm đoạn trích nguyên văn (quote) trong bài → tách bài thành các đoạn thường / đoạn lỗi.
 * Không phân biệt hoa thường, bỏ qua khác biệt khoảng trắng; đoạn trích không tìm thấy hoặc chồng lên đoạn đã đánh dấu thì bỏ qua.
 * Hàm thuần — dễ kiểm thử.
 */
export interface MarkedError {
  quote: string;
  correction: string;
  type: string;
  explanation: string;
}
export type Segment = { text: string; error?: MarkedError; n?: number };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function segmentErrors(text: string, errors: MarkedError[]): Segment[] {
  const spans: { start: number; end: number; error: MarkedError }[] = [];
  for (const e of errors) {
    const q = e.quote.trim();
    if (q.length < 2) continue;
    const re = new RegExp(esc(q).replace(/\s+/g, '\\s+'), 'i');
    // lấy lần xuất hiện đầu tiên chưa bị đánh dấu
    let from = 0;
    while (from < text.length) {
      const m = re.exec(text.slice(from));
      if (!m) break;
      const start = from + m.index;
      const end = start + m[0].length;
      if (!spans.some((s) => start < s.end && end > s.start)) {
        spans.push({ start, end, error: e });
        break;
      }
      from = start + 1;
    }
  }
  spans.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let pos = 0;
  spans.forEach((s, i) => {
    if (s.start > pos) out.push({ text: text.slice(pos, s.start) });
    out.push({ text: text.slice(s.start, s.end), error: s.error, n: i + 1 });
    pos = s.end;
  });
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}
