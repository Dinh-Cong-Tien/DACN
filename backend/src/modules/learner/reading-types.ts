/**
 * Dạng câu hỏi Reading TOEIC Part 7 (và câu Part 6) — dùng chung cho seed gắn nhãn và module Luyện Reading.
 * Nhãn lưu ở skill_tags (slug toeic-p7-type-*) → admin sửa được; câu chưa có nhãn được phân loại theo mẫu câu hỏi.
 */
export const P7_TYPES = ['MAIN_IDEA', 'DETAIL', 'FACT', 'INFERENCE', 'NOT_TRUE', 'VOCAB', 'INSERT', 'INTENT', 'CROSS_REF'] as const;
export type P7Type = (typeof P7_TYPES)[number];

export const P7_TYPE_META: Record<P7Type, { slug: string; name: string; hint: string }> = {
  MAIN_IDEA: { slug: 'toeic-p7-type-main-idea', name: 'Ý chính · mục đích', hint: 'Đọc câu đầu mỗi đoạn và tiêu đề; đáp án thường khái quát, không lấy chi tiết nhỏ.' },
  DETAIL: { slug: 'toeic-p7-type-detail', name: 'Chi tiết', hint: 'Gạch từ khoá trong câu hỏi (tên, số, ngày), dò đúng chỗ trong đoạn; đáp án thường diễn đạt lại (paraphrase).' },
  FACT: { slug: 'toeic-p7-type-fact', name: 'Thông tin đúng (indicated / true)', hint: 'Đối chiếu từng đáp án với đoạn văn, loại đáp án có từ quá tuyệt đối (always, all, only).' },
  INFERENCE: { slug: 'toeic-p7-type-inference', name: 'Suy luận (most likely / suggested)', hint: 'Đáp án không viết thẳng trong bài nhưng phải có căn cứ; tránh suy diễn quá xa.' },
  NOT_TRUE: { slug: 'toeic-p7-type-not-true', name: 'Câu NOT (thông tin không đúng)', hint: 'Tìm 3 đáp án có trong bài rồi loại; đáp án còn lại là câu NOT.' },
  VOCAB: { slug: 'toeic-p7-type-vocab', name: 'Từ đồng nghĩa trong ngữ cảnh', hint: 'Thay từng đáp án vào câu gốc; chọn nghĩa hợp ngữ cảnh, không chọn nghĩa phổ biến nhất của từ.' },
  INSERT: { slug: 'toeic-p7-type-insert', name: 'Chèn câu vào vị trí [1]–[4]', hint: 'Tìm từ nối, đại từ (this, these, such) trong câu cần chèn để biết nó nối với ý nào phía trước.' },
  INTENT: { slug: 'toeic-p7-type-intent', name: 'Ý người viết (tin nhắn)', hint: 'Đọc 1–2 tin nhắn trước và sau câu được hỏi; ý định phụ thuộc ngữ cảnh hội thoại.' },
  CROSS_REF: { slug: 'toeic-p7-type-cross-ref', name: 'Đối chiếu nhiều đoạn', hint: 'Câu hỏi đoạn kép / ba: lấy dữ kiện ở đoạn này để tra đoạn kia (giá, ngày, mã số, tên).' },
};

/** Phân loại theo mẫu câu hỏi tiếng Anh (thứ tự ưu tiên quan trọng) */
export function p7TypeOf(stem: string): P7Type {
  const s = stem.trim();
  const l = s.toLowerCase();
  if (/closest in meaning|the (word|phrase|term) [“"'].+[”"'] in (paragraph|line|the)/.test(l)) return 'VOCAB';
  if (/\[1\]|\[2\]|positions? marked|best belong/.test(l)) return 'INSERT';
  if (/mean when (he|she|they) writes?|what does .+ (most likely )?mean by|when (he|she) writes, ["“]/.test(l)) return 'INTENT';
  if (/\bNOT\b/.test(s)) return 'NOT_TRUE';
  if (/purpose|main (topic|idea|subject)|mainly (about|discuss)|why (is|was|has) .+ (written|sent|posted|published)|what is the (article|memo|e-mail|email|notice|letter|advertisement|announcement|report|passage) (mainly )?about|(primarily|mainly) concerned/.test(l)) return 'MAIN_IDEA';
  if (/most likely|probably|implied|inferred|infer|suggested|suggest about|can be concluded|imply/.test(l)) return 'INFERENCE';
  if (/is (indicated|true|stated|mentioned|said|noted|included)|are (indicated|true|stated|mentioned)|what is one|which of the following is (true|correct|mentioned)/.test(l)) return 'FACT';
  return 'DETAIL';
}

/** Đoạn văn chỉ có bản dịch tiếng Việt (đề nhập từ nguồn không kèm văn bản gốc) — không dùng để luyện đọc */
export const VI_ONLY_PREFIX = '> Bản dịch tiếng Việt';
