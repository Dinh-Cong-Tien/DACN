/**
 * Khoá học bổ sung (2 khoá TOEIC Nghe – Đọc, 2 khoá VSTEP 4 kỹ năng) — dữ liệu soạn tay, seed: prisma/seed/new-courses.ts
 *
 * Nguyên tắc:
 *  - Bài học thuộc riêng khoá; chủ đề bài có thể giống khoá trọn gói nhưng câu bài tập / câu kiểm tra phải khác
 *    (seed tự loại câu trùng với mọi khoá khác và đề thi thử).
 *  - Mỗi bài VIDEO / READING có "Kiến thức trong bài" (knowledge) — bắt buộc có mục "# Kỹ năng" ghi phương pháp học /
 *    cách làm bài của giáo viên; giáo viên cập nhật dần sau (video để trống cho giáo viên đăng).
 */
import type { CefrLevel, CourseTrack } from '@prisma/client';

/** Dạng câu (khớp ExerciseType ở src/modules/catalog/lesson-exercises.ts) */
export type NcType = 'grammar-gap' | 'vocab-context' | 'vocab-meaning' | 'listening' | 'speaking' | 'writing' | 'toeic-p2' | 'toeic-p6' | 'text-cloze' | 'reading' | 'arrange';

/** Câu soạn tay */
export interface NcItem {
  /** Câu / tình huống cần xét (ô trống viết _____). Câu nghe: câu hỏi in ra (vd "What does the man want?") */
  text?: string;
  /** options[0] là đáp án đúng (seed tự xáo vị trí cố định); 3–4 phương án, không trùng nhau */
  options: string[];
  /** Giải thích tiếng Việt: vì sao đúng, bẫy ở phương án sai */
  explain: string;
  /** Câu nghe: lời máy đọc (tiếng Anh). Hội thoại ghi tên người nói đầu dòng: "W: … \nM: …" */
  speak?: string;
  /** Đoạn văn dùng chung: các câu có cùng content hiện chung một đoạn (đọc hiểu, Part 6, email…) */
  passage?: { title?: string; content: string };
  /** Yêu cầu riêng của câu (mặc định prompt của bài) */
  prompt?: string;
  /** Dạng câu riêng (mặc định type của bài) */
  type?: NcType;
}

/**
 * Câu lấy từ ngân hàng (câu PUBLISHED, không nằm trong đề thi thử nào, chưa dùng ở khoá nào):
 *  - P1: TOEIC Part 1 có ảnh + audio thật
 *  - P5: câu hoàn thành câu theo tag kỹ năng (slug bảng skill_tags, vd 'grammar-tu-loai-word-form'); TOEIC → dạng toeic-p5, VSTEP → grammar-gap
 *    (ngân hàng còn ~30 câu → mỗi khoá TOEIC dùng tối đa 12)
 *  - P7: đoạn đọc + toàn bộ câu hỏi của đoạn; kind 'business' = đoạn TOEIC nhiều văn bản (còn ~10 đoạn → mỗi khoá tối đa 3),
 *    'b1' = bài đọc Pre-Intermediate / Intermediate (~50 đoạn), 'b2' = bài đọc Advanced (~55 đoạn)
 */
export type NcBank = { source: 'P1'; count: number } | { source: 'P5'; tags: string[]; count: number } | { source: 'P7'; passages: number; kind: 'business' | 'b1' | 'b2' };

export interface NcLesson {
  title: string;
  /** VIDEO: bài giảng (video GV đăng sau) + kiến thức + bài tập; READING: bài đọc; QUIZ: kiểm tra cuối chương; CHECKPOINT: kiểm tra cuối khoá */
  type: 'VIDEO' | 'READING' | 'QUIZ' | 'CHECKPOINT';
  skill?: 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING' | 'GRAMMAR' | 'VOCABULARY';
  durationMin: number;
  /** Tóm tắt ≤ 280 ký tự (hiện dưới video) */
  summary: string;
  /** Nội dung đọc thêm (markdown, tuỳ chọn) — bài READING nên có */
  contentMd?: string;
  /**
   * Kiến thức trong bài — định dạng văn bản của parseKnowledgeText (src/modules/catalog/lesson-knowledge.ts):
   *   # Ngữ pháp → tiêu đề | công thức | ghi chú | ví dụ
   *   # Mẫu câu  → tình huống | mẫu câu | ghi chú | ví dụ
   *   # Kỹ năng  → tiêu đề | cách làm | ghi chú | ví dụ     ← phương pháp học / chiến thuật (bắt buộc)
   *   # Từ vựng  → từ | phiên âm | từ loại | nghĩa | ví dụ
   * Mỗi trường ≤ 500 ký tự, tiêu đề ≤ 200.
   */
  knowledge?: string;
  /** Yêu cầu chung cho câu soạn tay (tiếng Việt hoặc tiếng Anh theo dạng đề) */
  prompt?: string;
  /** Dạng mặc định cho câu soạn tay */
  itemType?: NcType;
  items?: NcItem[];
  bank?: NcBank[];
  /** Bài kiểm tra: điểm đạt (mặc định 70) */
  passScorePct?: number;
}

export interface NcSection {
  title: string;
  lessons: NcLesson[];
}

export interface NcCourse {
  slug: string;
  title: string;
  description: string;
  track: CourseTrack;
  level: CefrLevel;
  /** Nhóm hiển thị trong mục (vd "Nghe – Đọc 550+") */
  trackGroup: string;
  /** Chữ đầu mã lớp riêng của khoá (không trùng khoá khác): lớp đặt mã P201B1, P202B1… */
  classPrefix: string;
  coverUrl: string;
  sections: NcSection[];
}
