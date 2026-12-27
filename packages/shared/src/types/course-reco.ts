/**
 * Gợi ý khoá học (contract FE ↔ BE).
 * - GET /learner/courses/recommendations?limit=8 → CourseRecommendations
 * - GET /catalog/courses/:idOrSlug/related?limit=6 → CourseRelated
 * - POST /learner/courses/:idOrSlug/view → { ok: boolean }
 * TCourse = DTO khoá học như danh sách công khai (GET /catalog/courses), `sections` để trống cho nhẹ.
 */

/** Tín hiệu học viên tương tác với khoá: đã xem / đang học bài / đã ghi danh / đang theo dõi / khoá của lớp đang học */
export type CourseSignal = 'VIEWED' | 'STUDYING' | 'ENROLLED' | 'FOLLOWED' | 'CLASS';

export interface CourseRecoItem<TCourse = unknown> {
  course: TCourse;
  /** Điểm xếp hạng (chỉ để sắp xếp, không hiển thị) */
  score: number;
  /** Lý do gợi ý, câu ngắn tiếng Việt — câu đầu là lý do chính */
  reasons: string[];
  /** false = học viên chưa ở lớp của khoá → mở khoá sẽ cần nhập mã lớp */
  accessible: boolean;
}

export interface CourseRecoBasis {
  courseId: string;
  title: string;
  signal: CourseSignal;
}

export interface CourseRecommendations<TCourse = unknown> {
  items: CourseRecoItem<TCourse>[];
  /** Khoá làm căn cứ gợi ý (mạnh nhất trước); rỗng = chưa có tín hiệu → gợi ý theo mục tiêu / độ phổ biến */
  basedOn: CourseRecoBasis[];
}

/** Khoá liên quan của một khoá (kèm id + tên khoá gốc) */
export interface CourseRelated<TCourse = unknown> {
  course: { id: string; title: string };
  items: CourseRecoItem<TCourse>[];
}
