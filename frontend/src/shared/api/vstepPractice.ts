/**
 * Luyện bổ trợ VSTEP:
 *   - Luyện dịch Việt → Anh:  GET /learner/translation · GET /learner/translation/:id · POST /learner/translation/:id/sentence
 *   - Mindmap chủ đề Nói/Viết: GET /catalog/mindmaps · GET /catalog/mindmaps/:id
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { SentenceMatch } from '@toeic-vstep/shared';

// ---------- Luyện dịch ----------
export type TranslationGroup = 'GRAMMAR' | 'LETTER' | 'ESSAY';
export type TranslationLevel = 'B1' | 'B2' | 'C1';
/** Câu đạt khi điểm so khớp ≥ 70 */
export const TRANSLATION_PASS = 70;
export interface TranslationProgress {
  /** số câu đạt (≥ 70 điểm) */
  done: number;
  /** số câu đã thử */
  tried: number;
  avg: number | null;
  total: number;
  updatedAt: string | null;
}
export interface TranslationLessonSummary {
  id: string;
  group: TranslationGroup;
  /** dạng bài (Thư trang trọng, Nêu ý kiến…) — null với bài ngữ pháp */
  type: string | null;
  level: TranslationLevel | null;
  title: string;
  description: string;
  progress: TranslationProgress;
}
export interface TranslationSentence {
  id: number;
  vi: string;
  /** câu mẫu — rỗng khi câu chưa đạt và chưa xem đáp án (máy chủ ẩn) */
  en: string;
  hint?: string;
  /** true: câu mẫu đang ẩn */
  locked?: boolean;
}
export interface TranslationLesson extends Omit<TranslationLessonSummary, 'progress'> {
  /** đề bài gốc (thư / bài luận) */
  prompt: { title: string; content: string } | null;
  sentences: TranslationSentence[];
  /** điểm cao nhất từng câu (key = id câu) */
  scores: Record<string, number>;
  /** câu đã xem đáp án */
  revealed: number[];
  progress: TranslationProgress;
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
}

export const useTranslationLessons = () => useQuery({ queryKey: ['learner', 'translation'], queryFn: () => api.get<TranslationLessonSummary[]>('/learner/translation') });
export const useTranslationLesson = (id?: string) => useQuery({ queryKey: ['learner', 'translation', id], queryFn: () => api.get<TranslationLesson>(`/learner/translation/${id}`), enabled: !!id });
export function useSaveTranslationSentence(lessonId: string) {
  const qc = useQueryClient();
  return useMutation({
    // text = câu dịch (máy chủ chấm) · revealed = xem đáp án
    mutationFn: (v: { sentenceId: number; text?: string; revealed?: boolean }) =>
      api.post<{ scores: Record<string, number>; revealed: number[]; progress: TranslationProgress; match: SentenceMatch | null; en: string | null }>(`/learner/translation/${lessonId}/sentence`, v),
    onSuccess: (r, v) => {
      qc.setQueryData<TranslationLesson>(['learner', 'translation', lessonId], (old) =>
        old
          ? {
              ...old,
              scores: r.scores,
              revealed: r.revealed,
              progress: r.progress,
              // câu mẫu máy chủ vừa mở (đạt / xem đáp án)
              sentences: r.en ? old.sentences.map((x) => (x.id === v.sentenceId ? { ...x, en: r.en!, locked: false } : x)) : old.sentences,
            }
          : old
      );
      qc.invalidateQueries({ queryKey: ['learner', 'translation'], exact: true });
      qc.invalidateQueries({ queryKey: ['learner', 'progress'] });
    },
  });
}

// ---------- Mindmap ----------
export interface MindmapNode {
  en: string;
  vi: string;
  children?: MindmapNode[];
}
/** Khung ý của chủ đề: ưu–nhược, nguyên nhân–giải pháp, miêu tả… */
export type MindmapFrame = string;
export interface MindmapSummary {
  id: string;
  title: { en: string; vi: string };
  description: { en: string; vi: string };
  frame: MindmapFrame;
  isHot: boolean;
  image: string | null;
  /** số ý (node) trong sơ đồ */
  nodes: number;
  /** chủ đề từ vựng VSTEP tương ứng (slug vstep-topic-…) nếu có */
  vocabTopic: string | null;
}
export interface Mindmap extends MindmapSummary {
  root: MindmapNode;
}
export const useMindmaps = () => useQuery({ queryKey: ['catalog', 'mindmaps'], queryFn: () => api.get<MindmapSummary[]>('/catalog/mindmaps'), staleTime: 10 * 60_000 });
export const useMindmap = (id?: string) => useQuery({ queryKey: ['catalog', 'mindmaps', id], queryFn: () => api.get<Mindmap>(`/catalog/mindmaps/${id}`), enabled: !!id, staleTime: 10 * 60_000 });
