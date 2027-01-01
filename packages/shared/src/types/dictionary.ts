/**
 * Từ điển OrbiLingo (kiểu Cambridge + Study4): mỗi mục có nghĩa theo từ loại, ví dụ song ngữ, ảnh minh hoạ,
 * cách dùng, cụm từ đi kèm, họ từ, lỗi hay gặp và câu trích từ đề thi trong ngân hàng.
 */

export type DictExampleSource = 'BANK' | 'EXAM' | 'AI' | 'WIKTIONARY';

export interface DictExample {
  en: string;
  vi?: string;
  source?: DictExampleSource;
}

export interface DictSense {
  pos: string;
  /** CEFR A1–C2 (ước lượng) */
  level?: string;
  defEn: string;
  defVi: string;
  examples: DictExample[];
  /** Mẫu cấu trúc: "accomplish + N", "be accomplished in sth" */
  patterns?: string[];
}

export interface DictImage {
  url: string;
  provider: 'ORBI' | 'OPENVERSE' | 'PEXELS' | 'WIKIMEDIA' | 'TWEMOJI';
  creator?: string;
  license?: string;
  sourceUrl?: string;
}

export interface DictDetail {
  word: string;
  ipaUk?: string;
  ipaUs?: string;
  audioUk?: string;
  audioUs?: string;
  senses: DictSense[];
  /** Cách dùng (tiếng Việt): khi nào dùng, sắc thái, văn phong */
  usage?: string;
  collocations?: { phrase: string; vi: string }[];
  wordFamily?: { word: string; pos: string; vi: string }[];
  synonyms?: string[];
  antonyms?: string[];
  mistakes?: { wrong: string; right: string; note: string }[];
  /** Mẹo theo ngữ cảnh đề TOEIC / VSTEP */
  examTip?: string;
  image?: DictImage | null;
  /** Câu thật trong ngân hàng đề có chứa từ (tính lúc trả về, không lưu) */
  examSentences?: { en: string; source: string }[];
  /** Bộ từ vựng chứa từ này */
  topics?: { slug: string; name: string }[];
  /** BASIC = mới có dữ liệu gốc; READY = đã đủ nội dung; enriching = đang soạn thêm (gọi lại sau vài giây) */
  status: 'BASIC' | 'READY';
  enriching?: boolean;
}

export interface DictHit {
  word: string;
  pos: string;
  ipa: string;
  meaningVi: string;
  imageUrl?: string;
}

/**
 * Kết quả tìm kiếm:
 *  exact  — khớp đúng; lemma — khớp dạng gốc (accomplished → accomplish); prefix — đang gõ dở;
 *  fuzzy  — gõ sai, đã tự sửa thành `corrected`; vi — tìm theo nghĩa tiếng Việt; none — không thấy.
 */
export interface DictSearchResult {
  query: string;
  mode: 'exact' | 'lemma' | 'prefix' | 'fuzzy' | 'vi' | 'none';
  /** Từ đã tự sửa / dạng gốc (hiện "Hiển thị kết quả cho …") */
  corrected?: string;
  items: DictHit[];
  /** Các từ gần giống khác ("Có phải bạn muốn tìm") */
  alternatives?: string[];
}
