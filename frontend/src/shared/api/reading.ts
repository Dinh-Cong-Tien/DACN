/**
 * Luyện Reading TOEIC chuyên sâu — /api/v1/learner/reading (backend/src/modules/learner/reading.ts).
 * Phiên Reading là lượt làm bài thường: nộp bằng submitAttempt, xem lại bằng useAttempt.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/shared/stores/authStore';
import { api } from './client';
import type { AttemptPayload } from './learner';

export type ReadingPart = 'PART_5' | 'PART_6' | 'PART_7';
export type ReadingKind = 'P5_TOPIC' | 'P5_SPEED' | 'P7_TYPE' | 'P7_MULTI' | 'P7_SKIM' | 'P6_TEXT' | 'R_SIM';
export type P7Type = 'MAIN_IDEA' | 'DETAIL' | 'FACT' | 'INFERENCE' | 'NOT_TRUE' | 'VOCAB' | 'INSERT' | 'INTENT' | 'CROSS_REF';

export interface ReadingPartStat {
  part: ReadingPart;
  answered: number;
  correct: number;
  /** % đúng của tối đa 200 câu gần nhất; null = chưa làm */
  accuracy: number | null;
  /** giây / câu trung bình (chỉ câu có đo thời gian) */
  avgSec: number | null;
  timed: number;
  /** % câu làm chậm hơn nhịp chuẩn */
  slowPct: number | null;
  /** nhịp chuẩn giây / câu */
  targetSec: number;
}
export interface ReadingEstimate {
  /** null = chưa đủ 20 câu Reading */
  score: number | null;
  answered: number;
  needed?: number;
  low?: number;
  high?: number;
  raw?: number;
  confidence?: 'LOW' | 'MEDIUM' | 'HIGH';
  next?: { target: number; needCorrect: number; focusPart: ReadingPart } | null;
  /** số câu mất trên 100 câu thật theo từng Part (đã xếp giảm dần) */
  lost?: { part: ReadingPart; lost: number; accuracy: number }[];
}
export interface ReadingTopic {
  key: string;
  tagId: string;
  title: string;
  category: string;
  questions: number;
  answered: number;
  correct: number;
  accuracy: number | null;
  avgSec: number | null;
}
export interface P7TypeStat {
  type: P7Type;
  tagId: string;
  name: string;
  /** mẹo làm dạng câu này */
  hint: string;
  questions: number;
  answered: number;
  correct: number;
  accuracy: number | null;
  avgSec: number | null;
}
type PoolCount = { passages: number; questions: number };
export interface ReadingSessionRow {
  attemptId: string;
  kind: ReadingKind;
  tag?: string;
  label: string;
  correct: number;
  total: number;
  timeSec: number;
  limitSec: number | null;
  date: string | null;
}
export interface ReadingOverview {
  estimate: ReadingEstimate;
  parts: ReadingPartStat[];
  topics: ReadingTopic[];
  weakTopics: ReadingTopic[];
  /** dạng câu hỏi Part 7 */
  p7Types: P7TypeStat[];
  /** kho đoạn văn tiếng Anh: Part 6, Part 7 đoạn đơn / kép / ba */
  pool: { p6: PoolCount; single: PoolCount; double: PoolCount; triple: PoolCount };
  speed: { best: ReadingSessionRow | null; recent: ReadingSessionRow[] };
  /** mục tiêu Reading suy từ mục tiêu TOEIC (≈ 1/2 tổng điểm); null = chưa đặt mục tiêu */
  goal: { targetTotal: number; target: number; needCorrect: number | null; targetDate: string | null } | null;
  /** từ đã lưu từ đoạn văn (kèm câu trong đoạn) */
  savedWords: { wordId: string; word: string; meaning: string; sentence: string; savedAt: string }[];
  /** các lượt mô phỏng Reading gần đây */
  sims: ReadingSessionRow[];
  recent: ReadingSessionRow[];
  pace: Record<ReadingPart, number>;
}

export type ReadingSessionInput =
  | { kind: 'P5_TOPIC'; tag: string; count?: number }
  | { kind: 'P5_SPEED'; count: 15 | 30 }
  | { kind: 'P7_TYPE'; type: P7Type; count?: number }
  | { kind: 'P7_MULTI'; docs?: 2 | 3; sets?: number }
  | { kind: 'P7_SKIM'; passages?: number }
  | { kind: 'P6_TEXT'; passages?: number }
  | { kind: 'R_SIM'; size: 'FULL' | 'HALF' };

/** Phân tích lượt mô phỏng Reading (GET /learner/reading/sim/:id) */
export interface ReadingSimResult {
  attemptId: string;
  total: number;
  correct: number;
  /** điểm Reading quy đổi 5–495 */
  score: number;
  timeSpentSec: number;
  limitSec: number;
  parts: { part: ReadingPart; total: number; correct: number; blank: number; timeSec: number; targetSec: number; finishedAtSec: number; milestoneSec: number }[];
  types: { type: P7Type; name: string; total: number; correct: number }[];
  submittedAt: string | null;
}
export const getReadingSim = (id: string) => api.get<ReadingSimResult>(`/learner/reading/sim/${id}`);

const KEY = ['learner', 'reading', 'overview'] as const;

export const useReadingOverview = () => {
  const authed = !!useAuthStore((s) => s.user && s.token);
  return useQuery({ queryKey: KEY, queryFn: () => api.get<ReadingOverview>('/learner/reading/overview'), enabled: authed, staleTime: 30_000 });
};

export const startReadingSession = (body: ReadingSessionInput) => api.post<AttemptPayload>('/learner/reading/sessions', body);

/** Gọi sau khi nộp phiên Reading để trang tổng quan cập nhật điểm ước tính / chủ điểm */
export const useInvalidateReading = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['learner', 'reading'] });
};

export const useStartReadingSession = () => useMutation({ mutationFn: startReadingSession });

/** Tên hiển thị các Part Reading */
export const PART_LABEL: Record<ReadingPart, { name: string; vi: string }> = {
  PART_5: { name: 'Part 5', vi: 'Hoàn thành câu' },
  PART_6: { name: 'Part 6', vi: 'Hoàn thành đoạn văn' },
  PART_7: { name: 'Part 7', vi: 'Đọc hiểu' },
};
