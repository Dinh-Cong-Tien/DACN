/**
 * Dạng câu hỏi Nghe / Đọc suy từ đề bài (câu hỏi VSTEP, TOEIC Part 3–4–7 dùng mẫu câu hỏi rất ổn định).
 * Thứ tự kiểm tra quan trọng: chèn câu → quy chiếu → từ vựng → ý chính → NOT/EXCEPT → thái độ → suy luận → mục đích → chi tiết.
 */
export type QType = 'INSERT' | 'REFERENCE' | 'VOCAB' | 'MAIN' | 'NOT' | 'ATTITUDE' | 'INFER' | 'PURPOSE' | 'DETAIL';

export const QTYPE: Record<QType, { label: string; tip: string }> = {
  MAIN: { label: 'Ý chính / chủ đề', tip: 'Đọc câu đầu mỗi đoạn và câu kết; loại phương án chỉ nói về một chi tiết nhỏ.' },
  DETAIL: { label: 'Chi tiết', tip: 'Gạch từ khoá câu hỏi, dò tìm đoạn chứa từ đồng nghĩa; đáp án thường diễn đạt lại (paraphrase).' },
  NOT: { label: 'NOT / EXCEPT', tip: 'Đối chiếu từng phương án với bài, gạch bỏ phương án có nhắc tới — còn lại là đáp án.' },
  INFER: { label: 'Suy luận', tip: 'Đáp án không viết thẳng trong bài nhưng phải có căn cứ; tránh phương án suy diễn quá xa.' },
  VOCAB: { label: 'Từ vựng trong ngữ cảnh', tip: 'Đọc cả câu chứa từ, thay thử từng phương án vào câu; chọn nghĩa hợp ngữ cảnh, không chỉ nghĩa từ điển.' },
  REFERENCE: { label: 'Quy chiếu (it, they, this…)', tip: 'Tìm danh từ đứng trước gần nhất hợp số ít / số nhiều và hợp nghĩa câu.' },
  ATTITUDE: { label: 'Thái độ / quan điểm', tip: 'Để ý tính từ, trạng từ mang cảm xúc (fortunately, unfortunately, surprisingly…) và câu kết của tác giả.' },
  PURPOSE: { label: 'Mục đích', tip: 'Hỏi vì sao tác giả / người nói nhắc tới điều gì: xem câu trước và sau chỗ được nhắc.' },
  INSERT: { label: 'Chèn câu', tip: 'Dựa vào từ nối và đại từ trong câu cần chèn để khớp với câu đứng trước / sau vị trí [ ].' },
};

export function questionType(stem: string): QType {
  const s = stem.replace(/\s+/g, ' ');
  if (/square brackets|best indicates where|where the following sentence|\[\d\]/i.test(s)) return 'INSERT';
  if (/refers? to/i.test(s)) return 'REFERENCE';
  if (/closest in meaning|opposite in meaning|could best be replaced|(word|phrase) ["“].+["”].* (means|meaning)/i.test(s)) return 'VOCAB';
  if (/main (idea|topic|point|purpose)|mainly (about|discuss)|best title|primary purpose|(passage|talk|lecture|conversation) (is )?(mainly|primarily)|mainly discussing|the topic of/i.test(s)) return 'MAIN';
  if (/\bNOT\b|\bEXCEPT\b|\bLEAST\b/.test(s)) return 'NOT';
  if (/attitude|tone|opinion|feel about|think about|view (on|of)/i.test(s)) return 'ATTITUDE';
  if (/infer|implied|imply|suggest|most likely|probably|can be concluded|conclude/i.test(s)) return 'INFER';
  if (/why does|why did|purpose of|in order to|the reason (the|for)/i.test(s)) return 'PURPOSE';
  return 'DETAIL';
}

/** Bậc VSTEP theo điểm trung bình 4 kỹ năng (Quyết định 729/QĐ-BGDĐT) */
export const VSTEP_BANDS = [
  { min: 0, max: 3.5, label: 'Chưa đạt', cefr: '—' },
  { min: 4, max: 5.5, label: 'Bậc 3', cefr: 'B1' },
  { min: 6, max: 8, label: 'Bậc 4', cefr: 'B2' },
  { min: 8.5, max: 10, label: 'Bậc 5', cefr: 'C1' },
] as const;
export const vstepBandOf = (score: number) => [...VSTEP_BANDS].reverse().find((b) => score >= b.min) ?? VSTEP_BANDS[0];
