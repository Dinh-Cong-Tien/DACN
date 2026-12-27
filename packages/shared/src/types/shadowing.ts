/**
 * Nghe & shadowing qua video YouTube có phụ đề theo câu (contract FE ↔ BE, cần đăng nhập học viên).
 * - GET    /learner/shadowing                 → ShadowVideoList   (kho video + video tự thêm, kèm tiến độ)
 * - GET    /learner/shadowing/:id             → ShadowVideoDetail
 * - POST   /learner/shadowing  {url}          → ShadowVideoCard   (status PROCESSING: AI đang chép phụ đề, FE poll lại)
 * - DELETE /learner/shadowing/:id             → { ok: boolean }   (chỉ video của mình)
 * - PUT    /learner/shadowing/:id/progress    ShadowProgressInput → ShadowProgress
 * id: kho = id bài nghe (passages, purpose DICTATION có link YouTube); tự thêm = id bảng shadow_videos.
 */

export type ShadowSource = 'LIBRARY' | 'MINE';
export type ShadowStatus = 'PROCESSING' | 'READY' | 'FAILED';

export interface ShadowSegment {
  index: number;
  text: string;
  textVi?: string;
  startMs: number;
  endMs: number;
}

export interface ShadowProgress {
  /** chỉ số các câu đã nói theo */
  done: number[];
  lastIndex: number;
  /** điểm khớp phát âm tốt nhất từng câu (0–100), theo index */
  scores: Record<string, number>;
  updatedAt: string;
}

export interface ShadowVideoCard {
  id: string;
  youtubeId: string;
  title: string;
  channel?: string;
  level?: string;
  durationSec?: number;
  sentences: number;
  source: ShadowSource;
  status: ShadowStatus;
  error?: string;
  progress?: ShadowProgress | null;
  createdAt: string;
}

export interface ShadowVideoList {
  items: ShadowVideoCard[];
}

export interface ShadowVideoDetail extends ShadowVideoCard {
  segments: ShadowSegment[];
}

export interface ShadowProgressInput {
  index: number;
  /** điểm khớp của lần nói này (0–100); bỏ trống = chỉ ghi nhận đã nghe tới câu này */
  score?: number;
}
